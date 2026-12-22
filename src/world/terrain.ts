import { GRID_SIZE, zones, type BiomeId } from "../game/data/zones";
import { createNoise, lerp, smoothstep } from "./noise";

// Czysta matematyka kształtu wyspy, bez Three.js. Rozmiar wynika z listy stref,
// a formy terenu z ich rodzaju, więc większa mapa nie wymaga zmian w tym pliku.

export const TILE = 10;
export const SEA_LEVEL = 0;

export interface Point { x: number; z: number }

export type Landform =
  | "none" | "peak" | "terrace" | "waterfall" | "lake" | "cave" | "canyon" | "pools" | "corridor" | "flowers" | "wreck";

/** Woda powyżej poziomu morza: okrągłe zbiorniki. */
export interface Pool extends Point { zone: number; radius: number; level: number }

/** Kształt gruntu: wysokość, szerokość zejścia do morza i nierówność. */
const ground: Record<BiomeId, { height: number; shore: number; rough: number }> = {
  beach: { height: 0.6, shore: 7, rough: 0.12 },
  palm: { height: 1.1, shore: 5, rough: 0.25 },
  jungle: { height: 1.9, shore: 4, rough: 0.5 },
  rocks: { height: 1.5, shore: 2.5, rough: 0.7 },
  waterfall: { height: 2.2, shore: 3, rough: 0.4 },
  lake: { height: 1.7, shore: 4, rough: 0.2 },
  hill: { height: 2.6, shore: 3, rough: 0.4 },
  bamboo: { height: 1.6, shore: 4, rough: 0.3 },
  mangrove: { height: 0.2, shore: 6, rough: 0.55 },
  cave: { height: 1.8, shore: 3, rough: 0.4 },
  meadow: { height: 1.7, shore: 4, rough: 0.2 },
  canyon: { height: 4.6, shore: 2.5, rough: 0.35 },
  cliff: { height: 6, shore: 1.3, rough: 0.35 },
};

const biomeLandform: Partial<Record<BiomeId, Landform>> = {
  hill: "peak", waterfall: "waterfall", lake: "lake", cave: "cave", canyon: "canyon", rocks: "pools",
};
/** Strefy, które mają wyglądać inaczej niż reszta swojego rodzaju. */
export const landformOverrides: Record<string, Landform> = {
  "Plaża Rozbitków": "wreck",
  "Taras Widokowy": "terrace",
  "Korytarz Kamienny": "corridor",
  "Pole Kwiatów": "flowers",
};

export function landformOf(zone: number): Landform {
  const { name, biome } = zones[zone]!;
  return landformOverrides[name] ?? biomeLandform[biome] ?? "none";
}

const columns = GRID_SIZE;
const rows = Math.ceil(zones.length / GRID_SIZE);
const COAST_MARGIN = 3;
export const HALF_WIDTH = (columns * TILE) / 2 + COAST_MARGIN;
export const HALF_DEPTH = (rows * TILE) / 2 + COAST_MARGIN;

/** Środek strefy. Rząd 0 leży na północy, czyli przy ujemnym z. */
export function zoneCenter(id: number): Point {
  return { x: ((id % columns) - (columns - 1) / 2) * TILE, z: (Math.floor(id / columns) - (rows - 1) / 2) * TILE };
}

/** Strefa pod punktem albo null na pełnym morzu. */
export function zoneAtPoint(x: number, z: number): number | null {
  if (Math.abs(x) > HALF_WIDTH || Math.abs(z) > HALF_DEPTH) return null;
  const column = Math.min(columns - 1, Math.max(0, Math.floor(x / TILE + columns / 2)));
  const row = Math.min(rows - 1, Math.max(0, Math.floor(z / TILE + rows / 2)));
  const id = row * columns + column;
  return id < zones.length ? id : null;
}

export const WATERFALL = { poolZ: 2.1, poolRadius: 2.1, poolLevel: 1.7, edgeZ: 0.1, top: 7.2, halfWidth: 0.95 };
export const CAVE = { moundZ: -1.6, mouthZ: 1.3, groundLevel: 1.9 };
export const CANYON_FLOOR = 0.55;
export const canyonCenter = (z: number) => Math.sin(z * 0.55) * 1.0;
const TIDE_POOLS = [{ x: -2.2, z: 1.4, r: 1.35 }, { x: 1.9, z: 2.3, r: 1.0 }, { x: 1.6, z: -2.0, r: 1.25 }];

