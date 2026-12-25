/** Kształt wraku: żaglowiec, parowiec przełamany na pół, okręt podwodny, samolot, kuter albo jeden z trzech statków do zwiedzania (`vessel.ts`). */
export type WreckKind = "sailer" | "steamer" | "submarine" | "plane" | "cutter" | "trawler" | "transport" | "warship";

export interface Wreck {
  name: string;
  kind: WreckKind;
  /** Wyspa, przy której leży. Dokładne miejsce wynika z seeda. */
  island: number;
  /** Metry od powierzchni do dna. */
  depth: number;
}

/** Od najłatwiejszego do najtrudniejszego. Kolejność jest zapisana w grze, więc nowe wraki dopisuj na końcu. */
export const wrecks: readonly Wreck[] = [
  { name: "Żaglowiec „Syrena”", kind: "sailer", island: 0, depth: 8 },
  { name: "Szkuner „Mewa”", kind: "sailer", island: 1, depth: 10 },
  { name: "Parowiec „Halina”", kind: "steamer", island: 5, depth: 12 },
  { name: "Frachtowiec „Orion”", kind: "steamer", island: 2, depth: 15 },
  { name: "Galeon „Santa Rosa”", kind: "sailer", island: 3, depth: 18 },
  { name: "Okręt podwodny „Narwal”", kind: "submarine", island: 4, depth: 21 },
  { name: "Wodnosamolot „Albatros”", kind: "plane", island: 0, depth: 10 },
  { name: "Kuter „Rybitwa”", kind: "cutter", island: 1, depth: 9 },
  { name: "Kuter „Foka”", kind: "cutter", island: 5, depth: 13 },
  { name: "Bombowiec „Grom”", kind: "plane", island: 2, depth: 17 },
  { name: "Bryg „Nawałnica”", kind: "sailer", island: 6, depth: 16 },
  { name: "Łódź poławiaczy „Perła”", kind: "cutter", island: 7, depth: 11 },
  { name: "Parowiec „Mgła”", kind: "steamer", island: 8, depth: 19 },
  // Statki do zwiedzania: ten sam plan, a za każdym razem inne zamknięte drzwi.
  { name: "Trawler „Kormoran”", kind: "trawler", island: 0, depth: 12 },
  { name: "Trawler „Morświn”", kind: "trawler", island: 3, depth: 15 },
  { name: "Transportowiec „Wanda”", kind: "transport", island: 1, depth: 20 },
  { name: "Transportowiec „Gryf”", kind: "transport", island: 6, depth: 23 },
  { name: "Niszczyciel „Szkwał”", kind: "warship", island: 4, depth: 30 },
  { name: "Niszczyciel „Zamieć”", kind: "warship", island: 8, depth: 27 },
];

/**
 * Poza wrakami nurkuje się w dowolnym miejscu morza. Dno jest podzielone na kwadraty, a każdy ma swój numer:
 * `OPEN_SEA` plus numer kwadratu. Dzięki temu to samo miejsce wygląda zawsze tak samo.
 */
const OPEN_SEA = 10_000, GRID = 120;
/** Bok kwadratu dna w metrach. */
export const BED_CELL = 84;
export const isOpenSea = (spot: number) => spot >= OPEN_SEA;
/** Czy pod tym numerem jest wrak albo kwadrat dna. */
export const isDiveSpot = (spot: number) => Number.isInteger(spot) && spot >= 0 && (spot < wrecks.length || (isOpenSea(spot) && spot < OPEN_SEA + GRID * GRID));
/** Kwadrat dna pod punktem mapy. */
export function openSeaAt({ x, z }: { x: number; z: number }): number {
  const cell = (v: number) => Math.min(GRID - 1, Math.max(0, Math.floor(v / BED_CELL) + GRID / 2));
  return OPEN_SEA + cell(z) * GRID + cell(x);
}
/** Środek kwadratu dna. */
export function openSeaCenter(spot: number): { x: number; z: number } {
  const id = spot - OPEN_SEA;
  return { x: ((id % GRID) - GRID / 2 + 0.5) * BED_CELL, z: (Math.floor(id / GRID) - GRID / 2 + 0.5) * BED_CELL };
}
export const spotName = (spot: number) => (isOpenSea(spot) ? "Dno morza" : wreckAt(spot).name);

/** Od tego numeru zaczynają się wraki w `gathered`. */
const UNDERWATER = 200;
export const wreckKey = (wreck: number) => UNDERWATER + wreck;

export function wreckAt(id: number): Wreck {
  const wreck = wrecks[id];
  if (!wreck) throw new Error(`Nie ma wraku ${id}`);
  return wreck;
}
