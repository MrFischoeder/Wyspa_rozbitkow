import { sites } from "../game/data/sites";
import { hasFreshWater, neighborOf, sides, zoneAt, type BiomeId, type Zone } from "../game/data/zones";
import { createRng } from "../game/rng";
import { APOTHEM, nearestSide, normals, type Point } from "./hex";
import { createNoise, lerp, smoothstep } from "./noise";

// Kształt jednego heksu: czysta matematyka, bez Three.js.

export const CELL = 3.2;
export const CELLS = 240;
/** Połowa boku kwadratu, na którym leży siatka terenu. Heks z tłem mieści się w środku. */
export const HALF = (CELL * CELLS) / 2;
/** Tak głęboko można wejść do wody. */
export const WADE_DEPTH = -0.75;

/** Podłoże, po którym chodzi postać: heks albo wnętrze jaskini. */
export interface Ground {
  place: "hex" | "site" | "sea" | "dive";
  seed: number;
  start: Point;
  heightAt(x: number, z: number): number;
  /** Odległość od linii brzegu. Dodatnia na lądzie. */
  shoreAt(x: number, z: number): number;
  /** Odległość od krawędzi mapy albo najbliższej ściany. */
  margin(p: Point): number;
  /** Tak daleko od krawędzi staje postać po przejściu. */
  inset: number;
  /** Przesuwa punkt z powrotem na mapę, jeśli postać o danej grubości się nie mieści. */
  keep(p: Point, body: number): Point;
  /** Czy punkt jest w litej ścianie. */
  solid(x: number, y: number, z: number): boolean;
}

/** Wejście do jaskini albo ruin. Kąt wskazuje, w którą stronę zwrócone są drzwi. */
export interface Entrance extends Point {
  site: number;
  turn: number;
}
/** Promień wejścia razem ze ścianami. Drzwi są na jego obwodzie. */
export const ENTRANCE = 4.4;

export interface FieldOptions {
  seed: number;
  biome: BiomeId;
  /** Boki, za którymi jest morze. Numery jak w `sides`. */
  seaSides: readonly number[];
  /** Czy tu leży wrak, od którego zaczyna się gra. */
  wrecked: boolean;
  /** Numery miejsc, do których prowadzą wejścia na tym heksie. */
  sites: readonly number[];
  freshWater: boolean;
  /** Czego jest tu wyjątkowo dużo. */
  rich: Zone["rich"];
}

/** Opis heksu z mapy świata: każdy ma własny kształt wynikający z seeda gry. */
export function fieldOptions(seed: number, zone: number): FieldOptions {
  return {
    seed: seed + zone * 1009,
    biome: zoneAt(zone).biome,
    seaSides: sides.map((_, side) => side).filter((side) => neighborOf(zone, side) === null),
    wrecked: zone === 0,
    sites: sites.flatMap((site, id) => (site.zone === zone ? [id] : [])),
    freshWater: hasFreshWater(zone),
    rich: zoneAt(zone).rich,
  };
}

/** Jeziorko ze słodką wodą. */
export const POND = { radius: 17, level: 4 };

export interface Field extends FieldOptions, Ground {
  place: "hex";
  /** Wysokość gruntu dokładnie taka, jaką widać na siatce. */
  heightAt(x: number, z: number): number;
  slopeAt(x: number, z: number): number;
  /** Zagęszczenie zarośli, od -1 do 1. */
  groveAt(x: number, z: number): number;
  entrances: readonly Entrance[];
  wreck: Point | null;
  /** Charakterystyczne miejsca, do których warto dojść. */
  hill: Point;
  stoneRing: Point;
  /** Suche miejsce tuż nad wodą po podanej stronie heksu, gdzie przybija łódź. */
  landingAt(angle: number): Point;
  /** Skały nad samym morzem. Brak w głębi wyspy. */
  cape: Point | null;
  /** Jeziorko w dżungli albo źródło na wyspie bez dżungli. */
  pond: Point | null;
}

const COAST = APOTHEM * 0.7;

