import { CAMP_RANGE, CLOCK, INVENTORY_SLOTS, MAX_STAT } from "./data/balance";
import type { AnimalId } from "./data/animals";
import type { HazardKind } from "./data/hazards";
import { items, type ItemId } from "./data/items";
import type { BuildingId } from "./data/recipes";
import type { WeatherId } from "./data/weather";
import { cellUnder, coverAt } from "./plan";
import { hasCabin } from "./raftPlan";
import { nextRandom } from "./rng";
import type { GameState, Place } from "./state";

// Zdarzenia i drobne zmiany stanu, z których składają się akcje.

export type Rejection =
  | "gameOver" | "tooHungry" | "tooThirsty" | "tooTired" | "noFreshWater" | "missingItem" | "notFood"
  | "missingMaterials" | "needsCampfire" | "alreadyBuilt" | "inventoryFull"
  | "foodWouldSpoil" | "notOnBeach" | "farFromBoat" | "alreadyGathered" | "boatHasEnough"
  | "missingTools" | "needsAxe" | "raftUnfinished" | "notOceanGoing" | "needsProvisions" | "boatDamaged" | "atSea" | "notAtSea"
  | "underwater" | "tooDeep" | "roughSea"
  | "notHere" | "badPlan" | "farFromHouse" | "insideSite" | "tooDark" | "notDark" | "alreadyLit";

export type DamageCause = HazardKind | "dark" | "sea" | "drowning" | "animal" | "storm" | "hunger" | "thirst";

/** Co się wydarzyło. Grafika i interfejs tylko na to reagują. */
export type GameEvent =
  | { type: "actionRejected"; reason: Rejection }
  /** Gracz przeszedł na inny heks. Nic to nie kosztuje. */
  | { type: "moved"; from: number; to: number; firstVisit: boolean }
  | { type: "siteEntered"; site: number }
  | { type: "siteLeft"; site: number }
  /** Zapala się następna pochodnia. */
  | { type: "torchLit"; left: number }
  | { type: "lightLow"; minutes: number }
  | { type: "lightOut" }
  | { type: "itemFound"; itemId: ItemId; quantity: number; regrowDays?: number }
  | { type: "nothingFound" }
  | { type: "foodSpoiled"; itemId: ItemId; quantity: number }
  | { type: "foodRegrown"; zones: number[] }
  | { type: "drank"; thirst: number }
  | { type: "rested"; health: number; energy: number; inShelter: boolean }
  | { type: "itemDropped"; itemId: ItemId; quantity: number }
  | { type: "consumed"; itemId: ItemId }
  | { type: "itemCrafted"; itemId: ItemId }
  | { type: "buildingBuilt"; buildingId: BuildingId; zone: number }
  | { type: "housePlanned" }
  | { type: "housePiecesBuilt"; count: number; left: number }
  | { type: "housePiecesTaken"; count: number; wood: number }
  | { type: "boatSupplied"; itemId: ItemId; quantity: number }
  | { type: "raftPlanned" }
  /** `floats`: od teraz da się nią pływać. */
  | { type: "raftPiecesBuilt"; count: number; left: number; floats: boolean }
  | { type: "raftPiecesTaken"; count: number; returned: { id: ItemId; quantity: number }[] }
  | { type: "boatRepaired"; hull: number }
  | { type: "boatHit"; amount: number; hull: number }
  | { type: "boatSunk" }
  | { type: "embarked" }
  | { type: "landed"; zone: number; newIsland: boolean }
  | { type: "dived"; wreck: number }
  | { type: "surfaced" }
  | { type: "tankOpened"; left: number }
  | { type: "airLow"; seconds: number }
  | { type: "damaged"; cause: DamageCause; amount: number }
  | { type: "attacked"; animal: AnimalId; amount: number }
  /** Zwierzę podeszło, ale obóz je zatrzymał. */
  | { type: "attackAvoided"; animal: AnimalId }
  /** Wskaźnik właśnie spadł do zera. */
  | { type: "exhausted"; stat: "hunger" | "thirst" | "energy" }
  | { type: "slept"; minutes: number; sleptWell: boolean; sheltered: boolean; inside: boolean; atSea: boolean; health: number; energy: number }
  | { type: "dayStarted"; day: number; weather: WeatherId; thirst: number }
  | { type: "nightFell" }
  | { type: "gameWon" }
  | { type: "gameLost"; cause: DamageCause };

export interface TurnResult {
  state: GameState;
  events: GameEvent[];
}

