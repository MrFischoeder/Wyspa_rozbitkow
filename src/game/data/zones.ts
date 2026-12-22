export type BiomeId = "beach" | "jungle";

/** Heks na mapie świata. Położenie w układzie osiowym: q na wschód, r na południowy wschód. */
export interface Zone {
  name: string;
  biome: BiomeId;
  q: number;
  r: number;
}

/** Mapa rośnie przez dopisanie heksu. Bok, za którym nic nie ma, to morze. */
export const zones: readonly Zone[] = [
  { name: "Plaża Rozbitków", biome: "beach", q: -1, r: 0 },
  { name: "Centrum Wyspy", biome: "jungle", q: 0, r: 0 },
  { name: "Zatoka Mew", biome: "beach", q: 0, r: -1 },
  { name: "Plaża Wschodnia", biome: "beach", q: 1, r: -1 },
  { name: "Dżungla Wschodnia", biome: "jungle", q: 1, r: 0 },
  { name: "Plaża Południowa", biome: "beach", q: 0, r: 1 },
  { name: "Dżungla Zachodnia", biome: "jungle", q: -1, r: 1 },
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
