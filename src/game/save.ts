import { DIVE, INVENTORY_SLOTS, LIGHT, MAX_STAT, VOYAGE } from "./data/balance";
import { boatTypes } from "./data/boats";
import { items, type ItemId } from "./data/items";
import { buildings as buildingTypes } from "./data/recipes";
import { insideKey, sites } from "./data/sites";
import { weathers } from "./data/weather";
import { wreckKey, wrecks } from "./data/wrecks";
import { zoneCenter, zones } from "./data/zones";
import { allEdges, GRID, piecesOf, planProblem, tidy } from "./plan";
import { newGame, type GameState, type HousePlan } from "./state";

/** Podnieś po każdej zmianie kształtu GameState. */
export const SAVE_VERSION = 12;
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
    const { version } = data;
    const { state: raw } = data;
    // Stary zapis przechodzi po kolei przez wszystkie późniejsze zmiany.
    const changes: readonly [number, (old: unknown) => unknown][] = [[8, upgrade], [9, withDiving], [10, withEnergy], [11, withHouses], [12, withOneMap]];
    const state = typeof version === "number" && version >= 5 && version <= SAVE_VERSION ? changes.reduce((old, [since, change]) => (version < since ? change(old) : old), raw) : null;
    return isPlayableState(state) ? state : null;
  } catch {
    return null;
  }
}

/** Od wersji 9 można nurkować. */
const withDiving = (old: unknown) => (isRecord(old) ? { ...old, dive: null, air: 0 } : null);

/** Od wersji 12 jest jedna ciągła mapa: wszystkie miejsca liczą się od jej środka, a nie od środka heksu. Ścięte drzewa i zebrane rzeczy na heksach wracają, bo mają nowe numery. */
function withOneMap(old: unknown): unknown {
  if (!isRecord(old)) return null;
  const shift = <T>(place: T, zone: unknown = isRecord(place) ? place.zone : null): T => {
    if (!isRecord(place) || !zones[zone as number]) return place;
    const center = zoneCenter(zone as number);
    return { ...place, x: Number(place.x) + center.x, z: Number(place.z) + center.z };
  };
  const list = (value: unknown, change: (one: Record<string, unknown>) => unknown) => (Array.isArray(value) ? value.map((one) => (isRecord(one) ? change(one) : one)) : value);
  const apart = (key: unknown) => Number(key) >= zones.length, inside = old.site !== null, afloat = old.sailing !== null;
  return {
    ...old,
    // Na morzu miejsce wskaże świat: przy brzegu ostatnio odwiedzonego heksu.
    dive: null, position: afloat ? null : inside ? old.position : shift(old.position, old.zone),
    boats: list(old.boats, (boat) => shift(boat)), buildings: list(old.buildings, (one) => shift(one)),
    yards: list(old.yards, (yard) => ({ ...yard, place: shift(yard.place) })), houses: list(old.houses, (house) => ({ ...house, place: shift(house.place) })),
    gathered: isRecord(old.gathered) ? Object.fromEntries(Object.entries(old.gathered).filter(([key]) => apart(key))) : {},
    regrowing: Array.isArray(old.regrowing) ? old.regrowing.filter((one) => isRecord(one) && apart(one.zone)) : [],
  };
}

/** Od wersji 11 można budować domy. */
const withHouses = (old: unknown) => (isRecord(old) ? { ...old, houses: [] } : null);

/** Od wersji 10 jest energia, a zegar chodzi całą dobę i wraca do zera o północy. */
const withEnergy = (old: unknown) => (isRecord(old) ? { ...old, energy: MAX_STAT, minute: Number(old.minute) % (24 * 60) } : null);

/**
 * Stare zapisy, od wersji 5. Od wersji 8 jest archipelag: ruiny stoją na innych wyspach, a rzeczy na mapie mają inne numery,
 * więc zebrane wracają na miejsce. Dawna tratwa zamienia się w nową, a nadmiar materiałów i zapas jedzenia wracają do gracza.
 */
