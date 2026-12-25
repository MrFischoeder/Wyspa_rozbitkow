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
  /** Niższe poziomy, jeden za drugim. Do każdego schodzi się pochylnią i przepływa przez syfon z tylu kratek, a dalej jest suchy labirynt. */
  deeper?: readonly Deeper[];
}
/** `nodes` to liczba skrzyżowań wzdłuż boku labiryntu. Pierwsza rzecz z `loot` leży najdalej od syfonu. */
export interface Deeper { cells: number; nodes: number; loot: readonly NodeKind[] }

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
  // Dalej są jaskinie, które mają tylko nowe światy (od wersji 0.150).
  { name: "Jaskinia Echa", kind: "cave", zone: 4, deeper: [{ cells: 8, nodes: 5, loot: ["goldChest", "toolbox", "batteryBox", "firstAidBox"] }] },
  { name: "Orla Otchłań", kind: "cave", zone: 26, deeper: [{ cells: 12, nodes: 5, loot: ["airRack", "batteryBox", "toolbox", "tar"] }, { cells: 24, nodes: 6, loot: ["goldChest", "vestCase", "motor", "cableDrum", "goldChest", "airRack"] }] },
  { name: "Zatopione Gardło", kind: "cave", zone: 28, deeper: [{ cells: 15, nodes: 6, loot: ["goldChest", "airRack", "crate", "batteryBox", "firstAidBox"] }] },
  { name: "Sucha Rozpadlina", kind: "cave", zone: 3, deeper: [{ cells: 9, nodes: 4, loot: ["airRack", "goldChest", "toolbox", "batteryBox"] }] },
  { name: "Jaskinia Cieśli", kind: "cave", zone: 29, deeper: [{ cells: 14, nodes: 5, loot: ["goldChest", "toolbox", "toolbox", "batteryBox"] }] },
  { name: "Grota Kajmana", kind: "cave", zone: 33, deeper: [{ cells: 17, nodes: 5, loot: ["goldChest", "goldChest", "airRack", "firstAidBox"] }] },
  { name: "Kaplica Przemytników", kind: "cave", zone: 34, deeper: [{ cells: 12, nodes: 5, loot: ["goldChest", "crate", "crate", "airRack"] }] },
  { name: "Skarbiec Konkwistadorów", kind: "cave", zone: 35 },
  { name: "Stara Sztolnia", kind: "cave", zone: 37, deeper: [{ cells: 15, nodes: 5, loot: ["motor", "crate", "batteryBox", "toolbox"] }] },
  { name: "Żółwia Grota", kind: "cave", zone: 40, deeper: [{ cells: 23, nodes: 5, loot: ["goldChest", "airRack", "airRack", "batteryBox"] }] },
  { name: "Popielna Szczelina", kind: "cave", zone: 43 },
  { name: "Studnia Popiołów", kind: "cave", zone: 19, deeper: [{ cells: 18, nodes: 6, loot: ["goldChest", "goldChest", "cableDrum", "airRack", "firstAidBox"] }] },
  { name: "Perłowa Grota", kind: "cave", zone: 44, deeper: [{ cells: 25, nodes: 5, loot: ["goldChest", "goldChest", "airRack", "toolbox"] }] },
  { name: "Solna Jaskinia", kind: "cave", zone: 46 },
  { name: "Zimna Szczelina", kind: "cave", zone: 22, deeper: [{ cells: 17, nodes: 5, loot: ["goldChest", "toolbox", "batteryBox", "airRack"] }] },
];
/** Tyle miejsc miały światy przed wersją 0.150. Dalsze wejścia stawia tylko nowy świat (`hasNewCaves`), bo zmieniają teren heksu. */
export const OLD_SITES = 11;

/** Od tego numeru zaczynają się wnętrza w `gathered`, żeby nie myliły się z heksami. */
const INSIDE = 100;
export const insideKey = (site: number) => INSIDE + site;

export function siteAt(id: number): Site {
  const site = sites[id];
  if (!site) throw new Error(`Nie ma miejsca ${id}`);
  return site;
}
