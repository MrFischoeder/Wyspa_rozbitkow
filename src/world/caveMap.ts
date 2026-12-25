import { cellKey, cellAt as cellOf } from "../game/explore";
import type { LockId } from "../game/data/locks";
import type { Point } from "./hex";
import { TILE, type Cell, type Interior } from "./interior";

// Plan podziemi: co gracz widzi ze swojego miejsca, które kratki rysować i którędy z nich wyjść. Wszystko w kratkach wnętrza, bez Three.js.

/** Ile kratek korytarza widać ze światłem, a ile po omacku. */
export const SIGHT = { lit: 3, dark: 1 } as const;
const ways = [{ i: 1, j: 0 }, { i: -1, j: 0 }, { i: 0, j: 1 }, { i: 0, j: -1 }] as const;

/** Miejsce mapy we własnym układzie wnętrza. */
export function insideAt({ spot }: Interior, { x, z }: Point): Point {
  const sin = Math.sin(spot.turn), cos = Math.cos(spot.turn), dx = x - spot.x, dz = z - spot.z;
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
}
/** Czy kratka jest już za drzwiami, na powierzchni. */
const isOutside = ({ local }: Interior, cell: Cell) => local.center(cell).z > local.door.z;
/** Kratka wnętrza w podanym miejscu mapy. */
export function cellUnder(interior: Interior, at: Point): Cell {
  const { x, z } = insideAt(interior, at), half = (interior.size * TILE) / 2;
  return { i: Math.floor((x + half) / TILE), j: Math.floor((z + half) / TILE) };
}
/** Czy przejście między sąsiednimi kratkami przegradza zamknięta krata. */
export function isBarred({ local }: Interior, a: Cell, b: Cell, unlocked: (lock: LockId) => boolean): boolean {
  if (!local.gates.length) return false;
  const p = local.center(a), q = local.center(b), x = (p.x + q.x) / 2, z = (p.z + q.z) / 2;
  return local.gates.some((gate) => Math.hypot(gate.x - x, gate.z - z) < 0.5 && (gate.lock === null || !unlocked(gate.lock)));
}
/** Kratki, które gracz właśnie widzi: jego własna i prosto w głąb każdego korytarza, aż do ściany albo kraty. */
export function corridorsSeen(interior: Interior, at: Point, lit: boolean, unlocked: (lock: LockId) => boolean): number[] {
  const own = cellUnder(interior, at), reach = lit ? SIGHT.lit : SIGHT.dark;
  if (!interior.isOpen(own.i, own.j) || isOutside(interior, own)) return [];
  const found = [cellKey(own.i, own.j)];
  for (const way of ways) {
    let cell: Cell = own;
    for (let n = 0; n < reach; n++) {
      const next = { i: cell.i + way.i, j: cell.j + way.j };
      if (!interior.isOpen(next.i, next.j) || isOutside(interior, next) || isBarred(interior, cell, next, unlocked)) break;
      found.push(cellKey(next.i, next.j));
      cell = next;
    }
  }
  return found;
}

/** Odcinek na planie, w metrach własnego układu wnętrza. */
export interface Line { from: Point; to: Point }
/** Ściany wokół poznanych kratek i granice, za którymi korytarz biegnie dalej, ale gracz jeszcze tam nie był. */
export function outline(interior: Interior, seen: readonly number[]): { walls: Line[]; ends: Line[] } {
  const known = new Set(seen), walls: Line[] = [], ends: Line[] = [], half = TILE / 2;
  for (const cell of seen.map(cellOf)) {
    const { x, z } = interior.local.center(cell);
    for (const { i, j } of ways) {
      const next = { i: cell.i + i, j: cell.j + j }, open = interior.isOpen(next.i, next.j);
      // Kratka za drzwiami to już powierzchnia.
      if (known.has(cellKey(next.i, next.j)) || (open && isOutside(interior, next))) continue;
      const line = { from: { x: x + (i - Math.abs(j)) * half, z: z + (j - Math.abs(i)) * half }, to: { x: x + (i + Math.abs(j)) * half, z: z + (j + Math.abs(i)) * half } };
      (open ? ends : walls).push(line);
    }
  }
  return { walls, ends };
}
/** Droga do wyjścia po poznanych kratkach, od gracza do drzwi. Pusta, gdy żadna znana droga tam nie prowadzi. */
export function wayBack(interior: Interior, seen: readonly number[], at: Point, unlocked: (lock: LockId) => boolean): Cell[] {
  const known = new Set(seen), { stairs, basement } = interior, goal = stairs.at(-1)!, start = cellUnder(interior, at), from = new Map<number, Cell | null>([[cellKey(start.i, start.j), null]]), line = [start];
  for (const cell of line) {
    if (cell.i === goal.i && cell.j === goal.j) {
      const path: Cell[] = [];
      for (let one: Cell | null = cell; one; one = from.get(cellKey(one.i, one.j)) ?? null) path.unshift(one);
      return path;
    }
    const near: Cell[] = ways.map(({ i, j }) => ({ i: cell.i + i, j: cell.j + j })).filter((next) => !isBarred(interior, cell, next, unlocked));
    // Oba poziomy bunkra łączą szyby: winda i drabina.
    for (const { cell: { j } } of basement ? [basement.lift, basement.hatch] : []) if (cell.j === j && Math.abs(cell.i) === 1) near.push({ i: -cell.i, j });
    for (const next of near) {
      const key = cellKey(next.i, next.j);
      if (!known.has(key) || from.has(key)) continue;
      from.set(key, cell);
      line.push(next);
    }
  }
  return [];
}
