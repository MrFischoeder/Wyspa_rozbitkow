import { describe, expect, it } from "vitest";
import { craft, gather } from "../src/game/actions";
import { planCraft, stationOf } from "../src/game/crafting";
import { BUNK } from "../src/game/data/balance";
import { standing } from "../src/game/data/hulks";
import type { ItemId } from "../src/game/data/items";
import { recipes, type BuildingId, type RecipeId } from "../src/game/data/recipes";
import { sleepQuality } from "../src/game/night";
import { loadGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import type { GameState } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { createWalker } from "../src/world/walker";
import { placeIslands } from "../src/game/data/zones";
import { rollLayout } from "../src/game/layout";
import { worldOf } from "./world";
import { game, memoryStore, nearby, rejection } from "./helpers";

placeIslands(rollLayout(7));
const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const kit = (["saw", "pliers", "wrench", "hammer", "axe"] as const).map((id) => slot(id));
const at = (...ids: BuildingId[]) => ids.map((id) => nearby(id));

describe("odzysk z wraków", () => {
  it("skrzynka daje komplet narzędzi albo czeka na wolne miejsce", () => {
    const { state } = gather(game(), { id: 5, kind: "toolbox" });
    expect((["saw", "pliers", "wrench"] as const).map((id) => countItem(state, id))).toEqual([1, 1, 1]);
    expect(rejection(gather(state, { id: 5, kind: "toolbox" }))).toBe("alreadyGathered");
    const full = game({ inventory: Array.from({ length: 10 }, () => slot("engine")) }), refused = gather(full, { id: 5, kind: "toolbox" });
    expect(rejection(refused)).toBe("inventoryFull");
    expect(refused.state).toEqual(full);
    expect(rejection(gather(game(), { id: 5, kind: "plating" }))).toBe("needsWrench");
    expect(countItem(gather(game({ inventory: [slot("wrench")] }), { id: 5, kind: "plating" }).state, "sheet")).toBeGreaterThan(0);
  });
  it.each([1, 7, 42])("przy każdym wraku są narzędzia i złom, do których da się dojść (seed %i)", (seed) => {
    const { land, itemsOf } = worldOf(seed);
    for (const zone of new Set(standing.map((hulk) => hulk.zone))) {
      const things = itemsOf(zone), wrecks = standing.filter((hulk) => hulk.zone === zone).length, count = (kind: string) => things.filter((o) => o.kind === kind).length;
      expect(count("toolbox"), `skrzynki ${zone}`).toBe(wrecks);
      expect(count("tornPlate"), `złom ${zone}`).toBeGreaterThanOrEqual(3 * wrecks);
      expect(count("plating"), `blachy ${zone}`).toBeGreaterThanOrEqual(2 * wrecks);
      const walker = createWalker(land, things);
      for (const box of things.filter((o) => o.kind === "toolbox")) {
        const reach = Array.from({ length: 16 }, (_, i) => ({ x: box.x + Math.cos((i * Math.PI) / 8) * 1.2, z: box.z + Math.sin((i * Math.PI) / 8) * 1.2 })).some((p) => { const moved = walker.arrival(p); return Math.hypot(moved.x - p.x, moved.z - p.z) < 0.3; });
        expect(reach, `skrzynka ${zone}`).toBe(true);
      }
    }
  }, 60_000);
});

describe("metal", () => {
  it("od złomu do blachy, każdy krok przy swoim stanowisku", () => {
    const inventory = [...kit, slot("scrap", 8)];
    expect(rejection(craft(game({ inventory }), "metal"))).toBe("needsKiln");
    expect(rejection(craft(game({ inventory, buildings: at("workshop") }), "sheet"))).toBe("needsForge");
    expect(countItem(craft(game({ inventory, buildings: at("workshop", "kiln") }), "nails").state, "nails")).toBe(6);
    // Przy obu stanowiskach gra sama przetopi złom.
    const { state } = craft(game({ inventory, buildings: at("kiln", "forge") }), "sheet");
    expect([countItem(state, "sheet"), countItem(state, "scrap")]).toEqual([1, 4]);
    expect([stationOf("metal"), stationOf("sheet"), stationOf("plank")]).toEqual(["kiln", "forge", undefined]);
  });
  it("piła w warsztacie daje więcej desek, a bez niej zostaje siekiera", () => {
    const logs = (inventory: ReturnType<typeof slot>[], buildings: GameState["buildings"] = []) => planCraft(game({ inventory: [...inventory, slot("wood", 9)], buildings }), "chest").spent.wood;
    expect([logs([slot("axe")]), logs([slot("saw"), slot("axe")]), logs([slot("saw"), slot("axe")], at("workshop"))]).toEqual([2, 2, 2]);
    const planks = (buildings: GameState["buildings"]) => planCraft(game({ inventory: [...kit, slot("wood", 9)], buildings }), "workshop").spent.wood;
    expect([planks([]), planks(at("workshop"))]).toEqual([4, 3]);
  });
  it("metalowe narzędzia wytrzymują trzy razy dłużej i dobrze się zapisują", () => {
    const uses = (inventory: GameState["inventory"]) => { let state = game({ inventory }), count = 0; while (countItem(state, "axe") > 0) { state = { ...gather({ ...state, stamina: 100, hunger: 100, thirst: 100, gathered: {}, hand: "axe" }, { id: 1, kind: "tree" }).state, day: 1 }; state = { ...state, inventory: state.inventory.filter(({ id }) => id === "axe") }; count++; } return count; };
    const forged = craft(game({ inventory: [...kit.filter(({ id }) => id !== "axe"), slot("metal", 2), slot("stick")], buildings: at("forge") }), "metalAxe").state;
    const axe = forged.inventory.filter(({ id }) => id === "axe");
    expect(axe).toEqual([{ id: "axe", quantity: 1, wear: -200, make: "metal", apart: 1 }]);
    expect(uses(axe)).toBe(3 * uses([slot("axe")]));
    const store = memoryStore();
    store.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state: forged }));
    expect(loadGame(store)).toEqual(forged);
  });
  it("wzmocniona skrzynia i łóżko powstają z gwoździ, a łóżko pomaga tylko pod dachem i z bliska", () => {
    for (const id of ["strongChest", "bunk"] as const satisfies RecipeId[]) {
      const inventory = [...kit, ...Object.entries(recipes[id].requirements).map(([item, count]) => slot(item as ItemId, count))];
      expect(craft(game({ inventory }), id).state.stores.map(({ kind }) => kind)).toEqual([id]);
    }
    const bunk = (x: number) => [{ kind: "bunk" as const, items: [], zone: 0, x, z: 0, turn: 0 }], rest = (changes: Partial<GameState>) => sleepQuality(game(changes)).health;
    const plain = rest({ buildings: at("shelter") });
    expect(rest({ buildings: at("shelter"), stores: bunk(1) })).toBeCloseTo(plain * BUNK.sleep);
    expect(rest({ buildings: at("shelter"), stores: bunk(6) })).toBe(plain);
    expect(rest({ stores: bunk(1) })).toBe(rest({}));
  });
});