export interface Terrain {
  seed: number;
  pools: Pool[];
  heightAt(x: number, z: number): number;
  /** Udział każdej strefy w danym punkcie. Suma to 1. */
  weightsAt(x: number, z: number): Float64Array;
  /** Jak daleko w głąb lądu leży punkt. Ujemne wartości to odległość od brzegu w morzu. */
  inlandAt(x: number, z: number): number;
  isWet(x: number, z: number): boolean;
  /** Nachylenie: zmiana wysokości na jednostkę odległości. */
  slopeAt(x: number, z: number): number;
  /** Miejsce, w którym staje postać. */
  stand(zone: number): Point;
}

export function createTerrain(seed: number): Terrain {
  const shape = createNoise(seed), warp = createNoise(seed + 101), detail = createNoise(seed + 202);
  const centers = zones.map((_, id) => zoneCenter(id));
  const forms = zones.map((_, id) => landformOf(id));
  const pools: Pool[] = [];
  centers.forEach((c, zone) => {
    if (forms[zone] === "lake") pools.push({ zone, x: c.x, z: c.z - 0.6, radius: 3.5, level: 1.35 });
    if (forms[zone] === "waterfall") pools.push({ zone, x: c.x, z: c.z + WATERFALL.poolZ, radius: WATERFALL.poolRadius, level: WATERFALL.poolLevel });
    if (forms[zone] === "pools") for (const p of TIDE_POOLS) pools.push({ zone, x: c.x + p.x, z: c.z + p.z, radius: p.r, level: 1.05 });
  });

  const weightsAt = (x: number, z: number) => {
    const wx = x + warp(x * 0.16, z * 0.16) * 2.4, wz = z + warp(x * 0.16 + 40, z * 0.16) * 2.4;
    const weights = new Float64Array(zones.length);
    let nearest = Infinity;
    for (let i = 0; i < weights.length; i++) {
      weights[i] = (wx - centers[i]!.x) ** 2 + (wz - centers[i]!.z) ** 2;
      nearest = Math.min(nearest, weights[i]!);
    }
    let sum = 0;
    // Odejmujemy najmniejszą odległość, żeby daleko na morzu nie dzielić przez zero.
    for (let i = 0; i < weights.length; i++) sum += weights[i] = Math.exp((nearest - weights[i]!) / 18);
    for (let i = 0; i < weights.length; i++) weights[i]! /= sum;
    return weights;
  };

  const inlandAt = (x: number, z: number) => {
    const radius = 15;
    // Przesunięcie współrzędnych wygina brzeg, żeby nie było widać prostokątnej siatki stref.
    const bx = x + shape(z * 0.07 + 70, x * 0.05) * 3.5, bz = z + shape(x * 0.07 + 110, z * 0.05) * 3.5;
    const qx = Math.abs(bx) - (HALF_WIDTH - radius), qz = Math.abs(bz) - (HALF_DEPTH - radius);
    const box = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - radius;
    return -box + shape(x * 0.13, z * 0.13) * 2.8 + shape(x * 0.37 + 9, z * 0.37) * 0.9;
  };

  const heightAt = (x: number, z: number) => {
    const weights = weightsAt(x, z);
    let height = 0, shore = 0, rough = 0;
    for (let i = 0; i < weights.length; i++) {
      const g = ground[zones[i]!.biome], w = weights[i]!;
      height += g.height * w; shore += g.shore * w; rough += g.rough * w;
    }
    const inland = inlandAt(x, z);
    if (inland <= 0) return Math.max(-3.6, inland * lerp(0.9, 0.45, smoothstep(1.5, 6, shore)));
    const bumps = (detail(x * 0.33, z * 0.33) + detail(x * 0.85 + 30, z * 0.85) * 0.5) * rough;
    let y = Math.min(0.35, inland * 0.22) + (height + bumps) * smoothstep(0, shore, inland);
    for (let i = 0; i < centers.length; i++) {
      const lx = x - centers[i]!.x, lz = z - centers[i]!.z;
      if (forms[i] !== "none" && Math.abs(lx) < 8 && Math.abs(lz) < 8) y = applyLandform(forms[i]!, y, lx, lz, bumps);
    }
    for (const pool of pools) {
      const d = Math.hypot(x - pool.x, z - pool.z) - detail(x * 0.5, z * 0.5) * 0.35;
      if (d > pool.radius + 1.6) continue;
      const rim = lerp(pool.level + 0.22, y, smoothstep(pool.radius, pool.radius + 1.5, d));
      // Brzeg tylko wyrównuje teren. Urwisko nad wodospadem zostaje nietknięte.
      if (y > pool.level + 2 && d > pool.radius * 0.8) continue;
      y = d < pool.radius ? pool.level + 0.22 - 1.3 * smoothstep(pool.radius, pool.radius * 0.45, d) : rim;
    }
    return y;
  };

  const isWet = (x: number, z: number) => {
    const y = heightAt(x, z);
    return y < SEA_LEVEL + 0.12 || pools.some((p) => Math.hypot(x - p.x, z - p.z) < p.radius + 0.3 && y < p.level + 0.05);
  };
  const slopeAt = (x: number, z: number) => {
    const e = 0.35;
    return Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  };

  const preferred: Partial<Record<Landform, Point>> = {
    lake: { x: 0, z: 4 }, waterfall: { x: 2.9, z: 3 }, cave: { x: 0.4, z: 3 }, canyon: { x: 0.75, z: 0.6 }, pools: { x: -0.2, z: 0 },
  };
  /** Najbliższe wygodnego miejsca: suche i w miarę płaskie. */
  const findStand = (zone: number): Point => {
    const wish = preferred[forms[zone]!] ?? { x: 0, z: 0 };
    let best: Point = centers[zone]!, bestCost = Infinity;
    for (let dx = -3; dx <= 3; dx += 0.5) {
      for (let dz = -3; dz <= 3; dz += 0.5) {
        const lx = wish.x + dx, lz = wish.z + dz;
        if (Math.abs(lx) > TILE / 2 - 0.5 || Math.abs(lz) > TILE / 2 - 0.5) continue;
        const x = centers[zone]!.x + lx, z = centers[zone]!.z + lz;
        const cost = Math.hypot(dx, dz) + slopeAt(x, z) * 2 + (isWet(x, z) ? 100 : 0);
        if (cost < bestCost) { bestCost = cost; best = { x, z }; }
      }
    }
    return best;
  };
  const stands = zones.map((_, id) => findStand(id));

  return { seed, pools, heightAt, weightsAt, inlandAt, isWet, slopeAt, stand: (zone) => stands[zone]! };
}

