import { CLOCK, MAX_STAT, START } from "./data/balance";
import { insideKey } from "./data/sites";
import type { BoatId } from "./data/boats";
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

/** Gotowa łódź. Podczas żeglugi jej miejsce na brzegu jest nieaktualne. */
export interface Boat extends Place {
  id: BoatId;
  hull: number;
  /** Zapakowany zapas na powrót do domu, w sytości. */
  food: number;
}

/** Łódź w budowie. Odłożonych materiałów nie ma już w ekwipunku. */
export interface Yard {
  boat: BoatId;
  place: Place;
  stored: Partial<Record<ItemId, number>>;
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
  /** Jaskinia albo ruiny, w których jest gracz. Null oznacza, że stoi na heksie. */
  site: number | null;
  /** Numer łodzi, którą płynie gracz. Null oznacza stały ląd. Na morzu `zone` to ostatni odwiedzony heks. */
  sailing: number | null;
  /** Ile minut będzie się jeszcze palić zapalona pochodnia. */
  light: number;
  /** Gdzie na heksie, we wnętrzu albo na morzu stoi gracz. Null na samym początku, zanim świat wskaże miejsce startu. */
  position: Position | null;
  discovered: boolean[];
  health: number;
  /** Głód i pragnienie ubywają z czasem, więc bywają ułamkowe. */
  hunger: number;
  thirst: number;
  inventory: InventorySlot[];
  weather: WeatherId;
  /** Numery rzeczy zabranych lub ściętych na mapie, osobno dla każdego heksu i wnętrza, patrz `placeKey`. */
  gathered: Record<number, number[]>;
  /** Zebrane jedzenie, które odrośnie podanego dnia. Do tego czasu jest też w `gathered`. */
  regrowing: { zone: number; id: number; day: number }[];
  boats: Boat[];
  /** Zaczęte łodzie, najwyżej jedna na wyspę. */
  yards: Yard[];
  /** Budowle działają tylko w pobliżu, patrz `isNear`. */
  buildings: Building[];
  stats: { itemsCrafted: number; distanceTraveled: number; foodEaten: number };
}

const AT_SEA = 1000;
/** Numer miejsca, w którym jest gracz: heks, wnętrze albo morze. */
export const placeKey = ({ zone, site, sailing }: Pick<GameState, "zone" | "site" | "sailing">) => (sailing !== null ? AT_SEA : site === null ? zone : insideKey(site));

export function newGame(seed: number): GameState {
  const { weather, rng } = rollWeather(seed >>> 0);
  return {
    seed: seed >>> 0,
    rng,
    status: "playing",
    day: 1,
    minute: CLOCK.dawn,
    zone: START.zone,
    site: null,
    sailing: null,
    light: 0,
    position: null,
    discovered: zones.map((_, id) => id === START.zone),
    health: MAX_STAT,
    hunger: MAX_STAT,
    thirst: MAX_STAT,
    inventory: START.items.map((slot) => ({ ...slot })),
    weather,
    gathered: {},
    regrowing: [],
    boats: [],
    yards: [],
    buildings: [],
    stats: { itemsCrafted: 0, distanceTraveled: 0, foodEaten: 0 },
  };
}
