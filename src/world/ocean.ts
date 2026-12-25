import type { RaftTraits } from "../game/raftPlan";
import { archipelago, isCoastal, islands, zoneCenter, zones, zoneUnder } from "../game/data/zones";
import { wrecks, type WreckKind } from "../game/data/wrecks";
import { STORM } from "../game/data/balance";
import { createRng } from "../game/rng";
import type { Land } from "./field";
import type { FieldItem, ItemKind } from "./fieldItems";
import type { Point } from "./hex";
import type { Walker } from "./walker";

// Morze między wyspami: rafy, wraki i ruch łodzi. Czysta matematyka, bez Three.js.

/** Tak blisko lądu można przybić. */
export const DOCK = 16;
/** Dopiero tak daleko od brzegu (jak w `shoreAt`) jest dość głęboko, żeby zanurkować wpław. */
export const SWIM_DIVE = -12;
/** Z tylu metrów od wraku można zacząć nurkować. */
export const DIVE_RANGE = 14;
/** Co z wraku wystaje nad wodę. */
const markers: Record<WreckKind, ItemKind> = { sailer: "mast", steamer: "funnel", submarine: "buoy", plane: "buoy", cutter: "mast", trawler: "mast", transport: "mast", warship: "buoy" };
/** Tyle wody potrzebuje łódź. */
const DRAFT = -7;
/** Wolniejsze zetknięcie ze skałą to tylko otarcie, bez szkód. */
const SCRAPE = 2;

const centersNow = () => zones.map((zone, id) => ({ ...zoneCenter(id), id, island: zone.island }));
/** Środek archipelagu. */
export const seaCenter: Readonly<Point> = archipelago.center;
export const islandCenters: readonly Readonly<Point>[] = archipelago.islands;

/** To, co jest na morzu między wyspami. */
export interface Ocean {
  shoreAt(x: number, z: number): number;
  items: FieldItem[];
  /** Miejsca nad zatopionymi wrakami, w kolejności z `wrecks`. */
  wrecks: readonly Point[];
}

/** Heks z brzegiem, do którego jest najbliżej. */
export function nearestShore(p: Point): number {
  let best = 0, distance = Infinity;
  for (const o of centersNow()) {
    const d = Math.hypot(o.x - p.x, o.z - p.z);
    if (d < distance && isCoastal(o.id)) { distance = d; best = o.id; }
  }
  return best;
}

/** Od tego numeru zaczynają się skały na morzu, żeby nie pomyliły się z rzeczami z heksów. */
const SEA_IDS = 1_000_000;

