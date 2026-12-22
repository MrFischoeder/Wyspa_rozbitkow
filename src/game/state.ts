import { CLOCK, MAX_STAT, START } from "./data/balance";
import type { ItemId } from "./data/items";
import type { BuildingId } from "./data/recipes";
import type { WeatherId } from "./data/weather";
import { zones } from "./data/zones";
import { rollWeather } from "./weather";

export interface InventorySlot {
  id: ItemId;
  quantity: number;
}

export interface Position {
  x: number;
  z: number;
}

/** Miejsce budowli na wyspie. Kąt w radianach. */
export interface Place extends Position {
  zone: number;
  turn: number;
}

export interface Building extends Place {
  id: BuildingId;
}

/** Cały stan gry. Zwykłe dane, które można zapisać jako JSON. */
export interface GameState {
  /** Ziarno wyspy. Nie zmienia się w trakcie gry. */
  seed: number;
  /** Bieżący stan generatora losowego. */
  rng: number;
  status: "playing" | "won" | "lost";
  day: number;
  /** Godzina w minutach od północy. */
  minute: number;
  zone: number;
  /** Gdzie na heksie stoi gracz. Null na samym początku, zanim świat wskaże miejsce startu. */
  position: Position | null;
  discovered: boolean[];
  health: number;
  /** Głód i pragnienie ubywają z czasem, więc bywają ułamkowe. */
  hunger: number;
  thirst: number;
  inventory: InventorySlot[];
  weather: WeatherId;
  /** Numery rzeczy zabranych lub ściętych na mapie, osobno dla każdego heksu. */
  gathered: Record<number, number[]>;
  /** Zebrane jedzenie, które odrośnie podanego dnia. Do tego czasu jest też w `gathered`. */
  regrowing: { zone: number; id: number; day: number }[];
  /** Rzeczy odłożone na tratwę. Nie ma ich już w ekwipunku. Jedzenie liczy się w sytości. */
  raft: { wood: number; rope: number; food: number; /** Miejsce budowy, od pierwszej odłożonej rzeczy. */ place: Place | null };
  /** Budowle działają tylko w pobliżu, patrz `isNear`. */
  buildings: Building[];
  stats: { itemsCrafted: number; distanceTraveled: number; foodEaten: number };
}

export function newGame(seed: number): GameState {
  const { weather, rng } = rollWeather(seed >>> 0);
  return {
    seed: seed >>> 0,
    rng,
    status: "playing",
    day: 1,
    minute: CLOCK.dawn,
    zone: START.zone,
    position: null,
    discovered: zones.map((_, id) => id === START.zone),
    health: MAX_STAT,
    hunger: MAX_STAT,
    thirst: MAX_STAT,
    inventory: START.items.map((slot) => ({ ...slot })),
    weather,
    gathered: {},
    regrowing: [],
    raft: { wood: 0, rope: 0, food: 0, place: null },
    buildings: [],
    stats: { itemsCrafted: 0, distanceTraveled: 0, foodEaten: 0 },
  };
}
