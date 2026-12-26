import { describe, expect, it } from "vitest";
import { enterWater, gather, paddle } from "../src/game/actions";
import { DIVE, LIGHT } from "../src/game/data/balance";
import { sites } from "../src/game/data/sites";
import { holdBreath } from "../src/game/diving";
import { loadGame, SAVE_VERSION } from "../src/game/save";
import { airLeft, canBreathe, hasLight } from "../src/game/turn";
import { WADE_DEPTH } from "../src/world/field";
import type { Point } from "../src/world/hex";
import { createInterior, FLOOR, furnish, TILE } from "../src/world/interior";
import { createWalker, SWIM_PACE, WALK_SPEED } from "../src/world/walker";
import { eventsOf, game, rejection } from "./helpers";

const inside = game({ zone: 1, site: 2, offhand: "torch", light: 60 });
const wet = enterWater(inside, true).state;

describe("oddech w zalanym tunelu", () => {
  it("wejście do wody daje pełny wdech i gasi pochodnię, a wyjście kończy pływanie", () => {
    const result = enterWater(inside, true);
    expect(result.state).toMatchObject({ swimming: true, light: 0, tunnel: { breath: DIVE.lungs, under: false } });
    expect(eventsOf(result, "torchSoaked")).toHaveLength(1);
    expect(enterWater(result.state, false).state).toMatchObject({ swimming: false, tunnel: null });
    expect(enterWater(game(), true).state).toMatchObject({ swimming: true, tunnel: null });
  });
  it("pod skałą ubywa powietrza, także z rurką, a przy powierzchni szybko wraca", () => {
    const under = holdBreath({ ...wet, worn: { face: { id: "snorkel", quantity: 1 } } }, 15, true).state;
    expect(canBreathe(under)).toBe(false);
    expect(airLeft(under)).toBe(DIVE.lungs - 15);
    expect(holdBreath(under, 2, false).state.tunnel!.breath).toBe(Math.min(DIVE.lungs, DIVE.lungs - 15 + 2 * DIVE.refill));
  });
  it("bez powietrza gracz się topi, a butla otwiera się sama", () => {
    const drowning = holdBreath(wet, DIVE.lungs + 3, true);
    expect(drowning.state.health).toBe(100 - 3 * DIVE.drowning);
    const saved = holdBreath({ ...wet, worn: { back: { id: "airTank", quantity: 1 } } }, DIVE.lungs + 3, true);
    expect(saved.state).toMatchObject({ health: 100, air: 0 });
    expect(airLeft(saved.state)).toBeCloseTo(DIVE.tank - 3);
  });
  it("latarka świeci także w wodzie", () => {
    const state = paddle({ ...wet, offhand: "flashlight", charge: 60, inventory: [{ id: "flashlight", quantity: 1 }] }, 10, true).state;
    expect(state.charge).toBe(50);
    expect(hasLight(state)).toBe(true);
  });
  it("w wodzie nic się nie zbiera, burza nie sięga, a poza tunelem nie ma wstrzymywania oddechu", () => {
    expect(rejection(gather({ ...wet, offhand: "flashlight", charge: 9, inventory: [{ id: "flashlight", quantity: 1 }] }, { id: 3, kind: "tar" }))).toBe("swimming");
    expect(paddle({ ...wet, weather: "storm" }, 10, true).state.stamina).toBe(paddle({ ...wet, weather: "sunny" }, 10, true).state.stamina);
    expect(rejection(holdBreath(inside, 1, true))).toBe("notHere");
  });
  it("zapis w tunelu działa, a uszkodzony nie", () => {
    const load = (state: unknown, version = SAVE_VERSION) => loadGame({ getItem: () => JSON.stringify({ version, state }), setItem: () => {}, removeItem: () => {} });
    const { tunnel: _tunnel, ...before } = game();
    expect(load(before, 17)?.tunnel).toBeNull();
    const { charge: _charge, ...unpowered } = game();
    expect(load(unpowered, 18)?.charge).toBe(0);
    expect(load({ ...unpowered, inventory: [{ id: "flashlight", quantity: 1 }] }, 18)?.charge).toBe(LIGHT.battery);
    expect(load(wet)).toEqual(wet);
    for (const tunnel of [null, { breath: 99, under: false }, { breath: 5 }]) expect(load({ ...wet, tunnel })).toBeNull();
    expect(load({ ...inside, tunnel: { breath: 5, under: false } })).toBeNull();
  });
});

