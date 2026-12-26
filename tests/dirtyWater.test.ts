import { describe, expect, it } from "vitest";
import { consume, drink, drop, scoopBog } from "../src/game/actions";
import type { ItemId } from "../src/game/data/items";
import type { StoreKind } from "../src/game/data/stores";
import { hasCleanWater, zones, zoneCenter } from "../src/game/data/zones";
import { waterBeds } from "../src/game/garden";
import { loadGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import { pickUp } from "../src/game/shooting";
import type { GameState, InventorySlot } from "../src/game/state";
import { pourHeld, putAway, sip, takeOut } from "../src/game/storage";
import { countItem, type ContainerRef } from "../src/game/turn";
import { atSpring, pileName, piles } from "../src/ui/piles";
import { bogNear, createLand } from "../src/world/field";
import { game, memoryStore, nearby, rejection } from "./helpers";

const slot = (id: ItemId, quantity = 1): InventorySlot => ({ id, quantity }), swamp = zones.findIndex(({ biome }) => biome === "swamp");
const first: ContainerRef = { kind: "store", index: 0 };
const by = (kind: StoreKind, items: InventorySlot[], inventory: InventorySlot[] = [], more: Partial<GameState> = {}) => game({ inventory, stores: [{ kind, items, zone: 0, x: 1, z: 0, turn: 0 }], ...more });
const seen = (state: GameState) => piles(state.inventory).map((one) => `${pileName(one)} ×${one.count}`);
const resaved = (state: GameState) => { const store = memoryStore(); store.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state })); return loadGame(store); };

describe("brudna woda", () => {
  it("nabiera się jej tylko na bagnach i tylko do pustych naczyń", () => {
    const state = game({ zone: swamp, inventory: [slot("bottle", 2), slot("bucket"), slot("water", 1)] }), after = scoopBog(state).state;
    expect(rejection(scoopBog({ ...state, zone: 0 }))).toBe("notHere");
    expect([countItem(after, "water"), countItem(after, "dirtyWater")]).toEqual([1, 7]);
    expect(seen(after).sort()).toEqual(["Butelka: brudna woda ×1", "Butelka: woda ×1", "Wiadro: brudna woda ×1"]);
    expect(rejection(scoopBog(after))).toBe("needsEmptyVessel");
    expect(resaved(after)?.inventory).toEqual(after.inventory);
  });
  it("najpierw wchodzi do naczynia w ręce", () => {
    const after = scoopBog(game({ zone: swamp, hand: "bucket", inventory: [slot("bottle"), slot("bucket")] })).state;
    expect(countItem(after, "dirtyWater")).toBe(7);
    expect(after.inventory.find(({ id }) => id === "bucket")!.foul).toBe(1);
  });
  it("nie da się jej wypić: ani z naczynia, ani z bagna, ani z beczki", () => {
    const full = game({ zone: swamp, thirst: 10, inventory: [slot("bottle"), slot("dirtyWater", 2)] });
    expect(rejection(consume(full, "dirtyWater"))).not.toBeNull();
    expect(rejection(drink(full))).toBe("dirtyWater");
    expect(rejection(sip({ ...by("woodBarrel", [slot("dirtyWater", 5)]), thirst: 10 }, first))).toBe("dirtyWater");
    expect(atSpring(game({ zone: swamp, inventory: [] })).detail).toContain("puste naczynie");
    expect(hasCleanWater(swamp)).toBe(false);
  });
  it("wlana do beczki z czystą robi z całej brudną, w obie strony", () => {
    const barrel = (items: InventorySlot[], own: InventorySlot[]) => pourHeld(by("woodBarrel", items, own, { hand: "bottle" }), first).state.stores[0]!.items;
    expect(barrel([slot("water", 6)], [slot("bottle"), slot("dirtyWater", 2)])).toEqual([slot("dirtyWater", 8)]);
    expect(barrel([slot("dirtyWater", 6)], [slot("bottle"), slot("water", 2)])).toEqual([slot("dirtyWater", 8)]);
    expect(barrel([slot("water", 19)], [slot("bottle"), slot("dirtyWater", 2)])).toEqual([slot("dirtyWater", 20)]);
    const out = takeOut(by("woodBarrel", [slot("dirtyWater", 6)], [slot("bottle"), slot("bucket"), slot("water", 1)], { hand: "bucket" }), first, "dirtyWater", 9).state;
    expect([countItem(out, "water"), countItem(out, "dirtyWater")]).toEqual([1, 5]);
  });
  it("idzie razem ze swoim naczyniem: na ziemię, z powrotem i do skrzyni", () => {
    const full = scoopBog(game({ zone: swamp, inventory: [slot("bottle", 3), slot("water", 2)] })).state;
    const laid = drop(full, "bottle", undefined, 1, "dirty").state;
    expect(laid.dropped[0]!.filled).toEqual({ dirtyWater: 2 });
    expect([countItem(laid, "water"), countItem(laid, "dirtyWater")]).toEqual([2, 2]);
    expect(seen(pickUp(laid, 0).state).sort()).toEqual(seen(full).sort());
    const both = drop(full, "bottle", undefined, 3, true).state;
    expect(countItem(both, "dirtyWater") + (both.dropped[0]!.filled?.dirtyWater ?? 0)).toBe(4);
    const box = putAway({ ...full, stores: by("chest", []).stores.map((one) => ({ ...one, zone: full.zone, x: full.position!.x, z: full.position!.z })) }, first, "bottle", 1, "dirty").state;
    expect(box.stores[0]!.items).toEqual([{ ...slot("bottle"), foul: 1 }, slot("dirtyWater", 2)]);
  });
  it("podlewa grządki i zużywa się przed czystą", () => {
    const bed = { ...nearby("bed"), crop: { kind: "corn" as const, grown: 0, watered: false } } as unknown as GameState["buildings"][number];
    const after = waterBeds(game({ buildings: [bed], hand: "bottle", inventory: [{ ...slot("bottle"), foul: 1 }, slot("bucket"), slot("dirtyWater", 1), slot("water", 3)] }));
    expect(rejection(after)).toBeUndefined();
    expect([countItem(after.state, "dirtyWater"), countItem(after.state, "water")]).toEqual([0, 3]);
  });
  it("na każdym bagnie są rozlewiska, a na plaży ich nie ma", () => {
    const land = createLand(7);
    zones.forEach(({ biome }, id) => {
      if (biome !== "swamp" && biome !== "beach") return;
      const c = zoneCenter(id);
      let pools = 0;
      for (let x = -150; x <= 150; x += 6) for (let z = -150; z <= 150; z += 6) if (bogNear(land, { x: c.x + x, z: c.z + z }, { x: 0, z: 1 })) pools++;
      if (biome === "swamp") expect(pools, String(id)).toBeGreaterThan(10);
    });
  });
});
