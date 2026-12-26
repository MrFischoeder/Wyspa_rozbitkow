import { describe, expect, it } from "vitest";
import { CLOCK, ERUPTION } from "../src/game/data/balance";
import { CRATER_ZONE, crater, firstEruption, houseRisk, rockPause, seismograph, volcanoPhase } from "../src/game/eruption";
import { isCovered, rockLands } from "../src/game/rockfall";
import { buildHouse, missingPieces } from "../src/game/house";
import { returnHeart } from "../src/game/journal";
import { cellCenter, fromPlan, piecesOf, templates } from "../src/game/plan";
import { loadGame, SAVE_KEY, saveGame } from "../src/game/save";
import type { GameState, House } from "../src/game/state";
import { wait } from "../src/game/actions";
import { clearAt, createFallout, FALL, rockAt, type Sky } from "../src/world/fallout";
import { createRng } from "../src/game/rng";
import { eventsOf, game, memoryStore, seeds, sleep, tools } from "./helpers";

/** Mija tyle minut, kawałek po kawałku jak na ekranie. */
function pass(state: GameState, minutes: number) {
  const events = [];
  for (let left = minutes; left > 0; left -= 10) { const result = wait({ ...state, hunger: 100, thirst: 100, health: 100 }, Math.min(10, left)); state = result.state; events.push(...result.events); }
  return { state, events };
}
const day = 24 * 60, house = (): House => { const { plan } = templates[1]!; return { place: { zone: 0, x: 30, z: 0, turn: 0 }, plan, built: piecesOf(plan).map(({ id }) => id) }; };
/** W pierwszym pokoju tego domu. */
const indoors = fromPlan(house().place, cellCenter(house().plan.rooms[0][0]!));

describe("odliczanie", () => {
  it("pierwsza erupcja przychodzi po kilku dniach, w każdym świecie kiedy indziej", () => {
    const all = seeds(60).map((seed) => firstEruption(seed) / day);
    expect(Math.min(...all)).toBeGreaterThanOrEqual(ERUPTION.first[0]);
    expect(Math.max(...all)).toBeLessThanOrEqual(ERUPTION.first[1]);
    expect(new Set(all).size).toBeGreaterThan(50);
  });
  it("najpierw dwa razy drży ziemia, potem jest wybuch, a po nim długi spokój", () => {
    const start = game({ volcano: 200, minute: 600 }), { state, events } = pass(start, 300);
    expect(volcanoPhase(start)).toBe("calm");
    expect(events.map(({ type }) => type).filter((type) => /tremor|eruption/.test(type))).toEqual(["tremor", "tremor", "eruptionStarted", "eruptionOver"]);
    expect(state.volcano! / day).toBeGreaterThan(ERUPTION.pause[0] - 0.1);
    expect(state.volcano! / day).toBeLessThanOrEqual(ERUPTION.pause[1]);
  });
  it("budzi śpiącego, zanim wybuchnie", () => {
    const { state, events } = sleep(game({ minute: 1300, volcano: ERUPTION.warning + 60, buildings: [{ id: "shelter", zone: 0, x: 1, z: 0, turn: 0 }, { id: "campfire", zone: 0, x: 2, z: 0, turn: 0 }] }));
    expect(events.at(-1)).toMatchObject({ type: "tremor" });
    expect(volcanoPhase(state)).toBe("warning");
  });
  it("po oddaniu Serca wulkan śpi na zawsze", () => {
    const { state } = returnHeart(game({ heart: "carried", zone: CRATER_ZONE, volcano: 30 }));
    expect(volcanoPhase(state)).toBe("asleep");
    expect(pass(state, 300).events.filter(({ type }) => /tremor|eruption/.test(type))).toEqual([]);
    expect(seismograph(state)).toContain("śpi");
  });
  it("sejsmograf mówi, ile zostało", () => {
    expect(seismograph({ volcano: 2 * day + 180 })).toBe("Następna erupcja za około 2 dni i 3 godz.");
    expect(seismograph({ volcano: day })).toContain("1 dzień.");
    expect(seismograph({ volcano: -5 })).toContain("wybucha");
  });
});

describe("dom gracza", () => {
  const erupt = (seed: number, houses: House[]) => pass(game({ rng: seed * 7919, minute: 600, volcano: 5, houses }), 60);
  it("im dalej od wulkanu, tym bezpieczniej", () => {
    const risks = [100, 1500, 4000].map((away) => houseRisk({ x: crater.x + away, z: crater.z }));
    expect(risks).toEqual([...risks].sort((a, b) => b - a));
    expect(risks[2]).toBeGreaterThan(0);
  });
  it("traci najwyżej kawałek dachu, i to nie za każdym razem", () => {
    const results = seeds(200).map((seed) => erupt(seed, [house()])), struck = results.filter(({ events }) => events.some(({ type }) => type === "houseStruck"));
    const wanted = houseRisk({ x: 30, z: 0 });
    expect(struck.length / 2).toBeGreaterThan(wanted - 12);
    expect(struck.length / 2).toBeLessThan(wanted + 12);
    for (const { state } of struck) {
      const missing = missingPieces(state.houses[0]!);
      expect(missing.every(({ kind }) => kind === "roof")).toBe(true);
      expect(missing.length).toBeGreaterThan(0);
      expect(missing.length).toBeLessThanOrEqual(ERUPTION.roof);
    }
  });
  it("dach da się odbudować zwykłym budowaniem", () => {
    const { state } = seeds(50).map((seed) => erupt(seed, [house()])).find(({ events }) => events.some(({ type }) => type === "houseStruck"))!;
    const ready = { ...state, position: indoors, stamina: 100, inventory: [...tools, { id: "stick" as const, quantity: 20 }, { id: "leaf" as const, quantity: 20 }] };
    expect(missingPieces(buildHouse(ready, 0).state.houses[0]!)).toEqual([]);
  });
  it("bez dachu nie ma czego zerwać", () => {
    const bare = { ...house(), built: [] };
    for (const seed of seeds(20)) expect(eventsOf(erupt(seed, [bare]), "houseStruck")).toEqual([]);
  });
});

