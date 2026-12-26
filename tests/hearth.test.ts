import { describe, expect, it } from "vitest";
import { craft } from "../src/game/actions";
import { HEARTH } from "../src/game/data/balance";
import { feedHearth, lightHearth } from "../src/game/fire";
import { burnsFor, fuelIn, mostLogs, pileIn } from "../src/game/hearth";
import { assign } from "../src/game/hiring";
import { loadGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import type { Building, GameState } from "../src/game/state";
import type { ItemId } from "../src/game/data/items";
import { passTime } from "../src/game/turn";
import { countIn, type TurnResult } from "../src/game/effects";
import { eventsOf, game, memoryStore, nearby, rejection } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });

const lit = (id: Building["id"], more: Partial<Building> = {}): Building => ({ ...nearby(id), id, ...more }) as Building;
const wait = (state: GameState, minutes: number): TurnResult => { const turn: TurnResult = { state: structuredClone(state), events: [] }; passTime(turn, minutes); return turn; };

describe("ognisko, do którego się dokłada", () => {
  it("wypala się, dogasa i gaśnie, a kamienie trzymają żar", () => {
    const start = game({ buildings: [lit("campfire", { fuel: 120 })] }), low = wait(start, 70), out = wait(low.state, 60);
    expect(eventsOf(low, "fireLow")).toMatchObject([{ near: true }]);
    expect(fuelIn(low.state.buildings[0]!)).toBeCloseTo(50);
    expect(eventsOf(out, "fireOut")).toMatchObject([{ near: true }]);
    expect(out.state.buildings[0]).toMatchObject({ cold: true, fuel: 0 });
    expect(burnsFor(lit("fireRing", { fuel: 120 }))).toBeCloseTo(200);
    // Zimne ognisko nie traci drewna.
    expect(wait(game({ buildings: [lit("campfire", { cold: true, fuel: 120 })] }), 300).state.buildings[0]!.fuel).toBe(120);
  });
  it("przyjmuje drewno, dopóki się mieści, a wypalone trzeba rozpalić na nowo", () => {
    const empty = game({ inventory: [slot("stick", 12), slot("wood", 2), slot("shavings"), slot("matches")], buildings: [lit("campfire", { cold: true, fuel: 0 })] });
    expect(rejection(lightHearth(empty, 0))).toBe("needsFuel");
    const fed = feedHearth(empty, 0, "stick").state, burning = lightHearth(fed, 0).state;
    expect([fuelIn(fed.buildings[0]!), burning.buildings[0]!.cold]).toEqual([HEARTH.logs.stick, undefined]);
    const big = feedHearth(burning, 0, "wood").state;
    expect(rejection(feedHearth(big, 0, "wood"))).toBe("fireFull");
    expect(rejection(feedHearth({ ...big, position: { x: 60, z: 0 } }, 0, "stick"))).toBe("notHere");
  });
  it("pamięta, co w nim leży, i przyjmuje kilka kawałków naraz", () => {
    const start = game({ inventory: [slot("stick", 20), slot("charcoal", 2)], buildings: [lit("campfire", { fuel: 0, cold: true })] });
    const three = feedHearth(start, 0, "stick", 3).state, mixed = feedHearth(three, 0, "charcoal", 2).state, one = mixed.buildings[0]!;
    expect([pileIn(three.buildings[0]!), countIn(three.inventory, "stick")]).toEqual([{ stick: 3 }, 17]);
    expect(pileIn(one)).toEqual({ stick: 3, charcoal: 2 });
    expect(fuelIn(one)).toBe(3 * HEARTH.logs.stick + 2 * HEARTH.logs.charcoal);
    for (const count of [0, -1, 1.5, 500]) expect(rejection(feedHearth(mixed, 0, "stick", count))).toBe("fireFull");
    expect(rejection(feedHearth(mixed, 0, "wood", 1))).toBe(mostLogs(one, "wood") ? "missingMaterials" : "fireFull");
    // Drobne patyki spalają się pierwsze, a ognisko ze starego zapisu liczy się w patykach.
    expect(pileIn({ ...one, fuel: 2 * HEARTH.logs.charcoal })).toEqual({ charcoal: 2 });
    expect(pileIn(lit("campfire", { fuel: 2.5 * HEARTH.logs.stick }))).toEqual({ stick: 3 });
  });
  it("kamienie i ruszt dokłada się do stojącego ogniska i ogień pali się dalej", () => {
    const bag = [slot("stone", 6), slot("stick", 5), slot("rawSkewer")], bare = game({ inventory: bag, buildings: [lit("campfire", { fuel: 300 })] });
    expect(rejection(craft(game({ inventory: bag }), "fireRing"))).toBe("needsCampfire");
    expect(rejection(craft(bare, "spit"))).toBe("needsRing");
    const ring = craft(bare, "fireRing").state;
    expect(ring.buildings).toEqual([{ ...bare.buildings[0], id: "fireRing" }]);
    expect(rejection(craft(ring, "skewers"))).toBe("needsSpit");
    const spit = craft(ring, "spit").state;
    expect(craft(spit, "skewers").state.inventory).toContainEqual({ id: "skewers", quantity: 2 });
  });
  it("dawne ognisko z zapisu ma już kamienie i ruszt", () => {
    const store = memoryStore(), old = game({ buildings: [lit("campfire")] });
    store.setItem(SAVE_KEY, JSON.stringify({ version: 58, state: old }));
    expect(loadGame(store)!.buildings[0]!.id).toBe("spit");
    for (const [fuel, good] of [[300, true], [-1, false], [9999, false]] as const) {
      store.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state: { ...old, buildings: [lit("campfire", { fuel })] } }));
      expect(loadGame(store) !== null).toBe(good);
    }
  });
});

describe("pomocnik od ognia", () => {
  const at = { zone: 0, x: 0, z: 0, turn: 0 }, base = (sticks: number, fire: Partial<Building>): GameState => game({
    minute: 9 * 60, position: { x: 0, z: 0 }, freed: [0], crew: [{ who: 0, job: null, from: 1, sulk: 0, made: [] }],
    stores: [{ kind: "granary", items: [slot("cannedFood", 8)], ...at }, { kind: "woodshed", items: sticks ? [slot("stick", sticks)] : [], ...at, x: 4 }, { kind: "cot", items: [], owner: 0, ...at, x: -4 }],
    buildings: [{ id: "shelter", ...at, x: -4 }, { id: "fireRing", ...at, z: 4, ...fire }],
  });
  const hours = (state: GameState, minutes: number): GameState => { let now = state; for (let i = 0; i < minutes / 30; i++) now = wait(now, 30).state; return now; };
  it("od razu dokłada patyki ze składziku i rozpala zgaszony ogień", () => {
    const { state, events } = assign(base(20, { cold: true, fuel: 0 }), 0, "fire");
    expect(events.some(({ type }) => type === "fireTended")).toBe(true);
    expect(state.buildings[1]!.cold).toBeUndefined();
    expect(fuelIn(state.buildings[1]!)).toBe(HEARTH.holds);
    expect(countIn(state.stores[1]!.items, "stick")).toBe(10);
  });
  it("utrzymuje ogień przez całą noc, a bez drewna mówi, czego brakuje", () => {
    const kept = hours(assign(base(24, {}), 0, "fire").state, 20 * 60);
    expect(kept.buildings[1]!.cold).toBeUndefined();
    expect(hours(base(24, {}), 20 * 60).buildings[1]!.cold).toBe(true);
    expect(assign(base(0, { cold: true, fuel: 0 }), 0, "fire").state.crew[0]!.idle).toBe("noFuel");
  });
});
