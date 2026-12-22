/** Kształt wraku: żaglowiec, parowiec przełamany na pół albo okręt podwodny. */
export type WreckKind = "sailer" | "steamer" | "submarine";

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
];

/** Od tego numeru zaczynają się wraki w `gathered`. */
const UNDERWATER = 200;
export const wreckKey = (wreck: number) => UNDERWATER + wreck;

export function wreckAt(id: number): Wreck {
  const wreck = wrecks[id];
  if (!wreck) throw new Error(`Nie ma wraku ${id}`);
  return wreck;
}
