import { isFence } from "../game/data/raid";
import type { Building, GameState, Place } from "../game/state";
import type { Ground } from "./field";
import type { Point } from "./hex";
import type { Leaf } from "./home";
import type { Block } from "./walker";

// Palisada, bramy i pale: odcinki tej samej długości, które dostawia się koniec do końca. Bez Three.js.

/** Długość odcinka w metrach. */
export const SPAN = 2.4;
const HALF = SPAN / 2;
export type Spot = Omit<Place, "zone">;
/** Końce odcinka. Mur biegnie w poprzek strony, w którą patrzy. */
export const endsOf = ({ x, z, turn }: Spot): [Point, Point] => [{ x: x + Math.cos(turn) * HALF, z: z - Math.sin(turn) * HALF }, { x: x - Math.cos(turn) * HALF, z: z + Math.sin(turn) * HALF }];
/** Odległość od linii odcinka. */
export function awayFrom(one: Spot, p: Point): number {
  const dx = p.x - one.x, dz = p.z - one.z, along = Math.max(-HALF, Math.min(HALF, dx * Math.cos(one.turn) - dz * Math.sin(one.turn)));
  return Math.hypot(dx - along * Math.cos(one.turn), dz + along * Math.sin(one.turn));
}
/** Koła, które zatrzymują postać. Przez bramę przechodzą swoi, a pale tylko ranią. */
export const fenceBlocks = (one: Building): Block[] => (one.id === "spikes" ? [] : [-2, -1, 0, 1, 2].map((n) => ({ x: one.x + (Math.cos(one.turn) * n * SPAN) / 5, z: one.z - (Math.sin(one.turn) * n * SPAN) / 5, radius: 0.3, low: true, ...(one.id === "gate" && { gate: true }) })));

const same = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z) < 0.3;
/** Końce, do których nic jeszcze nie dostawiono. */
export function freeEnds(buildings: readonly Building[]): { at: Point; of: Building }[] {
  const all = buildings.filter(({ id }) => isFence(id));
  return all.flatMap((of) => endsOf(of).filter((at) => !all.some((other) => other !== of && endsOf(other).some((end) => same(end, at)))).map((at) => ({ at, of })));
}
/** Czy odcinek stanie w tym miejscu: na suchym, niezbyt stromym gruncie, nie w drzewie ani w budowli. Obok innych odcinków wolno. */
function fits(field: Pick<Ground, "heightAt">, spot: Spot, buildings: readonly Building[], obstacles: readonly (Block & { fence?: boolean })[]): boolean {
  const points = [-1, -0.5, 0, 0.5, 1].map((n) => ({ x: spot.x + Math.cos(spot.turn) * HALF * n, z: spot.z - Math.sin(spot.turn) * HALF * n })), heights = points.map((p) => field.heightAt(p.x, p.z));
  return Math.min(...heights) > 0.1 && Math.max(...heights) - Math.min(...heights) < 1.5 && obstacles.every((o) => o.radius === 0 || o.low || awayFrom(spot, o) > o.radius + 0.12) &&
    buildings.every((o) => !isFence(o.id) || (awayFrom(o, spot) > 0.7 && !(same(endsOf(o)[0], endsOf(spot)[0]) && same(endsOf(o)[1], endsOf(spot)[1]))));
}
/** Miejsce na następny odcinek: przy wolnym końcu obok gracza, w stronę, w którą patrzy, a gdy żadnego nie ma, tuż przed nim. */
export function fenceSpot(field: Pick<Ground, "heightAt">, buildings: readonly Building[], from: Point, way: Point, obstacles: readonly Block[], alone = true): Spot | null {
  const near = freeEnds(buildings).filter(({ at }) => Math.hypot(at.x - from.x, at.z - from.z) < 3.4), length = Math.hypot(way.x, way.z) || 1, look = { x: way.x / length, z: way.z / length };
  const found = near.flatMap(({ at, of }) => {
    // Odcinek może iść dalej prosto albo skręcić co 22,5 stopnia.
    const out = Math.atan2(at.x - of.x, at.z - of.z);
    return [0, 1, -1, 2, -2, 3, -3, 4, -4].map((n) => {
      const angle = out + (n * Math.PI) / 8, dx = Math.sin(angle), dz = Math.cos(angle), away = Math.hypot(at.x - from.x, at.z - from.z);
      // Mur patrzy w tę samą stronę co sąsiad.
      const side = Math.sin(of.turn) * dz - Math.cos(of.turn) * dx > 0 ? 1 : -1;
      return { spot: { x: at.x + dx * HALF, z: at.z + dz * HALF, turn: Math.atan2(dz * side, -dx * side) }, score: away * 0.4 - (dx * look.x + dz * look.z) + Math.abs(n) * 0.04 };
    });
  }).filter(({ spot }) => Math.hypot(spot.x - from.x, spot.z - from.z) > 0.5 && fits(field, spot, buildings, obstacles)).sort((a, b) => a.score - b.score)[0];
  if (found) return found.spot;
  if (!alone) return null;
  const facing = Math.atan2(look.x, look.z);
  for (const away of [1.6, 2.2, 3]) for (const side of [0, 0.4, -0.4, 0.8, -0.8]) {
    const spot = { x: from.x + Math.sin(facing + side) * away, z: from.z + Math.cos(facing + side) * away, turn: facing };
    if (fits(field, spot, buildings, obstacles)) return spot;
  }
  return null;
}

