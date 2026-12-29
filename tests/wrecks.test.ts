import { describe, expect, it } from "vitest";
import { between, holds, roomAt, type Beached } from "../src/world/beached";
import type { Position } from "../src/game/state";
import { createWalker } from "../src/world/walker";
import { fromHulk } from "../src/world/hulks";
import { wreckModel } from "../src/models/wrecks";
import type { FieldItem } from "../src/world/fieldItems";
import type { Ground } from "../src/world/field";

// Każdy wrak osobno, na równym gruncie: czy da się dojść wszędzie i czy nic nie blokuje postaci.
const ground = { heightAt: () => 0.4, solid: () => false, margin: () => 99, inset: 0, keep: (p: Position) => ({ x: p.x, z: p.z }) } as unknown as Ground;
const kinds: Beached[] = ["ship", "freighter", "plane"], doors: Record<Beached, { x: number; z: number }> = { ship: { x: -1.5, z: 7 }, freighter: { x: 0.35, z: 5 }, plane: { x: 8, z: -2.5 } };
const setup = (kind: Beached, turn = 0.6) => {
  const wreck = { id: 1, kind, x: 40, z: -30, y: 0, turn, scale: 1, radius: 0 } as FieldItem, walker = createWalker(ground, [wreck]);
  return { walker, hold: walker.wrecks()[0]!, at: (p: { x: number; z: number }) => fromHulk(wreck, p) };
};
const ways = Array.from({ length: 12 }, (_, i) => ({ x: Math.sin((i * Math.PI) / 6), z: Math.cos((i * Math.PI) / 6) }));
/** Wszystkie miejsca, do których da się dojść, razem z drabinami. */
function explore(kind: Beached) {
  const { walker, hold, at } = setup(kind), start: Position = at(doors[kind]), all: Position[] = [start], key = (p: Position) => { const q = hold.inside(p); return `${Math.round(q.x * 4)},${Math.round(q.z * 4)},${p.level ?? 0},${Math.round(walker.footing(p))}`; }, seen = new Set([key(start)]);
  const visit = (p: Position) => { const id = key(p), q = hold.inside(p); if (seen.has(id) || Math.abs(q.x) > 19 || Math.abs(q.z) > 8) return; seen.add(id); all.push(p); };
  for (const p of all) {
    for (const way of ways) visit(walker.step(p, way, 0.09));
    const rungs = walker.rungsBy(p);
    if (rungs) visit(rungs.to);
  }
  return { all, walker, hold, at };
}

