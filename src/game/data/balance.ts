import type { ItemId } from "./items";

/** Liczby do balansu, które nie należą do konkretnego przedmiotu, strefy ani pogody. */
export const MAX_STAT = 100;
export const MAX_ENERGY = 4;
export const INVENTORY_SLOTS = 12;

export const START = {
  zone: 0,
  items: [
    { id: "coconut", quantity: 2 },
    { id: "wood", quantity: 3 },
  ] satisfies { id: ItemId; quantity: number }[],
};

export const ENERGY_COST = { move: 1, search: 1, drink: 1, rest: 2 };

export const SEARCH_QUANTITY = { min: 1, max: 2 };
export const DRINK_THIRST = 40;

export const REST = { health: 10, healthInShelter: 20, hungerCost: 5, thirstCost: 5 };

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
  starvationDamage: 15,
  dehydrationDamage: 20,
};

export const RAFT = {
  materials: { wood: 20, rope: 5 },
  tools: ["axe", "knife", "fishingRod"] satisfies ItemId[],
};
