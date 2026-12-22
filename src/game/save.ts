import { CLOCK, INVENTORY_SLOTS, LIGHT, MAX_STAT, RAFT, raftMaterials } from "./data/balance";
import { items } from "./data/items";
import { buildings as buildingTypes } from "./data/recipes";
import { insideKey, sites } from "./data/sites";
import { weathers } from "./data/weather";
import { zones } from "./data/zones";
import { newGame, type GameState } from "./state";

/** Podnieś po każdej zmianie kształtu GameState. */
export const SAVE_VERSION = 7;
export const SAVE_KEY = "wyspa-rozbitkow.save";

/** Tyle z localStorage potrzebuje zapis. Dzięki temu logika nie zna przeglądarki. */
export interface SaveStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Zapisuje trwającą grę, a po wygranej lub śmierci kasuje zapis. Zwraca false, gdy się nie udało. */
export function saveGame(store: SaveStore, state: GameState): boolean {
  try {
    if (state.status === "playing") store.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state }));
    else store.removeItem(SAVE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Wczytuje zapis. Brak, uszkodzenie albo inna wersja dają null zamiast błędu. */
export function loadGame(store: SaveStore): GameState | null {
  try {
    const data: unknown = JSON.parse(store.getItem(SAVE_KEY) ?? "null");
    if (!isRecord(data)) return null;
    const state = data.version === 5 || data.version === 6 ? upgrade(data.state) : data.version === SAVE_VERSION ? data.state : null;
    return isPlayableState(state) ? state : null;
  } catch {
    return null;
  }
}

/** W wersji 7 rzeczy na mapie mają inne numery, więc zebrane wracają na miejsce. Reszta gry zostaje. */
function upgrade(state: unknown): unknown {
  if (!isRecord(state) || !isRecord(state.raft)) return null;
  return { ...state, site: null, light: 0, gathered: {}, regrowing: [], raft: { food: 0, ...state.raft, tar: 0 } };
}

/** „Nowa gra”: od razu nadpisuje stary zapis, więc nic go już nie przywróci. */
export function startNewGame(store: SaveStore, seed: number): GameState {
  const state = newGame(seed);
  saveGame(store, state);
  return state;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isInt(value: unknown, min: number, max: number = Number.MAX_SAFE_INTEGER): boolean {
  return Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
}

function isNumber(value: unknown, min: number, max: number): boolean {
  return typeof value === "number" && value >= min && value <= max;
}

function isPlayableState(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  const { inventory, discovered, gathered, regrowing, raft, buildings, stats } = value;
  const isZone = (id: unknown) => isInt(id, 0, zones.length - 1);
  const isKey = (id: unknown) => isZone(id) || sites.some((_, site) => insideKey(site) === id);
  const isPosition = (p: unknown) => isRecord(p) && isNumber(p.x, -1000, 1000) && isNumber(p.z, -1000, 1000);
  const isPlace = (p: unknown) => isPosition(p) && isRecord(p) && isZone(p.zone) && isNumber(p.turn, -100, 100);
  return (
    value.status === "playing" &&
    isInt(value.seed, 0, 0xffffffff) &&
    isInt(value.rng, 0, 0xffffffff) &&
    isInt(value.day, 1) &&
    isZone(value.zone) &&
    (value.site === null || (isInt(value.site, 0, sites.length - 1) && sites[value.site as number]!.zone === value.zone)) &&
    isNumber(value.light, 0, LIGHT.torch) &&
    (value.position === null || isPosition(value.position)) &&
    isNumber(value.minute, CLOCK.dawn, 24 * 60) &&
    isInt(value.health, 1, MAX_STAT) &&
    isNumber(value.hunger, 0, MAX_STAT) &&
    isNumber(value.thirst, 0, MAX_STAT) &&
    typeof value.weather === "string" && Object.hasOwn(weathers, value.weather) &&
    Array.isArray(discovered) && discovered.length === zones.length && discovered.every((d) => typeof d === "boolean") &&
    Array.isArray(inventory) && inventory.length <= INVENTORY_SLOTS &&
    inventory.every((slot) => isRecord(slot) && typeof slot.id === "string" && Object.hasOwn(items, slot.id) && isInt(slot.quantity, 1)) &&
    isRecord(gathered) && Object.entries(gathered).every(([zone, ids]) => isKey(Number(zone)) && Array.isArray(ids) && ids.every((id) => isInt(id, 0))) &&
    Array.isArray(regrowing) && regrowing.every((r) => isRecord(r) && isKey(r.zone) && isInt(r.id, 0) && isInt(r.day, 1)) &&
    isRecord(raft) && isInt(raft.food, 0, RAFT.food) && raftMaterials.every((id) => isInt(raft[id], 0, RAFT.materials[id])) && (raft.place === null || isPlace(raft.place)) &&
    Array.isArray(buildings) && buildings.every((b) => isPlace(b) && isRecord(b) && typeof b.id === "string" && Object.hasOwn(buildingTypes, b.id)) &&
    isRecord(stats) && [stats.itemsCrafted, stats.distanceTraveled, stats.foodEaten].every((n) => isInt(n, 0))
  );
}
