export type BiomeId = "beach" | "jungle";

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
  q: number;
  r: number;
}

/** Wyspy archipelagu. Każda ma coś, czego brakuje na innych. */
export const islands: readonly { name: string; about: string }[] = [
  { name: "Wyspa Rozbitków", about: "Największa. Są tu jaskinie i materiały na pierwszą łódź." },
  { name: "Wyspa Mahoniowa", about: "Stary las z twardym drewnem na mocne łodzie." },
  { name: "Wyspa Jaguara", about: "Dżungla ze świątyniami, otoczona rafami." },
  { name: "Wyspa Fortów", about: "Hiszpańskie twierdze z płótnem na żagle." },
  { name: "Wyspa Bunkrów", about: "Daleka i zaminowana. Wojskowe zapasy i latarka." },
  { name: "Wyspa Żółwia", about: "Mała, ale pełna kokosów i ryb." },
];

/** Wszystkie wyspy leżą na jednej siatce heksów. Mapa rośnie przez dopisanie heksu. Bok, za którym nic nie ma, to morze. */
export const zones: readonly Zone[] = [
  { name: "Plaża Rozbitków", biome: "beach", island: 0, q: -1, r: 0 },
  { name: "Centrum Wyspy", biome: "jungle", island: 0, q: 0, r: 0 },
  { name: "Zatoka Mew", biome: "beach", island: 0, q: 0, r: -1 },
  { name: "Plaża Wschodnia", biome: "beach", island: 0, q: 1, r: -1 },
  { name: "Dżungla Wschodnia", biome: "jungle", island: 0, q: 1, r: 0 },
  { name: "Plaża Południowa", biome: "beach", island: 0, q: 0, r: 1 },
  { name: "Dżungla Zachodnia", biome: "jungle", island: 0, q: -1, r: 1 },
  { name: "Mahoniowy Las", biome: "jungle", island: 1, rich: "hardwood", q: 6, r: -2 },
  { name: "Zatoka Cieśli", biome: "beach", island: 1, q: 7, r: -2 },
  { name: "Stary Bór", biome: "jungle", island: 1, rich: "hardwood", q: 6, r: -1 },
  { name: "Kamienne Schody", biome: "jungle", island: 2, q: -5, r: -2 },
  { name: "Gaj Węża", biome: "jungle", island: 2, q: -5, r: -1 },
  { name: "Port San Rafael", biome: "beach", island: 3, spring: true, q: -4, r: 6 },
  { name: "Przylądek Santa Cruz", biome: "beach", island: 3, q: -3, r: 6 },
  { name: "Betonowy Brzeg", biome: "beach", island: 4, q: 8, r: -8 },
  { name: "Las Min", biome: "jungle", island: 4, q: 8, r: -7 },
  { name: "Żółwia Plaża", biome: "beach", island: 5, rich: "food", spring: true, q: 3, r: 3 },
];

export const biomes: Record<BiomeId, { name: string; freshWater: boolean }> = {
  beach: { name: "plaża", freshWater: false },
  jungle: { name: "dżungla", freshWater: true },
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
/** Czy heks ma brzeg, przy którym da się budować łódź i przybić. */
export const isCoastal = (id: number): boolean => sides.some((_, side) => neighborOf(id, side) === null);

/** Szerokość heksu na mapie morza, w metrach. Tam wyspy są pięć razy mniejsze niż przy chodzeniu. */
export const SEA_HEX = 120;
/** Środek heksu na mapie morza. */
export function seaPosition(id: number): { x: number; z: number } {
  const { q, r } = zoneAt(id);
  return { x: (q + r / 2) * SEA_HEX, z: ((r * Math.sqrt(3)) / 2) * SEA_HEX };
}
