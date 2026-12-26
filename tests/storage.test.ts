import { describe, expect, it } from "vitest";
import { nextCastaway } from "../src/game/castaway";
import { loadGame, saveGame } from "../src/game/save";
import { consume, craft, drop, gather, wait } from "../src/game/actions";
import { SLOTS } from "../src/game/data/balance";
import { gatherNodes, type NodeKind } from "../src/game/data/nodes";
import { items, type ItemId } from "../src/game/data/items";
import { RAFT_CHEST, stores, type StoreKind } from "../src/game/data/stores";
import { canLift } from "../src/game/hauling";
import { buildHouse, changePlan, demolishHouse, nextPieces } from "../src/game/house";
import { cellCenter, piecesOf, templates } from "../src/game/plan";
import { cargoSlots, deckAt, toggleTop } from "../src/game/raftPlan";
import { buildRaft, changeRaft, dismantleRaft, hitRock, repairBoat } from "../src/game/sailing";
import type { GameState, InventorySlot, Raft, Store } from "../src/game/state";
import { dismantleStore, moveBetween, putAway, putMaterials, takeOut } from "../src/game/storage";
import { bagRoom, bagSlots, bagUsed, containersNearby, countItem, countOwned, roomIn, slotsUsed, type ContainerRef } from "../src/game/turn";
import { eventsOf, game, nearby, raftOf, rejection, sleep, tools } from "./helpers";

const box = (contents: InventorySlot[] = [], changes: Partial<Store> = {}): Store => ({ kind: "chest", items: contents, zone: 0, x: 2, z: 0, turn: 0, ...changes });
const slot = (id: ItemId, quantity: number): InventorySlot => ({ id, quantity });
const first: ContainerRef = { kind: "store", index: 0 };
/** Różne rzeczy, po jednej na miejsce. */
const kinds = (count: number) => (Object.keys(items) as ItemId[]).filter((id) => !items[id].carry && id !== "wood" && id !== "stick" && id !== "engine").slice(0, count).map((id) => slot(id, 1));
const withChest = (hold: InventorySlot[] = [], changes: Partial<Raft> = {}): Raft => {
  const small = raftOf("small"), plan = toggleTop(small.plan, deckAt(1, 4), "chest");
  return { ...small, plan, built: [...small.built, `chest:${deckAt(1, 4)}`], cargo: hold, x: 3, ...changes };
};

describe("miejsce w ekwipunku", () => {
  it("duży stos zajmuje kilka miejsc", () => {
    expect(slotsUsed([slot("wood", 10), slot("axe", 1)])).toBe(2);
    expect(slotsUsed([slot("wood", 11)])).toBe(2);
    expect(roomIn([slot("wood", 11)], 3, "wood")).toBe(19);
    expect(roomIn([slot("wood", 11)], 2, "wood")).toBe(9);
    expect(roomIn([slot("wood", 11)], 2, "stone")).toBe(0);
  });
  it("gdy jest pełno, rzecz zostaje na mapie i nic nie kosztuje", () => {
    const full = game({ inventory: [...kinds(SLOTS.pockets - 1), slot("stick", 20)] }), tried = gather(full, { id: 1, kind: "driftwood" });
    expect(rejection(tried)).toBe("inventoryFull");
    expect(tried.state).toBe(full);
    // Niepełny stos przyjmie jeszcze trochę.
    expect(rejection(gather(game({ inventory: [...kinds(SLOTS.pockets - 1), slot("stick", 3)] }), { id: 1, kind: "driftwood" }))).toBeUndefined();
  });
  it("kto ma za dużo po starym zapisie, nie traci nic, ale może tylko ubywać", () => {
    const heavy = game({ inventory: [slot("wood", 205), slot("coconut", 3)] });
    expect([bagRoom(heavy, "wood"), bagRoom(heavy, "coconut"), bagRoom(heavy, "stone")]).toEqual([5, 5, 0]);
    expect(countItem(consume(heavy, "coconut").state, "coconut")).toBe(2);
  });
  it("plecak daje miejsca, sam ich nie zajmuje i mieści się nawet do pełnych kieszeni", () => {
    const state = game({ inventory: [...kinds(SLOTS.pockets - 3).filter(({ id }) => id !== "leaf" && id !== "rope" && id !== "knife"), slot("knife", 1), slot("leaf", 30), slot("rope", 13)] });
    const made = craft(state, "backpack").state;
    expect(countItem(made, "backpack")).toBe(1);
    expect(bagSlots(made)).toBe(SLOTS.pockets + items.backpack.carry!);
    expect(bagUsed(made)).toBe(slotsUsed(made.inventory) - 1);
  });
  it("nie da się oddać plecaka, dopóki jest w nim coś, co nie zmieści się w kieszeniach", () => {
    const loaded = game({ inventory: [...kinds(SLOTS.pockets + 1), slot("backpack", 1)], stores: [box()] }), light = game({ inventory: [...kinds(SLOTS.pockets), slot("backpack", 1)], stores: [box()] });
    for (const act of [(s: GameState) => drop(s, "backpack"), (s: GameState) => putAway(s, first, "backpack", 1)]) {
      expect(rejection(act(loaded))).toBe("backpackInUse");
      expect(rejection(act(light))).toBeUndefined();
    }
  });
});