export function createField(options: FieldOptions): Field {
  const { seed, seaSides, wrecked } = options;
  const broad = createNoise(seed), fine = createNoise(seed + 11), grove = createNoise(seed + 22);
  const sea = seaSides.map((i) => normals[i]!), land = normals.filter((_, i) => !seaSides.includes(i));

  const shoreAt = (x: number, z: number) => {
    if (sea.length === 0) return 999;
    // Gładkie minimum odległości od wszystkich nadmorskich boków zaokrągla narożniki.
    const softness = 45;
    const sum = sea.reduce((total, n) => total + Math.exp(-(COAST - x * n.x - z * n.z) / softness), 0);
    return -softness * Math.log(sum) + broad(x / 75, z / 75) * 26 + fine(x / 24, z / 24) * 5;
  };

  // Wzgórze, kamienny krąg i jeziorko leżą w różnych stronach heksu, z dala od morza.
  const rng = createRng(seed + 33), first = rng() * Math.PI * 2;
  const spot = (turn: number, distance: number, inland: number): Point => {
    for (let i = 0; i < 60; i++) {
      const angle = first + turn + (i % 2 ? -1 : 1) * i * 0.06, r = distance * (1 - i * 0.008);
      const p = { x: Math.cos(angle) * r, z: Math.sin(angle) * r };
      if (shoreAt(p.x, p.z) > inland && [hill, stoneRing].every((o) => !o || Math.hypot(o.x - p.x, o.z - p.z) > 105)) return p;
    }
    return { x: 0, z: 0 };
  };
  let hill: Point | null = null, stoneRing: Point | null = null;
  hill = spot(0, 165, 70);
  stoneRing = spot(2.1, 175, 60);
  const pond = options.freshWater ? spot(4.2, 120, 70) : null;
  const top = hill, circle = stoneRing;

  const wild = (x: number, z: number) => {
    const shore = shoreAt(x, z);
    if (shore <= 0) return Math.max(-9, shore * 0.075);
    let y = 2.2 * smoothstep(0, 45, shore);
    y += (fine(x / 17, z / 17) * 0.45 + 0.3) * smoothstep(18, 45, shore);
    y += (broad(x / 95 + 5, z / 95) + 0.7) * 5.5 * smoothstep(45, 140, shore);
    y += broad(x / 33 + 9, z / 33) * 1.5 * smoothstep(45, 90, shore);
    y += 25 * Math.exp(-((x - top.x) ** 2 + (z - top.z) ** 2) / 1500) * (1 + fine(x / 9, z / 9) * 0.09);
    // Płaska polana na kamienny krąg.
    y = lerp(5, y, smoothstep(16, 34, Math.hypot(x - circle.x, z - circle.z)));
    if (pond) {
      const d = Math.hypot(x - pond.x, z - pond.z) + fine(x / 11, z / 11) * 1.5;
      y = lerp(POND.level + 0.3, y, smoothstep(POND.radius + 5, POND.radius + 26, d)) - 1.1 * smoothstep(POND.radius + 1, POND.radius - 7, d);
    }
    // Za lądowymi bokami rosną wzgórza, które zamykają widok, żeby nie było widać końca mapy.
    for (const n of land) y += smoothstep(4, 70, x * n.x + z * n.z - APOTHEM) * (24 + broad(x / 40, z / 40) * 9) * smoothstep(0, 40, shore);
    return y;
  };

  // Wejścia stoją na równych polanach, z dala od innych ważnych miejsc i od siebie nawzajem.
  const entrances: (Entrance & { y: number })[] = [], places = createRng(seed + 44);
  for (const site of options.sites) {
    for (let attempt = 0; attempt < 4000; attempt++) {
      const p = { x: (places() * 2 - 1) * APOTHEM, z: (places() * 2 - 1) * APOTHEM }, y = wild(p.x, p.z), ease = attempt < 3000 ? 1 : 0.6;
      const far = (o: Point | null, distance: number) => !o || Math.hypot(o.x - p.x, o.z - p.z) > distance * ease;
      if (nearestSide(p).distance < 45 || shoreAt(p.x, p.z) < 42 || !far(hill, 75) || !far(stoneRing, 55) || !far(pond, 60) || !entrances.every((o) => far(o, 130))) continue;
      entrances.push({ ...p, y, site, turn: Math.atan2(-p.x, -p.z) });
      break;
    }
  }
  const shape = (x: number, z: number) => entrances.reduce((y, o) => lerp(o.y, y, smoothstep(10, 26, Math.hypot(x - o.x, z - o.z))), wild(x, z));

  const heights = new Float32Array((CELLS + 1) ** 2);
  for (let j = 0; j <= CELLS; j++) for (let i = 0; i <= CELLS; i++) heights[j * (CELLS + 1) + i] = shape(i * CELL - HALF, j * CELL - HALF);

  const heightAt = (x: number, z: number) => {
    const u = Math.min(CELLS - 1e-6, Math.max(0, (x + HALF) / CELL)), v = Math.min(CELLS - 1e-6, Math.max(0, (z + HALF) / CELL));
    const i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, row = CELLS + 1;
    const a = heights[j * row + i]!, b = heights[j * row + i + 1]!, c = heights[(j + 1) * row + i]!, d = heights[(j + 1) * row + i + 1]!;
    // Te same dwa trójkąty co w siatce: przekątna zmienia kierunek co drugą kratkę.
    if ((i + j) % 2 === 0) return s >= t ? a + (b - a) * s + (d - b) * t : a + (d - c) * s + (c - a) * t;
    return s + t <= 1 ? a + (b - a) * s + (c - a) * t : d + (c - d) * (1 - s) + (b - d) * (1 - t);
  };

  /** Pierwszy punkt w podanej odległości od brzegu, licząc od środka w stronę morza. */
  const towardsSea = (angle: number, shore: number): Point => {
    const dir = { x: Math.cos(angle), z: Math.sin(angle) };
    let d = 0;
    while (d < APOTHEM - 20 && shoreAt(dir.x * d, dir.z * d) > shore) d += 1;
    return { x: dir.x * d, z: dir.z * d };
  };
  // Środek nadmorskiej strony heksu.
  const out = seaSides.reduce((sum, i) => ({ x: sum.x + normals[i]!.x, z: sum.z + normals[i]!.z }), { x: 0, z: 0 });
  const west = Math.atan2(out.z, out.x);
  return {
    ...options, place: "hex", heightAt, shoreAt, hill, stoneRing, pond, entrances,
    landingAt(wish) {
      for (let i = 0; i < 126; i++) {
        const angle = wish + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.05, p = towardsSea(angle, 13);
        if (shoreAt(p.x, p.z) <= 13 && nearestSide(p).distance > 24) return p;
      }
      return { x: 0, z: 0 };
    },
    margin: (p) => nearestSide(p).distance,
    inset: 5,
    keep(p) {
      for (let i = 0; i < 2; i++) {
        const { side, distance } = nearestSide(p), over = 1.5 - distance;
        if (over > 0) p = { x: p.x - normals[side]!.x * over, z: p.z - normals[side]!.z * over };
      }
      return p;
    },
    solid: () => false,
    slopeAt: (x, z) => Math.hypot(heightAt(x + 1, z) - heightAt(x - 1, z), heightAt(x, z + 1) - heightAt(x, z - 1)) / 2,
    groveAt: (x, z) => grove(x / 36, z / 36) * 0.75 + grove(x / 13 + 7, z / 13) * 0.25,
    start: wrecked ? towardsSea(west, 20) : { x: 0, z: 0 },
    wreck: wrecked ? towardsSea(west + 0.07, 5) : null,
    cape: seaSides.length > 0 ? towardsSea(west - (seaSides.length - 1) * 0.5, 22) : null,
  };
}

/** Czy punkt leży w heksie, po którym można chodzić. */
export const insideHex = (p: Point, margin = 0) => nearestSide(p).distance >= margin;
