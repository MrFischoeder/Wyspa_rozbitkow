import { zoneCenter, zones, type BiomeId } from "../game/data/zones";
import type { Land } from "./field";
import type { Point } from "./hex";
import { createNoise } from "./noise";

// Zarys wysp na mapę: prawdziwa linia brzegowa i plamy terenów. Czysta geometria, bez Three.js i DOM.

/** Zamknięte linie wokół miejsc, w których wartość jest dodatnia. */
export function contours(valueAt: (x: number, z: number) => number, from: Point, columns: number, rows: number, step: number): Point[][] {
  const row = columns + 1, grid = new Float32Array(row * (rows + 1));
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
    // Na skraju siatki zawsze jest „na zewnątrz”, więc każda linia się zamyka.
    grid[j * row + i] = i === 0 || j === 0 || i === columns || j === rows ? -1 : valueAt(from.x + i * step, from.z + j * step) || -1e-6;
  }
  /** Punkt przecięcia na krawędzi kratki. Klucz krawędzi: węzeł razy dwa, plus jeden dla pionowej. */
  const cut = (a: number, b: number): Point => {
    const t = grid[a]! / (grid[a]! - grid[b]!), at = (n: number) => ({ x: from.x + (n % row) * step, z: from.z + Math.floor(n / row) * step }), p = at(a), q = at(b);
    return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t };
  };
  const points = new Map<number, Point>(), next = new Map<number, number>();
  const edge = (a: number, b: number) => { const low = Math.min(a, b), key = low * 2 + (Math.abs(a - b) === 1 ? 0 : 1); if (!points.has(key)) points.set(key, cut(a, b)); return key; };
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
    const a = j * row + i, ring = [a, a + 1, a + row + 1, a + row], inside = ring.map((n) => grid[n]! > 0);
    // Wejścia i wyjścia z lądu na obwodzie kratki. Ląd zostaje zawsze po tej samej stronie linii.
    const ins: number[] = [], outs: number[] = [];
    for (let k = 0; k < 4; k++) { const one = inside[k]!, two = inside[(k + 1) % 4]!; if (one !== two) (one ? outs : ins).push(k); }
    for (const k of ins) {
      const out = [1, 2, 3].map((turn) => (k + turn) % 4).find((n) => outs.includes(n))!;
      next.set(edge(ring[out]!, ring[(out + 1) % 4]!), edge(ring[k]!, ring[(k + 1) % 4]!));
    }
  }
  const lines: Point[][] = [];
  while (next.size) {
    const line: Point[] = [];
    for (let key = next.keys().next().value as number | undefined; key !== undefined && next.has(key);) { line.push(points.get(key)!); const to: number = next.get(key)!; next.delete(key); key = to; }
    if (line.length > 3) lines.push(line);
  }
  return lines;
}

export interface IslandOutline { coast: Point[][]; /** Plamy terenów innych niż plaża. */ terrains: { biome: BiomeId; areas: Point[][] }[] }

/** Co tyle metrów mierzymy brzeg. */
const STEP = 14;

export function outlineIsland(land: Land, island: number): IslandOutline {
  const mine = zones.flatMap((zone, id) => (zone.island === island ? [{ ...zoneCenter(id), biome: zone.biome }] : [])), pad = 330;
  const x0 = Math.min(...mine.map((o) => o.x)) - pad, z0 = Math.min(...mine.map((o) => o.z)) - pad;
  const columns = Math.ceil((Math.max(...mine.map((o) => o.x)) + pad - x0) / STEP), rows = Math.ceil((Math.max(...mine.map((o) => o.z)) + pad - z0) / STEP);
  // Heksy innych wysp leżą dalej niż `pad`, ale na wszelki wypadek ich lądu tu nie liczymy.
  const ours = (x: number, z: number) => land.blend(x, z).some(({ field }) => mine.some((o) => o.x === field.center.x && o.z === field.center.z));
  const shoreAt = (x: number, z: number) => (ours(x, z) ? land.shoreAt(x, z) : -1);
  const wave = createNoise(land.seed + 11);
  const coast = contours(shoreAt, { x: x0, z: z0 }, columns, rows, STEP);
  const terrains = [...new Set(mine.map(({ biome }) => biome))].filter((biome) => biome !== "beach").map((biome) => ({
    biome, areas: contours((x, z) => {
      const shore = shoreAt(x, z);
      if (shore < 22) return -1;
      let share = 0;
      // Granice heksów są proste, więc na mapie lekko je falujemy.
      for (const { field, weight } of land.blend(x + wave(x / 60, z / 60) * 60, z + wave(x / 60 + 40, z / 60) * 60)) if (field.biome === biome) share += weight;
      return Math.min(share - 0.5, (shore - 22) / 40);
    }, { x: x0, z: z0 }, columns, rows, STEP),
  }));
  return { coast, terrains };
}
