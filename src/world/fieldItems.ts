import type { HazardKind } from "../game/data/hazards";
import type { NodeKind } from "../game/data/nodes";
import { siteAt, type SiteKind } from "../game/data/sites";
import { createRng } from "../game/rng";
import { ENTRANCE, HALF, insideHex, POND, type Field } from "./field";
import { APOTHEM, nearestSide, normals, type Point } from "./hex";

export type ItemKind = NodeKind | HazardKind | SiteKind | "water" | "bush" | "grass" | "flowers" | "rock" | "spire" | "cairn" | "wreck"
  // Tylko we wnętrzach.
  | "exit" | "bones" | "stalagmite" | "statue" | "cannon" | "pipes"
  // Na dnie morza oraz to, co z wraków wystaje nad wodę.
  | "kelp" | "coral" | "mast" | "funnel" | "buoy";
export interface FieldItem extends Point {
  id: number;
  kind: ItemKind;
  y: number;
  scale: number;
  turn: number;
  tint: number;
  /** Promień przeszkody. 0 oznacza, że można przejść. */
  radius: number;
  /** Miejsce, do którego prowadzi to wejście. */
  site?: number;
}

interface Rule { count: number; /** Odstęp od wszystkiego. */ gap: number; /** Odstęp od rzeczy tego samego rodzaju. */ apart?: number; radius: number; scale: [number, number]; y?: number; fits(p: Point): boolean }

