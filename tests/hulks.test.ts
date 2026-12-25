import { isAttached } from "../src/world/crates";
import { STRAND } from "../src/world/fieldItems";
import { describe, expect, it } from "vitest";
import { standing, hulkName, hulks, isHulk } from "../src/game/data/hulks";
import { fromHulk, hulkShapes } from "../src/world/hulks";
import { isNode, isEntrance } from "../src/world/walker";
import { placeIslands } from "../src/game/data/zones";
import { rollLayout } from "../src/game/layout";
import { worldOf } from "./world";

placeIslands(rollLayout(7));

it("każdy wrak ma dość miejsc na swoje łupy", () => {
  for (const { kind, loot } of hulks) expect(loot.length).toBeLessThanOrEqual(hulkShapes[kind].spots.length);
  expect(hulkName(3, "plane")).toBe("Rozbity samolot");
});

describe.each([1, 7, 42].flatMap((seed) => [...new Set(standing.map(({ zone }) => zone))].map((zone) => [seed, zone] as const)))("wraki: seed %i, heks %i", (seed, zone) => {
  const { land, itemsOf, walkerOn } = worldOf(seed), items = itemsOf(zone), walker = walkerOn(zone), found = items.filter(({ kind }) => isHulk(kind));
  it("leżą wszystkie, na suchym i wolnym miejscu, z dala od reszty", () => {
    expect(found.map(({ kind }) => kind)).toEqual(standing.filter((hulk) => hulk.zone === zone).map(({ kind }) => kind));
    for (const wreck of found) for (const { radius, ...p } of hulkShapes[wreck.kind as "plane"].hull) {
      const at = fromHulk(wreck, p);
      expect(land.heightAt(at.x, at.z)).toBeGreaterThan(-1.5);
      expect(items.some((o) => o.kind !== "hull" && !isAttached(o.kind) && (o.radius > 0 || (isNode(o) && o.kind !== "bush") || isEntrance(o)) && Math.hypot(o.x - at.x, o.z - at.z) < o.radius + radius)).toBe(false);
    }
  });
  it("do każdego łupu da się podejść i go zabrać, a przez kadłub nie da się przejść", () => {
    for (const wreck of found) {
      const { loot } = standing.filter((hulk) => hulk.zone === zone)[found.indexOf(wreck)]!, first = items.indexOf(wreck) + 1 + hulkShapes[wreck.kind as "plane"].hull.length, mine = items.slice(first, first + loot.length);
      expect(mine.map(({ kind }) => kind)).toEqual(loot);
      for (const o of mine) {
        const spots = Array.from({ length: 12 }, (_, i) => ({ x: o.x + Math.cos(i * 0.524) * (o.radius + 0.9), z: o.z + Math.sin(i * 0.524) * (o.radius + 0.9) }));
        expect(spots.some((p) => walker.nearest(p)?.id === o.id && walker.arrival(p).x === p.x), o.kind).toBe(true);
      }
      const { x, z } = fromHulk(wreck, { x: 0, z: 6 });
      let p = { x, z };
      for (let i = 0; i < 100; i++) p = walker.step(p, { x: wreck.x - x, z: wreck.z - z }, 0.05);
      expect(Math.hypot(p.x - wreck.x, p.z - wreck.z)).toBeGreaterThan(1.3);
    }
  });
});

describe.each([1, 7, 42])("statek ze startu: seed %i", (seed) => {
  const { land, itemsOf, walkerOn } = worldOf(seed), zone = land.fields.findIndex(({ wreck }) => wreck !== null), items = itemsOf(zone), walker = walkerOn(zone), ship = items.find(({ kind }) => kind === "wreck")!;
  const at = (across: number, along: number) => ({ x: ship.x + Math.cos(ship.turn) * across + Math.sin(ship.turn) * along, z: ship.z - Math.sin(ship.turn) * across + Math.cos(ship.turn) * along });
  it("leży dziobem w stronę lądu, a po kadłubie są już tylko zioła, worek, kompas z mapą, kokosy i drobiazgi przy plaży", () => {
    expect(land.shoreAt(at(0, 5).x, at(0, 5).z)).toBeGreaterThan(land.shoreAt(at(0, -5).x, at(0, -5).z) + 4);
    expect(items.filter(({ kind }) => !["boulder", "washedPlank", "sewingBox", "agavePlant", "aloePlant", "guacoPlant", "firstAidBox", "compassCase", "mapCase", "oldSack", "coconut", "redBerryBush", "wolfBerryBush", "mintPatch", "plantainPatch", "boleteRing", "amanitaRing", ...STRAND.finds.map(([one]) => one as string)].includes(kind)).slice(-5).map(({ kind }) => kind)).toEqual(Array(5).fill("hull"));
  });
  it("nie da się przez niego przejść, a nic w nim nie leży", () => {
    for (const along of [-4, 0, 4]) {
      let p = at(6, along);
      const to = at(-6, along);
      for (let i = 0; i < 60; i++) p = walker.step(p, { x: (to.x - p.x) / 12, z: (to.z - p.z) / 12 }, 0.05);
      const local = (p.x - ship.x) * Math.cos(ship.turn) - (p.z - ship.z) * Math.sin(ship.turn);
      expect(Math.abs(local)).toBeGreaterThan(1.2);
    }
    for (const hull of items.filter(({ kind }) => kind === "hull")) expect(items.some((o) => o.kind !== "hull" && isNode(o) && o.kind !== "bush" && Math.hypot(o.x - hull.x, o.z - hull.z) < hull.radius + 0.4)).toBe(false);
  });
});
