import { airIn, tanksOn } from "../src/game/air";
import { isVessel } from "../src/world/vessel";
import { archipelago } from "../src/game/data/zones";
import { describe, expect, it } from "vitest";
import { consume, craft, gather, stepOn } from "../src/game/actions";
import { CLOCK, DIVE } from "../src/game/data/balance";
import { gatherNodes, type NodeKind } from "../src/game/data/nodes";
import { isDiveSpot, isOpenSea, openSeaAt, openSeaCenter, wreckKey, wrecks } from "../src/game/data/wrecks";
import { climbAboard, dive, emerge, swim } from "../src/game/diving";
import { embark, hitRock, land, sail } from "../src/game/sailing";
import { loadGame, saveGame } from "../src/game/save";
import type { GameState } from "../src/game/state";
import { jobSeconds, airLeft } from "../src/game/turn";
import { zoneCenter, zones } from "../src/game/data/zones";
import { createLand } from "../src/world/field";
import { createOcean, nearestShore, seaCenter } from "../src/world/ocean";
import { bedDepth, BOARDING, createDiver, createUnderwater, DIVE_RADIUS, whereIs, type Point3, type Underwater } from "../src/world/underwater";
import { isLoot, isNode } from "../src/world/walker";
import { eventsOf, game, rejection, seeds, raftOf, sleep, memoryStore } from "./helpers";

const FROM = { x: 300, z: 100 };
const aboard = (changes: Partial<GameState> = {}) => game({ sailing: 0, position: FROM, boats: [raftOf()], ...changes });
/** Gracz na danej głębokości, tuż pod tratwą, która stoi na kotwicy. */
const deep = (changes: Partial<GameState> = {}, y = -6, breath = DIVE.lungs) => game({ swimming: true, position: { ...FROM }, boats: [{ ...raftOf(), ...FROM }], dive: { wreck: 0, y, breath }, ...changes });