describe.each(kinds)("wrak do zwiedzania: %s", (kind) => {
  const { all, walker, hold, at } = explore(kind), spots = all.map((p) => ({ ...hold.inside(p), level: p.level ?? 0, y: walker.footing(p) })), { rooms, decks, hatches, rungs, berths, flights } = holds[kind];
  const reached = (x: number, z: number, level: number, within: number) => spots.some((p) => p.level === level && Math.hypot(p.x - x, p.z - z) < within);
  it("wchodzi się do każdego pokoju, przez każde drzwi i na każdy pokład", () => {
    for (const room of rooms) expect(spots.some((p) => p.level === room.level && p.x > room.x0 + 0.5 && p.x < room.x1 - 0.5 && Math.abs(p.z) < room.half && Math.abs(p.y - room.floor) < 0.1), `pokój ${room.x0}`).toBe(true);
    for (const door of hatches) expect(reached(door.x, door.z, door.level, 0.3), `drzwi ${door.x}`).toBe(true);
    if (decks.length) expect(spots.filter(({ level, y }) => level === 1 && Math.abs(y - decks[0]!.top) < 0.1).length).toBeGreaterThan(200);
    for (const { x0, x1, z0, z1 } of flights) for (const t of [0.15, 0.5, 0.85]) expect(spots.some((p) => Math.abs(p.x - (x0 + (x1 - x0) * t)) < 0.3 && p.z > z0 && p.z < z1 && p.level === 0), `schody ${x0} ${t}`).toBe(true);
    for (const { foot, head } of rungs) { expect(reached(foot.x, foot.z, 0, 0.6)).toBe(true); expect(reached(head.x, head.z, 1, 0.6)).toBe(true); }
  });
  it("do każdej rzeczy w środku da się sięgnąć", () => {
    for (const berth of berths) expect(spots.some((p) => Math.abs(p.y - berth.y) < 0.6 && Math.hypot(p.x - berth.x, p.z - berth.z) < 1.5), `miejsce ${berth.x}, ${berth.z}`).toBe(true);
  });
  it("z żadnego miejsca nie ma pułapki: zawsze da się odejść i nigdy nie wychodzi się przez ścianę", () => {
    const jumps: string[] = [];
    for (const p of all) {
      const stood = walker.footing(p), next = ways.map((way) => walker.step(p, way, 0.09));
      expect(next.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) > 0.12).length, JSON.stringify(hold.inside(p))).toBeGreaterThanOrEqual(2);
      // Krok nigdy nie przeskakuje pokładu ani nie zrzuca z wysokości.
      for (const q of next) if (Math.abs(walker.footing(q) - stood) > 0.95 || Math.hypot(q.x - p.x, q.z - p.z) > 0.75) { const a = hold.inside(p), b = hold.inside(q); jumps.push(`${a.x.toFixed(1)},${a.z.toFixed(1)},${p.level ?? 0} → ${b.x.toFixed(1)},${b.z.toFixed(1)},${q.level ?? 0}`); }
    }
    expect([...new Set(jumps)]).toEqual([]);
  });
  it("schody same zmieniają pokład, a zamknięte drzwi zatrzymują tylko obcych", () => {
    for (const { x0, x1, z0, z1, to } of flights) {
      let p: Position = at({ x: x0 + Math.sign(x0 - x1) * 0.3, z: (z0 + z1) / 2 });
      const end = at({ x: x1 + Math.sign(x1 - x0) * 0.8, z: (z0 + z1) / 2 }), home = p;
      const walk = (goal: Position) => { for (let i = 0; i < 90; i++) { const away = Math.hypot(goal.x - p.x, goal.z - p.z); if (away < 0.15) break; p = walker.step(p, { x: (goal.x - p.x) / away, z: (goal.z - p.z) / away }, 0.05); } };
      walk(end);
      expect(p.level).toBe(1);
      expect(walker.footing(p)).toBeCloseTo(to, 1);
      walk(home);
      expect(p.level ?? 0).toBe(0);
      expect(walker.footing(p)).toBeLessThan(1.4);
    }
    const door = hatches[0]!, go = (stranger: boolean) => { let p: Position = at({ x: door.x + 1, z: door.z }); const way = at({ x: door.x - 1, z: door.z }), d = { x: (way.x - p.x) / 2, z: (way.z - p.z) / 2 }; for (let i = 0; i < 30; i++) p = walker.step(p, d, 0.05, stranger); return hold.inside(p).x; };
    expect(go(false)).toBeLessThan(door.x - 0.5);
    expect(go(true)).toBeGreaterThan(door.x + 0.3);
  });
  it("rozpoznaje, kiedy gracz jest w środku, a model mieści się w limicie", () => {
    expect(roomAt(kind, { x: rooms[0]!.x0 + 1, z: 0 }, 0)).toBe(0);
    expect(roomAt(kind, doors[kind], 0)).toBe(-1);
    expect(between(rooms[0]!, rooms[1]!, rooms[0]!.x0 - 2)).toBe(rooms[1]!.x1 <= rooms[0]!.x0);
    expect(between(rooms[0]!, rooms[1]!, rooms[0]!.x1 + 2)).toBe(false);
    const model = wreckModel(kind), size = (one: (typeof model)["hull"] | null) => (one ? one.getAttribute("position").count / 3 : 0);
    expect(size(model.hull) + size(model.house)).toBeLessThan(6500);
    expect(model.rooms).toHaveLength(rooms.length);
    expect(model.rooms.reduce((sum, one) => sum + size(one), 0)).toBeLessThan(6500);
  });
});
