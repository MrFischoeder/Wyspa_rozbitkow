import { describe, expect, it } from "vitest";
import { consume, craft, drawWater, drink, drop, gather } from "../src/game/actions";
import { CUPS, vessels } from "../src/game/data/liquids";
import { gatherNodes } from "../src/game/data/nodes";
import { laidNear, pickUp } from "../src/game/shooting";
import type { ItemId } from "../src/game/data/items";
import { stores, type StoreKind } from "../src/game/data/stores";
import { loadGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import type { GameState, InventorySlot } from "../src/game/state";
import { dismantleStore, putAway, putMaterials, sip, takeOut, barrelWork, fillHeld, pourHeld } from "../src/game/storage";
import { bagUsed, countItem, fullness, packed, containersNearby, waterRoom, type ContainerRef } from "../src/game/turn";
import { atSpring, pileName, piles } from "../src/ui/piles";
import { eventsOf, game, memoryStore, nearby, rejection, seeds, tools } from "./helpers";

const slot = (id: ItemId, quantity = 1): InventorySlot => ({ id, quantity });
const resaved = (state: GameState) => { const store = memoryStore(); store.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state })); return loadGame(store); };
const first: ContainerRef = { kind: "store", index: 0 };
const by = (kind: StoreKind, items: InventorySlot[], inventory: InventorySlot[] = [], more: Partial<GameState> = {}) => game({ inventory, stores: [{ kind, items, zone: 0, x: 1, z: 0, turn: 0 }], ...more });

describe("naczynia", () => {
  it("każde ma swoją pojemność, a woda nie wchodzi ponad nią", () => {
    for (const [id, holds] of Object.entries(vessels) as [ItemId, number][]) expect(countItem(drink(game({ zone: 1, inventory: [slot(id)] })).state, "water"), id).toBe(holds);
    expect(waterRoom(game({ inventory: [slot("bucket"), slot("coconutCup", 2), slot("water", 4)] }))).toBe(3);
    expect(waterRoom(game({ inventory: [slot("water", 9)] }))).toBe(0);
  });
  it("po kokosie zostaje kubek, ale tylko kilka", () => {
    let state = game({ hunger: 10, inventory: [slot("coconut", CUPS + 2)] });
    for (let i = 0; i < CUPS + 2; i++) state = consume(state, "coconut").state;
    expect(state.inventory).toEqual([slot("coconutCup", CUPS)]);
  });
  it("bez naczynia z deszczówki da się tylko napić", () => {
    const tried = drawWater(game({ thirst: 20, inventory: [], buildings: [{ ...nearby("collector"), water: 3 }] }), 0);
    expect([eventsOf(tried, "drank").length, tried.state.buildings[0]!.water, countItem(tried.state, "water")]).toEqual([1, 2, 0]);
  });
  it("ropę nabiera się też do wiadra", () => {
    const seep = { id: 5, kind: "oilSeep" } as const;
    expect(rejection(gather(game({ inventory: [] }), seep))).toBe("needsPot");
    expect(countItem(gather(game({ inventory: [slot("bucket")] }), seep).state, "crude")).toBeGreaterThan(2);
  });
  it("każda słodka woda wchodzi do jednej beczki, aż do pełna, także z wiadra w ręce", () => {
    let state = by("woodBarrel", [slot("water", 4)], [slot("bucket", 2), slot("water", 10)], { hand: "bucket" });
    state = pourHeld(state, first).state;
    expect([state.stores[0]!.items, countItem(state, "water"), countItem(state, "bucket")]).toEqual([[slot("water", 9)], 5, 2]);
    state = pourHeld({ ...state, inventory: [slot("bucket", 2), slot("water", 10)] }, first).state;
    expect([state.stores[0]!.items, countItem(state, "water")]).toEqual([[slot("water", 14)], 5]);
    state = pourHeld({ ...state, inventory: [slot("bucket", 2), slot("water", 10)] }, first).state;
    expect(state.stores[0]!.items).toEqual([slot("water", 19)]);
    state = pourHeld(state, first).state;
    expect([state.stores[0]!.items, countItem(state, "water")]).toEqual([[slot("water", 20)], 4]);
    expect(rejection(pourHeld(state, first))).toBe("storeFull");
  });
});