describe("zasady nurkowania", () => {
  it("nurek zostaje na mapie dokładnie tam, gdzie był, a tratwa staje obok na kotwicy", () => {
    const at = { x: 304, z: 82 }, down = dive(game({ swimming: true, position: at }), 0).state;
    expect(down).toMatchObject({ position: at, swimming: true, sailing: null });
    expect(dive(aboard(), 0, 1.2, { x: 303, z: 100 }).state).toMatchObject({ position: { x: 303, z: 100 }, swimming: true, sailing: null, boats: [{ ...FROM, turn: 1.2 }] });
  });
  it("skacze się z łodzi, a po powrocie łódź stoi tam, gdzie stała", () => {
    const down = dive(aboard(), 2);
    expect(down.state).toMatchObject({ sailing: null, swimming: true, dive: { wreck: 2, breath: DIVE.lungs } });
    const up = climbAboard({ ...down.state, position: { x: FROM.x + 3, z: FROM.z } });
    expect(up.state).toMatchObject({ sailing: 0, swimming: false, dive: null, position: FROM });
    expect(eventsOf(up, "surfaced")).toEqual([{ type: "surfaced" }]);
    expect(rejection(dive(game(), 0))).toBe("notAtSea");
    expect(rejection(dive(aboard(), 99))).toBe("notHere");
    expect(rejection(dive(down.state, 1))).toBe("underwater");
    expect(rejection(dive(aboard({ weather: "storm" }), 0))).toBe("roughSea");
    expect(rejection(climbAboard(deep()))).toBe("tooDeep");
    expect(rejection(climbAboard(aboard()))).toBe("notHere");
    expect(rejection(climbAboard(deep({ position: { x: FROM.x + 60, z: FROM.z } }, -0.6)))).toBe("farFromBoat");
  });
  it("nurek wynurza głowę i płynie dalej wpław, a tratwa czeka na kotwicy i można na nią wejść z wody", () => {
    const at = { x: FROM.x + 4, z: FROM.z - 3 }, up = emerge(deep({}, -0.6), at);
    expect(up.state).toMatchObject({ sailing: null, swimming: true, dive: null, position: at, boats: [FROM] });
    expect(emerge(deep({}, -0.6)).state.position).toEqual(FROM);
    expect(rejection(emerge(deep(), at))).toBe("tooDeep");
    expect(rejection(emerge(aboard(), at))).toBe("notHere");
    const store = memoryStore();
    saveGame(store, up.state);
    expect(loadGame(store)).toMatchObject({ swimming: true, boats: [FROM] });
    const back = embark(up.state, FROM);
    expect(back.state).toMatchObject({ sailing: 0, swimming: false, position: FROM });
    // Kto zanurkował wpław, ten dalej płynie wpław.
    const free = dive(game({ swimming: true, position: FROM }), openSeaAt(FROM)).state;
    expect(emerge(free, at).state).toMatchObject({ sailing: null, swimming: true, dive: null, position: at, boats: [] });
  });
  it("pod wodą nie da się jeść, spać, żeglować ani tworzyć", () => {
    const state = deep({ inventory: [{ id: "coconut", quantity: 1 }, { id: "leaf", quantity: 9 }] });
    for (const result of [consume(state, "coconut"), craft(state, "rope"), sleep(state), sail(state, 5, 0), hitRock(state, 9, 0), land(state, 0, { x: 0, z: 0, turn: 0 })]) expect(rejection(result)).toBe("underwater");
  });
  it("wdech ubywa w głębinie i wraca przy powierzchni", () => {
    const down = swim(deep(), 10).state;
    expect(down.dive!.breath).toBe(DIVE.lungs - 10);
    expect(down.minute).toBe(360 + 10 * CLOCK.perSecond);
    expect(swim({ ...down, dive: { ...down.dive!, y: -0.6 } }, 10).state.dive!.breath).toBe(DIVE.lungs);
  });
  it("z rurką oddycha się do 3 metrów, a głębiej już nie", () => {
    const worn = { face: { id: "snorkel" as const, quantity: 1 } };
    // Rurka w plecaku nic nie daje.
    expect(swim(deep({ inventory: [worn.face] }, -2.9, 5), 2).state.dive!.breath).toBe(3);
    expect(swim(deep({ worn }, -2.9, 5), 2).state.dive!.breath).toBeGreaterThan(5);
    expect(swim(deep({}, -2.9, 5), 2).state.dive!.breath).toBe(3);
    expect(swim(deep({ worn }, -3.1, 5), 2).state.dive!.breath).toBe(3);
  });
  it("butla otwiera się sama dopiero po wdechu, a niedokończona zostaje na później", () => {
    const result = swim(deep({ worn: { back: { id: "airTank", quantity: 1 }, spare: { id: "airTank", quantity: 1 } } }, -6, 4), 10);
    expect(eventsOf(result, "tankOpened")).toEqual([{ type: "tankOpened", seconds: DIVE.tank, left: 1 }]);
    expect(result.state).toMatchObject({ air: 0, health: 100 });
    expect(tanksOn(result.state).map((one) => Math.round(airIn(one)))).toEqual([DIVE.tank - 6, DIVE.tank]);
    expect(airLeft(result.state)).toBe(DIVE.tank * 2 - 6);
    const later = swim(result.state, DIVE.tank).state;
    // Pusta butla zostaje: da się ją napełnić.
    expect(tanksOn(later).map((one) => Math.round(airIn(one)))).toEqual([0, DIVE.tank - 6]);
  });
  it("gra ostrzega raz, a bez powietrza gracz traci zdrowie i w końcu tonie", () => {
    let state: GameState = deep({}, -6, 15), warned = 0, seconds = 0;
    while (state.status === "playing" && seconds < 60) {
      const result = swim(state, 0.4);
      warned += eventsOf(result, "airLow").length;
      if (seconds < 14) expect(state.health).toBe(100);
      state = result.state;
      seconds += 0.4;
    }
    expect(warned).toBe(1);
    expect(state.status).toBe("lost");
    // Po utracie powietrza zostaje kilkanaście sekund na ratunek.
    expect(seconds - 15).toBeGreaterThan(10);
  });
  it("skarby można zabierać, a oddech ucieka tylko tyle, ile trwa praca", () => {
    const result = gather(deep(), { id: 0, kind: "goldChest" });
    expect(result.state.gathered).toEqual({ [wreckKey(0)]: [0] });
    expect(result.state.dive!.breath).toBe(DIVE.lungs);
    expect(result.state.inventory.find(({ id }) => id === "gold")!.quantity).toBeGreaterThanOrEqual(gatherNodes.goldChest.min);
    expect(rejection(gather(aboard(), { id: 0, kind: "goldChest" }))).toBe("atSea");
    expect(stepOn(deep(), { id: 9, kind: "shark" }).state.health).toBeLessThan(100);
  });
  it("zmrok i świt nie przerywają nurkowania", () => {
    expect(swim(deep({ minute: CLOCK.dusk - 1 }), 4).state.dive).not.toBeNull();
    expect(swim(deep({ minute: CLOCK.dawn - 1 }), 4).state).toMatchObject({ day: 2, swimming: true });
  });
});

