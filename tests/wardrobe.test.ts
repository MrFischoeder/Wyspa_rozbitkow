import { describe, expect, it } from "vitest";
import { airIn, tanksOn } from "../src/game/air";
import { hold } from "../src/game/actions";
import { pouches, stash } from "../src/game/bins";
import { DIVE, SLOTS } from "../src/game/data/balance";
import { putOn, takeOff } from "../src/game/dressing";
import { hasLight } from "../src/game/effects";
import { deckPacks, putOnPack } from "../src/game/packs";
import { burnLight } from "../src/game/turn";
import { loadGame, saveGame } from "../src/game/save";
import type { GameState, InventorySlot } from "../src/game/state";
import { bagSlots, bagUsed, countItem, wornPack } from "../src/game/turn";
import { game, memoryStore, raftOf, rejection } from "./helpers";
import type { ItemId } from "../src/game/data/items";

const slot = (id: ItemId, quantity = 1): InventorySlot => ({ id, quantity });
const at = (state: GameState, id: ItemId) => state.inventory.findIndex((one) => one.id === id);
const wear = (state: GameState, id: ItemId) => putOn(state, at(state, id), { x: 3, z: 4, turn: 0 });
const total = (state: GameState, id: ItemId) => [...state.inventory, ...state.stores.flatMap(({ items }) => items), ...state.boats.flatMap(({ packs = [] }) => packs.flatMap(({ items }) => items)), ...Object.values(state.worn ?? {})].filter((one) => one.id === id).reduce((sum, { quantity }) => sum + quantity, 0);