function upgrade(old: unknown): unknown {
  if (!isRecord(old) || !isRecord(old.raft) || !Array.isArray(old.inventory) || !Array.isArray(old.discovered)) return null;
  const { raft, ...state } = old, discovered = old.discovered as unknown[];
  const site = typeof state.site === "number" && sites[state.site]?.zone === state.zone ? state.site : null, moved = typeof state.site === "number" && site === null;
  const inside = (key: string) => Number(key) >= insideKey(0);
  const inventory = (old.inventory as { id: ItemId; quantity: number }[]).map((slot) => ({ ...slot }));
  const giveBack = (id: ItemId, quantity: number) => {
    const slot = inventory.find((one) => one.id === id);
    if (quantity > 0 && slot) slot.quantity += quantity;
    else if (quantity > 0 && inventory.length < INVENTORY_SLOTS) inventory.push({ id, quantity });
  };
  const stored: Partial<Record<ItemId, number>> = {}, { materials, hull } = boatTypes.raft;
  for (const id of ["wood", "rope", "tar"] as const) {
    const had = Number(raft[id] ?? 0), kept = Math.min(had, materials[id] ?? 0);
    if (kept > 0) stored[id] = kept;
    giveBack(id, had - kept);
  }
  giveBack("coconut", Math.ceil(Number(raft.food ?? 0) / 25));
  const done = (Object.keys(materials) as ItemId[]).every((id) => (stored[id] ?? 0) >= materials[id]!), place = isRecord(raft.place) ? raft.place : null;
  return {
    light: 0, ...state, site, sailing: null, inventory,
    position: moved ? null : state.position,
    discovered: zones.map((_, id) => discovered[id] ?? false),
    gathered: isRecord(state.gathered) ? Object.fromEntries(Object.entries(state.gathered).filter(([key]) => inside(key))) : {},
    regrowing: [],
    boats: place && done ? [{ ...place, id: "raft", hull, food: 0 }] : [],
    yards: place && !done ? [{ boat: "raft", place, stored }] : [],
  };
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
  const { inventory, discovered, gathered, regrowing, boats, yards, buildings, houses, stats } = value;
  const isZone = (id: unknown) => isInt(id, 0, zones.length - 1);
  const isKey = (id: unknown) => isZone(id) || sites.some((_, site) => insideKey(site) === id) || wrecks.some((_, wreck) => wreckKey(wreck) === id);
  /** Plan musi być dokładnie taki, jaki zostawia `tidy`, a gotowe części muszą do niego należeć. */
  const isHouse = (h: unknown) => {
    if (!isRecord(h) || !isPlace(h.place) || !isRecord(h.plan) || !Array.isArray(h.built)) return false;
    const { rooms, edges, stairs } = h.plan;
    if (!Array.isArray(rooms) || rooms.length !== 2 || !rooms.every((level) => Array.isArray(level) && level.every((cell) => isInt(cell, 0, GRID * GRID - 1)))) return false;
    if (!Array.isArray(edges) || edges.length !== 2 || !edges.every((level) => isRecord(level) && Object.entries(level).every(([edge, kind]) => allEdges.includes(edge) && ["wall", "door", "window", "open", "rail"].includes(kind as string)))) return false;
    if (stairs !== null && !(isRecord(stairs) && isInt(stairs.cell, 0, GRID * GRID - 1) && isInt(stairs.way, 0, 3))) return false;
    const plan = h.plan as unknown as HousePlan, ids = new Set(piecesOf(plan).map(({ id }) => id));
    const same = tidy(plan), sorted = (edges: object) => JSON.stringify(Object.entries(edges).sort());
    return !planProblem(plan) && JSON.stringify(same.rooms) === JSON.stringify(plan.rooms) && same.stairs?.cell === plan.stairs?.cell && plan.edges.every((level, i) => sorted(level) === sorted(same.edges[i]!)) &&
      new Set(h.built).size === h.built.length && h.built.every((id) => ids.has(id as string));
  };
  const isPosition = (p: unknown) => isRecord(p) && isNumber(p.x, -9000, 9000) && isNumber(p.z, -9000, 9000) && (p.level === undefined || isInt(p.level, 0, 1));
  const isPlace = (p: unknown) => isPosition(p) && isRecord(p) && isZone(p.zone) && isNumber(p.turn, -100, 100);
  return (
    value.status === "playing" &&
    isInt(value.seed, 0, 0xffffffff) &&
    isInt(value.rng, 0, 0xffffffff) &&
    isInt(value.day, 1) &&
    isZone(value.zone) &&
    (value.site === null || (isInt(value.site, 0, sites.length - 1) && sites[value.site as number]!.zone === value.zone)) &&
    (value.sailing === null || (value.site === null && Array.isArray(boats) && isInt(value.sailing, 0, boats.length - 1))) &&
    (value.dive === null || (value.sailing !== null && isRecord(value.dive) && isInt(value.dive.wreck, 0, wrecks.length - 1) && isNumber(value.dive.y, -100, 0) && isNumber(value.dive.breath, -1, DIVE.lungs) && isPosition(value.dive.from))) &&
    isNumber(value.air, 0, DIVE.tank) &&
    isNumber(value.light, 0, LIGHT.torch) &&
    (value.position === null || isPosition(value.position)) &&
    isNumber(value.minute, 0, 24 * 60) && value.minute !== 24 * 60 &&
    isNumber(value.health, 0, MAX_STAT) && value.health !== 0 &&
    isNumber(value.hunger, 0, MAX_STAT) &&
    isNumber(value.thirst, 0, MAX_STAT) &&
    isNumber(value.energy, 0, MAX_STAT) &&
    typeof value.weather === "string" && Object.hasOwn(weathers, value.weather) &&
    Array.isArray(discovered) && discovered.length === zones.length && discovered.every((d) => typeof d === "boolean") &&
    Array.isArray(inventory) && inventory.length <= INVENTORY_SLOTS &&
    inventory.every((slot) => isRecord(slot) && typeof slot.id === "string" && Object.hasOwn(items, slot.id) && isInt(slot.quantity, 1)) &&
    isRecord(gathered) && Object.entries(gathered).every(([zone, ids]) => isKey(Number(zone)) && Array.isArray(ids) && ids.every((id) => isInt(id, 0))) &&
    Array.isArray(regrowing) && regrowing.every((r) => isRecord(r) && isKey(r.zone) && isInt(r.id, 0) && isInt(r.day, 1)) &&
    Array.isArray(boats) && boats.every((b) => isPlace(b) && isRecord(b) && typeof b.id === "string" && Object.hasOwn(boatTypes, b.id) && isNumber(b.hull, 0, boatTypes[b.id as keyof typeof boatTypes].hull) && isInt(b.food, 0, VOYAGE.food)) &&
    Array.isArray(yards) && yards.every((yard) => isRecord(yard) && isPlace(yard.place) && typeof yard.boat === "string" && Object.hasOwn(boatTypes, yard.boat) && isRecord(yard.stored) &&
      Object.entries(yard.stored).every(([id, quantity]) => isInt(quantity, 0, boatTypes[yard.boat as keyof typeof boatTypes].materials[id as ItemId] ?? 0))) &&
    Array.isArray(buildings) && buildings.every((b) => isPlace(b) && isRecord(b) && typeof b.id === "string" && Object.hasOwn(buildingTypes, b.id)) &&
    Array.isArray(houses) && houses.every(isHouse) &&
    isRecord(stats) && [stats.itemsCrafted, stats.distanceTraveled, stats.foodEaten].every((n) => isInt(n, 0))
  );
}