describe("kosz i skrzynia", () => {
  it("powstają z materiałów i stoją we wskazanym miejscu", () => {
    for (const kind of ["basket", "chest"] as const satisfies readonly StoreKind[]) {
      const made = craft(game({ inventory: [...tools, slot("plank", 20), slot("leaf", 20), slot("rope", 2), slot("twine", 2)] }), kind, { x: 1, z: 2, turn: 0.5, level: 1 });
      expect(made.state.stores).toEqual([{ kind, items: [], zone: 0, x: 1, z: 2, turn: 0.5, level: 1 }]);
      expect(eventsOf(made, "storeBuilt")).toEqual([{ type: "storeBuilt", kind }]);
    }
    expect(rejection(craft(game({ site: 0, light: 9, inventory: [...tools, slot("plank", 20), slot("rope", 2)] }), "chest"))).toBe("insideSite");
    expect(rejection(craft(game({ sailing: 0, boats: [raftOf()], inventory: [...tools, slot("plank", 20), slot("rope", 2)] }), "chest"))).toBe("atSea");
    // Dwie skrzynie obok siebie to nic złego.
    expect(rejection(craft(game({ stores: [box()], inventory: [...tools, slot("plank", 20), slot("rope", 2)] }), "chest"))).toBeUndefined();
  });
  it("przekłada tyle, ile się zmieści, i niczego nie gubi", () => {
    const state = game({ inventory: [slot("wood", 60)], stores: [box([slot("stone", 135)])] });
    const put = putAway(state, first, "wood", 60).state;
    expect([countItem(put, "wood"), put.stores[0]!.items]).toEqual([40, [slot("stone", 135), slot("wood", 20)]]);
    expect(rejection(putAway(put, first, "wood", 1))).toBe("storeFull");
    const back = takeOut(put, first, "wood", 15);
    expect([countItem(back.state, "wood"), back.state.stores[0]!.items[1]]).toEqual([55, slot("wood", 5)]);
    expect(eventsOf(back, "itemsMoved")).toEqual([{ type: "itemsMoved", into: "bag", moved: [slot("wood", 15)] }]);
    expect(rejection(takeOut(game({ inventory: [...kinds(SLOTS.pockets)], stores: [box([slot("wood", 1)])] }), first, "wood", 1))).toBe("inventoryFull");
    expect(rejection(takeOut(state, first, "axe", 1))).toBe("missingItem");
  });
  it("narzędzia w skrzyni leżą osobno", () => {
    const state = game({ inventory: [slot("axe", 1), slot("axe", 1)], stores: [box()] });
    const put = putAway(putAway(state, first, "axe", 1).state, first, "axe", 1).state;
    expect([put.inventory, put.stores[0]!.items]).toEqual([[], [slot("axe", 1), slot("axe", 1)]]);
  });
  it("chowa naraz materiały, a jedzenie i narzędzia zostawia", () => {
    const put = putMaterials(game({ inventory: [slot("wood", 5), slot("coconut", 2), slot("rope", 1), slot("axe", 1)], stores: [box()] }), first).state;
    expect([put.inventory, put.stores[0]!.items]).toEqual([[slot("coconut", 2), slot("axe", 1)], [slot("wood", 5), slot("rope", 1)]]);
    expect(rejection(putMaterials(put, first))).toBe("missingItem");
  });
  it("działa tylko z bliska", () => {
    const far = game({ inventory: [slot("wood", 5)], stores: [box([slot("stone", 3)], { x: 90 })] });
    expect(containersNearby(far)).toEqual([]);
    expect([putAway(far, first, "wood", 1), takeOut(far, first, "stone", 1), putMaterials(far, first), dismantleStore(far, 0)].map(rejection)).toEqual(Array(4).fill("farFromStore"));
  });
  it("rozebrać można tylko pusty pojemnik, a połowa materiałów wraca", () => {
    expect(rejection(dismantleStore(game({ stores: [box([slot("wood", 1)])] }), 0))).toBe("storeNotEmpty");
    const taken = dismantleStore(game({ inventory: [], stores: [box()] }), 0).state;
    expect([taken.stores, taken.inventory]).toEqual([[], [slot("plank", 2), slot("rope", 1)]]);
  });
  it("świeże jedzenie psuje się także w pojemniku", () => {
    const night = sleep(game({ minute: 1300, buildings: [nearby("shelter"), nearby("campfire")], stores: [box([{ ...slot("fish", 3), old: 3 }, slot("cookedFish", 2)], { x: 200 })] }));
    expect(night.state.stores[0]!.items).toEqual([slot("cookedFish", 2)]);
    expect(eventsOf(night, "foodSpoiled")).toContainEqual({ type: "foodSpoiled", itemId: "fish", quantity: 3, stored: true });
  });
});