const flooded = [1, 7, 42].flatMap((seed) => sites.flatMap(({ tunnel }, site) => (tunnel ? [[seed, site] as const] : [])));
describe.each(flooded)("tunel: seed %i, miejsce %i", (seed, site) => {
  const interior = createInterior(seed, site), items = furnish(interior), walker = createWalker(interior, items), tunnel = interior.tunnel!;
  const route: Point[] = [...tunnel.path.map(interior.center), tunnel.chamber];
  /** Płynie środkiem korytarza i zwraca najdłuższy czas bez powietrza. */
  const swim = (from: Point, points: Point[]) => {
    let p = from, under = 0, longest = 0;
    for (const next of points) for (let n = 0; Math.hypot(next.x - p.x, next.z - p.z) > 0.3; n++) {
      expect(n).toBeLessThan(400);
      const before = interior.heightAt(p.x, p.z);
      p = walker.step(p, { x: next.x - p.x, z: next.z - p.z }, 0.05);
      expect(Math.abs(interior.heightAt(p.x, p.z) - before)).toBeLessThan(0.2);
      under = interior.isFlooded(p) ? under + 0.05 : 0;
      longest = Math.max(longest, under);
    }
    return longest;
  };
  it("da się przepłynąć w obie strony, a gra dobrze podaje czas", () => {
    const seconds = tunnel.length / (WALK_SPEED * SWIM_PACE), there = swim(tunnel.mouth, route), back = swim(tunnel.chamber, [...route].reverse().slice(1).concat(tunnel.mouth));
    for (const time of [there, back]) expect(Math.abs(time - seconds)).toBeLessThan(2.5 + seconds * 0.05);
    // Najdłuższy tunel wymaga płetw albo butli, pozostałe tylko wdechu.
    if (site === 5) {
      expect(seconds).toBeGreaterThan(DIVE.lungs);
      expect(seconds / DIVE.fins).toBeLessThan(DIVE.lungs);
    } else expect(seconds).toBeLessThan(DIVE.lungs * 0.75);
  });
  it("pod wodą jest głęboko i bez powietrza, a komora jest sucha", () => {
    const deep = tunnel.path.slice(3, -3).map(interior.center);
    expect(deep).toHaveLength(sites[site]!.tunnel!.cells);
    expect(new Set(interior.annex.map(({ i, j }) => `${i},${j}`)).size).toBe(interior.annex.length);
    for (const p of deep) expect(interior.isFlooded(p) && interior.heightAt(p.x, p.z) < WADE_DEPTH).toBe(true);
    expect(interior.isFlooded(tunnel.chamber)).toBe(false);
    expect(interior.heightAt(tunnel.chamber.x, tunnel.chamber.z)).toBe(FLOOR);
  });
  it("łupy leżą w komorze, w zasięgu ręki", () => {
    const { loot } = sites[site]!.tunnel!, near = (o: Point) => Math.max(Math.abs(o.x - tunnel.chamber.x), Math.abs(o.z - tunnel.chamber.z)) < TILE * 1.5, found = items.filter(near);
    expect(found.map(({ kind }) => kind)).toEqual(loot);
    for (const o of found) {
      expect(Math.max(Math.abs(o.x - tunnel.chamber.x), Math.abs(o.z - tunnel.chamber.z))).toBeLessThan(TILE * 1.5 - o.radius);
      let p = tunnel.chamber;
      for (let n = 0; n < 60 && walker.nearest(p)?.id !== o.id; n++) p = walker.step(p, { x: o.x - p.x, z: o.z - p.z }, 0.05);
      expect(walker.nearest(p)?.id).toBe(o.id);
    }
  });
});
