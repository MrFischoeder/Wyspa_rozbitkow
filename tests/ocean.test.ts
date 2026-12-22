import { describe, expect, it } from "vitest";
import { boatTypes, type BoatId } from "../src/game/data/boats";
import { isCoastal, islands, zoneCenter, zones, zoneUnder } from "../src/game/data/zones";
import type { Point } from "../src/world/hex";
import { besideBoat, createOcean, DOCK, launchPoint, nearestShore, SEA_RADIUS, seaCenter, seaward, steer, type Ocean, type Voyage } from "../src/world/ocean";
import { worldOf } from "./world";

const coasts = zones.map((_, id) => id).filter(isCoastal);
/** Punkt w głębi heksu, z którego do wody jest najbliżej w podaną stronę. */
const inland = (zone: number, way: Point): Point => { const c = zoneCenter(zone); return { x: c.x + way.x * 130, z: c.z + way.z * 130 }; };
const from = (ocean: Ocean, zone: number, way: Point): Voyage => {
  const at = launchPoint(ocean, inland(zone, way));
  return { ...at, heading: seaward(ocean, at), speed: 0 };
};
/** Najkrótsza droga po wodzie na siatce, z odstępem od skał. */
function route(ocean: Ocean, start: Point, zone: number): Point[] | null {
  const cell = 12, key = (i: number, j: number) => (i + 2000) * 10_000 + j + 2000, rocks = new Set<number>();
  for (const o of ocean.items) if (o.radius > 0) {
    const r = o.radius + 3.4, n = Math.ceil(r / cell), ci = Math.round((o.x - start.x) / cell), cj = Math.round((o.z - start.z) / cell);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (Math.hypot(start.x + (ci + i) * cell - o.x, start.z + (cj + j) * cell - o.z) < r) rocks.add(key(ci + i, cj + j));
  }
  const seen = new Map<number, [number, number] | null>([[key(0, 0), null]]);
  for (let queue: [number, number][] = [[0, 0]], head = 0; head < queue.length; head++) {
    const [i, j] = queue[head]!, p = { x: start.x + i * cell, z: start.z + j * cell };
    if (ocean.shoreAt(p.x, p.z) > -DOCK + 1 && nearestShore(p) === zone) {
      const path: Point[] = [];
      for (let at: [number, number] | null = [i, j]; at; at = seen.get(key(...at))!) path.unshift({ x: start.x + at[0] * cell, z: start.z + at[1] * cell });
      return path;
    }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const next: [number, number] = [i + di, j + dj], q = { x: start.x + next[0] * cell, z: start.z + next[1] * cell };
      if (seen.has(key(...next)) || rocks.has(key(...next)) || ocean.shoreAt(q.x, q.z) > -9.5 || Math.hypot(q.x - seaCenter.x, q.z - seaCenter.z) > SEA_RADIUS) continue;
      seen.set(key(...next), [i, j]);
      queue.push(next);
    }
  }
  return null;
}

describe.each([7, 42, 1234])("morze z seedem %i", (seed) => {
  const { land, walkerOn } = worldOf(seed), ocean = createOcean(land);
  it("każdy nadmorski heks ma wypłynięcie na wolnej wodzie, skąd od razu można wrócić na tę samą wyspę", () => {
    for (const zone of coasts) for (let i = 0; i < 8; i++) {
      const p = from(ocean, zone, { x: Math.cos(i * 0.785), z: Math.sin(i * 0.785) });
      expect(ocean.shoreAt(p.x, p.z)).toBeGreaterThan(-DOCK);
      expect(zones[nearestShore(p)]!.island).toBe(zones[zone]!.island);
      expect(ocean.items.every((o) => o.radius === 0 || Math.hypot(o.x - p.x, o.z - p.z) > o.radius + 2)).toBe(true);
    }
  });
  it("wyspy są rozdzielone wodą i mają po jednym lądzie", () => {
    const step = 15, lands: Point[][] = [], seen = new Set<string>();
    for (const { x, z } of zones.map((_, id) => zoneCenter(id))) {
      const queue = [[Math.round(x / step), Math.round(z / step)] as const];
      if (seen.has(String(queue[0]))) continue;
      seen.add(String(queue[0]));
      const mine: Point[] = [];
      for (let head = 0; head < queue.length; head++) {
        const [i, j] = queue[head]!;
        mine.push({ x: i * step, z: j * step });
        for (const next of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as const) if (!seen.has(String(next)) && ocean.shoreAt(next[0] * step, next[1] * step) > 0) { seen.add(String(next)); queue.push(next); }
      }
      lands.push(mine);
    }
    expect(lands).toHaveLength(islands.length);
  });
  it("na każdy nadmorski heks da się dopłynąć", () => {
    const start = from(ocean, 0, { x: -1, z: 0 });
    for (const zone of coasts) expect(route(ocean, start, zone), zones[zone]!.name).not.toBeNull();
  }, 60_000);
  it("łódź przybija na suchym brzegu, a gracz sięga do niej po zejściu na ląd", () => {
    for (const zone of coasts) {
      const walker = walkerOn(zone);
      for (let i = 0; i < 6; i++) {
        const spot = land.landing(from(ocean, zone, { x: Math.cos(i * 1.05), z: Math.sin(i * 1.05) })), angle = seaward(ocean, spot);
        expect(isCoastal(zoneUnder(spot))).toBe(true);
        expect(land.shoreAt(spot.x, spot.z)).toBeLessThan(16);
        const place = walker.clearSpot(spot, { x: Math.sin(angle), z: Math.cos(angle) }, 2.3) ?? spot;
        walker.setBlocks([{ ...place, radius: 2.3 }]);
        const player = besideBoat(walker, place, angle);
        expect(land.heightAt(player.x, player.z)).toBeGreaterThan(0.3);
        expect(Math.hypot(player.x - place.x, player.z - place.z)).toBeLessThan(12);
        // Kamera za plecami, zwrócona w głąb lądu, nie może wejść w żagiel.
        const eye = { x: player.x + Math.sin(angle) * 6.4, z: player.z + Math.cos(angle) * 6.4 };
        expect(Math.hypot(eye.x - place.x, eye.z - place.z)).toBeGreaterThan(3);
        walker.setBlocks([]);
      }
    }
  }, 60_000);
});