describe("materiały ze skrzyni obok", () => {
  it("wytwarzanie zużywa najpierw to, co gracz ma przy sobie", () => {
    const state = game({ inventory: [slot("stick", 2), slot("stone", 1), slot("twine", 1)], stores: [box([slot("stick", 5), slot("stone", 5)])] });
    expect(countOwned(state, "stick")).toBe(7);
    const { inventory, stores: [chest] } = craft(state, "knife").state;
    expect([inventory, chest!.items]).toEqual([[slot("stick", 1), slot("knife", 1)], [slot("stick", 5), slot("stone", 4)]]);
    expect(rejection(craft({ ...state, position: { x: 90, z: 0 } }, "knife"))).toBe("missingMaterials");
  });
  it("dom, tratwa i naprawa też z nich korzystają", () => {
    const { plan } = templates[0]!, chest = [box([slot("wood", 60), slot("plank", 60), slot("rope", 9), tools[2]!])];
    const house = { place: { zone: 0, x: 0, z: 0, turn: 0 }, plan, built: [] }, { x, z } = cellCenter(plan.rooms[0][0]!);
    const home = game({ inventory: [], houses: [house], stores: [box([slot("plank", 60), tools[2]!], { x, z })], position: { x, z } });
    expect(nextPieces(home, house).length).toBeGreaterThan(0);
    expect(countOwned(buildHouse(home, 0).state, "plank")).toBeLessThan(60);
    const raft = game({ inventory: [], stores: chest, boats: [raftOf("small", { built: [], hull: 0 })] });
    expect(countOwned(buildRaft(raft).state, "wood")).toBe(60 - 8);
    expect(repairBoat(game({ inventory: [], stores: chest, boats: [raftOf("small", { hull: 20 })] })).state.boats[0]!.hull).toBe(35);
  });
  it("czego gracz nie uniesie po rozbiórce, trafia do skrzyni", () => {
    const state = game({ inventory: kinds(SLOTS.pockets), stores: [box()], boats: [raftOf("big")] }), apart = dismantleRaft(state);
    expect(rejection(apart)).toBeUndefined();
    expect(apart.state.stores[0]!.items).toContainEqual(slot("engine", 1));
  });
});

