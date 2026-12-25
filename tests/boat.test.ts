import { describe, expect, it } from "vitest";
import { craft, gather } from "../src/game/actions";
import { SEA } from "../src/game/data/balance";
import { standing } from "../src/game/data/hulks";
import type { ItemId } from "../src/game/data/items";
import { zones, placeIslands } from "../src/game/data/zones";
import { builtTraits, finished, oceanGoing, raftCost, raftPieces, raftProblem, raftTemplates, setDeck, setStrong, tidyRaft, toggleTop, traitsOf } from "../src/game/raftPlan";
import { buildRaft, dismantleRaft, embark, missingRaftPieces, sail } from "../src/game/sailing";
import { loadGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import type { GameState } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { eventsOf, game, memoryStore, nearby, raftOf, rejection } from "./helpers";
import { worldOf } from "./world";
import { rollLayout } from "../src/game/layout";

// Wraki z drugiej połowy listy leżą tylko na większych wyspach.
placeIslands(rollLayout(7));

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const { small: { plan: small }, home: { plan: home } } = raftTemplates;
const shell = (plan: typeof home) => plan.deck.reduce((made, cell) => setDeck(made, cell, true, "shell"), plan);
const motor = toggleTop(small, small.deck.at(-1)!, "engine");

describe("kadłub łodzi", () => {
  it("jest lżejszy i mocniejszy od kłód, a w całości wystarcza na ocean", () => {
    const boat = shell(home);
    expect([boat.shell, boat.strong]).toEqual([home.deck, []]);
    expect(raftProblem(boat)).toBeNull();
    expect(traitsOf(boat).speed).toBeGreaterThan(traitsOf(home).speed);
    expect(traitsOf(shell(small)).hull).toBe(2 * traitsOf(small).hull);
    expect(oceanGoing(finished(boat))).toBe(true);
    expect(oceanGoing(finished(shell(raftTemplates.small.plan)))).toBe(false);
  });
  it("pole ma zawsze jeden materiał", () => {
    const cell = home.deck[0]!, boat = shell(home);
    for (const one of [boat, setDeck(boat, cell, true, "bamboo"), setStrong(boat, cell, true), setDeck(boat, cell, true)]) {
      expect(tidyRaft(one)).toEqual(one);
      expect([one.shell, one.bamboo, one.strong].filter((list) => list?.includes(cell)).length).toBeLessThanOrEqual(1);
    }
    expect(setStrong(boat, cell, true).strong).toContain(cell);
  });
  it("buduje się tylko z piłą", () => {
    const plan = shell(small), { needs } = raftCost(raftPieces(plan)), goods = Object.keys(needs).map((id) => slot(id as ItemId, 60));
    const start = (...own: ItemId[]) => game({ inventory: [...goods, ...own.map((id) => slot(id))], boats: [raftOf("small", { plan, built: [], hull: 0 })] });
    expect(rejection(buildRaft(start("hammer")))).toBe("missingMaterials");
    let state = start("hammer", "saw");
    for (let i = 0; i < 10 && missingRaftPieces(state.boats[0]!).length; i++) state = { ...buildRaft(state).state, stamina: 100 };
    expect(missingRaftPieces(state.boats[0]!)).toEqual([]);
    expect(state.boats[0]!.hull).toBe(traitsOf(plan).hull);
  });
});

describe("silnik i paliwo", () => {
  const afloat = (fuel: number, inventory: GameState["inventory"] = []) => game({ sailing: 0, weather: "sunny", inventory, boats: [raftOf("small", { ...finished(motor), fuel })] });
  it("uszkodzony silnik z wraku naprawia się w kuźni", () => {
    expect(rejection(gather(game(), { id: 5, kind: "wreckEngine" }))).toBe("needsWrench");
    const own = [slot("wrench"), slot("pliers")], taken = gather(game({ inventory: own }), { id: 5, kind: "wreckEngine" }).state;
    expect(countItem(taken, "brokenEngine")).toBe(1);
    const parts = [...own, slot("brokenEngine"), slot("metal", 3), slot("sheet"), slot("rubber")];
    expect(rejection(craft(game({ inventory: parts }), "engine"))).toBeDefined();
    expect(countItem(craft(game({ inventory: parts, buildings: [nearby("forge")] }), "engine").state, "engine")).toBe(1);
  });
  it("bez paliwa silnik nie daje mocy", () => {
    const [full, empty] = [builtTraits({ ...finished(motor), fuel: 10 }), builtTraits({ ...finished(motor), fuel: 0 })];
    expect(full.speed).toBeGreaterThan(traitsOf(small).speed);
    expect(empty.speed).toBeLessThan(traitsOf(small).speed);
    expect(empty.speed).toBeGreaterThan(1);
  });
  it("paliwo ubywa podczas rejsu, a kanister wlewa się sam", () => {
    expect(sail(afloat(100), 30, 0).state.boats[0]!.fuel).toBeCloseTo(70);
    const refilled = sail(afloat(10, [slot("fuel", 2)]), 20, 0);
    expect(refilled.state.boats[0]!.fuel).toBe(SEA.can);
    expect(countItem(refilled.state, "fuel")).toBe(1);
    expect(eventsOf(refilled, "refueled")[0]).toMatchObject({ left: 1 });
    const dry = sail(afloat(10), 20, 0);
    expect(eventsOf(dry, "fuelOut")).toHaveLength(1);
    // Komunikat o pustym baku pojawia się tylko raz.
    expect(eventsOf(sail(dry.state, 20, 0), "fuelOut")).toEqual([]);
  });
  it("nowy silnik dostaje paliwo przy wypłynięciu, a rozbiórka oddaje pełne kanistry", () => {
    const ready = game({ inventory: [slot("fuel")], boats: [raftOf("small", { ...finished(motor), fuel: 0 })] });
    expect(embark(ready, { x: 300, z: 100 }).state.boats[0]!.fuel).toBe(SEA.can);
    const apart = dismantleRaft(game({ inventory: [], boats: [raftOf("small", { ...finished(motor), fuel: SEA.tank })] })).state;
    expect([countItem(apart, "fuel"), countItem(apart, "engine")]).toEqual([SEA.tank / SEA.can, 1]);
  });
  it("zapis pamięta kadłub i paliwo, a stary silnik dostaje pełny bak", () => {
    const plan = shell(motor), state = game({ inventory: [], boats: [raftOf("small", { ...finished(plan), fuel: 33.5 })] });
    const load = (version: number, saved: unknown) => { const disk = memoryStore(); disk.setItem(SAVE_KEY, JSON.stringify({ version, state: saved })); return loadGame(disk); };
    expect(load(SAVE_VERSION, state)).toEqual(state);
    expect(load(SAVE_VERSION, { ...state, boats: [{ ...state.boats[0], fuel: SEA.tank + 1 }] })).toBeNull();
    const { fuel: _, ...old } = raftOf("small", finished(motor));
    expect(load(24, { ...state, boats: [old] })?.boats[0]!.fuel).toBe(SEA.tank);
  });
  it.each([1, 7, 42])("paliwo leży przy każdym wraku, a silniki przy statkach poza pierwszą wyspą (seed %i)", (seed) => {
    const { itemsOf } = worldOf(seed);
    for (const zone of new Set(standing.map((hulk) => hulk.zone))) {
      const things = itemsOf(zone), here = standing.filter((hulk) => hulk.zone === zone), count = (kind: string) => things.filter((o) => o.kind === kind).length;
      expect(count("fuelCan"), `paliwo ${zone}`).toBeGreaterThanOrEqual(here.length);
      expect(count("wreckEngine"), `silniki ${zone}`).toBe((zones[zone]!.island === 0 ? 0 : here.filter(({ kind }) => kind === "ship" || kind === "freighter").length) + here.flatMap(({ spare = [] }) => spare).filter((one) => one === "wreckEngine").length);
    }
  }, 60_000);
});