describe("spadające kamienie", () => {
  const near = game({ health: 100 });
  it("ranią tylko z bliska", () => {
    expect(100 - rockLands(near, 0.5).state.health).toBe(ERUPTION.hit.direct.damage);
    expect(100 - rockLands(near, 2.5).state.health).toBe(ERUPTION.hit.near.damage);
    expect(rockLands(near, 5).state.health).toBe(100);
  });
  it("nie ranią pod dachem i pod ziemią", () => {
    const home = house(), inside = game({ houses: [home], position: indoors }), below = game({ site: 0 });
    expect([isCovered(inside), isCovered(below), isCovered(near)]).toEqual([true, true, false]);
    for (const state of [inside, below]) expect(rockLands(state, 0).state.health).toBe(100);
  });
  it("czasem zostawiają kamień albo obsydian, który da się zapisać", () => {
    let state = near;
    for (let i = 0; i < 60; i++) state = rockLands(state, 9, { site: null, x: i, y: 1, z: 0 }).state;
    expect(new Set(state.dropped.map(({ itemId }) => itemId))).toEqual(new Set(["stone", "obsidian"]));
    const store = memoryStore();
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
  });
});

it("dawny zapis dostaje wulkan za kilka dni, a zakończona fabuła go nie budzi", () => {
  const old = (changes: Partial<GameState>) => {
    const { volcano: _, ...state } = game({ gathered: { 0: [1], [CRATER_ZONE]: [5] }, ...changes }), store = memoryStore();
    store.setItem(SAVE_KEY, JSON.stringify({ version: 39, state }));
    return loadGame(store)!;
  };
  expect(old({})).toMatchObject({ volcano: ERUPTION.migrated * day, gathered: { 0: [1] } });
  expect(old({}).gathered[CRATER_ZONE]).toBeUndefined();
  expect(volcanoPhase(old({ heart: "returned" }))).toBe("asleep");
});

describe("kamienie w powietrzu", () => {
  const far = { x: 0, z: 0 }, rng = createRng(5);
  const sky = (changes: Partial<Sky> = {}): Sky => ({ at: far, pause: 2, random: rng, ground: () => 3, ...changes });
  it("krąg ostrzega na długo przed upadkiem, więc da się odejść", () => {
    expect(FALL.warn * 4).toBeGreaterThan(ERUPTION.hit.near.within * 2);
    const fallout = createFallout();
    let landed = 0;
    for (let i = 0; i < 1200; i++) landed += fallout.step(0.05, sky()).length;
    expect(landed).toBeGreaterThan(18);
    expect(landed).toBeLessThan(42);
    for (const rock of fallout.rocks()) expect(rockAt(rock) === null).toBe(rock.left > FALL.drop);
  });
  it("w pracującego nic nie celuje, a w spoczynku nic nie spada", () => {
    const fallout = createFallout();
    for (let i = 0; i < 2400; i++) for (const rock of fallout.step(0.05, sky({ idle: true }))) expect(Math.hypot(rock.x, rock.z)).toBeGreaterThan(ERUPTION.hit.near.within);
    for (let i = 0; i < 100; i++) fallout.step(0.05, sky({ pause: null }));
    expect(fallout.rocks()).toEqual([]);
  });
  it("na dom nie spada nic poza kamieniem, który policzyły zasady", () => {
    const fallout = createFallout();
    for (let i = 0; i < 400; i++) expect(fallout.step(0.05, sky({ ground: () => null }))).toEqual([]);
    fallout.strike({ x: 1, y: 5, z: 1 });
    expect(fallout.step(FALL.warn + 0.01, sky({ pause: null }))).toMatchObject([{ house: true }]);
  });
});

it("kto przez całą erupcję stoi w miejscu, zwykle przeżyje, choć nie bez ran", () => {
  const lost = (at: { x: number; z: number }) => seeds(60).map((seed) => {
    const fallout = createFallout(), random = createRng(seed), seconds = ERUPTION.lasts / CLOCK.perSecond;
    let hurt = 0;
    for (let t = 0; t < seconds; t += 0.05) for (const rock of fallout.step(0.05, { at, pause: rockPause(at), random, ground: () => 0 })) hurt += 100 - rockLands(game(), Math.hypot(rock.x - at.x, rock.z - at.z)).state.health;
    return hurt;
  }).sort((a, b) => a - b);
  const home = lost({ x: 0, z: 0 }), crest = lost({ x: crater.x + 120, z: crater.z });
  expect(home[30]).toBeGreaterThan(0);
  expect(home.at(-1)).toBeLessThan(100);
  expect(crest[30]).toBeGreaterThan(home[30]! * 1.5);
  expect(crest[30]).toBeLessThan(100);
});

it("dym nad wulkanem ginie we mgle razem z wyspą", () => {
  const fog = { near: 500, far: 2300 };
  expect([clearAt(100, fog), clearAt(1400, fog), clearAt(2300, fog), clearAt(4000, fog)]).toEqual([1, 0.5, 0, 0]);
});
