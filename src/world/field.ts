import { OLD_SITES, siteAt, sites } from "../game/data/sites";
import { hasNewCaves, hasFreshWater, neighborOf, sides, zoneAt, zoneCenter, zones, zoneUnder, type BiomeId, type Zone } from "../game/data/zones";
import { createRng } from "../game/rng";
import { APOTHEM, CORNER, nearestSide, normals, type Point } from "./hex";
import { createRuin, inFrontOf, isRuin, levelRadius, ruinOrigin, ruinShape, type Ruin, type Outpost } from "./ruins";
import { VILLAGE_ZONE } from "../game/data/tribe";
import { createNoise, lerp, smoothstep } from "./noise";

// Kształt wysp: czysta matematyka, bez Three.js. Każdy heks ma własny teren, a na granicach sąsiednie tereny płynnie się przenikają.

export const CELL = 3.2;
/** Tak głęboko można wejść do wody. */
export const WADE_DEPTH = -0.75;

/** Tyle metrów w głąb każdego z sąsiednich heksów sięga przejście jednego terenu w drugi. */
const BLEND = 40;
/** Bok kawałka mapy w kratkach siatki i w metrach. Kawałki powstają dopiero, gdy są potrzebne. */
export const CHUNK_CELLS = 30;
export const CHUNK = CHUNK_CELLS * CELL;

/** Podłoże, po którym chodzi postać: wyspy, wnętrze jaskini albo dno morza. */
export interface Ground {
  place: "land" | "site" | "dive";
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
  /** Wielkie ruiny, po których da się chodzić. */
  ruins?: readonly Ruin[];
  /** Skały wokół wejść do jaskiń. */
  mounds?: readonly Ruin[];
  /** Budowle z brył, które nie mają podziemi: stacja badawcza. */
  stations?: readonly Ruin[];
  /** Wysokość lustra wody. Morze ma zero, a zalane tunele leżą głęboko pod ziemią. Tam, gdzie wody nie ma wcale, minus nieskończoność. */
  waterAt?(x: number, z: number): number;
}

/** Wejście do jaskini albo ruin. Kąt wskazuje, w którą stronę zwrócone są drzwi. */
export interface Entrance extends Point {
  site: number;
  turn: number;
}
/** Promień wejścia razem ze ścianami. Drzwi są na jego obwodzie. */
export const ENTRANCE = 4.4;

export interface FieldOptions {
  zone: number;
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
    zone,
    seed: seed + zone * 1009,
    biome: zoneAt(zone).biome,
    seaSides: sides.map((_, side) => side).filter((side) => neighborOf(zone, side) === null),
    wrecked: zone === 0,
    sites: sites.flatMap((site, id) => (site.zone === zone && (id < OLD_SITES || hasNewCaves()) ? [id] : [])),
    freshWater: hasFreshWater(zone),
    rich: zoneAt(zone).rich,
  };
}

/** Jeziorko ze słodką wodą. */
export const POND = { radius: 17, level: 4 };

/** Stożek wulkanu: promień podnóża i krawędzi krateru, wysokość i jezioro lawy. */
export const VOLCANO = { foot: 205, rim: 31, height: 62, lava: 13, level: 47 };

/** Dalej od środka heksu niż tyle metrów jego terenu już nie widać. */
const REACH = CORNER + BLEND * 1.3;

export interface Field extends FieldOptions {
  center: Point;
  /** Wysokość terenu tego heksu, zanim wymiesza się z sąsiadami. */
  shapeAt(x: number, z: number): number;
  /** Odległość od linii brzegu. Dodatnia na lądzie. */
  shoreAt(x: number, z: number): number;
  /** Zagęszczenie zarośli, od -1 do 1. */
  groveAt(x: number, z: number): number;
  start: Point;
  entrances: readonly Entrance[];
  ruins: readonly Ruin[];
  mounds: readonly Ruin[];
  stations: readonly Ruin[];
  wreck: Point | null;
  /** Charakterystyczne miejsca, do których warto dojść. */
  hill: Point;
  stoneRing: Point;
  /** Skały nad samym morzem. Brak w głębi wyspy. */
  cape: Point | null;
  /** Jeziorko w dżungli albo źródło na wyspie bez dżungli. */
  pond: Point | null;
  /** Jezioro lawy w kraterze. */
  lava: (Point & { radius: number; level: number }) | null;
}

interface Share { field: Field; weight: number }

