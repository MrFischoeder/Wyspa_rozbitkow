import { describe, expect, it } from "vitest";
import { craft, drink, gather } from "../src/game/actions";
import { planCraft, stationOf } from "../src/game/crafting";
import { BRICK_SLEEP } from "../src/game/data/balance";
import type { ItemId } from "../src/game/data/items";
import { recipes, type BuildingId, type RecipeId } from "../src/game/data/recipes";
import { islands, placeIslands, zones } from "../src/game/data/zones";
import { rollLayout } from "../src/game/layout";
import { createLand } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";
import { doze, nightRisk, sleepQuality } from "../src/game/night";
import { piecesOf, pieceType, templates, withMaterial, type HouseMaterial } from "../src/game/plan";
import type { House } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { worldOf } from "./world";
import { eventsOf, game, nearby, rejection, seeds, tools } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const at = (id: BuildingId) => [nearby(id)];

describe("stanowiska", () => {
  it("rzeczy ze stanowiska powstają tylko obok niego", () => {
    const list = [["canvas", "loom", "needsLoom", { fiber: 6 }], ["sailcloth", "tailor", "needsTailor", { canvas: 3, twine: 2, needle: 1 }], ["brick", "kiln", "needsKiln", { clay: 2, stick: 1 }], ["medkit", "workshop", "needsWorkshop", { canvas: 2, resin: 1 }], ["coat", "tailor", "needsTailor", { weave: 3, canvas: 2, thread: 2, needle: 1 }], ["pot", "kiln", "needsKiln", { clay: 3, stick: 1 }]] as const;
    for (const [id, station, reason, needs] of list) {
      const inventory = [...tools, ...Object.entries(needs).map(([item, count]) => slot(item as ItemId, count))], { result, count = 1 } = recipes[id];
      expect(rejection(craft(game({ inventory }), id)), id).toBe(reason);
      expect(rejection(craft(game({ inventory, buildings: at(station), position: { x: 60, z: 0 } }), id)), id).toBe(reason);
      expect(countItem(craft(game({ inventory, buildings: at(station) }), id).state, result.id as ItemId), id).toBe(count);
    }
  });
  it("buduje się je z tego, co daje wyspa, i każde tylko raz w jednym obozie", () => {
    const inventory = [...tools, slot("shovel"), slot("plank", 8), slot("bamboo", 6), slot("stick", 4), slot("rope", 2), slot("clay", 12), slot("stone", 8)];
    for (const id of ["workshop", "loom", "tailor", "kiln"] as const) {
      const { state } = craft(game({ inventory }), id);
      expect(state.buildings.map((one) => one.id)).toEqual([id]);
      expect(rejection(craft({ ...state, inventory }, id))).toBe("alreadyBuilt");
    }
  });
  it("półprodukt ze stanowiska dorabia się sam tylko wtedy, gdy ono stoi obok", () => {
    const inventory = [slot("fiber", 24), slot("needle")];
    expect(planCraft(game({ inventory, buildings: at("tailor") }), "sailcloth").missing).toEqual({ canvas: 3 });
    const { state } = craft(game({ inventory, buildings: [nearby("tailor"), nearby("loom")] }), "sailcloth");
    expect([countItem(state, "sailcloth"), countItem(state, "fiber")]).toEqual([1, 0]);
    expect([stationOf("canvas"), stationOf("brick"), stationOf("plank")]).toEqual(["loom", "kiln", undefined]);
    // Smoła z żywicy zastępuje tę z ruin.
    expect(countItem(craft(game({ inventory: [...tools, slot("resin", 2), slot("fiber", 2)], buildings: at("workshop") }), "sealant" satisfies RecipeId).state, "tar")).toBe(1);
  });
});

