import { boatTypes, type BoatId } from "../game/data/boats";
import { isCoastal, islands, SEA_HEX, seaPosition, zones } from "../game/data/zones";
import { wrecks, type WreckKind } from "../game/data/wrecks";
import { createRng } from "../game/rng";
import type { Ground } from "./field";
import type { FieldItem, ItemKind } from "./fieldItems";
import type { Point } from "./hex";
import type { Walker } from "./walker";
import { createNoise, smoothstep } from "./noise";

// Morze między wyspami: mniejsze wyspy, rafy i ruch łodzi. Czysta matematyka, bez Three.js.

/** Dalej niż tyle metrów od środka archipelagu łódź nie popłynie. */
export const SEA_RADIUS = 1250;
/** Tak blisko lądu można przybić. */
export const DOCK = 16;
/** Z tylu metrów od wraku można zacząć nurkować. */
export const DIVE_RANGE = 14;
/** Co z wraku wystaje nad wodę. */
const markers: Record<WreckKind, ItemKind> = { sailer: "mast", steamer: "funnel", submarine: "buoy" };
/** Tyle wody potrzebuje łódź. */
const DRAFT = -7;
const HULL = 1.7;
/** Wolniejsze zetknięcie ze skałą to tylko otarcie, bez szkód. */
const SCRAPE = 2;

const land = zones.map((zone, id) => ({ ...seaPosition(id), id, biome: zone.biome, island: zone.island }));
/** Środek archipelagu na mapie morza. */
export const seaCenter: Point = { x: land.reduce((sum, o) => sum + o.x, 0) / land.length, z: land.reduce((sum, o) => sum + o.z, 0) / land.length };
export const islandCenters: readonly Point[] = islands.map((_, island) => {
  const mine = land.filter((o) => o.island === island);
  return { x: mine.reduce((sum, o) => sum + o.x, 0) / mine.length, z: mine.reduce((sum, o) => sum + o.z, 0) / mine.length };
});

export interface Ocean extends Ground {
  place: "sea";
  items: FieldItem[];
  /** Miejsca nad zatopionymi wrakami, w kolejności z `wrecks`. */
  wrecks: readonly Point[];
}

/** Heks z brzegiem, do którego jest najbliżej. */
export function nearestShore(p: Point): number {
  let best = 0, distance = Infinity;
  for (const o of land) {
    const d = Math.hypot(o.x - p.x, o.z - p.z);
    if (d < distance && isCoastal(o.id)) { distance = d; best = o.id; }
  }
  return best;
}