/** Cały archipelag jako jedno ciągłe podłoże. */
export interface Land extends Ground {
  place: "land";
  fields: readonly Field[];
  blend(x: number, z: number): readonly Share[];
  /** Dokładny wzór na wysokość, bez siatki. Do oglądania z daleka. */
  shapeAt(x: number, z: number): number;
  /** Wysokości w węzłach siatki jednego kawałka mapy. */
  heightsOf(cx: number, cz: number): Float32Array;
  slopeAt(x: number, z: number): number;
  groveAt(x: number, z: number): number;
  /** Rozlewiska w głębi bagien. Woda przy plaży zostaje morska. */
  bogAt(x: number, z: number): boolean;
  entrances: readonly Entrance[];
  ruins: readonly Ruin[];
  mounds: readonly Ruin[];
  stations: readonly Ruin[];
  /** Najbliższe suche miejsce tuż nad wodą, gdzie przybija łódź. */
  landing(from: Point): Point;
}

const COAST = APOTHEM * 0.7;

/** Teren jednego heksu. W środku liczymy względem jego środka, a na zewnątrz podajemy współrzędne świata. */
function createField(options: FieldOptions): Field {
  const { seed, seaSides, wrecked } = options;
  const broad = createNoise(seed), fine = createNoise(seed + 11), grove = createNoise(seed + 22);
  const sea = seaSides.map((i) => normals[i]!);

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
  // Skarb wulkanu leży na samej krawędzi krateru.
  const cone = options.biome === "volcano" ? { x: 0, z: 0 } : null;
  hill = cone ? { x: Math.cos(first) * VOLCANO.rim, z: Math.sin(first) * VOLCANO.rim } : spot(0, 165, 70);
  stoneRing = spot(2.1, 175, 60);
  const pond = options.freshWater ? spot(4.2, 120, 70) : null;
  const top = hill, circle = stoneRing, { biome } = options, peak = biome === "mountains" ? { high: 46, wide: 4300 } : cone ? { high: 0, wide: 1 } : { high: 25, wide: 1500 };

  const wild = (x: number, z: number) => {
    const shore = shoreAt(x, z);
    if (shore <= 0) return Math.max(-9, shore * 0.075);
    let y = 2.2 * smoothstep(0, 45, shore);
    y += (fine(x / 17, z / 17) * 0.45 + 0.3) * smoothstep(18, 45, shore);
    if (biome === "swamp") {
      // Płasko i mokro: płytkie rozlewiska, przez które da się przejść.
      const pool = broad(x / 31 + 3, z / 31) + fine(x / 14, z / 14) * 0.25;
      y = lerp(y, 1 + fine(x / 17, z / 17) * 0.35, smoothstep(30, 70, shore));
      y = lerp(y, -0.38, smoothstep(0.12, 0.3, pool) * smoothstep(40, 70, shore));
    } else if (biome === "savanna") {
      y += (broad(x / 120 + 5, z / 120) + 0.7) * 2 * smoothstep(45, 140, shore);
    } else {
      y += (broad(x / 95 + 5, z / 95) + 0.7) * 5.5 * smoothstep(45, 140, shore);
      y += broad(x / 33 + 9, z / 33) * 1.5 * smoothstep(45, 90, shore);
    }
    // Zaokrąglone pagórki, a w górach ostre granie.
    if (biome === "hills") y += (broad(x / 52 + 21, z / 52) + 0.8) * 7 * smoothstep(35, 110, shore);
    if (biome === "mountains") y += (1 - Math.abs(broad(x / 74 + 31, z / 74))) ** 2 * 24 * smoothstep(35, 130, shore) * (pond ? smoothstep(POND.radius + 8, POND.radius + 75, Math.hypot(x - pond.x, z - pond.z)) : 1);
    if (biome === "glowwood") y += Math.max(0, broad(x / 26 + 13, z / 26)) * 4.5 * smoothstep(35, 80, shore);
    y += peak.high * Math.exp(-((x - top.x) ** 2 + (z - top.z) ** 2) / peak.wide) * (1 + fine(x / 9, z / 9) * 0.09);
    if (cone) {
      const d = Math.hypot(x, z) * (1 + broad(x / 60 + 2, z / 60) * 0.07);
      y += VOLCANO.height * (1 - smoothstep(VOLCANO.rim - 34, VOLCANO.foot, d)) * smoothstep(5, 60, shore) * (1 + fine(x / 21, z / 21) * 0.05);
      y = lerp(VOLCANO.level - 1.5, y, smoothstep(9, VOLCANO.rim, Math.hypot(x, z)));
    }
    // Płaska polana na kamienny krąg.
    y = lerp(5, y, smoothstep(16, 34, Math.hypot(x - circle.x, z - circle.z)));
    if (pond) {
      const d = Math.hypot(x - pond.x, z - pond.z) + fine(x / 11, z / 11) * 1.5;
      y = lerp(POND.level + 0.3, y, smoothstep(POND.radius + 5, POND.radius + 26, d)) - 1.1 * smoothstep(POND.radius + 1, POND.radius - 7, d);
    }
    return y;
  };

  // Wejścia stoją na równych polanach, z dala od innych ważnych miejsc i od siebie nawzajem.
  const entrances: (Entrance & { y: number })[] = [], places = createRng(seed + 44);
  for (const site of options.sites) {
    if (isRuin(siteAt(site).kind)) continue;
    for (let attempt = 0; attempt < 4000; attempt++) {
      const p = { x: (places() * 2 - 1) * APOTHEM, z: (places() * 2 - 1) * APOTHEM }, y = wild(p.x, p.z), ease = attempt < 3000 ? 1 : 0.6;
      const far = (o: Point | null, distance: number) => !o || Math.hypot(o.x - p.x, o.z - p.z) > distance * ease;
      if (nearestSide(p).distance < 45 || shoreAt(p.x, p.z) < 42 || !far(hill, 75) || !far(stoneRing, 55) || !far(pond, 60) || !entrances.every((o) => far(o, 130))) continue;
      entrances.push({ ...p, y, site, turn: Math.atan2(-p.x, -p.z) });
      break;
    }
  }
  // Wielkie ruiny potrzebują dużo miejsca, więc spośród wielu prób bierzemy tę, która jest najdalej od morza i innych miejsc.
  const grounds: { x: number; z: number; y: number; level: number; turn: number; site: number }[] = [];
  for (const site of options.sites) {
    const { kind } = siteAt(site);
    if (!isRuin(kind)) continue;
    const { bounds } = ruinShape(kind), level = levelRadius(kind), half = Math.max(bounds.w, bounds.d) / 2;
    let best: Point = { x: 0, z: 0 }, score = -Infinity;
    for (let attempt = 0; attempt < 900; attempt++) {
      const p = { x: (places() * 2 - 1) * APOTHEM, z: (places() * 2 - 1) * APOTHEM }, away = (o: Point | null, distance: number) => (o ? Math.hypot(o.x - p.x, o.z - p.z) - distance : Infinity);
      const room = Math.min(nearestSide(p).distance - half - 12, away(hill, half + 45), away(stoneRing, half + 28), away(pond, half + POND.radius + 26));
      const spare = Math.min(room, room > score ? shoreAt(p.x, p.z) - half - 22 : -Infinity);
      if (spare > score) { score = spare; best = p; }
      if (score > 12) break;
    }
    grounds.push({ ...best, y: Math.max(2.2, wild(best.x, best.z)), level, turn: Math.atan2(-best.x, -best.z), site });
  }
  // Stacja badawcza stoi u stóp wulkanu, przodem do morza. Ma własne losowanie, więc nie przesuwa wejść.
  const post: (Point & { y: number; turn: number })[] = [];
  const outpost: Outpost | null = cone ? "station" : options.zone === VILLAGE_ZONE ? "village" : null;
  if (outpost === "village") {
    // Osada stoi przodem do morza, na tyle blisko, żeby rybacy widzieli wodę z bramy.
    const draw = createRng(seed + 57), half = levelRadius("village");
    let best: Point | null = null, score = -Infinity;
    for (let attempt = 0; attempt < 1500; attempt++) {
      const p = { x: (draw() * 2 - 1) * APOTHEM, z: (draw() * 2 - 1) * APOTHEM }, shore = shoreAt(p.x, p.z);
      const clear = Math.min(nearestSide(p).distance - half - 6, shore - half - 6, half + 26 - shore, ...[...entrances, stoneRing, hill, ...(pond ? [pond] : [])].map((o) => Math.hypot(o.x - p.x, o.z - p.z) - half - 22), ...grounds.map((o) => Math.hypot(o.x - p.x, o.z - p.z) - o.level - half - 10));
      if (clear > score) { score = clear; best = p; }
      if (score > 8) break;
    }
    if (best) {
      const { x, z } = best, down = (dx: number, dz: number) => shoreAt(x - dx, z - dz) - shoreAt(x + dx, z + dz);
      post.push({ x, z, y: Math.max(2.4, wild(x, z)), turn: Math.atan2(down(30, 0), down(0, 30)) });
    }
  }
  if (cone) {
    const draw = createRng(seed + 55), half = levelRadius("station");
    let best: Point | null = null, score = -Infinity;
    for (let attempt = 0; attempt < 600; attempt++) {
      const angle = draw() * Math.PI * 2, away = VOLCANO.foot - 25 + draw() * 90, p = { x: Math.cos(angle) * away, z: Math.sin(angle) * away };
      const clear = Math.min(nearestSide(p).distance - half - 10, shoreAt(p.x, p.z) - half - 14, ...[...entrances, stoneRing, ...(pond ? [pond] : [])].map((o) => Math.hypot(o.x - p.x, o.z - p.z) - half - 40), ...grounds.map((o) => Math.hypot(o.x - p.x, o.z - p.z) - half - o.level - 34));
      if (clear > score) { score = clear; best = p; }
      if (score > 10) break;
    }
    if (best) post.push({ ...best, y: Math.max(2.4, wild(best.x, best.z)), turn: Math.atan2(best.x, best.z) });
  }
  const shape = (x: number, z: number) => {
    const y = entrances.reduce((y, o) => lerp(o.y, y, smoothstep(10, 26, Math.hypot(x - o.x, z - o.z))), wild(x, z));
    const flat = grounds.reduce((y, o) => lerp(o.y, y, smoothstep(o.level, o.level + 32, Math.hypot(x - o.x, z - o.z))), y);
    return post.reduce((y, o) => { const r = levelRadius(outpost!); return lerp(o.y, y, smoothstep(r, r + 26, Math.hypot(x - o.x, z - o.z))); }, flat);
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
  const center = zoneCenter(options.zone), world = (p: Point): Point => ({ x: p.x + center.x, z: p.z + center.z });
  const ruins = grounds.map((o) => { const { kind } = siteAt(o.site); return createRuin(kind, o.site, ruinOrigin(kind, world(o), o.turn), o.turn, o.y); });
  return {
    ...options, center, ruins,
    stations: post.map((o) => createRuin(outpost!, -1, ruinOrigin(outpost!, world(o), o.turn), o.turn, o.y)),
    mounds: entrances.map((o) => createRuin(siteAt(o.site).kind, o.site, world(o), o.turn, o.y)),
    shapeAt: (x, z) => shape(x - center.x, z - center.z),
    shoreAt: (x, z) => shoreAt(x - center.x, z - center.z),
    groveAt: (x, z) => grove((x - center.x) / 36, (z - center.z) / 36) * 0.75 + grove((x - center.x) / 13 + 7, (z - center.z) / 13) * 0.25,
    hill: world(hill), stoneRing: world(stoneRing), lava: cone && { ...world(cone), radius: VOLCANO.lava, level: VOLCANO.level }, pond: pond && world(pond),
    entrances: [...entrances.map((o) => ({ ...world(o), site: o.site, turn: o.turn })), ...ruins.map(({ x, z, site, turn }) => ({ x, z, site, turn }))],
    start: ruins[0] ? inFrontOf(ruins[0]) : world(wrecked ? towardsSea(west, 20) : { x: 0, z: 0 }),
    wreck: wrecked ? world(towardsSea(west + 0.07, 5)) : null,
    cape: seaSides.length > 0 ? world(towardsSea(west - (seaSides.length - 1) * 0.5, 22)) : null,
  };
}

/** Jak głęboko w heksie leży punkt, licząc od najbliższego boku. Na zewnątrz ujemne. */
export const depthInZone = (zone: number, p: Point) => { const { x, z } = zoneCenter(zone); return nearestSide({ x: p.x - x, z: p.z - z }).distance; };

/** Wszystkie wyspy naraz. */
export function createLand(seed: number): Land {
  const fields = zones.map((_, zone) => createField(fieldOptions(seed, zone)));
  const chunks = new Map<number, Float32Array>(), row = CHUNK_CELLS + 1;
  const shares: Share[] = [];
  /** Heksy, których teren widać w punkcie, z udziałami. Tablica jest wspólna, więc trzeba ją zużyć przed następnym wywołaniem. */
  const blend = (x: number, z: number): readonly Share[] => {
    shares.length = 0;
    let sum = 0;
    for (const field of fields) {
      const dx = x - field.center.x, dz = z - field.center.z;
      if (dx * dx + dz * dz > REACH * REACH) continue;
      const weight = smoothstep(-BLEND, BLEND, nearestSide({ x: dx, z: dz }).distance);
      if (weight <= 0) continue;
      if (weight >= 1) { shares.length = 0; shares.push({ field, weight }); return shares; }
      sum += weight;
      shares.push({ field, weight });
    }
    for (const share of shares) share.weight /= sum;
    return shares;
  };
  const mixed = (x: number, z: number, pick: (field: Field) => number, away: number) => {
    const found = blend(x, z);
    if (found.length === 0) return away;
    let total = 0;
    for (const { field, weight } of found) total += pick(field) * weight;
    return total;
  };
  /** Na pełnym morzu liczy się tylko odległość od najbliższej wyspy. */
  const offshore = (x: number, z: number) => -Math.max(130, Math.min(...fields.map(({ center }) => Math.hypot(center.x - x, center.z - z))) - 210);
  const shapeAt = (x: number, z: number) => mixed(x, z, (field) => field.shapeAt(x, z), -9);
  const heightsOf = (cx: number, cz: number): Float32Array => {
    const key = (cx + 500) * 1000 + cz + 500, known = chunks.get(key);
    if (known) return known;
    const heights = new Float32Array(row * row);
    for (let j = 0; j < row; j++) for (let i = 0; i < row; i++) heights[j * row + i] = shapeAt((cx * CHUNK_CELLS + i) * CELL, (cz * CHUNK_CELLS + j) * CELL);
    chunks.set(key, heights);
    return heights;
  };
  const heightAt = (x: number, z: number) => {
    const u = x / CELL, v = z / CELL, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j;
    const cx = Math.floor(i / CHUNK_CELLS), cz = Math.floor(j / CHUNK_CELLS), heights = heightsOf(cx, cz), at = (j - cz * CHUNK_CELLS) * row + i - cx * CHUNK_CELLS;
    const a = heights[at]!, b = heights[at + 1]!, c = heights[at + row]!, d = heights[at + row + 1]!;
    // Te same dwa trójkąty co w siatce: przekątna zmienia kierunek co drugą kratkę.
    if (((i + j) & 1) === 0) return s >= t ? a + (b - a) * s + (d - b) * t : a + (d - c) * s + (c - a) * t;
    return s + t <= 1 ? a + (b - a) * s + (c - a) * t : d + (c - d) * (1 - s) + (b - d) * (1 - t);
  };
  const shoreAt = (x: number, z: number) => { const found = blend(x, z); return found.length === 0 ? offshore(x, z) : mixed(x, z, (field) => field.shoreAt(x, z), 0); };
  const landing = (from: Point): Point => {
    for (let r = 0; r < 400; r += 2) for (let i = 0, count = Math.max(1, Math.round(r / 2)); i < count; i++) {
      const angle = (i / count) * Math.PI * 2, p = { x: from.x + Math.cos(angle) * r, z: from.z + Math.sin(angle) * r }, shore = shoreAt(p.x, p.z);
      if (shore > 10 && shore < 16 && heightAt(p.x, p.z) > 0.4) return p;
    }
    return fields[zoneUnder(from)]!.center;
  };
  const bogs = fields.filter(({ biome }) => biome === "swamp").map(({ center }) => center);
  return {
    place: "land", seed, fields, blend, shapeAt, heightsOf, heightAt, shoreAt, landing,
    bogAt: (x, z) => bogs.some((o) => Math.hypot(o.x - x, o.z - z) < 480) && shoreAt(x, z) > 32 && blend(x, z).some(({ field, weight }) => field.biome === "swamp" && weight > 0.5),
    slopeAt: (x, z) => Math.hypot(heightAt(x + 1, z) - heightAt(x - 1, z), heightAt(x, z + 1) - heightAt(x, z - 1)) / 2,
    groveAt: (x, z) => mixed(x, z, (field) => field.groveAt(x, z), 0),
    start: fields.find((field) => field.wrecked)!.start,
    entrances: fields.flatMap((field) => field.entrances),
    ruins: fields.flatMap((field) => field.ruins),
    mounds: fields.flatMap((field) => field.mounds),
    stations: fields.flatMap((field) => field.stations),
    // Mapa kończy się dopiero na głębokiej wodzie.
    margin: () => Infinity,
    inset: 0,
    keep: (p) => p,
    solid: () => false,
  };
}

/** Miejsce, w którym gracz sięga naczyniem do rozlewiska bagna, albo null, gdy stoi za daleko od wody. */
export function bogNear(land: Land, from: Point, way: Point): Point | null {
  return [1.2, 0.5, 0].map((d) => ({ x: from.x + way.x * d, z: from.z + way.z * d })).find((p) => land.heightAt(p.x, p.z) < -0.06 && land.bogAt(p.x, p.z)) ?? null;
}
