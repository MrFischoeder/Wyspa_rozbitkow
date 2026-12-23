import type { NodeKind } from "./nodes";

/** Miejsca z wejściem na heksie i własnym labiryntem w środku. */
export type SiteKind = "cave" | "temple" | "fort" | "bunker";

export interface Site {
  name: string;
  kind: SiteKind;
  /** Heks, na którym jest wejście. Dokładne miejsce wynika z seeda. */
  zone: number;
  /** Zalany tunel: ile kratek (po 4 m) płynie się pod wodą i co leży w suchej komorze za nim. */
  tunnel?: { cells: number; loot: readonly NodeKind[] };
}

/** Kolejność jest zapisana w grze, więc nowe miejsca dopisuj na końcu. */
export const sites: readonly Site[] = [
  { name: "Grota Rozbitków", kind: "cave", zone: 0 },
  { name: "Świątynia Jaguara", kind: "temple", zone: 10 },
  { name: "Jaskinia Nietoperzy", kind: "cave", zone: 1, tunnel: { cells: 7, loot: ["goldChest", "tar", "tar"] } },
  { name: "Bunkier nad Zatoką", kind: "bunker", zone: 14, tunnel: { cells: 9, loot: ["crate", "batteryBox", "airRack"] } },
  { name: "Fort San Rafael", kind: "fort", zone: 12 },
  { name: "Głęboka Jaskinia", kind: "cave", zone: 7, tunnel: { cells: 26, loot: ["goldChest", "goldChest", "airRack", "tar", "tar"] } },
  { name: "Leśny Bunkier", kind: "bunker", zone: 15, tunnel: { cells: 13, loot: ["motor", "crate", "batteryBox", "airRack"] } },
  { name: "Jaskinia Przypływu", kind: "cave", zone: 16, tunnel: { cells: 13, loot: ["goldChest", "airRack", "tar"] } },
  { name: "Fort Santa Cruz", kind: "fort", zone: 13 },
  { name: "Świątynia Węża", kind: "temple", zone: 11 },
  { name: "Mglista Jaskinia", kind: "cave", zone: 23, tunnel: { cells: 13, loot: ["goldChest", "airRack", "tar"] } },
];

/** Od tego numeru zaczynają się wnętrza w `gathered`, żeby nie myliły się z heksami. */
const INSIDE = 100;
export const insideKey = (site: number) => INSIDE + site;

export function siteAt(id: number): Site {
  const site = sites[id];
  if (!site) throw new Error(`Nie ma miejsca ${id}`);
  return site;
}
