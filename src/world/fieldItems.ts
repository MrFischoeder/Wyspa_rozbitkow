import type { NodeKind } from "../game/data/nodes";
import { createRng } from "../game/rng";
import { HALF, insideHex, type Field } from "./field";
import { APOTHEM, nearestSide, normals, type Point } from "./hex";

export type ItemKind = NodeKind | "bush" | "grass" | "rock" | "spire" | "cairn" | "wreck";
export interface FieldItem extends Point {
  id: number;
  kind: ItemKind;
  y: number;
  scale: number;
  turn: number;
  tint: number;
  /** Promień przeszkody. 0 oznacza, że można przejść. */
  radius: number;
}

interface Rule { count: number; gap: number; radius: number; scale: [number, number]; fits(p: Point): boolean }

/** Rozstawia wszystko, co stoi na Plaży Rozbitków. Numery rzeczy są stałe dla danego seeda. */
export function scatterField(field: Field): FieldItem[] {
  const rng = createRng(field.seed * 7919 + 3);
  const items: FieldItem[] = [];
  const size = 6, buckets = new Map<string, FieldItem[]>();
  const near = (p: Point, reach: number) => {
    const found: FieldItem[] = [], r = Math.ceil(reach / size), cx = Math.floor(p.x / size), cz = Math.floor(p.z / size);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const o of buckets.get(`${cx + i},${cz + j}`) ?? []) if (Math.hypot(o.x - p.x, o.z - p.z) < reach) found.push(o);
    return found;
  };
  const add = (kind: ItemKind, p: Point, scale: number, radius: number) => {
    const item: FieldItem = { id: items.length, kind, x: p.x, z: p.z, y: field.heightAt(p.x, p.z), scale, turn: rng() * Math.PI * 2, tint: rng(), radius: radius * scale };
    items.push(item);
    const key = `${Math.floor(p.x / size)},${Math.floor(p.z / size)}`;
    buckets.set(key, [...(buckets.get(key) ?? []), item]);
  };
  const ring = (center: Point, distance: number, count: number, gap: number, kind: ItemKind, scale: number, radius: number) => {
    for (let i = 0; i < count; i++) {
      const angle = gap + (i / count) * (Math.PI * 2 - 0.9);
      add(kind, { x: center.x + Math.cos(angle) * distance, z: center.z + Math.sin(angle) * distance }, scale * (0.8 + rng() * 0.4), radius);
    }
  };

  add("wreck", field.wreck, 2.6, 0);
  // Trzy kryjówki ze skrzyniami, widoczne z daleka dzięki skałom.
  ring(field.stoneRing, 11, 11, 0.8, "spire", 2.4, 0.9);
  ring(field.cape, 8, 7, 0.2, "spire", 1.9, 0.9);
  for (const p of [field.stoneRing, field.cape, field.hill]) add("chest", p, 1, 0.7);
  // Kopczyki z chorągiewką znaczą krawędzie, za którymi jest następny heks.
  normals.forEach((n, side) => {
    if (field.seaSides.includes(side)) return;
    for (let along = -120; along <= 120; along += 60) {
      const p = { x: n.x * (APOTHEM - 1) - n.z * along, z: n.z * (APOTHEM - 1) + n.x * along };
      if (field.shoreAt(p.x, p.z) > 8) add("cairn", p, 1, 0.7);
    }
  });

  const clear = (p: Point) => Math.hypot(p.x - field.start.x, p.z - field.start.z) > 5 && Math.hypot(p.x - field.wreck.x, p.z - field.wreck.z) > 9;
  const open = (p: Point) => Math.hypot(p.x - field.stoneRing.x, p.z - field.stoneRing.z) > 16 && Math.hypot(p.x - field.hill.x, p.z - field.hill.z) > 9 && Math.hypot(p.x - field.cape.x, p.z - field.cape.z) > 12;
  const shore = (p: Point) => field.shoreAt(p.x, p.z);
  const grove = (p: Point) => field.groveAt(p.x, p.z);
  const place = (kind: ItemKind, { count, gap, radius, scale, fits }: Rule) => {
    let placed = 0;
    for (let attempt = 0; attempt < count * 40 && placed < count; attempt++) {
      const p = { x: (rng() * 2 - 1) * HALF, z: (rng() * 2 - 1) * HALF };
      if (!insideHex(p, 2) || !clear(p) || !fits(p) || near(p, gap).length > 0) continue;
      add(kind, p, scale[0] + rng() * (scale[1] - scale[0]), radius);
      placed++;
    }
  };

  place("rock", { count: 170, gap: 5, radius: 0.75, scale: [1.2, 3.6], fits: (p) => open(p) && shore(p) > -4 && grove(p) < 0.15 });
  place("spire", { count: 40, gap: 9, radius: 0.9, scale: [1.6, 3], fits: (p) => open(p) && shore(p) > 60 && grove(p) < -0.3 });
  place("palm", { count: 620, gap: 4.2, radius: 0.35, scale: [1.8, 2.7], fits: (p) => open(p) && shore(p) > 14 && shore(p) < 170 && (grove(p) > 0.08 || rng() < 0.06) });
  place("tree", { count: 560, gap: 4.4, radius: 0.4, scale: [1.9, 3], fits: (p) => open(p) && shore(p) > 110 && (grove(p) > 0 || rng() < 0.05) });
  place("bush", { count: 520, gap: 2.6, radius: 0, scale: [1, 2.2], fits: (p) => open(p) && shore(p) > 30 && grove(p) > -0.1 });
  place("grass", { count: 9000, gap: 1, radius: 0, scale: [0.9, 1.7], fits: (p) => shore(p) > 24 + rng() * 25 });
  // Rzeczy do znalezienia.
  place("driftwood", { count: 75, gap: 3, radius: 0, scale: [0.9, 1.4], fits: (p) => shore(p) > 1 && shore(p) < 16 });
  place("shell", { count: 110, gap: 2, radius: 0, scale: [0.9, 1.4], fits: (p) => shore(p) > -3 && shore(p) < 14 });
  place("stone", { count: 110, gap: 2, radius: 0, scale: [0.9, 1.3], fits: (p) => shore(p) > 20 && near(p, 9).some((o) => o.kind === "rock" || o.kind === "spire") });
  place("coconut", { count: 90, gap: 1, radius: 0, scale: [1, 1.2], fits: (p) => near(p, 4.5).some((o) => o.kind === "palm") });

  // Las za krawędzią to samo tło, więc jego drzew nie da się ściąć ani dotknąć.
  let backdrop = 0;
  for (let attempt = 0; attempt < 20000 && backdrop < 620; attempt++) {
    const p = { x: (rng() * 2 - 1) * HALF, z: (rng() * 2 - 1) * HALF };
    const { distance } = nearestSide(p);
    if (distance > -5 || distance < -66 || shore(p) < 16 || near(p, 5).length > 0) continue;
    add(shore(p) < 90 ? "palm" : "tree", p, 2.2 + rng() * 1.2, 0);
    backdrop++;
  }
  return items;
}