export function createOcean(seed: number): Ocean {
  const rough = createNoise(seed + 71), hills = createNoise(seed + 72), spread = SEA_HEX * 0.48, level = 0.55;
  const near = (x: number, z: number) => land.filter((o) => Math.abs(o.x - x) < 200 && Math.abs(o.z - z) < 200);
  /** Dodatnia na lądzie. Sąsiednie heksy zlewają się w jedną wyspę. */
  const shoreAt = (x: number, z: number) => {
    const sum = near(x, z).reduce((total, o) => total + Math.exp(-((o.x - x) ** 2 + (o.z - z) ** 2) / spread ** 2), 0);
    return Math.max(-60, (sum - level) * 68 + rough(x / 26, z / 26) * 5 * smoothstep(0, 0.2, sum));
  };
  const heightAt = (x: number, z: number) => {
    const shore = shoreAt(x, z);
    if (shore <= 0) return Math.max(-9, shore * 0.16);
    const jungle = near(x, z).reduce((most, o) => Math.max(most, (o.biome === "jungle" ? 1 : 0.35) * Math.exp(-((o.x - x) ** 2 + (o.z - z) ** 2) / 2600)), 0);
    return 1.6 * smoothstep(0, 7, shore) + (17 + hills(x / 21, z / 21) * 9) * jungle * smoothstep(4, 30, shore);
  };

  const rng = createRng(seed + 73), items: FieldItem[] = [];
  const add = (kind: ItemKind, p: Point, scale: number, radius: number, y: number) => items.push({ id: items.length, kind, x: p.x, z: p.z, y, scale, turn: rng() * Math.PI * 2, tint: rng(), radius: radius * scale });
  const rock = (p: Point) => {
    const shore = shoreAt(p.x, p.z);
    // Przy samym brzegu i między skałami zostaje miejsce na przepłynięcie.
    if (shore > -26 || items.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 17)) return false;
    const spire = rng() < 0.6;
    add(spire ? "spire" : "rock", p, spire ? 2.2 + rng() * 2 : 4 + rng() * 3, spire ? 0.95 : 0.75, spire ? -1 : -1.4);
    return true;
  };
  /** Rafa wokół wyspy. */
  const reef = (island: number, count: number) => {
    const mine = land.filter((o) => o.island === island);
    for (let placed = 0, attempt = 0; placed < count && attempt < count * 60; attempt++) {
      const o = mine[Math.floor(rng() * mine.length)]!, angle = rng() * Math.PI * 2, r = 85 + rng() * 45;
      if (rock({ x: o.x + Math.cos(angle) * r, z: o.z + Math.sin(angle) * r })) placed++;
    }
  };
  islands.forEach((_, island) => reef(island, [10, 12, 46, 12, 26, 8][island] ?? 8));
  for (let placed = 0; placed < 60;) {
    const angle = rng() * Math.PI * 2, r = Math.sqrt(rng()) * SEA_RADIUS;
    if (rock({ x: seaCenter.x + Math.cos(angle) * r, z: seaCenter.z + Math.sin(angle) * r })) placed++;
  }
  for (const o of land) for (let attempt = 0, placed = 0; attempt < 400 && placed < (o.biome === "jungle" ? 46 : 26); attempt++) {
    const p = { x: o.x + (rng() * 2 - 1) * 62, z: o.z + (rng() * 2 - 1) * 62 }, shore = shoreAt(p.x, p.z);
    if (shore < 5 || nearestShoreOf(p) !== o.id) continue;
    add(shore < 16 ? "palm" : "tree", p, 1.5 + rng() * 0.9, 0, heightAt(p.x, p.z));
    placed++;
  }
  // Wraki leżą na głębokiej wodzie, z dala od skał, żeby dało się nad nimi stanąć.
  const deep = createRng(seed + 75), spots: Point[] = [];
  for (const { island, kind } of wrecks) {
    const mine = land.filter((o) => o.island === island);
    for (;;) {
      const o = mine[Math.floor(deep() * mine.length)]!, angle = deep() * Math.PI * 2, r = 130 + deep() * 90, p = { x: o.x + Math.cos(angle) * r, z: o.z + Math.sin(angle) * r };
      if (shoreAt(p.x, p.z) > -34 || land.find((one) => one.id === nearestShoreOf(p))!.island !== island || Math.hypot(p.x - seaCenter.x, p.z - seaCenter.z) > SEA_RADIUS - 40) continue;
      if (items.some((one) => one.radius > 0 && Math.hypot(one.x - p.x, one.z - p.z) < 20)) continue;
      spots.push(p);
      items.push({ id: items.length, kind: markers[kind], x: p.x, z: p.z, y: 0, scale: 1, turn: deep() * Math.PI * 2, tint: 0.5, radius: 0 });
      break;
    }
  }
  return {
    place: "sea", seed, items, wrecks: spots, heightAt, shoreAt,
    start: launchPoint(shoreAt, 0, { x: -1, z: 0 }),
    inset: 0,
    margin: (p) => SEA_RADIUS - Math.hypot(p.x - seaCenter.x, p.z - seaCenter.z),
    keep: (p) => p,
    solid: () => false,
  };
}

const nearestShoreOf = (p: Point) => land.reduce((best, o) => (Math.hypot(o.x - p.x, o.z - p.z) < Math.hypot(best.x - p.x, best.z - p.z) ? o : best)).id;

/** Miejsce na wodzie, w którym zaczyna się rejs z danego punktu heksu. */
export function launchPoint(shoreAt: Ground["shoreAt"], zone: number, from: Point): Point {
  const center = seaPosition(zone), first = Math.atan2(from.z, from.x);
  // Idziemy od środka heksu przez miejsce łodzi aż do wody. Gdy po drodze jest sąsiedni heks, szukamy obok.
  for (let i = 0; i < 64; i++) {
    const angle = first + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.1;
    for (let r = 30; r < 105; r += 1) {
      const p = { x: center.x + Math.cos(angle) * r, z: center.z + Math.sin(angle) * r };
      if (shoreAt(p.x, p.z) < -13 && nearestShoreOf(p) === zone) return p;
    }
  }
  throw new Error(`Heks ${zone} nie ma brzegu`);
}

