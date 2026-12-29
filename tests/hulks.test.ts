import type { Position } from "../src/game/state";
import { holds, isBeached } from "../src/world/beached";
import { isAttached } from "../src/world/crates";
import { STRAND } from "../src/world/fieldItems";
import { describe, expect, it } from "vitest";
import { hulkName, hulks, isHulk, standing as fixed, strandings } from "../src/game/data/hulks";
import { fromHulk, hulkShapes } from "../src/world/hulks";
import { isNode, isEntrance } from "../src/world/walker";
import { placeIslands } from "../src/game/data/zones";
import { rollLayout } from "../src/game/layout";
import { worldOf } from "./world";

placeIslands(rollLayout(7));
const standing = [...fixed, ...strandings];
/** Punkt mapy w układzie wraku. */
const local = (o: { x: number; z: number; turn: number }, p: { x: number; z: number }) => ({ x: (p.x - o.x) * Math.cos(o.turn) - (p.z - o.z) * Math.sin(o.turn), z: (p.x - o.x) * Math.sin(o.turn) + (p.z - o.z) * Math.cos(o.turn) });

it("każdy wrak ma dość miejsc na swoje łupy", () => {
  for (const { kind, loot } of [...hulks, ...strandings]) expect(loot.length).toBeLessThanOrEqual(hulkShapes[kind].spots.length);
  expect(hulkName(3, "plane")).toBe("Rozbity samolot");
});

/** Miejsce, w którym burta nie ma przejścia. */
const aside = (kind: string) => (kind === "plane" ? -3 : isBeached(kind) ? 6 : 0);

