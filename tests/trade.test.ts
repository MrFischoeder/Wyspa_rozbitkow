import { describe, expect, it } from "vitest";
import { captives, CAPTIVES, runaways } from "../src/game/data/captives";
import { items, type ItemId } from "../src/game/data/items";
import { MARKET, wanted, wares } from "../src/game/data/market";
import { TRIBE, VILLAGE_ZONE } from "../src/game/data/tribe";
import { loadGame, SAVE_KEY, saveGame } from "../src/game/save";
import { buy, heldNow, leftOf, priceFor, purseOf, ransom, sell, wealth } from "../src/game/trade";
import { countItem } from "../src/game/turn";
import { game, memoryStore, rejection } from "./helpers";

const bag = (...list: [ItemId, number][]) => list.map(([id, quantity]) => ({ id, quantity }));
const visit = (trust: number, inventory: ReturnType<typeof bag>, changes = {}) => game({ zone: VILLAGE_ZONE, tribe: { trust, met: true, angry: false }, inventory, ...changes });
const cheap = wares.findIndex(({ price }) => price === 4);

describe("handel z osadą", () => {
  it("zaczyna się od odrobiny zaufania i bez broni w ręce", () => {
    expect(rejection(buy(visit(MARKET.from - 1, bag(["gold", 50])), 0))).toBe("noTrust");
    expect(rejection(buy(visit(MARKET.from, bag(["gold", 50], ["spear", 1]), { hand: "spear" }), 0))).toBe("weaponOut");
    expect(rejection(buy({ ...visit(50, bag(["gold", 50])), tribe: { trust: 0, met: true, angry: true } }, 0))).toBe("tribeAngry");
    expect(rejection(buy(visit(50, bag(["gold", 50]), { zone: 0 }), 0))).toBe("notHere");
  });
  it("bierze monety i perły, a resztę oddaje monetami", () => {
    const { id, count } = wares[cheap]!, { state } = buy(visit(MARKET.from, bag(["gold", 1], ["pearl", 2])), cheap);
    // Cena 4: jedna moneta i perła warta 5, więc wracają 2 monety.
    expect([countItem(state, "gold"), countItem(state, "pearl"), countItem(state, id)]).toEqual([2, 1, count]);
    expect(rejection(buy(visit(MARKET.from, bag(["gold", 3])), cheap))).toBe("tooPoor");
  });
  it("jest taniej dla przyjaciela, a towaru starcza na dzień", () => {
    const rich = visit(TRIBE.friend, bag(["gold", 50]));
    expect(priceFor(rich, 10)).toBe(8);
    expect(priceFor(visit(MARKET.from, []), 10)).toBe(10);
    let state = rich;
    for (let i = 0; i < wares[cheap]!.daily; i++) ({ state } = buy(state, cheap));
    expect(leftOf(state, cheap)).toBe(0);
    expect(rejection(buy(state, cheap))).toBe("soldOut");
    expect(leftOf({ ...state, day: state.day + 1 }, cheap)).toBe(wares[cheap]!.daily);
  });
  it("osada kupuje towary, dopóki ma monety", () => {
    let state = visit(MARKET.from, bag(["metal", 6]));
    for (let i = 0; i < MARKET.purse / wanted.metal!; i++) ({ state } = sell(state, "metal"));
    expect([countItem(state, "gold"), purseOf(state)]).toEqual([MARKET.purse, 0]);
    expect(rejection(sell(state, "metal"))).toBe("emptyPurse");
    expect(rejection(sell(state, "stone"))).toBe("notHere");
  });
  it("na kupowaniu i odsprzedawaniu nie da się zarobić", () => {
    for (const { id, count, price } of wares) expect((wanted[id] ?? 0) * count, items[id].name).toBeLessThan((price * MARKET.friend) / 100);
  });
});

describe("wykup jeńców", () => {
  it("wymaga przyjaźni i okupu, a wykupiony jest wolny", () => {
    const [first] = heldNow({ day: 1, freed: [] }), price = captives[first!]!.price;
    expect(rejection(ransom(visit(TRIBE.friend - 1, bag(["gold", 50])), first!))).toBe("notFriend");
    expect(rejection(ransom(visit(TRIBE.friend, bag(["gold", price - 1])), first!))).toBe("tooPoor");
    const { state, events } = ransom(visit(TRIBE.friend, bag(["pearl", 20])), first!);
    expect(state.freed).toEqual([first]);
    expect(wealth(state)).toBe(20 * MARKET.pearl - price);
    expect(events).toContainEqual({ type: "captiveFreed", who: first });
    expect(heldNow(state)).not.toContain(first);
    expect(rejection(ransom(state, first!))).toBe("notHere");
  });
  it("następni pojawiają się z czasem", () => {
    expect(heldNow({ day: 1, freed: [] })).toHaveLength(CAPTIVES.first);
    expect(heldNow({ day: 1 + CAPTIVES.every, freed: [0] })).toHaveLength(CAPTIVES.first);
    expect(heldNow({ day: 200, freed: [] })).toHaveLength(captives.length - runaways.length);
  });
  it("zostaje w zapisie", () => {
    const store = memoryStore(), state = buy(visit(50, bag(["gold", 50]), { freed: [1] }), 0).state;
    saveGame(store, state);
    expect(loadGame(store)).toMatchObject({ freed: [1], tribe: state.tribe });
    const { freed: _, ...old } = state;
    store.setItem(SAVE_KEY, JSON.stringify({ version: 46, state: old }));
    expect(loadGame(store)?.freed).toEqual([]);
    store.setItem(SAVE_KEY, JSON.stringify({ version: 47, state: { ...state, freed: [9] } }));
    expect(loadGame(store)).toBeNull();
  });
});