describe("beczki", () => {
  it("trzymają jeden płyn naraz i nic poza płynami", () => {
    const empty = by("metalBarrel", [], [slot("bucket"), slot("bottle"), slot("water", 3), slot("fuel", 2), slot("stone", 5)], { hand: "bucket" });
    expect(rejection(putAway(empty, first, "stone", 5))).toBe("wrongLiquid");
    expect(rejection(putMaterials(empty, first))).toBe("wrongLiquid");
    const filled = putAway(empty, first, "water", 3).state;
    expect(filled.stores[0]!.items).toEqual([slot("water", 3)]);
    expect(rejection(putAway(filled, first, "fuel", 1))).toBe("wrongLiquid");
    expect(rejection(putAway(by("woodBarrel", [], [slot("fuel")]), first, "fuel", 1))).toBe("wrongLiquid");
  });
  it("wodę przelewa tylko naczynie trzymane w ręce: pełne się wlewa, a puste napełnia", () => {
    const box = [slot("water", 9)], own = [slot("bottle"), slot("bucket")];
    expect(barrelWork(by("woodBarrel", box, own), first)).toEqual({ pour: null, fill: null });
    expect(rejection(pourHeld(by("woodBarrel", box, [...own, slot("water", 5)]), first))).toBe("holdVessel");
    const empty = by("woodBarrel", box, own, { hand: "bucket" });
    expect(barrelWork(empty, first)).toEqual({ pour: null, fill: { kind: "water", count: 5 } });
    expect(rejection(pourHeld(empty, first))).toBe("missingItem");
    const full = fillHeld(empty, first).state;
    expect([countItem(full, "water"), full.stores[0]!.items]).toEqual([5, [slot("water", 4)]]);
    expect(barrelWork(full, first)).toEqual({ pour: { kind: "water", count: 5 }, fill: null });
    expect(pourHeld(full, first).state.stores[0]!.items).toEqual(box);
    // Opróżnione naczynie zostaje puste, choć w plecaku jest jeszcze inne z wodą, a drugie takie samo da się napełnić bez odkładania.
    const other = pourHeld(by("woodBarrel", [], [slot("bucket"), slot("bottle"), slot("water", 7)], { hand: "bucket" }), first).state;
    expect([other.stores[0]!.items, barrelWork(other, first).pour]).toEqual([[slot("water", 5)], null]);
    const pair = fillHeld(by("woodBarrel", box, [slot("bucket", 2)], { hand: "bucket" }), first).state;
    expect(barrelWork(pair, first)).toEqual({ pour: { kind: "water", count: 5 }, fill: { kind: "water", count: 4 } });
    // W beczce z paliwem ani w pełnej nie ma miejsca na wodę.
    expect(barrelWork(by("metalBarrel", [slot("fuel", 2)], [slot("bucket"), slot("water", 5)], { hand: "bucket" }), first)).toEqual({ pour: null, fill: null });
  });
  it("mają swoją pojemność", () => {
    const { state } = putAway(by("woodBarrel", [slot("water", 18)], [slot("bucket"), slot("water", 5)], { hand: "bucket" }), first, "water", 5);
    expect([state.stores[0]!.items[0]!.quantity, countItem(state, "water")]).toEqual([20, 3]);
    expect(rejection(putAway(state, first, "water", 1))).toBe("storeFull");
    expect(fullness(containersNearby(state)[0]!)).toEqual([20, 20]);
    expect(rejection(dismantleStore(state, 0))).toBe("storeNotEmpty");
  });
  it("paliwo wlewa się z kanistrów i nalewa z powrotem do pustych", () => {
    const poured = putAway(by("metalBarrel", [], [slot("fuel", 3)]), first, "fuel", 3).state;
    expect([poured.inventory, poured.stores[0]!.items]).toEqual([[slot("canister", 3)], [slot("fuel", 3)]]);
    const back = takeOut(poured, first, "fuel", 2).state;
    expect([countItem(back, "fuel"), countItem(back, "canister"), back.stores[0]!.items]).toEqual([2, 1, [slot("fuel", 1)]]);
    expect(rejection(takeOut(by("metalBarrel", [slot("fuel", 3)]), first, "fuel", 1))).toBe("needsCanister");
  });
  it("wodę nalewa się do naczyń, a pije też bez nich", () => {
    const thirsty = by("woodBarrel", [slot("water", 9)], [], { thirst: 20 });
    expect(rejection(takeOut(thirsty, first, "water", 1))).toBe("holdVessel");
    const drunk = sip(thirsty, first).state;
    expect([drunk.thirst > 20, drunk.stores[0]!.items[0]!.quantity]).toEqual([true, 8]);
    expect(countItem(takeOut(by("woodBarrel", [slot("water", 9)], [slot("bucket")], { hand: "bucket" }), first, "water", 9).state, "water")).toBe(5);
    expect(rejection(sip(by("metalBarrel", [slot("fuel", 2)]), first))).toBe("missingItem");
  });
  it("zapis pamięta pełną beczkę, a przepełnionej ani mieszanej nie przyjmuje", () => {
    const load = (items: InventorySlot[]) => { const store = memoryStore(); store.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state: by("metalBarrel", items) })); return loadGame(store); };
    expect(load([slot("water", stores.metalBarrel.holds!.water!)])?.stores[0]!.items[0]!.quantity).toBe(40);
    for (const bad of [[slot("water", 41)], [slot("water"), slot("fuel")], [slot("stone")], [slot("water", 0)]]) expect(load(bad)).toBeNull();
  });
});

