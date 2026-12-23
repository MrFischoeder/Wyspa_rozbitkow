export type BiomeId = "beach" | "jungle" | "swamp" | "savanna" | "hills" | "mountains" | "volcano" | "glowwood";

/** Heks na mapie świata. Położenie w układzie osiowym: q na wschód, r na południowy wschód. */
export interface Zone {
  name: string;
  biome: BiomeId;
  /** Numer wyspy w `islands`. */
  island: number;
  /** Czego jest tu wyjątkowo dużo. */
  rich?: "hardwood" | "food";
  /** Źródło na plaży. Mają je wyspy bez dżungli, żeby rozbitek nie umarł tam z pragnienia. */
  spring?: boolean;
  /** Z ziemi sączy się tu ropa. */
  oil?: true;
  /** Posągi ludu wysp: strażnik z symbolami albo rząd kamiennych głów. */
  statues?: "tiki" | "moai";
  q: number;
  r: number;
}

/** Wyspy archipelagu. Każda ma coś, czego brakuje na innych. */
export const islands: readonly { name: string; about: string }[] = [
  { name: "Wyspa Rozbitków", about: "Największa. Są tu jaskinie i materiały na pierwszą tratwę." },
  { name: "Wyspa Mahoniowa", about: "Stary las z twardym drewnem na mocną tratwę." },
  { name: "Wyspa Jaguara", about: "Dżungla ze świątyniami, otoczona rafami." },
  { name: "Wyspa Fortów", about: "Hiszpańskie twierdze z płótnem na żagle." },
  { name: "Wyspa Bunkrów", about: "Daleka i zaminowana. Wojskowe zapasy i latarka." },
  { name: "Wyspa Żółwia", about: "Mała, ale pełna kokosów i ryb." },
  { name: "Wyspa Ognia", about: "Wulkan z obsydianem, góry z rudą i las świecących grzybów." },
];

/** Wszystkie wyspy leżą na jednej siatce heksów. Mapa rośnie przez dopisanie heksu. Bok, za którym nic nie ma, to morze. */
export const zones: readonly Zone[] = [
  { name: "Plaża Rozbitków", biome: "beach", island: 0, q: -1, r: 0 },
  { name: "Centrum Wyspy", biome: "jungle", island: 0, q: 0, r: 0 },
  { name: "Zatoka Mew", biome: "beach", island: 0, statues: "tiki", q: 0, r: -1 },
  { name: "Wschodnia Sawanna", biome: "savanna", island: 0, q: 1, r: -1 },
  { name: "Zielone Wzgórza", biome: "hills", island: 0, statues: "tiki", q: 1, r: 0 },
  { name: "Plaża Południowa", biome: "beach", island: 0, q: 0, r: 1 },
  { name: "Zachodnie Bagna", biome: "swamp", island: 0, oil: true, q: -1, r: 1 },
  { name: "Mahoniowy Las", biome: "jungle", island: 1, rich: "hardwood", statues: "tiki", q: 3, r: -1 },
  { name: "Zatoka Cieśli", biome: "beach", island: 1, q: 4, r: -1 },
  { name: "Stary Bór", biome: "jungle", island: 1, rich: "hardwood", q: 3, r: 0 },
  { name: "Kamienne Schody", biome: "jungle", island: 2, statues: "tiki", q: -3, r: -1 },
  { name: "Gaj Węża", biome: "jungle", island: 2, q: -3, r: 0 },
  { name: "Port San Rafael", biome: "beach", island: 3, spring: true, q: -2, r: 3 },
  { name: "Przylądek Santa Cruz", biome: "savanna", island: 3, oil: true, statues: "tiki", q: -1, r: 3 },
  { name: "Betonowy Brzeg", biome: "beach", island: 4, statues: "tiki", q: 4, r: -5 },
  { name: "Las Min", biome: "jungle", island: 4, q: 4, r: -4 },
  { name: "Żółwia Plaża", biome: "beach", island: 5, rich: "food", spring: true, statues: "moai", q: 1, r: 2 },
  { name: "Wulkan Popielny", biome: "volcano", island: 6, q: 0, r: -4 },
  { name: "Szare Szczyty", biome: "mountains", island: 6, oil: true, statues: "tiki", q: 1, r: -4 },
  { name: "Świecący Las", biome: "glowwood", island: 6, q: 0, r: -3 },
];

/** `lush`: rośnie tu to, co w dżungli, i tyle samo jest jedzenia. Inaczej jak na plaży. */
export const biomes: Record<BiomeId, { name: string; freshWater: boolean; lush: boolean }> = {
  beach: { name: "plaża", freshWater: false, lush: false },
  jungle: { name: "dżungla", freshWater: true, lush: true },
  swamp: { name: "bagna", freshWater: true, lush: true },
  savanna: { name: "sawanna", freshWater: false, lush: false },
  hills: { name: "wzgórza", freshWater: true, lush: true },
  mountains: { name: "góry", freshWater: true, lush: true },
  volcano: { name: "wulkan", freshWater: false, lush: true },
  glowwood: { name: "świecący las", freshWater: true, lush: true },
};

/** Boki heksu po kolei, zgodnie z ruchem wskazówek zegara od wschodu. */
export const sides = ["wschód", "południowy wschód", "południowy zachód", "zachód", "północny zachód", "północny wschód"] as const;
const steps = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] as const;

export function zoneAt(id: number): Zone {
  const zone = zones[id];
  if (!zone) throw new Error(`Nie ma heksu ${id}`);
  return zone;
}

/** Heks za podanym bokiem albo null, gdy jest tam morze. */
export function neighborOf(id: number, side: number): number | null {
  const { q, r } = zoneAt(id), [dq, dr] = steps[side]!;
  const found = zones.findIndex((zone) => zone.q === q + dq && zone.r === r + dr);
  return found === -1 ? null : found;
}

export function isAdjacent(from: number, to: number): boolean {
  return zones[from] !== undefined && zones[to] !== undefined && sides.some((_, side) => neighborOf(from, side) === to);
}

/** Czy na heksie jest jeziorko ze słodką wodą. */
export const hasFreshWater = (id: number): boolean => biomes[zoneAt(id).biome].freshWater || zoneAt(id).spring === true;
/** Czy heks ma brzeg, przy którym da się budować tratwę i przybić. */
export const isCoastal = (id: number): boolean => sides.some((_, side) => neighborOf(id, side) === null);

/** Szerokość heksu w metrach. Wszystkie wyspy leżą na jednej ciągłej mapie. */
export const HEX = 600;
/** Środek heksu na mapie świata. Oś x to wschód, oś z to południe. */
export function zoneCenter(id: number): { x: number; z: number } {
  const { q, r } = zoneAt(id);
  return { x: (q + r / 2) * HEX, z: ((r * Math.sqrt(3)) / 2) * HEX };
}
const centers = zones.map((_, id) => zoneCenter(id));
/** Heks, którego środek jest najbliżej. Na lądzie to zawsze ten, na którym stoi gracz. */
export function zoneUnder({ x, z }: { x: number; z: number }): number {
  let best = 0, distance = Infinity;
  centers.forEach((o, id) => { const d = (o.x - x) ** 2 + (o.z - z) ** 2; if (d < distance) { distance = d; best = id; } });
  return best;
}