/** Skrzydła bram: po dwa, z zawiasami przy słupach. */
export const gateLeaves = (buildings: readonly Building[], heightAt: (p: Point) => number): Omit<Leaf, "color">[] => buildings.filter(({ id }) => id === "gate").flatMap((one) => [1, -1].map((side) => ({
  kind: "gate" as const, level: 0, y: heightAt(one), middle: { x: one.x, z: one.z }, turn: one.turn + (side > 0 ? Math.PI : 0),
  x: one.x + Math.cos(one.turn) * side * 0.96, z: one.z - Math.sin(one.turn) * side * 0.96,
})));

/** Odcinek między dwoma punktami. */
const between = (a: Point, b: Point): Spot => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, turn: Math.atan2(a.z - b.z, b.x - a.x) });
/** Zamienia linię narysowaną palcem na odcinki muru koniec do końca. Linia przyciąga się do końca, przy którym się zaczyna, a gdy wraca do początku, mur się domyka. */
export function traceFence(line: readonly Point[], ends: readonly Point[] = []): Spot[] {
  if (line.length < 2) return [];
  const close = (p: Point) => [...ends].filter((o) => Math.hypot(o.x - p.x, o.z - p.z) < 1.3).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  const first = close(line[0]!) ?? line[0]!, spots: Spot[] = [];
  let at = first, from = first;
  for (const to of line.slice(1)) {
    // Następny koniec leży na linii dokładnie o długość odcinka od poprzedniego.
    for (;;) {
      const dx = to.x - from.x, dz = to.z - from.z, fx = from.x - at.x, fz = from.z - at.z, a = dx * dx + dz * dz, b = 2 * (fx * dx + fz * dz), c = fx * fx + fz * fz - SPAN * SPAN, d = b * b - 4 * a * c;
      const t = a > 1e-9 && d >= 0 ? (-b + Math.sqrt(d)) / (2 * a) : Infinity;
      if (t < 0 || t > 1) break;
      const next = { x: from.x + dx * t, z: from.z + dz * t };
      spots.push(between(at, next));
      at = from = next;
    }
    from = to;
  }
  // Szparę do początku albo do innego muru zamyka jeszcze jeden odcinek, który może trochę zachodzić na sąsiada.
  const goal = [...ends.filter((o) => o !== first), ...(spots.length > 2 ? [first] : [])].map((o) => ({ o, gap: Math.hypot(o.x - at.x, o.z - at.z) })).filter(({ gap }) => gap > 0.35 && gap < SPAN + 0.4).sort((a, b) => a.gap - b.gap)[0];
  if (goal && spots.length) spots.push(between(at, goal.o));
  return spots;
}
/** Które z narysowanych odcinków da się wkopać. */
export const fenceFits = (field: Pick<Ground, "heightAt">, spot: Spot, buildings: readonly Building[], obstacles: readonly Block[]) => fits(field, spot, buildings, obstacles);
/** Końce muru i znacznika, od których można rysować dalej. */
export const fenceEnds = (buildings: readonly Building[], plan: readonly Spot[]): Point[] => [...freeEnds(buildings).map(({ at }) => at), ...plan.flatMap((one) => endsOf(one).filter((at) => !plan.some((other) => other !== one && endsOf(other).some((end) => same(end, at)))))];
/** Najbliższe miejsce ze znacznika narysowanego na ziemi, w które da się teraz wkopać odcinek. */
export function markedSpot({ fencePlan, buildings }: Pick<GameState, "fencePlan" | "buildings">, field: Pick<Ground, "heightAt">, from: Point, within: number, around: (p: Point) => readonly Block[]): Spot | null {
  const far = (p: Point) => Math.hypot(p.x - from.x, p.z - from.z);
  return (fencePlan ?? []).filter((one) => far(one) < within && fits(field, one, buildings, around(one))).sort((a, b) => far(a) - far(b))[0] ?? null;
}
/** Gdzie stanie odcinek niesiony przed graczem: przy znaczniku, przy gotowym murze albo wolno stojący, który obraca gracz. */
export function fenceAhead(state: Pick<GameState, "fencePlan" | "buildings">, field: Pick<Ground, "heightAt">, from: Point, way: Point, quarter: number, around: (p: Point) => readonly Block[]): { spot: Spot; stands: boolean } {
  const joined = markedSpot(state, field, from, 4, around) ?? fenceSpot(field, state.buildings, from, way, around(from), false), spot = joined ?? { x: from.x + way.x * 1.8, z: from.z + way.z * 1.8, turn: Math.atan2(way.x, way.z) + (quarter * Math.PI) / 8 };
  return { spot, stands: joined !== null || fits(field, spot, state.buildings, around(from)) };
}
