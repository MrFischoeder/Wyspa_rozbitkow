import { nextCastaway } from "../src/game/castaway";
import { stores, type StoreKind } from "../src/game/data/stores";
import { canLift } from "../src/game/hauling";
import { putOnPack, takeOffPack } from "../src/game/packs";
import { dismantleStore } from "../src/game/storage";
import { describe, expect, it } from "vitest";
import { craft, drop, gather } from "../src/game/actions";
import { SLOTS } from "../src/game/data/balance";
import { items, type ItemId } from "../src/game/data/items";
import { newGame } from "../src/game/state";
import { stowed } from "../src/game/bins";
import { bagRoom, bagSlots, bagUsed, countItem, wornPack } from "../src/game/turn";
import { game, rejection } from "./helpers";
import { worldOf } from "./world";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity }), axes = (count: number) => Array.from({ length: count }, () => slot("axe"));
const packs = (Object.keys(items) as ItemId[]).filter((id) => items[id].carry && id !== "diveBag");

describe("plecaki", () => {
  it("każda nowa postać ma największy plecak, a każdy kolejny mieści więcej", () => {
    expect([wornPack(newGame(1)), bagSlots(newGame(1))]).toEqual(["hidePack", SLOTS.pockets + 14]);
    expect(Math.max(...packs.map((id) => items[id].carry!))).toBe(items.hidePack.carry);
    expect(wornPack(nextCastaway(newGame(1), { zone: 0, x: 0, z: 0, turn: 0 }))).toBe("hidePack");
    const sizes = packs.map((id) => bagSlots(game({ inventory: [slot(id)] })) - SLOTS.pockets);
    expect(sizes).toEqual([4, 6, 8, 10, 14]);
    for (const id of packs) expect([wornPack(game({ inventory: [slot(id)] })), bagUsed(game({ inventory: [slot(id)] }))]).toEqual([id, 0]);
  });
  it("liczy się tylko największy plecak, a mniejszy zajmuje miejsce jak zwykła rzecz", () => {
    const state = game({ inventory: [slot("sack"), slot("hidePack"), slot("palmBasket")] });
    expect([wornPack(state), bagSlots(state), bagUsed(state)]).toEqual(["hidePack", SLOTS.pockets + 14, 2]);
  });
  it("większy plecak da się wziąć przy pełnych rękach, a mniejszego już nie", () => {
    const full = game({ inventory: [slot("palmBasket"), ...axes(SLOTS.pockets + 6)] });
    expect([bagRoom(full, "axe"), bagRoom(full, "sack"), bagRoom(full, "hidePack")]).toEqual([0, 0, 1]);
    expect(bagRoom(game({ inventory: axes(SLOTS.pockets) }), "sack")).toBe(1);
  });
  it("noszony plecak można odłożyć, gdy rzeczy zmieszczą się w mniejszym", () => {
    const over = game({ inventory: [slot("sack"), slot("hidePack"), ...axes(SLOTS.pockets + 5)] }), fits = game({ inventory: [slot("sack"), slot("hidePack"), ...axes(SLOTS.pockets + 4)] });
    expect(rejection(drop(over, "hidePack"))).toBe("backpackInUse");
    expect(wornPack(drop(fits, "hidePack").state)).toBe("sack");
  });
  it("worek powiększa się skórą, a duży plecak szyje się ze skór", () => {
    const tools = [slot("knife"), slot("needle")], big = craft(game({ inventory: [...tools, slot("sack"), slot("hide"), slot("thread", 2)] }), "bigSack").state;
    expect([countItem(big, "sack"), wornPack(big)]).toEqual([0, "bigSack"]);
    expect(wornPack(craft(game({ inventory: [...tools, slot("hide", 4), slot("thread", 4), slot("rope")] }), "hidePack").state)).toBe("hidePack");
    expect(wornPack(craft(game({ inventory: [slot("leaf", 6), slot("twine", 2)] }), "palmBasket").state)).toBe("palmBasket");
  });
  it.each([1, 7, 42])("obok rozbitego statku leży jeden worek, do którego da się dojść: świat %i", (seed) => {
    const { land, itemsOf, walkerOn } = worldOf(seed), zone = land.fields.findIndex(({ wreck }) => wreck !== null), items = itemsOf(zone), sacks = items.filter(({ kind }) => kind === "oldSack"), ship = items.find(({ kind }) => kind === "wreck")!;
    expect(sacks).toHaveLength(1);
    expect(Math.hypot(sacks[0]!.x - ship.x, sacks[0]!.z - ship.z)).toBeLessThan(11);
    expect(walkerOn(zone).nearest({ x: sacks[0]!.x, z: sacks[0]!.z })?.kind).toBe("oldSack");
    for (let other = 0; other < land.fields.length; other++) if (other !== zone) expect(itemsOf(other).some(({ kind }) => kind === "oldSack")).toBe(false);
    expect(wornPack(gather(game({ inventory: [] }), { id: sacks[0]!.id, kind: "oldSack" }).state)).toBe("sack");
  });
});