describe("wraki na mapie morza", () => {
  it.each(seeds(8))("seed %i: każdy leży przy swojej wyspie, z dala od skał i brzegu", (seed) => {
    const ocean = createOcean(createLand(seed));
    expect(ocean.wrecks).toHaveLength(wrecks.length);
    ocean.wrecks.forEach((spot, i) => {
      const home = zones[nearestShore(spot)]!;
      expect(home.island).toBe(wrecks[i]!.island);
      expect(ocean.shoreAt(spot.x, spot.z)).toBeLessThan(-30);
      expect(Math.hypot(spot.x - seaCenter.x, spot.z - seaCenter.z)).toBeLessThan(archipelago.radius);
      expect(ocean.items.filter((o) => o.radius > 0 && Math.hypot(o.x - spot.x, o.z - spot.z) < 18)).toEqual([]);
      const shore = zoneCenter(nearestShore(spot));
      expect(Math.hypot(spot.x - shore.x, spot.z - shore.z)).toBeLessThan(520);
    });
  });
});

const CELL = 0.6;
/** Najkrótszy czas dopłynięcia do każdej rzeczy we wraku, w sekundach. Szuka drogi zwykłym ruchem nurka. */
function timesTo(sea: Underwater): Map<number, number> {
  const mover = createDiver(sea), loot = sea.items.filter(isLoot);
  const reach = loot.map((item) => ({ item, diver: createDiver(sea, sea.items.filter((o) => o !== item).map((o) => o.id)) }));
  const start: Point3 = { ...sea.start, y: -0.6 }, key = (i: number, j: number, k: number) => `${i},${j},${k}`;
  const best = new Map([[key(0, 0, 0), 0]]), queue: { i: number; j: number; k: number; p: Point3 }[][] = [[{ i: 0, j: 0, k: 0, p: start }]], found = new Map<number, number>(), done = new Set<string>();
  for (let t = 0; t < queue.length && found.size < loot.length; t++) for (const { i, j, k, p } of queue[t] ?? []) {
    const id = key(i, j, k);
    if (done.has(id)) continue;
    done.add(id);
    for (const { item, diver } of reach) if (!found.has(item.id) && Math.hypot(item.x - p.x, item.z - p.z) < 3 && diver.nearest(p) === item) found.set(item.id, t / 16);
    for (const [di, dj, dk] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
      const to = { x: p.x + di * CELL, y: Math.min(-0.6, p.y + dj * CELL), z: p.z + dk * CELL }, seconds = CELL / 3.2, next = t + Math.round(seconds * 16);
      const other = key(i + di, j + dj, k + dk);
      if (Math.abs(to.x - sea.center.x) > 25 || Math.abs(to.z - sea.center.z) > 11 || done.has(other) || (best.get(other) ?? Infinity) <= next) continue;
      const at = mover.step(p, { x: di, z: dk }, dj, seconds, false);
      if (Math.hypot(at.x - to.x, at.y - to.y, at.z - to.z) > 0.01) continue;
      best.set(other, next);
      (queue[next] ??= []).push({ i: i + di, j: j + dj, k: k + dk, p: to });
    }
  }
  return found;
}