describe("łopata, kilof i glina", () => {
  it("łopatę robi się w rękach samym nożem, z desek wyrzuconych przez morze", () => {
    const found = gather(game({ inventory: [slot("knife"), slot("plank"), slot("stick"), slot("rope")] }), { id: 1, kind: "washedPlank" }).state;
    expect(countItem(found, "plank")).toBeGreaterThan(1);
    expect(countItem(craft(found, "shovel").state, "shovel")).toBe(1);
  });
  it("bez narzędzia nic z tego, a z nim łup jest duży", () => {
    for (const [kind, tool, reason, id] of [["clayPit", "shovel", "needsShovel", "clay"], ["boulder", "pickaxe", "needsPickaxe", "stone"]] as const) {
      expect(rejection(gather(game(), { id: 1, kind }))).toBe(reason);
      const { state } = gather(game({ inventory: [slot(tool)] }), { id: 1, kind });
      // Glina trafia do plecaka, a kamienie z głazu leżą na ziemi.
      expect(countItem(state, id) + state.dropped.filter(({ itemId }) => itemId === id).length).toBeGreaterThanOrEqual(5);
    }
  });
  it.each([1, 7, 42])("glina i skałki są na każdym heksie (seed %i)", (seed) => {
    const { land, itemsOf } = worldOf(seed);
    for (const zone of zones.keys()) {
      const clay = itemsOf(zone).filter((o) => o.kind === "clayPit"), rocks = itemsOf(zone).filter((o) => o.kind === "boulder");
      expect(clay.length, `glina ${zone}`).toBeGreaterThanOrEqual(3);
      expect(rocks.length, `skałki ${zone}`).toBeGreaterThanOrEqual(5);
      for (const o of [...clay, ...rocks]) expect(land.heightAt(o.x, o.z)).toBeGreaterThan(0);
    }
  }, 60_000);
});

describe("wyspy ze specjalizacją", () => {
  it("w nowym świecie glina jest tylko na Wyspie Żółwia, a na wspólnej wyspie wszędzie", () => {
    const layout = rollLayout(7);
    try {
      placeIslands(layout);
      const land = createLand(7), clayOn = (zone: number) => scatterField(land, zone).filter((o) => o.kind === "clayPit").length;
      for (let zone = 0; zone < zones.length; zone++) if (islands[zones[zone]!.island]!.name === "Wyspa Żółwia") expect(clayOn(zone), `glina ${zone}`).toBeGreaterThanOrEqual(8); else expect(clayOn(zone), `glina ${zone}`).toBe(0);
      placeIslands({ ...layout, shared: true });
      expect(clayOn(0)).toBeGreaterThanOrEqual(3);
    } finally { placeIslands(null); }
  }, 60_000);
});

describe("naczynie i płaszcz", () => {
  it("przy piciu napełnia naczynia, ale nie ponad miarę", () => {
    const thirsty = (inventory: ReturnType<typeof slot>[]) => countItem(drink(game({ zone: 1, thirst: 20, inventory })).state, "rawWater");
    expect([thirsty([]), thirsty([slot("pot")]), thirsty([slot("pot", 2)]), thirsty([slot("pot"), slot("rawWater", 1)]), thirsty([slot("pot"), slot("water", 5)])]).toEqual([0, 2, 4, 2, 0]);
  });
  it("w płaszczu burza nie rani", () => {
    const hurt = (inventory: ReturnType<typeof slot>[]) => seeds(20).some((rng) => eventsOf(doze(game({ weather: "storm", minute: 355, rng, inventory })), "damaged").some(({ cause }) => cause === "storm"));
    expect([hurt([]), hurt([slot("coat")])]).toEqual([true, false]);
  });
});

describe("murowany dom", () => {
  const { plan } = templates[0]!, house = (material: HouseMaterial): House => {
    const pieces = piecesOf(plan), made = Object.fromEntries(pieces.filter(({ kind }) => pieceType(kind, material) !== pieceType(kind)).map(({ id }) => [id, material])) as House["made"];
    return { place: { zone: 0, x: 0, z: 0, turn: 0 }, plan: withMaterial(plan, material), built: pieces.map(({ id }) => id), ...(material !== "wood" && { made }) };
  };
  it("jest bezpieczny, a sen przywraca siły szybciej", () => {
    const [wood, brick] = (["wood", "brick"] as const).map((material) => game({ minute: 1300, houses: [house(material)] })) as [ReturnType<typeof game>, ReturnType<typeof game>];
    expect(nightRisk(brick)).toMatchObject({ chance: 0, indoors: true, frail: false });
    expect(sleepQuality(brick).health).toBeCloseTo(sleepQuality(wood).health * BRICK_SLEEP);
    expect(sleepQuality({ ...brick, position: { x: 30, z: 0 } }).health).toBe(sleepQuality({ ...wood, position: { x: 30, z: 0 } }).health);
  });
});