describe("ubranie", () => {
  it("butle zajmują plecy, więc plecak z rzeczami zostaje na ziemi", () => {
    const start = game({ inventory: [slot("hidePack"), slot("airTank"), slot("airTank"), slot("stick", 9), slot("axe"), slot("compass")], hand: "axe" });
    const one = wear(start, "airTank");
    expect(one.events).toContainEqual({ type: "packOff", kind: "hidePack", forTanks: true });
    expect(one.state.stores.at(-1)).toMatchObject({ kind: "hidePack", x: 3, z: 4 });
    expect(wornPack(one.state)).toBeNull();
    expect(bagSlots(one.state)).toBe(SLOTS.belt);
    expect([one.state.hand, countItem(one.state, "compass")]).toEqual(["axe", 1]);
    for (const [id, count] of [["stick", 9], ["airTank", 2], ["hidePack", 0]] as const) expect(total(one.state, id), id).toBe(count);
    expect(rejection(putOnPack(one.state, one.state.stores.length - 1))).toBe("tanksOnBack");
    // Zdjęta butla mieści się przy pasie, a plecak wraca na plecy razem z rzeczami.
    const off = takeOff(one.state, "back").state, back = putOnPack(off, off.stores.length - 1).state;
    expect([wornPack(back), countItem(back, "stick"), countItem(back, "airTank")]).toEqual(["hidePack", 9, 2]);
  });
  it("na plecach mieszczą się dwie butle, a trzecia zastępuje tę bardziej pustą", () => {
    const tank = (used: number): InventorySlot => ({ ...slot("airTank"), wear: used }), start = game({ inventory: [tank(90), tank(20), tank(0)] });
    const two = wear(wear(start, "airTank").state, "airTank").state, three = wear(two, "airTank").state;
    expect(tanksOn(two).map((one) => Math.round(airIn(one)))).toEqual([DIVE.tank * 0.1, DIVE.tank * 0.8]);
    expect(tanksOn(three).map((one) => Math.round(airIn(one))).sort((a, b) => a - b)).toEqual([DIVE.tank * 0.8, DIVE.tank]);
    expect(total(three, "airTank")).toBe(3);
    // Zostaje jedna: zawsze w pierwszym uchwycie.
    expect(Object.keys(takeOff(two, "back").state.worn!)).toEqual(["back"]);
  });
  it("na tratwie plecak zostaje na pokładzie i nic nie ginie, a w wodzie nie ma go gdzie zdjąć", () => {
    const start = game({ sailing: 0, position: null, boats: [raftOf("home")], inventory: [slot("hidePack"), slot("airTank"), slot("stick", 9), slot("stone", 9), slot("coconut", 4), slot("rope", 3)] });
    const one = wear(start, "airTank").state;
    expect(deckPacks(one)).toMatchObject([{ boat: 0, index: 0, kind: "hidePack" }]);
    for (const id of ["stick", "stone", "coconut", "rope"] as const) expect(total(one, id), id).toBe(total(start, id));
    const disk = memoryStore();
    saveGame(disk, one);
    expect(loadGame(disk)).toEqual(one);
    const back = putOnPack(takeOff(one, "back").state, 0, 0).state;
    expect([wornPack(back), back.boats[0]!.packs, countItem(back, "stick")]).toEqual(["hidePack", undefined, 9]);
    expect(rejection(wear(game({ swimming: true, inventory: [slot("hidePack"), slot("airTank")] }), "airTank"))).toBe("packInTheWay");
    // Drugą butlę da się podmienić także pod wodą.
    expect(tanksOn(wear(game({ swimming: true, inventory: [slot("airTank")] }), "airTank").state)).toHaveLength(1);
  });
  it("mały worek trzyma się w lewej ręce i dodaje miejsca przy butlach", () => {
    const start = game({ worn: { back: slot("airTank") }, inventory: [slot("diveBag"), slot("stick", 4)] });
    const bag = hold(start, "diveBag", "left").state;
    expect(bag.offhand).toBe("diveBag");
    expect(bagSlots(bag)).toBe(SLOTS.belt + 8);
    const inside = stash(bag, "stick", "hand").state, { lists, slots } = pouches(inside);
    expect([lists.hand.map(({ id }) => id), lists.pack, slots.hand]).toEqual([["stick"], [], 8]);
    // Pełnego worka nie da się odłożyć, gdy rzeczy nie mieszczą się przy pasie.
    const full = { ...bag, inventory: [slot("diveBag"), ...Array.from({ length: 9 }, () => slot("axe"))] };
    expect(rejection(hold(full, "diveBag", "left"))).not.toBeNull();
  });
  it("kieszenie kurtki to osobny schowek, a rzeczy z niego zostają przy graczu", () => {
    const start = game({ inventory: [slot("hidePack"), slot("pocketJacket"), slot("bandage", 2), slot("stick", 5), slot("airTank")] }), dressed = wear(start, "pocketJacket").state;
    expect(pouches(dressed).slots).toMatchObject({ body: 6, hand: 0, pack: SLOTS.pockets + 14 });
    const kept = stash(dressed, "bandage", "body").state;
    expect(pouches(kept).lists.body).toMatchObject([{ id: "bandage", quantity: 2 }]);
    expect(pouches(stash(kept, "bandage", null, { apart: pouches(kept).lists.body[0]!.apart! }).state).lists.body).toEqual([]);
    const diver = wear(kept, "airTank").state;
    expect([countItem(diver, "bandage"), pouches(diver).lists.body.length]).toEqual([2, 1]);
    const disk = memoryStore();
    saveGame(disk, diver);
    expect(loadGame(disk)).toEqual(diver);
    expect(bagUsed(diver)).toBeLessThanOrEqual(bagSlots(diver));
  });
  it("latarka na głowie świeci bez zajmowania ręki i zużywa baterie", () => {
    const start = game({ minute: 1320, charge: 60, inventory: [slot("headlamp")] });
    expect(hasLight(start)).toBe(false);
    const lit = wear(start, "headlamp").state;
    expect([hasLight(lit), lit.offhand]).toEqual([true, null]);
    const turn = { state: structuredClone(lit), events: [] };
    burnLight(turn as never, 10);
    expect(turn.state.charge).toBe(50);
  });
});