describe("nurkowanie w całym morzu", () => {
  const spots = Array.from({ length: 60 }, (_, i) => 10_000 + 3000 + i * 131), beds = spots.map((spot, i) => createUnderwater(7, spot, -14 - i * 4));
  it("każdy punkt morza ma swój kwadrat dna", () => {
    for (const p of [{ x: 0, z: 0 }, { x: -1234, z: 987 }, { x: archipelago.radius + 900, z: -archipelago.radius }]) {
      const spot = openSeaAt(p), middle = openSeaCenter(spot);
      expect(isOpenSea(spot) && isDiveSpot(spot)).toBe(true);
      expect(Math.max(Math.abs(middle.x - p.x), Math.abs(middle.z - p.z))).toBeLessThanOrEqual(42);
      expect(openSeaAt(middle)).toBe(spot);
    }
    for (const bad of [-1, wrecks.length, 9999, 10_000 + 120 * 120, 0.5]) expect(isDiveSpot(bad)).toBe(false);
    expect(new Set([...wrecks.keys(), ...spots].map(wreckKey)).size).toBe(wrecks.length + spots.length);
  });
  it("nurkuje się też wpław, a wypływa tam, dokąd się dopłynęło", () => {
    const down = dive(game({ swimming: true, position: FROM }), spots[0]!);
    expect(down.state).toMatchObject({ swimming: true, sailing: null, dive: { wreck: spots[0] }, position: FROM });
    expect(emerge({ ...down.state, position: { x: 310, z: 95 } }).state).toMatchObject({ swimming: true, dive: null, position: { x: 310, z: 95 } });
    expect(rejection(dive(down.state, spots[1]!))).toBe("underwater");
    const box = new Map<string, string>(), store = { getItem: (key: string) => box.get(key) ?? null, setItem: (key: string, value: string) => void box.set(key, value), removeItem: (key: string) => void box.delete(key) };
    saveGame(store, { ...down.state, gathered: { [wreckKey(spots[0]!)]: [1, 2] } });
    expect(loadGame(store)?.dive?.wreck).toBe(spots[0]);
  });
  it("dno jest różne, coraz głębsze i zawsze takie samo w tym samym miejscu", () => {
    expect(new Set(beds.map(({ floor }) => floor)).size).toBe(4);
    expect(bedDepth(-20)).toBeLessThan(bedDepth(-150));
    const sunk = beds.filter(({ kind }) => kind).length;
    expect(sunk).toBeGreaterThan(1);
    expect(sunk).toBeLessThan(25);
    beds.forEach((sea, i) => {
      expect(createUnderwater(7, spots[i]!, -14 - i * 4).items).toEqual(sea.items);
      // Pod łodzią jest wolna woda, a nic nie wystaje nad powierzchnię.
      const p = { x: 0, y: -0.9, z: 0 };
      expect(createDiver(sea).step(p, { x: 0, z: 0 }, -1, 0.1, false).y).toBeLessThan(p.y);
      for (const o of sea.items) if (o.radius > 0) expect(o.y + o.scale * 0.95).toBeLessThan(-0.8);
      // Dno nie wykarmi gracza.
      expect(sea.items.filter(isNode).every(({ kind }) => kind !== "crate" && kind !== "shipBox")).toBe(true);
    });
  });
  it("do rzeczy w małych wrakach da się dopłynąć", () => {
    for (const sea of beds.filter(({ kind }) => kind)) expect(timesTo(sea).size).toBe(sea.items.filter(isLoot).length);
  }, 40_000);
});