/** Rozstawia wszystko, co stoi na heksie. Numery rzeczy są stałe dla danego seeda. */
export function scatterField(field: Field): FieldItem[] {
  const rng = createRng(field.seed * 7919 + 3);
  const items: FieldItem[] = [];
  const size = 6, buckets = new Map<string, FieldItem[]>();
  const near = (p: Point, reach: number) => {
    const found: FieldItem[] = [], r = Math.ceil(reach / size), cx = Math.floor(p.x / size), cz = Math.floor(p.z / size);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const o of buckets.get(`${cx + i},${cz + j}`) ?? []) if (Math.hypot(o.x - p.x, o.z - p.z) < reach) found.push(o);
    return found;
  };
  const add = (kind: ItemKind, p: Point, scale: number, radius: number, y = field.heightAt(p.x, p.z)) => {
    const item: FieldItem = { id: items.length, kind, x: p.x, z: p.z, y, scale, turn: rng() * Math.PI * 2, tint: rng(), radius: radius * scale };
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

  if (field.wreck) add("wreck", field.wreck, 2.6, 0);
  for (const { site, turn, ...p } of field.entrances) {
    add(siteAt(site).kind, p, 1, ENTRANCE);
    Object.assign(items.at(-1)!, { site, turn });
  }
  // Trzy kryjówki ze skrzyniami, widoczne z daleka dzięki skałom.
  ring(field.stoneRing, 11, 11, 0.8, "spire", 2.4, 0.9);
  if (field.cape) ring(field.cape, 8, 7, 0.2, "spire", 1.9, 0.9);
  for (const p of [field.stoneRing, field.cape, field.hill]) if (p) add("chest", p, 1, 0.7);
  // Wokół jeziorka można pić z każdej strony.
  if (field.pond) for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    add("water", { x: field.pond.x + Math.cos(angle) * (POND.radius - 0.5), z: field.pond.z + Math.sin(angle) * (POND.radius - 0.5) }, 1, 0, POND.level);
  }
  // Kopczyki z chorągiewką znaczą krawędzie, za którymi jest następny heks.
  normals.forEach((n, side) => {
    if (field.seaSides.includes(side)) return;
    for (let along = -120; along <= 120; along += 60) {
      const p = { x: n.x * (APOTHEM - 1) - n.z * along, z: n.z * (APOTHEM - 1) + n.x * along };
      if (field.shoreAt(p.x, p.z) > 8) add("cairn", p, 1, 0.7);
    }
  });

  const far = (p: Point, from: Point | null, distance: number) => !from || Math.hypot(p.x - from.x, p.z - from.z) > distance;
  const clear = (p: Point) => far(p, field.wreck && field.start, 5) && far(p, field.wreck, 9) && far(p, field.pond, POND.radius + 2) && field.entrances.every((o) => far(p, o, 9.5));
  const open = (p: Point) => far(p, field.stoneRing, 16) && far(p, field.hill, 9) && far(p, field.cape, 12);
  const shore = (p: Point) => field.shoreAt(p.x, p.z);
  const grove = (p: Point) => field.groveAt(p.x, p.z);
  const place = (kind: ItemKind, { count, gap, apart = 0, radius, scale, y, fits }: Rule) => {
    let placed = 0;
    for (let attempt = 0; attempt < Math.max(count * 40, 24000) && placed < count; attempt++) {
      const p = { x: (rng() * 2 - 1) * HALF, z: (rng() * 2 - 1) * HALF };
      if (!insideHex(p, 2) || !clear(p) || !fits(p) || near(p, gap).length > 0 || (apart > 0 && near(p, apart).some((o) => o.kind === kind))) continue;
      add(kind, p, scale[0] + rng() * (scale[1] - scale[0]), radius, y);
      placed++;
    }
  };

  place("rock", { count: 170, gap: 5, radius: 0.75, scale: [1.2, 3.6], fits: (p) => open(p) && shore(p) > -4 && grove(p) < 0.15 });
  place("spire", { count: 40, gap: 9, radius: 0.9, scale: [1.6, 3], fits: (p) => open(p) && shore(p) > 60 && grove(p) < -0.3 });
  const food = field.rich === "food", hardwood = field.rich === "hardwood";
  const by = (p: Point, reach: number, ...kinds: ItemKind[]) => near(p, reach).some((o) => kinds.includes(o.kind));
  if (field.biome === "beach") {
    place("palm", { count: 620, gap: 4.2, radius: 0.35, scale: [1.8, 2.7], fits: (p) => open(p) && shore(p) > 14 && shore(p) < 170 && (grove(p) > 0.08 || rng() < 0.06) });
    place("tree", { count: 560, gap: 4.4, radius: 0.4, scale: [1.9, 3], fits: (p) => open(p) && shore(p) > 110 && (grove(p) > 0 || rng() < 0.05) });
    // Rzeczy do znalezienia. Morze wyrzuca mało drewna, więc na tratwę trzeba też rąbać.
    place("driftwood", { count: 6, gap: 1.4, apart: 12, radius: 0, scale: [0.9, 1.4], fits: (p) => shore(p) > 1 && shore(p) < 16 });
    place("shell", { count: 60, gap: 2, radius: 0, scale: [0.9, 1.4], fits: (p) => shore(p) > -3 && shore(p) < 14 });
    place("stone", { count: 45, gap: 2, radius: 0, scale: [0.9, 1.3], fits: (p) => shore(p) > 20 && by(p, 9, "rock", "spire") });
    // Jedzenia jest mało i wolno odrasta. Kokosy leżą przy brzegu, żeby dało się je znaleźć, idąc wzdłuż plaży.
    place("coconut", { count: food ? 10 : 7, gap: 1.4, apart: food ? 22 : 35, radius: 0, scale: [1.3, 1.6], fits: (p) => shore(p) < 60 && by(p, 4.5, "palm") });
    place("fish", { count: food ? 5 : 4, gap: 1.4, apart: food ? 40 : 60, radius: 0, scale: [1, 1.3], y: 0, fits: (p) => shore(p) < -4 && shore(p) > -7.5 });
    place("leafPlant", { count: 5, gap: 1.4, apart: 14, radius: 0, scale: [1, 1.4], fits: (p) => open(p) && shore(p) > 60 && grove(p) > 0 });
    // Na końcu to, co może rosnąć w pozostałych miejscach.
    place("bush", { count: 520, gap: 2.6, radius: 0, scale: [1, 2.2], fits: (p) => open(p) && shore(p) > 30 && grove(p) > -0.1 });
    place("grass", { count: 9000, gap: 1, radius: 0, scale: [0.9, 1.7], fits: (p) => shore(p) > 24 + rng() * 25 });
  } else {
    if (hardwood) place("mahogany", { count: 46, gap: 6, apart: 22, radius: 0.55, scale: [2.6, 3.6], fits: (p) => open(p) && shore(p) > 28 });
    place("tree", { count: 1450, gap: 4, radius: 0.4, scale: [2.2, 3.9], fits: (p) => open(p) && shore(p) > 22 && (grove(p) > -0.22 || rng() < 0.12) });
    place("palm", { count: 130, gap: 4.2, radius: 0.35, scale: [1.8, 2.7], fits: (p) => open(p) && (shore(p) < 45 ? shore(p) > 12 : !far(p, field.pond, 42)) });
    // Materiałów jest tu więcej niż na plaży, a jagód pilnują węże.
    place("berryBush", { count: 8, gap: 1.4, apart: 55, radius: 0, scale: [1.2, 1.6], fits: (p) => open(p) && shore(p) > 30 });
    place("leafPlant", { count: 14, gap: 1.4, apart: 20, radius: 0, scale: [1.1, 1.7], fits: (p) => open(p) && shore(p) > 25 });
    place("vine", { count: 10, gap: 1.4, apart: 20, radius: 0, scale: [1, 1.2], fits: (p) => by(p, 4, "tree") && shore(p) > 30 });
    place("stone", { count: 40, gap: 2, radius: 0, scale: [0.9, 1.3], fits: (p) => shore(p) > 20 && by(p, 9, "rock", "spire") });
    place("snake", { count: 8, gap: 1.6, apart: 14, radius: 0, scale: [1, 1.3], fits: (p) => by(p, 4, "berryBush") && insideHex(p, 25) });
    place("snake", { count: 18, gap: 1.6, apart: 30, radius: 0, scale: [1, 1.3], fits: (p) => open(p) && shore(p) > 30 && insideHex(p, 25) });
    // Na końcu to, co może rosnąć w pozostałych miejscach.
    place("bush", { count: 1500, gap: 2.2, radius: 0, scale: [1.1, 2.7], fits: (p) => open(p) && shore(p) > 22 && grove(p) > -0.35 });
    place("flowers", { count: 500, gap: 1.5, radius: 0, scale: [1, 1.7], fits: (p) => shore(p) > 25 && grove(p) < 0 });
    place("grass", { count: 8000, gap: 1, radius: 0, scale: [1, 2], fits: (p) => shore(p) > 18 + rng() * 15 });
  }

  // Las za krawędzią to samo tło, więc jego drzew nie da się ściąć ani dotknąć.
  let backdrop = 0;
  for (let attempt = 0; attempt < 20000 && backdrop < 620; attempt++) {
    const p = { x: (rng() * 2 - 1) * HALF, z: (rng() * 2 - 1) * HALF };
    const { distance } = nearestSide(p);
    if (distance > -5 || distance < -66 || shore(p) < 16 || near(p, 5).length > 0) continue;
    add(shore(p) < 90 && field.biome === "beach" ? "palm" : "tree", p, 2.2 + rng() * 1.2, 0);
    backdrop++;
  }
  return items;
}
