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

export const MINUTES = { move: 20, rest: 120, drink: 5, supplyBoat: 10, packFood: 2, site: 5, repair: 15, embark: 5, land: 5, dive: 5, climbAboard: 5 };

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

/** Z tylu metrów działa schronienie i ognisko oraz da się budować łódź. */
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

/** Zapas na powrót do domu, liczony w sytości. To 6 gotowanych ryb albo 15 kokosów, a z kompasem 4 ryby albo 10 kokosów. */
export const VOYAGE = { food: 360, foodWithCompass: 240 };

export const SEA = {
  /** Tyle minut gry mija w sekundę żeglugi. */
  perSailedSecond: 1,
  /** Uszkodzenia kadłuba: uderzenie w skałę od lekkiego do bardzo mocnego. */
  minHit: 4,
  maxHit: 28,
  /** Uderzenie przy tej prędkości jest najmocniejsze. */
  hitSpeed: 13,
  /** Burza na morzu niszczy kadłub: tyle na minutę żeglugi i tyle w nocy. */
  stormPerMinute: 0.3,
  stormNight: 20,
  /** Obrażenia rozbitka, któremu zatonęła łódź. */
  wreckDamage: 25,
  /** Tyle kadłuba naprawia jedno drewno. */
  repairPerWood: 15,
};

/** Nurkowanie. Oddech i butle liczymy w sekundach gry na ekranie, a głębokość w metrach. */
export const DIVE = {
  /** Na tyle wystarcza jeden wdech. */
  lungs: 40,
  /** Tyle sekund oddechu wraca w sekundę przy powierzchni. */
  refill: 14,
  /** Tak płytko głowa jest nad wodą. */
  surface: 0.9,
  /** Z rurką da się oddychać aż do tej głębokości. */
  snorkel: 3,
  /** Z tej głębokości można jeszcze sięgnąć do burty. */
  boarding: 1.8,
  /** Jedna butla tlenowa. Otwiera się sama, gdy skończy się wdech. */
  tank: 75,
  /** Od tylu sekund gra ostrzega, że kończy się powietrze. */
  low: 12,
  /** Obrażenia za każdą sekundę bez powietrza. */
  drowning: 8,
  /** Tyle sekund oddechu kosztuje zabranie jednej rzeczy. */
  gathering: 3,
  /** Minuty gry na sekundę pod wodą. */
  perSecond: 0.5,
  /** O tyle szybciej pływa się w płetwach. */
  fins: 1.4,
};
