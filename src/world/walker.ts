import { gatherNodes, type NodeKind } from "../game/data/nodes";
import { WADE_DEPTH, type Field } from "./field";
import type { FieldItem } from "./fieldItems";
import { nearestSide, normals, type Point } from "./hex";

/** Metry na sekundę przy pełnym wychyleniu. Cały heks to około 2,5 minuty marszu. */
export const WALK_SPEED = 4;
export const REACH = 2.4;
const BODY = 0.35;
const MAX_CLIMB = 1.1;
const BUCKET = 8;

export interface Walker {
  /** Przesuwa punkt w zadanym kierunku. Ślizga się po przeszkodach i nie wychodzi z heksu. */
  step(from: Point, direction: Point, dt: number): Point;
  /** Najbliższa rzecz w zasięgu ręki, z którą da się coś zrobić. */
  nearest(from: Point): (FieldItem & { kind: NodeKind }) | null;
  /** Czy punkt leży w dużej skale. Kamera nie może tam stanąć. */
  insideRock(x: number, y: number, z: number): boolean;
  /** Usuwa rzecz z mapy razem z jej kolizją. */
  remove(id: number): void;
}

export const isNode = (item: FieldItem): item is FieldItem & { kind: NodeKind } => Object.hasOwn(gatherNodes, item.kind);

export function createWalker(field: Field, items: readonly FieldItem[]): Walker {
  const buckets = new Map<string, FieldItem[]>(), removed = new Set<number>();
  for (const item of items) {
    if (item.radius === 0 && !isNode(item)) continue;
    const key = `${Math.floor(item.x / BUCKET)},${Math.floor(item.z / BUCKET)}`;
    buckets.set(key, [...(buckets.get(key) ?? []), item]);
  }
  const around = (p: Point) => {
    const cx = Math.floor(p.x / BUCKET), cz = Math.floor(p.z / BUCKET), found: FieldItem[] = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const item of buckets.get(`${cx + i},${cz + j}`) ?? []) if (!removed.has(item.id)) found.push(item);
    return found;
  };
  const allowed = (from: Point, to: Point) => {
    const y = field.heightAt(to.x, to.z), rise = y - field.heightAt(from.x, from.z);
    return (y > WADE_DEPTH || rise > 0) && rise <= Math.hypot(to.x - from.x, to.z - from.z) * MAX_CLIMB + 1e-6;
  };
  return {
    step(from, direction, dt) {
      const strength = Math.hypot(direction.x, direction.z);
      if (strength < 0.05) return from;
      const speed = (WALK_SPEED * Math.min(1, strength)) / strength;
      const slow = field.heightAt(from.x, from.z) < -0.15 ? 0.6 : 1;
      const dx = direction.x * speed * slow * dt, dz = direction.z * speed * slow * dt;
      const to = [{ x: from.x + dx, z: from.z + dz }, { x: from.x + dx, z: from.z }, { x: from.x, z: from.z + dz }].find((p) => allowed(from, p));
      if (!to) return from;
      for (const o of around(to)) {
        if (o.radius === 0) continue;
        const gap = o.radius + BODY, d = Math.hypot(to.x - o.x, to.z - o.z);
        if (d >= gap || d === 0) continue;
        // Odpychamy na obwód i lekko w bok, żeby postać obeszła pień idąc prosto na niego.
        const side = (to.x - o.x) * dz - (to.z - o.z) * dx >= 0 ? -1 : 1, push = 0.4 * Math.hypot(dx, dz);
        const nx = (to.x - o.x) / d, nz = (to.z - o.z) / d;
        to.x = o.x + nx * gap + nz * side * push;
        to.z = o.z + nz * gap - nx * side * push;
      }
      for (let i = 0; i < 2; i++) {
        const { side, distance } = nearestSide(to), over = 1.5 - distance;
        if (over > 0) { to.x -= normals[side]!.x * over; to.z -= normals[side]!.z * over; }
      }
      return to;
    },
    nearest(from) {
      let best: (FieldItem & { kind: NodeKind }) | null = null, bestDistance = REACH;
      for (const item of around(from)) {
        if (!isNode(item)) continue;
        const d = Math.hypot(item.x - from.x, item.z - from.z) - item.radius;
        if (d < bestDistance) { bestDistance = d; best = item; }
      }
      return best;
    },
    insideRock: (x, y, z) => around({ x, z }).some((o) =>
      (o.kind === "rock" || o.kind === "spire") && y < o.y + o.scale * (o.kind === "rock" ? 0.9 : 2.6) && Math.hypot(o.x - x, o.z - z) < o.radius + 0.35),
    remove: (id) => { removed.add(id); },
  };
}