describe.each([1, 7, 42].flatMap((seed) => [...new Set(standing.map(({ zone }) => zone))].map((zone) => [seed, zone] as const)))("wraki: seed %i, heks %i", (seed, zone) => {
  const { land, itemsOf, walkerOn } = worldOf(seed), items = itemsOf(zone), walker = walkerOn(zone), found = items.filter(({ kind }) => isHulk(kind));
  it("leżą wszystkie, na suchym i wolnym miejscu, z dala od reszty", () => {
    expect(found.map(({ kind }) => kind)).toEqual(standing.filter((hulk) => hulk.zone === zone).map(({ kind }) => kind));
    for (const wreck of found) for (const { radius, ...p } of hulkShapes[wreck.kind as "plane"].hull) {
      const at = fromHulk(wreck, p);
      expect(land.heightAt(at.x, at.z)).toBeGreaterThan(-1.5);
      expect(items.some((o) => o.kind !== "hull" && !(isBeached(wreck.kind) && Math.abs(local(wreck, o).z) < 3.4 && Math.abs(local(wreck, o).x) < 15) && !isAttached(o.kind) && (o.radius > 0 || (isNode(o) && o.kind !== "bush") || isEntrance(o)) && Math.hypot(o.x - at.x, o.z - at.z) < o.radius + radius)).toBe(false);
    }
  });
  it("do każdego łupu da się podejść i go zabrać, a przez kadłub nie da się przejść", () => {
    for (const wreck of found) {
      const { loot } = standing.filter((hulk) => hulk.zone === zone)[found.indexOf(wreck)]!, first = items.indexOf(wreck) + 1 + hulkShapes[wreck.kind as "plane"].hull.length, mine = items.slice(first, first + loot.length);
      expect(mine.map(({ kind }) => kind)).toEqual(loot);
      for (const o of mine) {
        const spots = Array.from({ length: 12 }, (_, i) => ({ x: o.x + Math.cos(i * 0.524) * (o.radius + 0.9), z: o.z + Math.sin(i * 0.524) * (o.radius + 0.9) }));
        expect(spots.some((p) => [p, { ...p, level: 1 as const }].some((q) => walker.nearest(q)?.id === o.id && walker.arrival(q).x === q.x)), o.kind).toBe(true);
      }
      // Kadłub zatrzymuje od strony morza, a do statku wchodzi się tylko przez dziurę albo przełom.
      const { x, z } = fromHulk(wreck, { x: aside(wreck.kind), z: -6 }), to = fromHulk(wreck, { x: aside(wreck.kind), z: 0 });
      let p = { x, z };
      for (let i = 0; i < 100; i++) p = walker.step(p, { x: to.x - x, z: to.z - z }, 0.05);
      expect(Math.hypot(p.x - to.x, p.z - to.z)).toBeGreaterThan(1.3);
    }
  });
  it("do statku da się wejść pieszo i dojść do każdej rzeczy w środku", () => {
    for (const wreck of found) if (isBeached(wreck.kind)) {
      const { berths } = holds[wreck.kind], door = fromHulk(wreck, { ship: { x: -1.5, z: 6.5 }, freighter: { x: 0.3, z: 6 }, plane: { x: 8, z: -1.5 } }[wreck.kind]), key = (p: Position) => `${Math.round(p.x * 2.5)},${Math.round(p.z * 2.5)},${p.level ?? 0}`;
      const from = walker.arrival(door), seen = new Set([key(from)]), all = [from], reached = new Set<number>();
      const inside = items.filter((o) => isNode(o) && !isAttached(o.kind) && o.y > wreck.y + 0.9 && berths.some((berth) => { const p = fromHulk(wreck, berth); return Math.hypot(p.x - o.x, p.z - o.z) < 0.01; }));
      expect(inside.length).toBeGreaterThanOrEqual(5);
      const wires = items.filter((o) => o.kind === "hangingWire" && Math.hypot(o.x - wreck.x, o.z - wreck.z) < 10);
      expect(wires).toHaveLength(wreck.kind === "plane" ? 1 : 2);
      for (const p of all) {
        const near = walker.nearest(p);
        if (near) reached.add(near.id);
        for (let i = 0; i < 8; i++) {
          const to = walker.step(p, { x: Math.sin(i * Math.PI / 4), z: Math.cos(i * Math.PI / 4) }, 0.14), id = key(to);
          if (seen.has(id) || Math.hypot(to.x - wreck.x, to.z - wreck.z) > 20) continue;
          seen.add(id);
          all.push(to);
        }
      }
      // Przez burtę niczego się nie sięgnie: za skrzynią, po drugiej stronie blachy, gracz widzi najwyżej to, co na niej wisi.
      for (const o of inside) for (const z of [-1, 1]) { const p = fromHulk(wreck, { x: local(wreck, o).x, z: z * 4.1 }); expect(inside).not.toContainEqual(expect.objectContaining({ id: walker.nearest(p)?.id })); }
      expect([...inside, ...wires].filter(({ id }) => !reached.has(id)).map(({ kind, x, z }) => ({ kind, ...local(wreck, { x, z }) }))).toEqual([]);
    }
  });
});

describe.each([1, 7, 42])("statek ze startu: seed %i", (seed) => {
  const { land, itemsOf, walkerOn } = worldOf(seed), zone = land.fields.findIndex(({ wreck }) => wreck !== null), items = itemsOf(zone), walker = walkerOn(zone), ship = items.find(({ kind }) => kind === "wreck")!;
  const at = (across: number, along: number) => ({ x: ship.x + Math.cos(ship.turn) * across + Math.sin(ship.turn) * along, z: ship.z - Math.sin(ship.turn) * across + Math.cos(ship.turn) * along });
  it("leży dziobem w stronę lądu, a po kadłubie są już tylko zioła, worek, kompas z mapą, kokosy i drobiazgi przy plaży", () => {
    expect(land.shoreAt(at(0, 5).x, at(0, 5).z)).toBeGreaterThan(land.shoreAt(at(0, -5).x, at(0, -5).z) + 4);
    expect(items.filter(({ kind }) => !["boulder", "gourdVine", "washedPlank", "sewingBox", "agavePlant", "aloePlant", "guacoPlant", "firstAidBox", "compassCase", "mapCase", "oldSack", "coconut", "redBerryBush", "wolfBerryBush", "mintPatch", "plantainPatch", "boleteRing", "amanitaRing", ...STRAND.finds.map(([one]) => one as string)].includes(kind)).slice(-5).map(({ kind }) => kind)).toEqual(Array(5).fill("hull"));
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
