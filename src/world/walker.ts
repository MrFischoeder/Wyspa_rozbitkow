import { gatherNodes, type NodeKind } from "../game/data/nodes";
import { WADE_DEPTH, type Field } from "./field";
import type { FieldItem } from "./fieldItems";
import { nearestSide, normals, type Point } from "./hex";

/** Metry na sekundę przy pełnym wychyleniu. Cały heks to około 2,5 minuty marszu. */
export const WALK_SPEED = 4;
export const REACH = 2.4;
/** Z tak bliska wąż kąsa. */
export const SNAKE_REACH = 1.3;

/** Rzecz, z którą można coś zrobić: zabrać ją albo się napić. */
export type Target = FieldItem & { kind: NodeKind | "water" };
const BODY = 0.35;
const MAX_CLIMB = 1.1;
const BUCKET = 8;
/** Po przejściu gracz staje tak daleko od krawędzi, żeby od razu nie wrócić. */
const EDGE_INSET = 5;

export interface Block extends Point {
  radius: number;
}

export interface Walker {
  /** Przesuwa punkt w zadanym kierunku. Ślizga się po przeszkodach i nie wychodzi z heksu. */
  step(from: Point, direction: Point, dt: number): Point;
  /** Najbliższa rzecz w zasięgu ręki, z którą da się coś zrobić. */
  nearest(from: Point): Target | null;
  /** Wąż, na którego gracz właśnie nadepnął. */
  snakeAt(from: Point): FieldItem | null;
  /** Suche miejsce bez przeszkód przy krawędzi, najbliżej podanego punktu. */
  arrival(wish: Point): Point;
  /** Czy punkt leży w dużej skale. Kamera nie może tam stanąć. */
  insideRock(x: number, y: number, z: number): boolean;
  /** Równe, wolne miejsce na budowlę, najbliżej wskazanego kierunku. Null, gdy w pobliżu jest za ciasno. */
  clearSpot(from: Point, direction: Point, radius: number): Point | null;
  /** Czy między punktami nie ma drzew, skał, budowli ani głębokiej wody. */
  clearLine(from: Point, to: Point): boolean;
  /** Budowle gracza, na które nie da się wejść. */
  setBlocks(blocks: readonly Block[]): void;
  /** Usuwa rzecz z mapy razem z jej kolizją. */
  remove(id: number): void;
}

const isTarget = (item: FieldItem): item is Target => item.kind === "water" || isNode(item);
export const isNode = (item: FieldItem): item is FieldItem & { kind: NodeKind } => Object.hasOwn(gatherNodes, item.kind);

export function createWalker(field: Field, items: readonly FieldItem[]): Walker {
  const buckets = new Map<string, FieldItem[]>(), removed = new Set<number>();
  let blocks: readonly Block[] = [];
  for (const item of items) {
    if (item.radius === 0 && !isTarget(item) && item.kind !== "snake") continue;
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
      for (const o of [...around(to), ...blocks]) {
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
      let best: Target | null = null, bestDistance = REACH;
      for (const item of around(from)) {
        if (!isTarget(item)) continue;
        const d = Math.hypot(item.x - from.x, item.z - from.z) - item.radius;
        if (d < bestDistance) { bestDistance = d; best = item; }
      }
      return best;
    },
    snakeAt: (from) => around(from).find((o) => o.kind === "snake" && Math.hypot(o.x - from.x, o.z - from.z) < SNAKE_REACH) ?? null,
    arrival(wish) {
      // Oddalamy się od wybranego punktu po coraz większych okręgach.
      for (let r = 0; r < 250; r += 1.5) {
        const count = Math.max(1, Math.round(r * 2));
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2, p = { x: wish.x + Math.cos(angle) * r, z: wish.z + Math.sin(angle) * r };
          if (nearestSide(p).distance >= EDGE_INSET && field.heightAt(p.x, p.z) > 0.3 && ![...around(p), ...blocks].some((o) => o.radius > 0 && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + BODY + 0.3)) return p;
        }
      }
      return { x: 0, z: 0 };
    },
    insideRock: (x, y, z) => around({ x, z }).some((o) =>
      (o.kind === "rock" || o.kind === "spire") && y < o.y + o.scale * (o.kind === "rock" ? 0.9 : 2.6) && Math.hypot(o.x - x, o.z - z) < o.radius + 0.35) ||
      blocks.some((o) => o.radius > 1 && y < Math.max(0, field.heightAt(o.x, o.z)) + 2.3 && Math.hypot(o.x - x, o.z - z) < o.radius + 0.2),
    clearSpot(from, direction, radius) {
      const facing = Math.atan2(direction.x, direction.z);
      const fits = (p: Point) => {
        const ring = Array.from({ length: 8 }, (_, i) => field.heightAt(p.x + Math.cos((i * Math.PI) / 4) * radius, p.z + Math.sin((i * Math.PI) / 4) * radius));
        return nearestSide(p).distance >= radius + EDGE_INSET && Math.min(...ring) > 0.15 && Math.max(...ring) - Math.min(...ring) < 0.35 + radius * 0.35 &&
          ![...around(p), ...blocks].some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + radius + 0.4);
      };
      for (let away = radius + 1.4; away < radius + 6; away += 0.7) {
        for (let i = 0; i < 16; i++) {
          // Najpierw na wprost, potem na przemian coraz bardziej w bok.
          const angle = facing + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8), p = { x: from.x + Math.sin(angle) * away, z: from.z + Math.cos(angle) * away };
          if (fits(p)) return p;
        }
      }
      return null;
    },
    clearLine(from, to) {
      const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.7);
      for (let i = 1; i <= steps; i++) {
        const p = { x: from.x + ((to.x - from.x) * i) / steps, z: from.z + ((to.z - from.z) * i) / steps };
        if (field.heightAt(p.x, p.z) < WADE_DEPTH || [...around(p), ...blocks].some((o) => o.radius > 0 && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + 0.5)) return false;
      }
      return true;
    },
    setBlocks: (next) => { blocks = next; },
    remove: (id) => { removed.add(id); },
  };
}