it("beczki, wiadro i kanister da się zrobić", () => {
  const made = (id: "bucket" | "canister" | "woodBarrel" | "metalBarrel", station: "workshop" | "forge", needs: InventorySlot[]) => craft(game({ inventory: [...tools, slot("wrench"), slot("pliers"), ...needs], buildings: [nearby(station)] }), id).state;
  expect(countItem(made("bucket", "workshop", [slot("plank", 3), slot("rope")]), "bucket")).toBe(1);
  expect(countItem(made("canister", "forge", [slot("sheet")]), "canister")).toBe(2);
  expect(made("woodBarrel", "workshop", [slot("plank", 6), slot("rope", 2), slot("resin")]).stores[0]!.kind).toBe("woodBarrel");
  expect(made("metalBarrel", "workshop", [slot("sheet", 3), slot("nails", 4)]).stores[0]!.kind).toBe("metalBarrel");
});

describe("woda zawsze stoi w naczyniu", () => {
  const chest = (items: InventorySlot[]) => ({ kind: "chest" as const, items, zone: 0, x: 1, z: 0, turn: 0 }), ref: ContainerRef = { kind: "store", index: 0 };
  it("ze skrzyni, walizki i beczki wychodzi butelka z wodą, a nie sama woda", () => {
    for (const kind of ["chest", "suitcase", "barrel"] as const) {
      expect(gatherNodes[kind].gives).not.toContain("water");
      const found = seeds(60).map((seed) => gather(game({ seed, rng: seed, inventory: [] }), { id: 1, kind }).state.inventory).filter((list) => list.some(({ id }) => id === "bottle" || id === "water"));
      expect(found.length, kind).toBeGreaterThan(0);
      for (const list of found) expect(list).toEqual(expect.arrayContaining([slot("bottle"), slot("water")]));
    }
  });
  it("do skrzyni nie da się wlać samej wody, a z naczyniem idzie i woda, w obie strony", () => {
    const full = game({ inventory: [slot("bottle"), slot("water", 2)], stores: [chest([])] });
    expect(rejection(putAway(full, ref, "water", 1))).toBe("needsVesselInBox");
    const put = putAway(full, ref, "bottle", 1).state;
    expect([put.inventory, put.stores[0]!.items]).toEqual([[], [slot("bottle"), slot("water", 2)]]);
    expect(rejection(takeOut(put, ref, "water", 1))).toBe("needsVessel");
    const back = takeOut(put, ref, "bottle", 1).state;
    expect([back.inventory, back.stores[0]!.items]).toEqual([[slot("bottle"), slot("water", 2)], []]);
    // Zostaje tyle wody, ile mieści to, co jeszcze jest w plecaku.
    const two = putAway(game({ inventory: [slot("bottle"), slot("coconutCup"), slot("water", 3)], stores: [chest([])] }), ref, "bottle", 1).state;
    expect([two.inventory, two.stores[0]!.items]).toEqual([[slot("coconutCup"), slot("water", 1)], [slot("bottle"), slot("water", 2)]]);
  });
  it("sama woda się wylewa, a butelkę kładzie się i podnosi razem z wodą", () => {
    const full = game({ inventory: [slot("bottle"), slot("water", 2)] });
    const poured = drop(full, "water", undefined, 1).state;
    expect([poured.inventory, poured.dropped]).toEqual([[slot("bottle"), slot("water", 1)], []]);
    let state = drop(full, "bottle").state;
    // Na ziemi leży jedna rzecz: butelka z wodą.
    expect([state.inventory, state.dropped.map(({ itemId, quantity, filled }) => [itemId, quantity, filled])]).toEqual([[], [["bottle", 1, { water: 2 }]]]);
    expect(resaved(state)?.dropped[0]!.filled).toEqual({ water: 2 });
    state = pickUp(state, laidNear(state, 0)).state;
    expect([state.inventory, state.dropped]).toEqual([[slot("bottle"), slot("water", 2)], []]);
  });
  it("puste i pełne naczynia są osobno, a gracz sam wybiera, które odkłada", () => {
    const two = game({ inventory: [slot("bottle", 3), slot("water", 3)] });
    expect(piles(two.inventory).map(({ id, count, wet, inside }) => [id, count, wet, inside])).toEqual([["bottle", 2, true, { water: 3 }], ["bottle", 1, false, {}]]);
    expect(drop(two, "bottle", undefined, 1, true).state.dropped[0]).toMatchObject({ itemId: "bottle", quantity: 1, filled: { water: 2 } });
    expect(drop(two, "bottle", undefined, 1).state.dropped[0]!.filled).toBeUndefined();
    // Dwie położone obok siebie butelki trzymają razem swoją wodę, a podniesione oddają ją całą.
    let state = two;
    for (let i = 0; i < 3; i++) state = drop(state, "bottle", undefined, 1, true).state;
    expect([state.inventory, state.dropped.length]).toEqual([[], 1]);
    expect(pickUp(state, 0).state.inventory).toEqual([slot("bottle", 3), slot("water", 3)]);
    const box = { ...two, stores: [chest([])] };
    expect(putAway(box, ref, "bottle", 1, true).state.stores[0]!.items).toEqual([slot("bottle"), slot("water", 2)]);
    expect(putAway(box, ref, "bottle", 1).state.stores[0]!.items).toEqual([slot("bottle")]);
  });
  it("woda w naczyniu nie zajmuje osobnego miejsca, także gdy naczynie jest w ręce", () => {
    const full = game({ inventory: [slot("bottle"), slot("water", 2)] });
    expect([bagUsed(full), bagUsed({ ...full, hand: "bottle" }), packed({ ...full, hand: "bottle" })]).toEqual([1, 0, []]);
    expect(piles([slot("water", 2)])).toMatchObject([{ id: "water", count: 2, wet: false }]);
  });
});