describe("skrzynia w domu", () => {
  it("spada na dół, gdy zniknie podłoga piętra, a cudzej nie rusza", () => {
    const { plan } = templates[2]!, place = { zone: 0, x: 0, z: 0, turn: 0 }, up = cellCenter(plan.rooms[1][0]!), other = { zone: 0, x: 60, z: 0, turn: 0 };
    const state = game({ houses: [{ place, plan, built: piecesOf(plan).map(({ id }) => id) }, { place: other, plan, built: piecesOf(plan).map(({ id }) => id) }], stores: [box([], { ...up, level: 1 }), box([], { x: 60 + up.x, z: up.z, level: 1 })], position: up });
    expect(demolishHouse(state, 0).state.stores.map(({ level }) => level)).toEqual([undefined, 1]);
    expect(changePlan(state, 0, templates[0]!.plan).state.stores.map(({ level }) => level)).toEqual([undefined, 1]);
    expect(changePlan(state, 0, plan).state.stores.map(({ level }) => level)).toEqual([1, 1]);
  });
});

describe("skrzynia na tratwie", () => {
  it("działa na brzegu i na morzu, ale nie pod wodą ani z daleka", () => {
    const state = game({ inventory: [slot("wood", 5)], boats: [withChest()] }), hold: ContainerRef = { kind: "raft", index: 0 };
    expect(cargoSlots(withChest())).toBe(RAFT_CHEST);
    expect(containersNearby(state)).toMatchObject([{ ref: hold, slots: RAFT_CHEST }]);
    for (const one of [state, { ...state, sailing: 0 }]) expect(putAway(one, hold, "wood", 5).state.boats[0]!.cargo).toEqual([slot("wood", 5)]);
    expect(containersNearby({ ...state, position: { x: 90, z: 0 } })).toEqual([]);
    expect(containersNearby({ ...state, swimming: true, dive: { wreck: 0, y: -3, breath: 9 } })).toEqual([]);
    expect(containersNearby(game({ boats: [raftOf()] }))).toEqual([]);
    // Na morzu skrzynie z lądu są poza zasięgiem.
    expect(containersNearby({ ...state, sailing: 0, stores: [box()] })).toHaveLength(1);
  });
  it("pełnej nie da się rozebrać ani usunąć z planu, a z tratwą tonie ładunek", () => {
    const state = game({ inventory: [], boats: [withChest([slot("gold", 9)])] });
    expect(rejection(dismantleRaft(state))).toBe("storeNotEmpty");
    expect(rejection(changeRaft(state, raftOf("small").plan))).toBe("storeNotEmpty");
    expect(rejection(changeRaft({ ...state, boats: [withChest()] }, raftOf("small").plan))).toBeUndefined();
    const sunk = hitRock({ ...state, sailing: 0, boats: [withChest([slot("gold", 9)], { hull: 1 })] }, 9, 0).state;
    expect([sunk.boats, countItem(sunk, "gold")]).toEqual([[], 0]);
  });
  it("pojemności się zgadzają", () => {
    expect(stores.basket.slots).toBeLessThan(stores.chest.slots);
  });
});

