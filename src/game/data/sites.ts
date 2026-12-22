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
  { name: "Świątynia Jaguara", kind: "temple", zone: 1 },
  { name: "Jaskinia Nietoperzy", kind: "cave", zone: 1 },
  { name: "Bunkier nad Zatoką", kind: "bunker", zone: 2 },
  { name: "Fort San Rafael", kind: "fort", zone: 3 },
  { name: "Głęboka Jaskinia", kind: "cave", zone: 4 },
  { name: "Leśny Bunkier", kind: "bunker", zone: 4 },
  { name: "Jaskinia Przypływu", kind: "cave", zone: 5 },
  { name: "Fort Santa Cruz", kind: "fort", zone: 5 },
  { name: "Świątynia Węża", kind: "temple", zone: 6 },
];

/** Od tego numeru zaczynają się wnętrza w `gathered`, żeby nie myliły się z heksami. */
const INSIDE = 100;
export const insideKey = (site: number) => INSIDE + site;

export function siteAt(id: number): Site {
  const site = sites[id];
  if (!site) throw new Error(`Nie ma miejsca ${id}`);
  return site;
}