describe("zdejmowanie i zamiana plecaków", () => {
  const spot = { x: 2, z: 0, turn: 0 }, full = () => game({ inventory: [slot("hidePack"), slot("compass"), slot("stone", 5), { id: "knife", quantity: 1, wear: 30 }, slot("fiber", 3)], hand: null });
  it("zdjęty plecak leży na ziemi razem z rzeczami, a kompas zostaje w kieszeni", () => {
    const off = takeOffPack(full(), spot).state, [laid] = off.stores;
    expect(laid).toMatchObject({ kind: "hidePack", x: 2 });
    expect(laid!.items.map(({ id }) => id).sort()).toEqual(["fiber", "knife", "stone"]);
    expect(laid!.items.find(({ id }) => id === "knife")!.wear).toBe(30);
    expect(off.inventory).toEqual([slot("compass")]);
    expect([wornPack(off), bagSlots(off)]).toEqual([null, SLOTS.pockets]);
    // Założony oddaje wszystko.
    const on = putOnPack(off, 0).state;
    expect(on.stores).toEqual([]);
    expect([countItem(on, "stone"), countItem(on, "knife"), wornPack(on)]).toEqual([5, 1, "hidePack"]);
  });
  it("zamiana zostawia dotychczasowy plecak na miejscu drugiego, też z zawartością", () => {
    const state = { ...full(), stores: [{ kind: "backpack" as const, zone: 0, ...spot, items: [slot("mango", 2)] }] }, done = putOnPack(state, 0).state;
    expect(wornPack(done)).toBe("backpack");
    expect(countItem(done, "mango")).toBe(2);
    expect(done.stores).toHaveLength(1);
    expect(done.stores[0]).toMatchObject({ kind: "hidePack", x: 2 });
    expect(done.stores[0]!.items).toHaveLength(3);
  });
  it("rzecz z ręki i osobne okienka nie giną, a woda idzie ze swoim naczyniem", () => {
    const state = game({ hand: "knife", inventory: [slot("hidePack"), slot("knife"), { id: "stone", quantity: 1, apart: 1 }, slot("stone", 2), slot("bottle"), slot("water")] }), off = takeOffPack(state, spot).state;
    expect(off.hand).toBe("knife");
    expect(off.inventory.map(({ id }) => id).sort()).toEqual(["bottle", "knife", "water"]);
    expect(off.stores[0]!.items).toEqual([{ id: "stone", quantity: 1, apart: 1 }, slot("stone", 2)]);
    const crowded = takeOffPack(game({ inventory: [slot("hidePack"), ...Array.from({ length: SLOTS.pockets + 10 }, () => slot("axe")), slot("bottle"), slot("water")] }), spot).state;
    expect(bagUsed(crowded)).toBeLessThanOrEqual(bagSlots(crowded));
    expect(crowded.stores[0]!.items).toHaveLength(14);
    expect(countItem(crowded, "bottle") + crowded.stores[0]!.items.filter(({ id }) => id === "bottle").length).toBe(1);
  });
  it("pełny plecak niesie się w rękach, nie rozbiera się go i nie zdejmuje na morzu ani w jaskini", () => {
    expect(packs.every((id) => canLift(id as StoreKind) && stores[id as StoreKind].slots === items[id].carry)).toBe(true);
    const laid = game({ hand: "hammer", inventory: [slot("hammer")], stores: [{ kind: "sack", zone: 0, x: 0.5, z: 0, turn: 0, items: [] }] });
    expect(rejection(dismantleStore(laid, 0))).toBe("farFromStore");
    expect(rejection(takeOffPack(game({ ...full(), site: 0 }), spot))).toBe("insideSite");
    expect(rejection(takeOffPack(game({ inventory: [] }), spot))).toBe("missingItem");
    expect(rejection(putOnPack(game({ stores: [{ kind: "chest", zone: 0, ...spot, items: [] }] }), 0))).toBe("farFromStore");
  });
  it("mniejszy plecak nie pomieści reszty rzeczy, więc zamiana się nie uda, a nic nie zginie", () => {
    const state = game({ inventory: [slot("palmBasket"), ...axes(SLOTS.pockets + 6)], stores: [{ kind: "sack", zone: 0, ...spot, items: axes(4) }] });
    const done = putOnPack(state, 0);
    // Rzeczy z kosza zostają w koszu, a w worku i w kieszeniach jest dość miejsca.
    expect(countItem(done.state, "axe") + done.state.stores.reduce((sum, one) => sum + one.items.length, 0)).toBe(SLOTS.pockets + 10);
    expect(bagUsed(done.state)).toBeLessThanOrEqual(bagSlots(done.state));
  });
});

it("plecaka na plecach nie ma wśród rzeczy w środku, a drugi, schowany, jest", () => {
  const one = game({ inventory: [slot("hidePack"), slot("stick", 3)] }), two = game({ inventory: [slot("hidePack"), slot("sack"), slot("stick", 3)] });
  expect(stowed(one).map(({ id }) => id)).toEqual(["stick"]);
  expect(stowed(two).map(({ id }) => id)).toEqual(["sack", "stick"]);
});
