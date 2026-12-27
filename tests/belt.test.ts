import { describe, expect, it } from "vitest";
import { pouches, stash } from "../src/game/bins";
import { craft } from "../src/game/actions";
import { putOn, takeOff } from "../src/game/dressing";
import { SLOTS } from "../src/game/data/balance";
import { bagRoom, bagSlots, bagUsed } from "../src/game/effects";
import { takeOffPack } from "../src/game/packs";
import { countItem } from "../src/game/turn";
import type { InventorySlot } from "../src/game/state";
import { game } from "./helpers";

const slot = (id: InventorySlot["id"], quantity = 1): InventorySlot => ({ id, quantity });
const belted = (id: InventorySlot["id"], ...inventory: InventorySlot[]) => game({ worn: { waist: slot(id) }, inventory });
const full = (more = 0) => Array.from({ length: SLOTS.pockets + more }, () => slot("axe"));

describe("pas", () => {
  it("trzyma małe rzeczy, a w pochwie tylko nóż", () => {
    let state = belted("knifeBelt", slot("compass"), slot("map"), slot("knife"), slot("stone", 3), slot("bandage", 2));
    for (const [id, bin] of [["compass", "belt"], ["map", "belt"], ["knife", "sheath"]] as const) state = stash(state, id, bin).state;
    const { lists } = pouches(state);
    expect([lists.belt.map(({ id }) => id), lists.sheath.map(({ id }) => id)]).toEqual([["compass", "map"], ["knife"]]);
    // Trzeciej małej rzeczy pas nie przyjmie, kamienia nigdy, a do pochwy nie wejdzie kompas.
    const loose = belted("knifeBelt", slot("compass"), slot("knife"), slot("stone", 3));
    expect(stash(state, "bandage", "belt").events).toContainEqual({ type: "actionRejected", reason: "binFull" });
    for (const [id, bin] of [["stone", "belt"], ["compass", "sheath"], ["knife", "belt"]] as const) expect(stash(loose, id, bin).events).toContainEqual({ type: "actionRejected", reason: "binFull" });
  });
  it("jego miejsca nie zwalniają miejsca na duże rzeczy", () => {
    const state = belted("bigKnifeBelt", ...full());
    expect([bagRoom(state, "axe"), bagRoom(state, "compass"), bagRoom(state, "knife"), bagUsed(state) - bagSlots(state)]).toEqual([0, 6, 1, 0]);
    // Małe rzeczy same idą do pasa, gdy plecak jest pełny.
    const more = belted("bigKnifeBelt", ...full(), slot("compass"), slot("knife"));
    expect([bagUsed(more), bagSlots(more), pouches(more).lists.belt.length, pouches(more).lists.sheath.length, bagRoom(more, "axe")]).toEqual([SLOTS.pockets + 2, SLOTS.pockets + 2, 1, 1, 0]);
    expect(takeOff(more, "waist").events).toContainEqual({ type: "actionRejected", reason: "inventoryFull" });
  });
  it("po zdjęciu plecaka rzeczy przy pasie zostają", () => {
    const state = stash(belted("belt", slot("hidePack"), slot("bandage", 2), slot("stone", 5)), "bandage", "belt").state, left = takeOffPack(state).state;
    expect([countItem(left, "bandage"), countItem(left, "stone")]).toEqual([2, 0]);
  });
  it("rozbudowuje się w dowolnej kolejności, a zakłada w okienku pasa", () => {
    const sew = [slot("needle"), slot("knife"), slot("thread", 9)];
    let state = game({ inventory: [...sew, slot("hide", 1)] });
    state = craft(state, "belt").state;
    expect(countItem(state, "belt")).toBe(1);
    const parts = [slot("needle"), slot("needle"), slot("thread", 9), slot("sheath"), slot("beltPouch", 4)];
    for (const path of [["knifeBelt", "pouchKnifeBelt", "bigKnifeBelt"], ["pouchBelt", "pouchKnifeBelt", "bigKnifeBelt"], ["pouchBelt", "bigBelt", "bigKnifeBelt"]] as const) {
      let now = game({ inventory: [slot("belt"), ...parts] });
      for (const id of path) { const made = craft(now, id); expect(countItem(made.state, id), `${path.join(" ")}: ${id}`).toBe(1); now = made.state; }
      expect([countItem(now, "sheath"), countItem(now, "beltPouch"), countItem(now, "belt")]).toEqual([0, 0, 0]);
    }
    const at = state.inventory.findIndex(({ id }) => id === "belt");
    expect(putOn(state, at).state.worn?.waist?.id).toBe("belt");
  });
});
