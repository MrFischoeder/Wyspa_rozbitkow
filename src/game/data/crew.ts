import type { RecipeId } from "./recipes";

/** Zasady wspólnoty: co jest potrzebne ludziom i jak pracują. */
export const CREW = {
  /** Tak daleko od spichlerza sięga baza i tak daleko są pułapki, do których ktoś chodzi. */
  reach: 32, traps: 45,
  /** Tak blisko schronienia stoi łóżko, które ono osłania. */
  bedside: 3.6,
  /** Tyle sytości ze spichlerza zjada jedna osoba na dobę. */
  eats: 50,
  /** Po tylu złych dniach z rzędu ktoś odchodzi. */
  patience: 3,
  /** O tych godzinach praca przynosi efekt. */
  hours: [8, 10, 12, 14, 16],
  /** Tyle rzeczy robi ktoś naraz, a tyle ten, kto się na tym zna. */
  pace: { garden: [1, 2], traps: [1, 2], wood: [1, 2], cook: [2, 3], craft: [2, 3], fire: [1, 1] },
  /** Tyle grządek podlewa się za jednym razem. */
  waters: 4,
  /** Tylu sadzonek kucharz nie rusza, a tylu sztuk wystarczy z warsztatu. */
  seeds: 2, enough: 40,
} as const;

/** Czego brakuje do pracy. */
export type Idle = "noBeds" | "noSeeds" | "noTraps" | "noWoodshed" | "full" | "noFire" | "noHearth" | "noFuel" | "nothingToCook" | "noOrder" | "noStation" | "noMaterials" | "enough";

/** Co kucharz robi ze świeżych rzeczy, od najlepszego. */
export const dishes: readonly RecipeId[] = ["roast", "smokedMeat", "smokedFish", "skewers", "roastMeat", "cookedFish", "cookedLobster", "driedFruit", "bakedPotato", "roastedCorn"];
/** Co można zlecić w warsztacie. */
export const orders = ["plank", "stick", "twine", "rope", "weave", "charcoal", "canvas", "brick", "jar", "metal", "nails", "compost"] as const satisfies readonly RecipeId[];
export type Order = (typeof orders)[number];