export function createOcean(land: Land): Ocean {
  const { shoreAt } = land, rng = createRng(land.seed + 73), items: FieldItem[] = [], centers = centersNow();
  const add = (kind: ItemKind, p: Point, scale: number, radius: number, y: number, turn = rng() * Math.PI * 2) => items.push({ id: SEA_IDS + items.length, kind, x: p.x, z: p.z, y, scale, turn, tint: rng(), radius: radius * scale });
  const rock = (p: Point) => {
    // Przy samym brzegu i między skałami zostaje miejsce na przepłynięcie.
    if (shoreAt(p.x, p.z) > -34 || items.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 20)) return false;
    const spire = rng() < 0.6;
    add(spire ? "spire" : "rock", p, spire ? 2.2 + rng() * 2 : 4 + rng() * 3, spire ? 0.95 : 0.75, spire ? -1 : -1.4);
    return true;
  };
  /** Rafa wokół wyspy. */
  const reef = (island: number, count: number) => {
    const mine = centers.filter((o) => o.island === island);
    for (let placed = 0, attempt = 0; placed < count && attempt < count * 60; attempt++) {
      const o = mine[Math.floor(rng() * mine.length)]!, angle = rng() * Math.PI * 2, r = 245 + rng() * 130, p = { x: o.x + Math.cos(angle) * r, z: o.z + Math.sin(angle) * r };
      if (shoreAt(p.x, p.z) > -160 && rock(p)) placed++;
    }
  };
  islands.forEach((_, island) => reef(island, [22, 22, 90, 22, 50, 14][island] ?? 14));
  for (let placed = 0; placed < 150;) {
    const angle = rng() * Math.PI * 2, r = Math.sqrt(rng()) * archipelago.radius;
    if (rock({ x: seaCenter.x + Math.cos(angle) * r, z: seaCenter.z + Math.sin(angle) * r })) placed++;
  }
  // Wraki leżą na głębokiej wodzie, z dala od skał, żeby dało się nad nimi stanąć.
  const deep = createRng(land.seed + 75), spots: Point[] = [];
  for (const { island, kind } of wrecks) {
    const mine = centers.filter((o) => o.island === island);
    for (;;) {
      const o = mine[Math.floor(deep() * mine.length)]!, angle = deep() * Math.PI * 2, r = 290 + deep() * 120, p = { x: o.x + Math.cos(angle) * r, z: o.z + Math.sin(angle) * r };
      if (shoreAt(p.x, p.z) > -60 || centers[zoneUnder(p)]!.island !== island) continue;
      if (items.some((one) => one.radius > 0 && Math.hypot(one.x - p.x, one.z - p.z) < 20)) continue;
      if (spots.some((one) => Math.hypot(one.x - p.x, one.z - p.z) < 90)) continue;
      spots.push(p);
      add(markers[kind], p, 1, 0, 0, deep() * Math.PI * 2);
      break;
    }
  }
  return { items, wrecks: spots, shoreAt };
}

/** Najbliższe miejsce na wodzie, w którym zaczyna się rejs z danego punktu brzegu. */
export function launchPoint({ shoreAt, items }: Ocean, from: Point): Point {
  for (let r = 0; r < 700; r += 2) for (let i = 0, count = Math.max(1, Math.round(r / 2)); i < count; i++) {
    const angle = (i / count) * Math.PI * 2, p = { x: from.x + Math.cos(angle) * r, z: from.z + Math.sin(angle) * r }, shore = shoreAt(p.x, p.z);
    if (shore < -12.5 && shore > -15.5 && !items.some((o) => o.radius > 0 && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + 3)) return p;
  }
  throw new Error("W pobliżu nie ma morza");
}
/** Kierunek od brzegu w morze, jako obrót łodzi. */
export function seaward({ shoreAt }: Pick<Ocean, "shoreAt">, p: Point): number {
  const reach = 9;
  return Math.atan2(shoreAt(p.x - reach, p.z) - shoreAt(p.x + reach, p.z), shoreAt(p.x, p.z - reach) - shoreAt(p.x, p.z + reach));
}

/** Tratwa osiada tuż przy wodzie, więc gracz może stanąć po kostki w wodzie. */
const SHALLOW = -0.15;
/** Gdzie staje gracz po przybiciu: na lądzie, z boku łodzi, żeby żagiel nie zasłaniał kamery za plecami. `angle` to kierunek w stronę morza. */
export function besideBoat(walker: Walker, boat: Point, angle: number, camera = 6.4): Point {
  const sin = Math.sin(angle), cos = Math.cos(angle);
  for (const inland of [4, 6, 2, 8]) for (const aside of [6.5, -6.5, 8, -8, 5, -5]) {
    const wish = { x: boat.x - sin * inland + cos * aside, z: boat.z - cos * inland - sin * aside }, spot = walker.arrival(wish, SHALLOW);
    const eye = { x: spot.x + sin * camera, z: spot.z + cos * camera };
    if (Math.hypot(spot.x - wish.x, spot.z - wish.z) < 0.5 && Math.hypot(eye.x - boat.x, eye.z - boat.z) > 3.5 && !walker.insideRock(eye.x, 1.6, eye.z)) return spot;
  }
  return walker.arrival({ x: boat.x - sin * 5, z: boat.z - cos * 5 }, SHALLOW);
}