function applyLandform(form: Landform, y: number, x: number, z: number, bumps: number): number {
  const r = Math.hypot(x, z);
  switch (form) {
    case "peak":
      return y + 7 * Math.exp(-(r * r) / 11) * (1 + bumps * 0.35);
    case "terrace":
      return y + 1.7 * smoothstep(4.7, 4.1, r + bumps) + 1.7 * smoothstep(3.1, 2.5, r + bumps);
    case "waterfall": {
      const plateau = smoothstep(WATERFALL.edgeZ + 0.5, WATERFALL.edgeZ - 0.4, z + bumps * 0.4) * smoothstep(-6.5, -3, z) * smoothstep(5.2, 3, Math.abs(x) + bumps);
      return lerp(y, WATERFALL.top + bumps * 0.5 - 0.35 * smoothstep(1.3, 0.6, Math.abs(x)), plateau);
    }
    case "cave": {
      const mound = Math.hypot(x, z - CAVE.moundZ) + bumps * 0.5;
      const flat = lerp(y, CAVE.groundLevel, smoothstep(5, 3, Math.hypot(x, z - 2.6)));
      return flat + (4.6 - mound * 0.35) * smoothstep(3.7, 2.4, mound);
    }
    case "canyon": {
      const side = Math.abs(x - canyonCenter(z));
      const cut = lerp(CANYON_FLOOR, y, smoothstep(1.15, 2.1, side + bumps * 0.25));
      return Math.min(y, lerp(y, cut, smoothstep(7.5, 5.5, Math.abs(z))));
    }
    default:
      return y;
  }
}
