import { describe, expect, it } from "vitest";
import { craft, drop, hold } from "../src/game/actions";
import { ownedOf } from "../src/game/crafting";
import { SLOTS } from "../src/game/data/balance";
import type { ItemId } from "../src/game/data/items";
import { makes } from "../src/game/data/upkeep";
import { inOrder, slotsUsed } from "../src/game/effects";
import { loadGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import { pickUp } from "../src/game/shooting";
import type { InventorySlot } from "../src/game/state";
import { putAway, takeOut } from "../src/game/storage";
import { conditionOf, mendNeeds } from "../src/game/upkeep";
import { piles, pileName } from "../src/ui/piles";
import { madeBy } from "../src/ui/hud";
import { game, memoryStore } from "./helpers";

const slot = (id: ItemId, quantity = 1, wear?: number): InventorySlot => ({ id, quantity, ...(wear !== undefined && { wear }) });
const chest = (items: InventorySlot[]) => ({ kind: "chest" as const, items, zone: 0, x: 1, z: 0, turn: 0 });

const obsidian: InventorySlot = { id: "knife", quantity: 1, wear: -100, make: "obsidian", apart: 1 }, metal: InventorySlot = { id: "knife", quantity: 1, wear: -200, make: "metal", apart: 2 };
const mixed = () => game({ inventory: [slot("knife"), slot("knife"), { ...obsidian }, { ...metal }] });
const seen = (list: InventorySlot[]) => piles(list).map((one) => `${pileName(one)} ×${one.count}`);

describe("noże z różnych materiałów", () => {
  it("leżą w osobnych okienkach, każdy ze swoją nazwą i ikoną, i liczą się osobno", () => {
    const state = mixed();
    expect(seen(state.inventory)).toEqual(["Nóż ×2", "Obsydianowy nóż ×1", "Metalowy nóż ×1"]);
    expect((["knife", "obsidianKnife", "metalKnife"] as const).map((id) => ownedOf(state, id))).toEqual([2, 1, 1]);
    for (const kinds of Object.values(makes)) expect(new Set(Object.values(kinds).map(({ icon }) => icon)).size).toBe(Object.keys(kinds).length);
    expect(new Set((["knife", "obsidianKnife", "metalKnife"] as const).map((id) => madeBy(id).icon)).size).toBe(3);
  });
  it("ze stosu da się wziąć do ręki konkretną sztukę, bez rozdzielania", () => {
    const state = game({ inventory: [slot("knife", 1, 80), slot("stone"), slot("knife", 1, 10), slot("knife")], hand: null });
    const first = hold(state, "knife", "right", undefined, false, 2).state;
    expect(first.inventory.map(({ held }) => held === true)).toEqual([false, false, true, false]);
    const next = hold(first, "knife", "right", undefined, false, 3).state;
    expect([next.hand, next.inventory.map(({ held }) => held === true)]).toEqual(["knife", [false, false, false, true]]);
    expect(hold(state, "knife", "right", undefined, false, 1).state.hand).toBeNull();
  });
  it("do roboty idzie najpierw zwykły kamienny, a lepsze zostają", () => {
    expect(inOrder(mixed().inventory, "knife")[0]!.make).toBeUndefined();
  });
  it("nóż pamięta materiał także po starciu zapasu, na ziemi, w skrzyni i w ręce", () => {
    const worn: InventorySlot = { ...metal, wear: 30 };
    expect(conditionOf(worn)).toBe(70);
    expect([mendNeeds(worn), mendNeeds(obsidian)]).toEqual([{ metal: 1 }, { obsidianBlade: 1 }]);
    const laid = drop(game({ inventory: [slot("knife"), worn] }), "knife", undefined, 1, false, { apart: 2 }).state;
    expect(laid.dropped[0]).toMatchObject({ make: "metal", wear: 30 });
    expect(seen(pickUp(laid, 0).state.inventory)).toEqual(["Nóż ×1", "Metalowy nóż ×1"]);
    const ref = { kind: "store", index: 0 } as const, boxed = putAway(game({ inventory: [slot("knife"), worn], stores: [chest([])] }), ref, "knife", 1, false, 2).state;
    expect(boxed.stores[0]!.items[0]).toMatchObject({ make: "metal", wear: 30 });
    expect(seen(takeOut(boxed, ref, "knife", 1, false, boxed.stores[0]!.items[0]!.apart).state.inventory)).toEqual(["Nóż ×1", "Metalowy nóż ×1"]);
    expect(hold(mixed(), "knife", "right", 2).state.inventory.find(({ held }) => held)!.make).toBe("metal");
  });
  it("metalowy nóż robi się w kuźni, a w pełnym plecaku leży obok", () => {
    const forge = [{ id: "forge" as const, zone: 0, x: 1, z: 0, turn: 0 }], parts = [slot("hammer"), slot("pliers"), slot("metal", 2), slot("stick", 2)];
    const made = craft(game({ inventory: parts, buildings: forge }), "metalKnife");
    expect(made.state.inventory.find(({ id }) => id === "knife")).toMatchObject({ make: "metal", wear: -200 });
    expect(made.events).toContainEqual({ type: "itemCrafted", itemId: "knife", make: "metal", quantity: 1 });
    const filler = (["wood", "stone", "leaf", "fiber", "vine", "shell", "clay", "coconut", "rope", "twine", "cloth", "resin", "bark", "reed", "bamboo", "salt", "flint", "plank"] as ItemId[]).slice(0, SLOTS.pockets - 5).map((id) => slot(id));
    const full = craft(game({ inventory: [slot("knife"), ...parts, ...filler], buildings: forge }), "metalKnife", undefined, 1, undefined, { x: 1, y: 0, z: 1 }).state;
    expect([...full.dropped, ...full.inventory].some(({ make }) => make === "metal")).toBe(true);
    expect(slotsUsed(full.inventory)).toBeLessThanOrEqual(SLOTS.pockets + 1);
  });
  it("dawny zapis rozdziela noże, nic nie gubiąc", () => {
    const store = memoryStore(), old = game({ inventory: [slot("knife"), slot("knife", 1, -100), slot("knife", 1, -150)], stores: [chest([slot("axe", 1, -200)])] });
    store.setItem(SAVE_KEY, JSON.stringify({ version: 72, state: old }));
    const back = loadGame(store)!;
    expect(seen(back.inventory)).toEqual(["Nóż ×1", "Obsydianowy nóż ×1", "Metalowy nóż ×1"]);
    expect(back.stores[0]!.items[0]!.make).toBe("metal");
    store.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state: { ...back, inventory: [{ id: "stone", quantity: 1, make: "metal" }] } }));
    expect(loadGame(store)).toBeNull();
  });
});