/** Gdzie staje gracz po przybiciu: na lądzie, z boku łodzi, żeby żagiel nie zasłaniał kamery za plecami. `angle` to kierunek w stronę morza. */
export function besideBoat(walker: Walker, boat: Point, angle: number, camera = 6.4): Point {
  const sin = Math.sin(angle), cos = Math.cos(angle);
  for (const inland of [4, 6, 2, 8]) for (const aside of [6.5, -6.5, 8, -8, 5, -5]) {
    const wish = { x: boat.x - sin * inland + cos * aside, z: boat.z - cos * inland - sin * aside }, spot = walker.arrival(wish);
    const eye = { x: spot.x + sin * camera, z: spot.z + cos * camera };
    if (Math.hypot(spot.x - wish.x, spot.z - wish.z) < 0.5 && Math.hypot(eye.x - boat.x, eye.z - boat.z) > 3.5 && !walker.insideRock(eye.x, 1.6, eye.z)) return spot;
  }
  return walker.arrival({ x: boat.x - sin * 5, z: boat.z - cos * 5 });
}

export interface Voyage {
  x: number;
  z: number;
  /** Kierunek dziobu w radianach: 0 to południe, jak obrót modelu. */
  heading: number;
  speed: number;
}

/** Jeden krok żeglugi. `hit` to prędkość uderzenia w skałę, 0 gdy żadnego nie było. */
export function steer(boat: Voyage, wish: Point, dt: number, id: BoatId, ocean: Ocean): { boat: Voyage; hit: number } {
  const type = boatTypes[id], power = Math.min(1, Math.hypot(wish.x, wish.z));
  let { x, z, heading, speed } = boat;
  if (power > 0.05) {
    const turn = Math.atan2(wish.x, wish.z) - heading, delta = Math.atan2(Math.sin(turn), Math.cos(turn));
    // Stojąca łódź skręca wolniej, a przy ostrym zakręcie zwalnia.
    const limit = type.turning * dt * (0.45 + 0.55 * Math.min(1, speed / type.speed));
    heading += Math.min(limit, Math.max(-limit, delta));
    speed += (type.speed * power * (0.35 + 0.65 * Math.max(0, Math.cos(delta))) - speed) * Math.min(1, dt * 0.8);
  } else speed -= speed * Math.min(1, dt * 0.7);
  let hit = 0;
  const to = { x: x + Math.sin(heading) * speed * dt, z: z + Math.cos(heading) * speed * dt };
  for (const o of ocean.items) {
    if (o.radius === 0) continue;
    const gap = o.radius + HULL, d = Math.hypot(to.x - o.x, to.z - o.z);
    if (d >= gap || d === 0) continue;
    const nx = (to.x - o.x) / d, nz = (to.z - o.z) / d;
    // Liczy się tylko ta część prędkości, która idzie prosto w skałę. Otarcie nic nie psuje.
    hit = Math.max(hit, -(Math.sin(heading) * nx + Math.cos(heading) * nz) * speed);
    to.x = o.x + nx * (gap + 0.05);
    to.z = o.z + nz * (gap + 0.05);
    speed *= hit > SCRAPE ? 0.15 : 0.9;
  }
  if (ocean.shoreAt(to.x, to.z) > DRAFT && ocean.shoreAt(to.x, to.z) > ocean.shoreAt(x, z)) return { boat: { x, z, heading, speed: speed * 0.5 }, hit: 0 };
  const out = Math.hypot(to.x - seaCenter.x, to.z - seaCenter.z);
  if (out > SEA_RADIUS) {
    to.x = seaCenter.x + ((to.x - seaCenter.x) * SEA_RADIUS) / out;
    to.z = seaCenter.z + ((to.z - seaCenter.z) * SEA_RADIUS) / out;
  }
  ({ x, z } = to);
  return { boat: { x, z, heading, speed }, hit: hit > SCRAPE ? hit : 0 };
}
