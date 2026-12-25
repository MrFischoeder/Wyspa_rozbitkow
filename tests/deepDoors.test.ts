import { afterAll, describe, expect, it } from "vitest";
import { OLD_SITES, sites } from "../src/game/data/sites";
import { placeIslands } from "../src/game/data/zones";
import { rollLayout } from "../src/game/layout";
import { doorwaysOf, goesIn, goesOut, interiorBelow } from "../src/world/doors";
import { createLand } from "../src/world/field";
import type { Point } from "../src/world/hex";
import { createWalker, doorstep } from "../src/world/walker";

// Nowe jaskinie są tylko w nowych światach, więc te testy liczą w układzie nowej gry.
placeIslands(rollLayout(7));
const land = createLand(7), above = createWalker(land, []), doors = doorwaysOf(land);
afterAll(() => placeIslands(null));

describe("wejścia do nowych jaskiń", () => {
  it.each(sites.map(({ name }, site) => [name, site] as const).slice(OLD_SITES))("%s: stoi na równym terenie, schodzi się nią i wraca", (_, site) => {
    const door = { ...doors.find((o) => o.site === site)!, radius: 1.6 };
    expect(door.x).toBeDefined();
    expect(above.arrival(doorstep(door, 3))).toEqual(doorstep(door, 3));
    for (let i = 0; i < 8; i++) expect(Math.abs(land.heightAt(door.x + Math.cos(i) * 5, door.z + Math.sin(i) * 5) - door.y)).toBeLessThan(0.6);
    const interior = interiorBelow(land, site), below = createWalker(interior, []), inward = { x: -Math.sin(door.turn), z: -Math.cos(door.turn) }, back = { x: -inward.x, z: -inward.z };
    let p: Point = { x: door.x - inward.x * 2.5, z: door.z - inward.z * 2.5 }, steps = 0;
    const move = (walker: typeof above, way: Point) => { p = walker.step(p, way, 0.05); expect(++steps).toBeLessThan(2000); };
    while (!goesIn(door, p, above.footing(p))) move(above, inward);
    while (Math.hypot(p.x - interior.start.x, p.z - interior.start.z) > 0.5) move(below, inward);
    while (!goesOut(interior, p)) move(below, back);
    expect(goesIn(door, p, above.footing(p))).toBe(false);
  });
});
