import { describe, expect, it } from "vitest";
import { isRunning, isUnbolted, openHatch, startGenerator } from "../src/game/bunker";
import { insideKey, sites } from "../src/game/data/sites";
import { countItem } from "../src/game/effects";
import { loadGame, SAVE_VERSION } from "../src/game/save";
import { spawnInside } from "../src/world/creatures";
import { interiorBelow } from "../src/world/doors";
import { createLand } from "../src/world/field";
import type { Point } from "../src/world/hex";
import { furnish, TILE, type Interior } from "../src/world/interior";
import { createWalker, isNode, type Walker } from "../src/world/walker";
import { game } from "./helpers";

const bunkers = sites.flatMap(({ kind }, site) => (kind === "bunker" ? [site] : []));

/** Wszystkie miejsca, do których da się dojść na piechotę, co pół metra. */
function reach(interior: Interior, walker: Walker, from: Point): Point[] {
  const seen = new Set<string>(), key = (p: Point) => `${Math.round(p.x * 1.5)},${Math.round(p.z * 1.5)}`, queue = [from];
  seen.add(key(from));
  for (const at of queue) for (let n = 0; n < 8; n++) {
    let p = at;
    for (let k = 0; k < 4; k++) p = walker.step(p, { x: Math.sin((n * Math.PI) / 4), z: Math.cos((n * Math.PI) / 4) }, 0.05);
    if (seen.has(key(p)) || interior.fromDoor(p) < 1) continue;
    seen.add(key(p));
    queue.push(p);
    // Kto wydostanie się poza ściany, chodziłby bez końca.
    if (queue.length > 20_000) throw new Error("wyjście przez ścianę");
  }
  return queue;
}

describe.each([7, 42].flatMap((seed) => { const land = createLand(seed); return bunkers.map((site) => ({ site, land, name: `seed ${seed}, bunkier ${site}` })); }))("$name", ({ land, site }) => {
  const interior = interiorBelow(land, site), items = furnish(interior), walker = createWalker(interior, items), { lift, hatch, generator, drop } = interior.basement!;
  walker.setBlocks([{ ...generator, radius: 0.75 }]);
  const above = reach(interior, walker, interior.start), below = reach(interior, walker, lift.lower);
  const reached = (spots: Point[], p: Point, distance: number) => spots.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < distance);

  it("pieszo nie da się przejść między poziomami, a do obu szybów i generatora można podejść", () => {
    expect(above.some(interior.isLow)).toBe(false);
    expect(below.every(interior.isLow)).toBe(true);
    for (const shaft of [lift, hatch]) {
      expect(reached(above, shaft.upper, 1)).toBe(true);
      expect(reached(below, shaft.lower, 1)).toBe(true);
      expect(walker.footing(shaft.upper) - walker.footing(shaft.lower)).toBeCloseTo(drop, 5);
    }
    expect(reached(above, generator, 1.6)).toBe(true);
  });
  it("dolny poziom jest suchy, a każdy łup da się zabrać", () => {
    for (const p of below) { expect(interior.isFlooded(p)).toBe(false); expect(interior.waterAt(p.x, p.z)).toBe(-Infinity); }
    const loot = items.filter((o) => isNode(o) && interior.isLow(o));
    expect(loot.map(({ kind }) => kind)).toEqual(expect.arrayContaining(["cableDrum", "fuelCan", "crate"]));
    for (const o of loot) expect(below.some((p) => walker.nearest(p)?.id === o.id), o.kind).toBe(true);
  });
  it("kanister do pierwszego uruchomienia leży na górze, obok generatora", () => {
    const can = items.find((o) => o.kind === "fuelCan")!;
    expect(interior.isLow(can)).toBe(false);
    expect(Math.hypot(can.x - generator.x, can.z - generator.z)).toBeLessThan(TILE);
    expect(above.some((p) => walker.nearest(p)?.id === can.id)).toBe(true);
  });
  it("na dole czekają strażnicy, ale nie przy samej windzie", () => {
    const guards = spawnInside(interior).filter((o) => interior.isLow(o));
    expect(guards.length).toBe(5);
    for (const o of guards) for (const { lower } of [lift, hatch]) expect(Math.hypot(o.x - lower.x, o.z - lower.z)).toBeGreaterThan(TILE * 1.5);
  });
});

describe("generator i właz", () => {
  const inside = (more = {}) => game({ zone: 14, site: 3, light: 60, offhand: "torch", ...more });
  it("generator potrzebuje kanistra i światła, a potem pracuje dalej", () => {
    expect(startGenerator(inside({ inventory: [] })).events).toEqual([{ type: "actionRejected", reason: "noFuel" }]);
    expect(startGenerator(inside({ light: 0, hand: null, inventory: [{ id: "fuel", quantity: 1 }] })).events).toEqual([{ type: "actionRejected", reason: "tooDark" }]);
    const { state, events } = startGenerator(inside({ inventory: [{ id: "fuel", quantity: 2 }] }));
    expect(events).toContainEqual({ type: "generatorStarted" });
    expect([countItem(state, "fuel"), isRunning(state), isUnbolted(state)]).toEqual([1, true, false]);
    expect(startGenerator(state).events[0]).toMatchObject({ type: "actionRejected" });
    // W drugim bunkrze trzeba uruchomić osobny generator.
    expect(isRunning({ ...state, site: 6 })).toBe(false);
    expect(loadGame({ getItem: () => JSON.stringify({ version: SAVE_VERSION, state }), setItem: () => {}, removeItem: () => {} })?.gathered[insideKey(3)]).toEqual(state.gathered[insideKey(3)]);
  });
  it("odryglowany właz zostaje otwarty, a poza bunkrem nie ma czego otwierać", () => {
    expect(isUnbolted(openHatch(inside()).state)).toBe(true);
    expect(openHatch(game({ zone: 0, site: 0 })).events[0]).toMatchObject({ type: "actionRejected", reason: "notHere" });
  });
});
