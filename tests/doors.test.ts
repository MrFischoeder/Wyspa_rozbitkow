import { describe, expect, it } from "vitest";
import { OLD_SITES, sites } from "../src/game/data/sites";
import { doorwaysOf, goesIn, goesOut, interiorBelow, moveBelow } from "../src/world/doors";
import { createLand } from "../src/world/field";
import type { Point } from "../src/world/hex";
import { createInterior, descents, furnish, TILE } from "../src/world/interior";
import { createWalker } from "../src/world/walker";

const cases = [7, 42].flatMap((seed) => { const land = createLand(seed); return sites.slice(0, OLD_SITES).map(({ kind }, site) => ({ land, site, kind, name: `seed ${seed}, ${kind} ${site}` })); });

const caves = cases.filter((o) => o.kind === "cave");

describe.each(cases)("$name", ({ land, site, kind }) => {
  const door = doorwaysOf(land).find((o) => o.site === site)!, interior = interiorBelow(land, site), items = furnish(interior);
  const above = createWalker(land, []), below = createWalker(interior, items);
  const front = { x: door.x + Math.sin(door.turn) * 2.5, z: door.z + Math.cos(door.turn) * 2.5 }, inward = { x: -Math.sin(door.turn), z: -Math.cos(door.turn) };

  it("z powierzchni schodzi się prosto pod ziemię i tą samą drogą wraca", () => {
    let p: Point = front, y = above.footing(p), steps = 0;
    const move = (walker: typeof above, way: Point) => {
      const next = walker.step(p, way, 0.05), height = walker.footing(next);
      // Żadnego przeskoku, ani w bok, ani w górę czy w dół.
      expect(Math.hypot(next.x - p.x, next.z - p.z)).toBeLessThan(0.21);
      expect(Math.abs(height - y)).toBeLessThan(0.35);
      p = next;
      y = height;
      expect(++steps).toBeLessThan(2000);
    };
    while (!goesIn(door, p, y)) move(above, inward);
    expect(goesOut(interior, p)).toBe(false);
    while (Math.hypot(p.x - interior.start.x, p.z - interior.start.z) > 0.5) move(below, inward);
    expect(y).toBeCloseTo(door.y - descents[kind].drop, 1);
    // Strop labiryntu jest pod poziomem gruntu przed ruiną.
    expect(interior.ceilingAt(p.x, p.z)).toBeLessThan(land.heightAt(door.x, door.z));
    const back = { x: -inward.x, z: -inward.z };
    while (!goesOut(interior, p)) move(below, back);
    expect(goesIn(door, p, above.footing(p))).toBe(false);
    for (let n = 0; n < 20; n++) move(above, back);
    expect(Math.hypot(p.x - door.x, p.z - door.z)).toBeGreaterThan(3);
  });

  it("korytarz kryje się w ruinie albo w skale, dopóki nie zejdzie pod ziemię", () => {
    const shell = [...land.ruins, ...land.mounds].find((o) => o.site === site)!;
    for (let away = 2; away < descents[kind].cells * TILE; away += 0.5) for (const side of [-1.9, 0, 1.9]) {
      const p = { x: door.x + inward.x * away + Math.cos(door.turn) * side, z: door.z + inward.z * away - Math.sin(door.turn) * side }, roof = interior.ceilingAt(p.x, p.z);
      if (roof < land.heightAt(p.x, p.z)) continue;
      expect(shell.distance(p), `${away} m za drzwiami`).toBeLessThan(1.7);
      expect((shell.topAt(p) ?? Infinity) + 0.01).toBeGreaterThan(Math.min(roof, door.y + 0.5));
    }
  });

  it("rzeczy są te same co we własnym układzie wnętrza, tylko przestawione na mapę", () => {
    const own = furnish(createInterior(land.seed, site));
    expect(items.map(({ id, kind }) => [id, kind])).toEqual(own.map(({ id, kind }) => [id, kind]));
    for (const [i, o] of items.entries()) {
      const p = interior.toWorld(own[i]!.x, own[i]!.z);
      expect(Math.hypot(o.x - p.x, o.z - p.z)).toBeLessThan(1e-6);
      // Skały wtopione w ściany i stalaktyty nie leżą na podłodze.
      if (o.kind === "stalactite" || (o.kind === "caveRock" && o.radius === 0)) expect(o.y).toBeCloseTo(own[i]!.y + interior.spot.y, 3);
      else if (o.kind !== "exit") expect(o.y).toBeCloseTo(interior.heightAt(o.x, o.z), 3);
    }
  });

  it("miejsce z dawnego zapisu przechodzi na mapę, a nowe zostaje", () => {
    const { start } = interior.local, moved = moveBelow(interior, start);
    expect(Math.hypot(moved.x - interior.start.x, moved.z - interior.start.z)).toBeLessThan(1e-6);
    expect(moveBelow(interior, moved)).toBe(moved);
    expect(interior.margin(moveBelow(interior, { x: 9999, z: 0 }))).toBeGreaterThan(0.3);
    expect(moveBelow(interior, { ...start, y: 1.5 }).y).toBeCloseTo(interior.heightAt(moved.x, moved.z) + 0.5);
  });
});

it.each(caves)("$name: skały wokół wejścia stoją na równym gruncie, zatrzymują z boku, a środkiem prowadzi droga do groty", ({ land, site }) => {
  const rocks = land.mounds.find((o) => o.site === site)!, walker = createWalker(land, []);
  for (const [x, z] of [[-7.6, 0], [7.6, 0], [0, -7.5], [-6.6, 6], [6.6, 6]] as const) { const p = rocks.toWorld(x, z); expect(Math.abs(land.heightAt(p.x, p.z) - rocks.y)).toBeLessThan(0.5); }
  const walk = (x: number, way: number) => {
    let p = rocks.toWorld(x, 14);
    const to = rocks.toWorld(x, 13), from = rocks.toWorld(x, 14);
    for (let n = 0; n < 200; n++) p = walker.step(p, { x: to.x - from.x, z: to.z - from.z }, way);
    return Math.hypot(p.x - rocks.x, p.z - rocks.z);
  };
  // Kto idzie prosto na skrzydło, staje przed skałą.
  expect(walk(5, 0.05)).toBeGreaterThan(7.5);
  expect(walk(0, 0.05)).toBeLessThan(4);
});