export interface Voyage {
  x: number;
  z: number;
  /** Kierunek dziobu w radianach: 0 to południe, jak obrót modelu. */
  heading: number;
  speed: number;
}

/** Wiatr podczas burzy: znosi tratwę i co chwilę zmienia kierunek. `time` w sekundach. */
export function galeAt(time: number): Point {
  const angle = time * 0.03 + Math.sin(time * 0.11) * 1.3, gust = STORM.drift * (0.75 + 0.45 * Math.sin(time * 0.4));
  return { x: Math.sin(angle) * gust, z: Math.cos(angle) * gust };
}

/** Jeden krok żeglugi. `hit` to prędkość uderzenia w skałę, 0 gdy żadnego nie było. */
export function steer(boat: Voyage, wish: Point, dt: number, type: Pick<RaftTraits, "speed" | "turning" | "radius">, ocean: Ocean, gale: Point | null = null, soft: readonly (Point & { radius: number })[] = []): { boat: Voyage; hit: number } {
  const power = Math.min(1, Math.hypot(wish.x, wish.z));
  let { x, z, heading, speed } = boat;
  if (gale) type = { ...type, speed: type.speed * STORM.speed, turning: type.turning * STORM.turning };
  if (power > 0.05) {
    const turn = Math.atan2(wish.x, wish.z) - heading, delta = Math.atan2(Math.sin(turn), Math.cos(turn));
    // Stojąca łódź skręca wolniej, a przy ostrym zakręcie zwalnia.
    const limit = type.turning * dt * (0.45 + 0.55 * Math.min(1, speed / type.speed));
    heading += Math.min(limit, Math.max(-limit, delta));
    speed += (type.speed * power * (0.35 + 0.65 * Math.max(0, Math.cos(delta))) - speed) * Math.min(1, dt * 0.8);
  } else speed -= speed * Math.min(1, dt * 0.7);
  let hit = 0;
  const to = { x: x + (Math.sin(heading) * speed + (gale?.x ?? 0)) * dt, z: z + (Math.cos(heading) * speed + (gale?.z ?? 0)) * dt };
  for (const o of ocean.items) {
    if (o.radius === 0) continue;
    const gap = o.radius + type.radius, d = Math.hypot(to.x - o.x, to.z - o.z);
    if (d >= gap || d === 0) continue;
    const nx = (to.x - o.x) / d, nz = (to.z - o.z) / d;
    // Liczy się tylko ta część prędkości, która idzie prosto w skałę. Otarcie nic nie psuje.
    hit = Math.max(hit, -(Math.sin(heading) * nx + Math.cos(heading) * nz) * speed);
    to.x = o.x + nx * (gap + 0.05);
    to.z = o.z + nz * (gap + 0.05);
    speed *= hit > SCRAPE ? 0.15 : 0.9;
  }
  // O pomost tratwa tylko się opiera i nic się jej nie dzieje.
  if (soft.some((o) => { const d = Math.hypot(to.x - o.x, to.z - o.z); return d < o.radius + type.radius * 0.8 && d < Math.hypot(x - o.x, z - o.z); })) return { boat: { x, z, heading, speed: speed * 0.5 }, hit: 0 };
  if (ocean.shoreAt(to.x, to.z) > DRAFT && ocean.shoreAt(to.x, to.z) > ocean.shoreAt(x, z)) return { boat: { x, z, heading, speed: speed * 0.5 }, hit: 0 };
  const out = Math.hypot(to.x - seaCenter.x, to.z - seaCenter.z);
  if (out > archipelago.radius) {
    to.x = seaCenter.x + ((to.x - seaCenter.x) * archipelago.radius) / out;
    to.z = seaCenter.z + ((to.z - seaCenter.z) * archipelago.radius) / out;
  }
  ({ x, z } = to);
  return { boat: { x, z, heading, speed }, hit: hit > SCRAPE ? hit : 0 };
}