describe("dno z wrakiem", () => {
  // Statki do zwiedzania, po których się też chodzi, sprawdza `vessel.test.ts`.
  it.each(wrecks.map(({ name, kind }, id) => [name, id, kind] as const).filter(([, , kind]) => !isVessel(kind)))("%s: do każdej rzeczy jest droga", (name, id) => {
    const sea = createUnderwater(7, id), loot = sea.items.filter(isLoot), times = timesTo(sea);
    const need = (item: number) => times.get(item)! * 2 + jobSeconds(gatherNodes[loot.find((o) => o.id === item)!.kind as NodeKind].work);
    if (process.env.BALANCE) console.log(name, loot.map((o) => `${o.kind} ${need(o.id).toFixed(0)}s`).join(", "));
    expect([...times.keys()].sort((a, b) => a - b)).toEqual(loot.map((o) => o.id));
    // Na pierwszy wrak wystarczą płuca, a do skarbu ostatniego potrzebna jest butla.
    if (id === 0) for (const o of loot) expect(need(o.id)).toBeLessThan(DIVE.lungs);
    if (id === 5) expect(need(0)).toBeGreaterThan(DIVE.lungs);
    expect(need(0)).toBeLessThan(DIVE.lungs + DIVE.tank);
    // Butle dają się zdobyć samym wdechem, zanim będą potrzebne.
    if (id === 2) for (const o of loot.filter((one) => one.kind === "airRack")) expect(need(o.id)).toBeLessThan(DIVE.lungs);
  }, 30_000);
  it.each(seeds(10))("seed %i: nic nie wchodzi w ściany, a układ jest zawsze ten sam", (seed) => {
    wrecks.forEach((_, id) => {
      const sea = createUnderwater(seed, id);
      expect(createUnderwater(seed, id).items).toEqual(sea.items);
      sea.items.forEach((o, i) => {
        expect(o.id).toBe(i);
        expect(sea.margin(o)).toBeGreaterThan(0);
        if (isNode(o)) expect(sea.boxes.some(({ min, max }) => o.x > min.x && o.x < max.x && o.y + 0.4 > min.y && o.y + 0.4 < max.y && o.z > min.z && o.z < max.z)).toBe(false);
      });
    });
  });
  it("nurek nie przenika przez ściany, dno ani powierzchnię", () => {
    const sea = createUnderwater(7, 1), diver = createDiver(sea);
    for (let n = 0; n < 40; n++) {
      let p: Point3 = { ...sea.start, y: -1 };
      for (let i = 0; i < 400; i++) {
        p = diver.step(p, { x: Math.sin(n + i / 30), z: Math.cos(n * 1.7 + i / 45) }, Math.sin(n * 2.3 + i / 25), 0.05, true);
        expect(p.y).toBeLessThan(-0.5);
        expect(p.y).toBeGreaterThan(sea.heightAt(p.x, p.z));
        expect(Math.hypot(p.x - sea.center.x, p.z - sea.center.z)).toBeLessThan(DIVE_RADIUS + 0.01);
        expect(sea.boxes.some(({ min, max }) => p.x > min.x && p.x < max.x && p.y > min.y && p.y < max.y && p.z > min.z && p.z < max.z)).toBe(false);
      }
    }
  });
  it("z łodzi zaczyna się przy powierzchni, a płetwy przyspieszają", () => {
    const sea = createUnderwater(7, 0), diver = createDiver(sea), start = { ...sea.start, y: -0.9 };
    expect(diver.byTheBoat(start)).toBe(true);
    expect(diver.byTheBoat({ ...start, x: BOARDING + 1 })).toBe(false);
    expect(diver.byTheBoat({ ...start, y: -4 })).toBe(false);
    const run = (fins: boolean) => diver.step(start, { x: 1, z: 0 }, 0, 0.1, fins).x - start.x;
    expect(run(true)).toBeCloseTo(run(false) * DIVE.fins);
  });
  it("rekin i meduza ranią tylko z bliska i znikają po spotkaniu", () => {
    const sea = createUnderwater(7, 5), diver = createDiver(sea), shark = sea.items.find((o) => o.kind === "shark")!;
    for (let time = 0; time < 30; time += 0.5) {
      const at = whereIs(shark, sea, time);
      expect(sea.boxes.some(({ min, max }) => at.x > min.x && at.x < max.x && at.y > min.y && at.y < max.y && at.z > min.z && at.z < max.z)).toBe(false);
      expect(at.y).toBeGreaterThan(sea.heightAt(at.x, at.z));
    }
    const at = whereIs(shark, sea, 3);
    expect(diver.hazardAt(at, 3)?.id).toBe(shark.id);
    expect(diver.hazardAt({ ...at, y: at.y + 5 }, 3)?.id).not.toBe(shark.id);
    diver.remove(shark.id);
    expect(diver.hazardAt(at, 3)?.id).not.toBe(shark.id);
  });
});
