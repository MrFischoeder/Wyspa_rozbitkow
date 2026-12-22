import type { ItemId } from "./items";

/** Liczby do balansu, które nie należą do konkretnego przedmiotu, strefy ani pogody. */
export const MAX_STAT = 100;
export const INVENTORY_SLOTS = 15;

export const START = {
  zone: 0,
  items: [
    { id: "coconut", quantity: 2 },
    { id: "wood", quantity: 3 },
  ] satisfies { id: ItemId; quantity: number }[],
};

/**
 * Zegar w minutach od północy. W dzień płynie podczas marszu, a każda czynność przesuwa go do przodu.
 * Po zmroku można już tylko jeść i spać.
 */
export const CLOCK = {
  dawn: 6 * 60,
  dusk: 20 * 60,
  /** Tyle minut gry mija w sekundę marszu. Dzień samego chodzenia to 28 minut. */
  perWalkedSecond: 0.5,
};

/** Ile głodu i pragnienia zabiera godzina. Ciężka praca zabiera więcej. */
export const PER_HOUR = {
  light: { hunger: 4, thirst: 3 },
  hard: { hunger: 10, thirst: 7 },
};
export type Effort = keyof typeof PER_HOUR;

export const MINUTES = { move: 20, rest: 120, drink: 5, supplyRaft: 10, packFood: 2, site: 5 };

/** Światło w jaskiniach i ruinach. */
export const LIGHT = {
  /** Tyle minut pali się jedna pochodnia, czyli dwie minuty marszu. Na zewnątrz jest zgaszona. */
  torch: 60,
  /** Od tylu minut gra ostrzega, że światło się kończy. */
  low: 12,
};
/** Marsz po ciemku: szansa w procentach na każdą minutę i obrażenia. */
export const DARK = { chance: 14, minDamage: 3, maxDamage: 8 };

export const DRINK_THIRST = 40;

/** Z tylu metrów działa schronienie i ognisko oraz da się budować tratwę. */
export const CAMP_RANGE = 12;

export const REST = { health: 10, healthInShelter: 20 };

export const NIGHT = {
  hungerLoss: 15,
  thirstLoss: 20,
  hungerLossInShelter: 10,
  thirstLossInShelter: 15,
  /** Dobry sen wymaga głodu i pragnienia powyżej tego progu, liczonych przed nocną utratą. */
  goodSleepAbove: 30,
  health: 10,
  healthInShelter: 15,
  healthBadSleep: 5,
  starvationDamage: 25,
  dehydrationDamage: 20,
};

export const RAFT = {
  materials: { wood: 20, rope: 5, tar: 4 },
  /** Zapas na drogę, liczony w sytości. To 6 gotowanych ryb albo 15 kokosów. */
  food: 360,
  /** Tyle wystarczy z kompasem. */
  foodWithCompass: 240,
  tools: ["axe", "knife", "fishingRod"] satisfies ItemId[],
};
export type RaftMaterial = keyof typeof RAFT.materials;
export const raftMaterials = Object.keys(RAFT.materials) as RaftMaterial[];