export const isNight = (state: GameState) => state.minute >= CLOCK.dusk || state.minute < CLOCK.dawn;

/** Czy gracz stoi blisko danego miejsca. */
export function isNear({ site, sailing, position }: GameState, place: Place | null): boolean {
  return place !== null && site === null && sailing === null && position !== null && Math.hypot(place.x - position.x, place.z - position.z) <= CAMP_RANGE;
}

export function hasNearby(state: GameState, id: BuildingId): boolean {
  return state.buildings.some((building) => building.id === id && isNear(state, building));
}

/** Czy gracz stoi w swoim domu: `closed` to zamknięty pokój z dachem, `roofed` to sam dach nad głową. */
export function houseCover({ site, sailing, position, houses }: GameState): "closed" | "roofed" | null {
  if (site !== null || sailing !== null || !position) return null;
  const covers = houses.map((house) => coverAt(house, position.level ?? 0, cellUnder(house.place, position)));
  return covers.find((cover) => cover === "closed") ?? covers.find((cover) => cover) ?? null;
}
/** Kajuta tratwy, którą płynie gracz, albo stojącej obok na brzegu. */
export const cabinNearby = (state: GameState) => state.boats.some((boat, index) => (state.sailing !== null ? index === state.sailing && !state.dive : isNear(state, boat)) && hasCabin(boat));
/** Schronienie albo kajuta w pobliżu, albo dach własnego domu nad głową. */
export const isSheltered = (state: GameState) => hasNearby(state, "shelter") || cabinNearby(state) || houseCover(state) !== null;

// Pomocnicze funkcje poniżej zmieniają roboczą kopię z takeTurn, nigdy stan podany z zewnątrz.

/** Prawda z podaną szansą w procentach. */
export function chance({ state }: TurnResult, percent: number): boolean {
  const roll = nextRandom(state.rng);
  state.rng = roll.state;
  return roll.value * 100 < percent;
}

/** Liczba całkowita z przedziału, razem z końcami. */
export function randomInt({ state }: TurnResult, min: number, max: number): number {
  const roll = nextRandom(state.rng);
  state.rng = roll.state;
  return min + Math.floor(roll.value * (max - min + 1));
}

/** Zmienia wskaźnik w granicach 0-100 i zwraca faktyczną zmianę. */
export function changeStat({ state }: TurnResult, stat: "health" | "hunger" | "thirst" | "energy", delta: number): number {
  const before = state[stat];
  state[stat] = Math.min(MAX_STAT, Math.max(0, before + delta));
  return state[stat] - before;
}

export function damage(turn: TurnResult, amount: number, cause: DamageCause): void {
  if (amount <= 0 || turn.state.status !== "playing") return;
  turn.events.push({ type: "damaged", cause, amount: -changeStat(turn, "health", -amount) });
  if (turn.state.health === 0) {
    turn.state.status = "lost";
    turn.events.push({ type: "gameLost", cause });
  }
}

/** Powolna utrata zdrowia z głodu albo pragnienia, bez osobnego zdarzenia co minutę. */
export function drain(turn: TurnResult, amount: number, cause: DamageCause): void {
  if (amount <= 0 || turn.state.status !== "playing") return;
  changeStat(turn, "health", -amount);
  if (turn.state.health > 0) return;
  turn.state.status = "lost";
  turn.events.push({ type: "gameLost", cause });
}

export function countItem(state: GameState, id: ItemId): number {
  return state.inventory.reduce((sum, slot) => (slot.id === id ? sum + slot.quantity : sum), 0);
}

/** Dodaje przedmiot. Zwraca false, gdy nie ma wolnego miejsca. */
export function addItem({ state }: TurnResult, id: ItemId, quantity: number): boolean {
  const stack = items[id].stackable && state.inventory.find((slot) => slot.id === id);
  if (stack) {
    stack.quantity += quantity;
    return true;
  }
  if (state.inventory.length >= INVENTORY_SLOTS) return false;
  state.inventory.push({ id, quantity });
  return true;
}

/** Zabiera przedmioty. Zwraca false i nic nie zmienia, gdy jest ich za mało. */
export function removeItem({ state }: TurnResult, id: ItemId, quantity: number): boolean {
  if (countItem(state, id) < quantity) return false;
  let left = quantity;
  for (const slot of state.inventory) {
    if (slot.id !== id) continue;
    const taken = Math.min(left, slot.quantity);
    slot.quantity -= taken;
    left -= taken;
  }
  state.inventory = state.inventory.filter((slot) => slot.quantity > 0);
  return true;
}
