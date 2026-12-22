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
  discovered: boolean[];
  health: number;
  /** Głód i pragnienie ubywają z czasem, więc bywają ułamkowe. */
  hunger: number;
  thirst: number;
  inventory: InventorySlot[];
  weather: WeatherId;
  /** Numery rzeczy zabranych lub ściętych na mapie, osobno dla każdego heksu. */
  gathered: Record<number, number[]>;
  /** Materiały odłożone na tratwę. Nie ma ich już w ekwipunku. */
  raft: { wood: number; rope: number };
  /** Heks, w którym stoi budowla, albo null. Działa na całej wyspie. */
  buildings: Record<BuildingId, number | null>;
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
    discovered: zones.map((_, id) => id === START.zone),
    health: MAX_STAT,
    hunger: MAX_STAT,
    thirst: MAX_STAT,
    inventory: START.items.map((slot) => ({ ...slot })),
    weather,
    gathered: {},
    raft: { wood: 0, rope: 0 },
    buildings: { shelter: null, campfire: null },
    stats: { itemsCrafted: 0, distanceTraveled: 0, foodEaten: 0 },
  };
}