describe("z pojemnika do pojemnika", () => {
  const second: ContainerRef = { kind: "store", index: 1 };
  it("przenosi wybraną liczbę, a narzędzia zachowują zużycie", () => {
    const state = game({ stores: [box([slot("wood", 9), { id: "axe", quantity: 1, wear: 40 }]), box([], { kind: "basket", x: 1 })] });
    const some = moveBetween(state, first, second, "wood", 4).state;
    expect(some.stores.map((one) => one.items)).toEqual([[slot("wood", 5), { id: "axe", quantity: 1, wear: 40 }], [slot("wood", 4)]]);
    expect(moveBetween(some, first, second, "axe", 1).state.stores[1]!.items).toContainEqual({ id: "axe", quantity: 1, wear: 40 });
    expect(some.inventory).toEqual(state.inventory);
  });
  it("przenosi tyle, ile się zmieści, a z daleka i do beczki wcale", () => {
    const full = game({ stores: [box([slot("wood", 60)]), box(kinds(5), { kind: "basket", x: 1 })] });
    expect(moveBetween(full, first, second, "wood", 60).state.stores[1]!.items.at(-1)).toEqual(slot("wood", 10));
    expect(rejection(moveBetween(game({ stores: [box([slot("wood", 1)]), box(kinds(6), { kind: "basket", x: 1 })] }), first, second, "wood", 1))).toBe("storeFull");
    expect(rejection(moveBetween(game({ stores: [box([slot("wood", 1)]), box([], { x: 500 })] }), first, second, "wood", 1))).toBe("farFromStore");
    expect(rejection(moveBetween(game({ stores: [box([slot("fuel", 1)]), box([], { kind: "metalBarrel", x: 1 })] }), first, second, "fuel", 1))).toBe("wrongLiquid");
  });
});
it("pojemniki z rzeczami nigdy nie znikają: ani po wielu dniach, ani po zapisie, ani po śmierci", () => {
  const stand = [box([slot("wood", 9), slot("stone", 4)]), box([slot("twine", 3)], { kind: "basket", x: 80, z: 40 }), box([], { kind: "strongChest", x: -60, z: 10 })];
  let state = game({ stores: stand, volcano: undefined, raid: undefined });
  for (let i = 0; i < 160; i++) state = wait({ ...state, health: 100, hunger: 100, thirst: 100, stamina: 100 }, 360).state;
  expect(state.day).toBeGreaterThan(30);
  const kept = new Map<string, string>(), store = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) };
  saveGame(store, { ...state, status: "playing" });
  expect(loadGame(store)!.stores).toEqual(stand);
  expect(nextCastaway(state, { zone: 0, x: 0, z: 0, turn: 0 }).stores.slice(0, 3)).toEqual(stand);
});

describe("znalezione skrzynie", () => {
  const at = { x: 1, z: 1, turn: 0.5 };
  it("po otwarciu zostają pojemnikiem, który można zapełnić i wziąć w ręce", () => {
    for (const kind of (Object.keys(gatherNodes) as NodeKind[]).filter((one) => gatherNodes[one].box)) {
      const { state } = gather(game(), { id: 5, kind, at }), [left] = state.stores;
      expect([left!.kind, left!.x, left!.z, state.gathered[0]], kind).toEqual([gatherNodes[kind].box, 1, 1, [5]]);
      expect(stores[left!.kind].slots, kind).toBeGreaterThanOrEqual(4);
      expect(canLift(left!.kind), kind).toBe(true);
      // Łup czeka w środku, a plecak się nie zmienia.
      expect(left!.items.length, kind).toBeGreaterThan(0);
      expect(left!.items.length, kind).toBeLessThanOrEqual(stores[left!.kind].slots);
      expect(state.inventory, kind).toEqual(game().inventory);
      expect(putAway(game({ ...state, inventory: [slot("stick", 3)] }), first, "stick", 3).state.stores[0]!.items).toEqual([...left!.items, slot("stick", 3)]);
    }
  });
  it("także przy pełnym plecaku skrzynia się otwiera, a pusta stara skrzynia rozbiera się na deski", () => {
    const full = game({ inventory: kinds(9) }), opened = gather({ ...full, inventory: [...full.inventory, slot("engine", 1)] }, { id: 5, kind: "toolbox", at });
    expect(opened.state.stores[0]!.items.length).toBeGreaterThan(0);
    expect(eventsOf(opened, "boxOpened")).toHaveLength(1);
    const broken = dismantleStore(game({ inventory: [], stores: [box([], { kind: "oldChest" })] }), 0).state;
    expect([broken.stores.length, countItem(broken, "plank")]).toEqual([0, 2]);
  });
  it("w podziemiach łup trafia do plecaka jak dawniej", () => {
    expect(gather(game({ site: 1, offhand: "torch", light: 60, inventory: [slot("torch", 1)] }), { id: 5, kind: "crate", at }).state.stores).toEqual([]);
  });
});
