/** Miejsca z wejściem na heksie i własnym labiryntem w środku. */
export type SiteKind = "cave" | "temple" | "fort" | "bunker";

export interface Site {
  name: string;
  kind: SiteKind;
  /** Heks, na którym jest wejście. Dokładne miejsce wynika z seeda. */
  zone: number;
}

/** Kolejność jest zapisana w grze, więc nowe miejsca dopisuj na końcu. */
export const sites: readonly Site[] = [
  { name: "Grota Rozbitków", kind: "cave", zone: 0 },
  { name: "Świątynia Jaguara", kind: "temple", zone: 10 },
  { name: "Jaskinia Nietoperzy", kind: "cave", zone: 1 },
  { name: "Bunkier nad Zatoką", kind: "bunker", zone: 14 },
  { name: "Fort San Rafael", kind: "fort", zone: 12 },
  { name: "Głęboka Jaskinia", kind: "cave", zone: 7 },
  { name: "Leśny Bunkier", kind: "bunker", zone: 15 },
  { name: "Jaskinia Przypływu", kind: "cave", zone: 16 },
  { name: "Fort Santa Cruz", kind: "fort", zone: 13 },
  { name: "Świątynia Węża", kind: "temple", zone: 11 },
];

/** Od tego numeru zaczynają się wnętrza w `gathered`, żeby nie myliły się z heksami. */
const INSIDE = 100;
export const insideKey = (site: number) => INSIDE + site;

export function siteAt(id: number): Site {
  const site = sites[id];
  if (!site) throw new Error(`Nie ma miejsca ${id}`);
  return site;
}