describe("sterowanie", () => {
  const ocean = createOcean(worldOf(7).land), open: Ocean = { ...ocean, items: [], shoreAt: () => -60 };
  const run = (id: BoatId, wish: Point, seconds: number, boat: Voyage = { x: 0, z: 0, heading: 0, speed: 0 }, sea = open) => {
    let hit = 0;
    for (let t = 0; t < seconds; t += 0.05) { const step = steer(boat, wish, 0.05, id, sea); boat = step.boat; hit = Math.max(hit, step.hit); }
    return { boat, hit };
  };
  it("proa jest najszybsza, kanu najszybciej zawraca, a kuter wytrzyma najwięcej", () => {
    const ids = Object.keys(boatTypes) as BoatId[], ranked = (score: (id: BoatId) => number) => [...ids].sort((a, b) => score(b) - score(a))[0];
    expect(ranked((id) => run(id, { x: 0, z: 1 }, 20).boat.z)).toBe("proa");
    expect(ranked((id) => -Math.abs(Math.PI - Math.abs(run(id, { x: 0.05, z: -1 }, 1.8).boat.heading)))).toBe("canoe");
    expect(ranked((id) => boatTypes[id].hull)).toBe("cutter");
  });
  it("bez żagla łódź powoli staje", () => {
    const boat = run("cutter", { x: 0, z: 1 }, 10).boat;
    expect(boat.speed).toBeGreaterThan(8);
    expect(run("cutter", { x: 0, z: 0 }, 10, boat).boat.speed).toBeLessThan(0.1);
  });
  it("uderzenie dziobem w skałę boli i zatrzymuje, a otarcie nie", () => {
    const rock = { ...ocean.items.find((o) => o.radius > 0)!, x: 0, z: 40, radius: 3 }, sea = { ...open, items: [rock] };
    const crash = run("proa", { x: 0, z: 1 }, 6, undefined, sea);
    expect(crash.hit).toBeGreaterThan(6);
    expect(run("proa", { x: 0, z: 1 }, 8, { x: 4.65, z: 0, heading: 0, speed: 0 }, sea)).toMatchObject({ hit: 0 });
  });
  it("łódź nie wjeżdża na ląd ani poza mapę, a mimo to zawsze może odpłynąć", () => {
    const start = from(ocean, 0, { x: -1, z: 0 }), ashore = run("proa", { x: 1, z: 0 }, 30, start, { ...ocean, items: [] }).boat;
    expect(ocean.shoreAt(ashore.x, ashore.z)).toBeLessThan(-5);
    const back = run("proa", { x: -1, z: 0 }, 60, ashore, { ...ocean, items: [] }).boat;
    expect(back.x).toBeLessThan(start.x - 100);
    const far = run("proa", { x: -1, z: 0 }, 200, start, { ...ocean, items: [] }).boat;
    expect(Math.hypot(far.x - seaCenter.x, far.z - seaCenter.z)).toBeLessThanOrEqual(SEA_RADIUS + 0.01);
  });
  it("w pobliżu lądu można przybić, zanim łódź stanie na mieliźnie", () => {
    for (const zone of coasts) {
      const boat = from(ocean, zone, { x: 0.7, z: 0.7 }), home = worldOf(7).land.landing(boat), length = Math.hypot(home.x - boat.x, home.z - boat.z);
      const stuck = run("canoe", { x: (home.x - boat.x) / length, z: (home.z - boat.z) / length }, 12, boat, { ...ocean, items: [] }).boat;
      expect(ocean.shoreAt(stuck.x, stuck.z)).toBeGreaterThan(-DOCK);
      expect(zones[nearestShore(stuck)]!.island).toBe(zones[zone]!.island);
    }
  });
  it("autopilot dopływa każdą łodzią na najdalszą wyspę, omijając rafy", () => {
    for (const id of Object.keys(boatTypes) as BoatId[]) {
      let boat = from(ocean, 0, { x: -1, z: 0 }), next = 1, hits = 0;
      const path = route(ocean, boat, 14)!;
      for (let t = 0; t < 2400 && next < path.length; t += 0.05) {
        while (next < path.length && Math.hypot(path[next]!.x - boat.x, path[next]!.z - boat.z) < 9) next++;
        const goal = path[Math.min(next, path.length - 1)]!, d = Math.hypot(goal.x - boat.x, goal.z - boat.z);
        const step = steer(boat, { x: ((goal.x - boat.x) / d) * 0.8, z: ((goal.z - boat.z) / d) * 0.8 }, 0.05, id, ocean);
        boat = step.boat;
        if (step.hit) hits++;
      }
      expect(next, id).toBe(path.length);
      expect(hits, id).toBeLessThan(3);
    }
  });
});
