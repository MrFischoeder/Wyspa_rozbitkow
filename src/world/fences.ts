import { isFence } from "../game/data/raid";
import type { Building, Place } from "../game/state";
import type { Ground } from "./field";
import type { Point } from "./hex";
import type { Block } from "./walker";

// Palisada, bramy i pale: odcinki tej samej długości, które dostawia się koniec do końca. Bez Three.js.

/** Długość odcinka w metrach. */
export const SPAN = 2.4;
const HALF = SPAN / 2;
type Spot = Omit<Place, "zone">;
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
