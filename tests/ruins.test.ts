import { describe, expect, it } from "vitest";
import { templates } from "../src/game/plan";
import { worldOf } from "./world";
import { newGame } from "../src/game/state";
import { clearRuins } from "../src/world/relocate";
import type { Point } from "../src/world/hex";
import { createLand } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";
import { inFrontOf, ruinShape, type Ruin } from "../src/world/ruins";
import { doorwaysOf, goesIn } from "../src/world/doors";
import { createWalker, doorstep, isNode } from "../src/world/walker";
import { zoneUnder } from "../src/game/data/zones";

const cases = [7, 42].flatMap((seed) => { const land = createLand(seed); return land.ruins.map((ruin) => ({ seed, land, ruin, name: `seed ${seed}, ${ruin.kind} ${ruin.site}` })); });

it("ruiny są wielkie: 60-100 metrów długości i 20 metrów wysokości, a bunkier ledwo wystaje nad ziemię", () => {
  const size = (kind: Ruin["kind"]) => { const { slabs, bounds } = ruinShape(kind); return { length: Math.max(bounds.w, bounds.d), height: Math.max(...slabs.map((o) => o.top)) }; };
  for (const kind of ["temple", "fort"] as const) {
    expect(size(kind).length).toBeGreaterThanOrEqual(60);
    expect(size(kind).length).toBeLessThanOrEqual(100);
    expect(size(kind).height).toBeGreaterThanOrEqual(20);
  }
  // Nad ziemię wystaje tylko mała część bunkra, a reszta jest pod spodem.
  expect(size("bunker").height).toBeLessThan(10);
  expect(size("bunker").length).toBeLessThan(size("fort").length);
});

describe.each(cases)("$name", ({ land, ruin }) => {
  const zone = zoneUnder(ruin), items = scatterField(land, zone), walker = createWalker(land, items), { bounds, loot } = ruinShape(ruin.kind);
  const outside = ruin.toWorld(bounds.x, bounds.z + bounds.d / 2 + 6);

  it("stoi na równym, suchym gruncie", () => {
    for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
      const p = ruin.toWorld(bounds.x + bounds.w * (i / 10 - 0.5), bounds.z + bounds.d * (j / 10 - 0.5));
      expect(Math.abs(land.heightAt(p.x, p.z) - ruin.y)).toBeLessThan(0.5);
    }
  });

  it("z zewnątrz da się dojść do drzwi i do każdej rzeczy, a w murze nikt nie utknie", () => {
    const cell = 0.5, key = (p: Point) => `${Math.round(p.x / cell)},${Math.round(p.z / cell)},${Math.round(walker.footing(p) / 1.5)}`;
    const start = walker.arrival(outside), seen = new Set([key(start)]), queue: Point[] = [start], reached = new Set<number>();
    let top = 0;
    for (const p of queue) {
      top = Math.max(top, walker.footing(p) - ruin.y);
      const target = walker.nearest(p);
      if (target) reached.add(target.id);
      for (let a = 0; a < 8; a++) {
        const q = walker.step(p, { x: Math.sin((a * Math.PI) / 4), z: Math.cos((a * Math.PI) / 4) }, 0.13);
        if (!ruin.within(q, 8) || seen.has(key(q))) continue;
        // Jeden krok nigdy nie przenosi o piętro.
        if (Math.abs(walker.footing(q) - walker.footing(p)) > 1.5) throw new Error(`skok w ${q.x},${q.z}`);
        seen.add(key(q));
        queue.push(q);
      }
    }
    const door = doorwaysOf(land).find((o) => o.site === ruin.site)!;
    expect(queue.some((p) => goesIn(door, p, walker.footing(p)))).toBe(true);
    const finds = items.filter((o) => isNode(o) && loot.some(([kind, x, z]) => { const p = ruin.toWorld(x, z); return o.kind === kind && Math.hypot(o.x - p.x, o.z - p.z) < 0.1; }));
    expect(finds).toHaveLength(loot.length);
    for (const o of finds) expect(reached.has(o.id), `${o.kind} ${o.id}`).toBe(true);
    expect(top).toBeGreaterThan(ruin.kind === "temple" ? 14.5 : ruin.kind === "fort" ? 12.5 : 4.5);
  }, 30_000);

  it("wyjście z podziemi stawia postać przed drzwiami, a w murach nie stanie dom", () => {
    const front = walker.arrival(doorstep({ ...ruin, radius: 4.4 }, 1.6));
    expect(walker.footing(front)).toBeCloseTo(ruin.y + ruinShape(ruin.kind).door, 1);
    expect(walker.insideRock(ruin.x, ruin.y + 2, ruin.z)).toBe(true);
    for (const o of ruin.guards) expect(ruin.distance(o)).toBeLessThan(3);
  });
});

it("obóz ze starego zapisu, który stoi w murach, przenosi się w całości, a obóz na dziedzińcu zostaje", () => {
  const { land, itemsOf } = worldOf(7), plan = templates[0]!.plan;
  for (const ruin of land.ruins) {
    const zone = zoneUnder(ruin), at = (dx: number, dz: number, turn = 0) => ({ zone, x: ruin.x + dx, z: ruin.z + dz, turn });
    const state = { ...newGame(7), zone, position: { x: ruin.x + 2, z: ruin.z }, houses: [{ place: at(0, 0), plan, built: [] }], buildings: [{ id: "campfire" as const, ...at(7, 0) }], stores: [{ kind: "chest" as const, items: [], ...at(0, 1) }] };
    const after = clearRuins(state, land, itemsOf), walker = createWalker(land, itemsOf(zone)), house = after.houses[0]!.place;
    expect(walker.siteProblem(plan, house)).toBeNull();
    expect(ruin.distance(after.buildings[0]!)).toBeGreaterThan(1);
    for (const moved of [after.buildings[0]!, after.stores[0]!, after.position!]) expect(ruin.within(moved, 0)).toBe(false);
    expect(after.buildings[0]!.x - house.x).toBeCloseTo(7);
    expect(clearRuins(after, land, itemsOf)).toEqual(after);
  }
  const fort = land.ruins.find((ruin) => ruin.kind === "fort")!, yard = fort.toWorld(-2, 25);
  const camp = { ...newGame(7), buildings: [{ id: "campfire" as const, zone: zoneUnder(fort), ...yard, turn: 0 }] };
  expect(clearRuins(camp, land, itemsOf)).toBe(camp);
});

it("kto w starym zapisie stał w miejscu wieży, budzi się przed ruiną, a na murze wolno zostać", () => {
  const { land, itemsOf } = worldOf(7);
  const load = (ruin: Ruin, x: number, z: number) => { const position = ruin.toWorld(x, z); return { position, after: clearRuins({ ...newGame(7), zone: zoneUnder(ruin), position }, land, itemsOf).position }; };
  const of = (kind: Ruin["kind"]) => land.ruins.find((ruin) => ruin.kind === kind)!;
  for (const [kind, x, z] of [["fort", 0, -5], ["fort", -35, -13], ["temple", 0, 0], ["bunker", -10.5, -5.5]] as const) expect(load(of(kind), x, z).after, kind).toEqual(inFrontOf(of(kind)));
  for (const [kind, x, z] of [["fort", 33, 20], ["fort", 35, 55], ["fort", 0, 25], ["temple", 0, 8], ["temple", 0, 20], ["bunker", 5, 0]] as const) { const { position, after } = load(of(kind), x, z); expect(after, kind).toEqual(position); }
  for (const ruin of land.ruins) expect(ruin.topAt(land.fields[zoneUnder(ruin)]!.start)).toBeNull();
});