it("pełny plecak nie przeszkadza nabrać wody do pustych kokosów", () => {
  const loot = (["wood", "stone", "stick", "fiber", "leaf", "scrap", "clay", "shell"] as const).map((id) => ({ id, quantity: 1000 })), state = game({ zone: 1, inventory: [{ id: "coconutCup", quantity: 3 }, ...loot] });
  expect(atSpring(state)).toEqual({ verb: "Nabierz", detail: "Słodka woda do naczyń: 3" });
  const after = drink(state).state, full = piles(after.inventory).find(({ id }) => id === "coconutCup")!;
  expect(countItem(after, "water")).toBe(3);
  expect(pileName(full)).toBe("Kokos: woda");
  expect(atSpring(after).verb).toBe("Pij");
});

it("stary zapis: woda surowa i filtr znikają, a woda się sumuje", () => {
  const store = memoryStore(), state = game({ inventory: [slot("bucket"), slot("water", 2)], stores: [{ kind: "woodBarrel", items: [slot("water", 7)], zone: 0, x: 1, z: 0, turn: 0 }] });
  const old = { ...state, mastered: ["axe", "waterFilter", "boiledWater"], hand: "waterFilter", inventory: [slot("bucket"), slot("water", 2), { id: "rawWater", quantity: 3 }, { id: "waterFilter", quantity: 1, wear: 20 }],
    stores: [{ ...state.stores[0]!, items: [{ id: "rawWater", quantity: 7 }] }], dropped: [{ itemId: "bucket", site: null, x: 1, y: 0, z: 1, quantity: 1, filled: { water: 1, rawWater: 2 } }] };
  store.setItem(SAVE_KEY, JSON.stringify({ version: 70, state: old }));
  const next = loadGame(store)!;
  expect(next.inventory).toEqual([slot("bucket"), slot("water", 5), slot("canvas", 2)]);
  expect([next.stores[0]!.items, next.dropped[0]!.filled, next.mastered, next.hand]).toEqual([[slot("water", 7)], { water: 3 }, ["axe"], null]);
});
