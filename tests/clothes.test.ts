import { describe, expect, it } from "vitest";
import { protection } from "../src/game/armour";
import { SLOTS } from "../src/game/data/balance";
import { items, type ItemId } from "../src/game/data/items";
import { recipes } from "../src/game/data/recipes";
import { sites } from "../src/game/data/sites";
import { putOn, takeOff } from "../src/game/dressing";
import { damage, type DamageCause } from "../src/game/effects";
import type { Worn } from "../src/game/state";
import { bagRoom, bagSlots, takeTurn } from "../src/game/turn";
import { doze } from "../src/game/night";
import { createInterior, furnish } from "../src/world/interior";
import { eventsOf, game, rejection, seeds } from "./helpers";

const slot = (id: ItemId) => ({ id, quantity: 1 }), axes = (count: number) => Array.from({ length: count }, () => slot("axe"));
const wearing = (...ids: ItemId[]): Worn => Object.fromEntries(ids.map((id) => [items[id].guard!.slot, slot(id)]));
const lost = (worn: Worn, amount: number, cause: DamageCause) => 100 - takeTurn(game({ worn }), {}, (turn) => damage(turn, amount, cause)).state.health;

describe("ubrania", () => {
  it("kieszenie dodają miejsca, a pełnej kamizelki nie da się zdjąć ani zamienić", () => {
    const worn = wearing("pocketVest"), full = game({ worn, inventory: [slot("kevlar"), ...axes(SLOTS.pockets + 3)] }), light = game({ worn, inventory: [slot("kevlar"), ...axes(SLOTS.pockets - 2)] });
    expect([bagSlots(full), bagRoom(full, "axe")]).toEqual([SLOTS.pockets + 4, 0]);
    expect([rejection(takeOff(full, "body")), rejection(putOn(full, 0))]).toEqual(["inventoryFull", "inventoryFull"]);
    expect([takeOff(light, "body").state.worn, putOn(light, 0).state.worn?.body?.id]).toEqual([undefined, "kevlar"]);
  });
  it("buty osłabiają ukąszenia, ale nie inne rany", () => {
    for (const cause of ["snake", "viper", "spider"] as const) {
      expect(lost(wearing("hideBoots"), 20, cause), cause).toBeLessThan(10);
      expect(lost(wearing("hideBoots"), 20, cause)).toBeLessThan(lost(wearing("sandals"), 20, cause));
    }
    expect(lost(wearing("hideBoots"), 20, "jaguar")).toBe(19);
  });
  it("w skórzanej kurtce burza nie rani, a w kamizelce tak", () => {
    const hurt = (...ids: ItemId[]) => seeds(20).some((rng) => eventsOf(doze(game({ weather: "storm", minute: 355, rng, worn: wearing(...ids) })), "damaged").some(({ cause }) => cause === "storm"));
    expect([hurt("hideJacket"), hurt("pocketVest")]).toEqual([false, true]);
  });
});

describe("znalezione pancerze", () => {
  it("są najmocniejsze, ale nawet najlepszy komplet zostawia ponad jedną trzecią rany", () => {
    const made = (Object.keys(items) as ItemId[]).filter((id) => items[id].guard?.slot === "body" && Object.values(recipes).some(({ result }) => result.id === id));
    for (const id of made) for (const found of ["kevlar", "cuirass"] as const) expect(items[found].guard!.blocks).toBeGreaterThan(items[id].guard!.blocks);
    expect(protection({ worn: wearing("kevlar", "morion", "hideBoots") })).toBeLessThanOrEqual(65);
    for (const { result } of Object.values(recipes)) expect(["kevlar", "cuirass", "morion"]).not.toContain(result.id);
  });
  it.each([1, 7, 42])("kamizelka leży w każdym bunkrze na dole, a zbroja w każdym forcie: świat %i", (seed) => {
    sites.forEach(({ kind }, site) => {
      const interior = createInterior(seed, site), found = furnish(interior).filter((o) => interior.levelAt(o) === 0 && (o.kind === "vestCase" || o.kind === "armourStand"));
      expect(found.map((o) => o.kind), sites[site]!.name).toEqual(kind === "bunker" ? ["vestCase"] : kind === "fort" ? ["armourStand"] : []);
      if (kind === "bunker") expect(interior.isLow(found[0]!)).toBe(true);
    });
  });
});
