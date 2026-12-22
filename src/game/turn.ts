import { CAMP_RANGE, CLOCK, DIVE, INVENTORY_SLOTS, LIGHT, MAX_STAT, PER_HOUR, type Effort } from "./data/balance";
import type { AnimalId } from "./data/animals";
import type { HazardKind } from "./data/hazards";
import type { BoatId } from "./data/boats";
import { items, type ItemId } from "./data/items";
import type { BuildingId } from "./data/recipes";
import type { WeatherId } from "./data/weather";
import { nextRandom } from "./rng";
import type { GameState, Place } from "./state";

export type Rejection =
  | "gameOver" | "night" | "tooHungry" | "tooThirsty" | "notAdjacent" | "noFreshWater" | "missingItem" | "notFood"
  | "missingMaterials" | "needsCampfire" | "alreadyBuilt" | "inventoryFull"
  | "foodWouldSpoil" | "notOnBeach" | "farFromBoat" | "alreadyGathered" | "boatHasEnough"
  | "missingTools" | "needsAxe" | "yardBusy" | "noYard" | "notOceanGoing" | "needsProvisions" | "boatDamaged" | "atSea" | "notAtSea"
  | "underwater" | "tooDeep" | "roughSea"
  | "notHere" | "insideSite" | "tooDark";

export type DamageCause = HazardKind | "dark" | "sea" | "drowning" | "animal" | "storm" | "hunger" | "thirst";

/** Co się wydarzyło. Grafika i interfejs tylko na to reagują. */
export type GameEvent =
  | { type: "actionRejected"; reason: Rejection }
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
  | { type: "rested"; health: number; inShelter: boolean }
  | { type: "itemDropped"; itemId: ItemId; quantity: number }
  | { type: "consumed"; itemId: ItemId }
  | { type: "itemCrafted"; itemId: ItemId }
  | { type: "buildingBuilt"; buildingId: BuildingId; zone: number }
  | { type: "boatSupplied"; itemId: ItemId; quantity: number }
  | { type: "boatBuilt"; boat: BoatId }
  | { type: "boatRepaired"; hull: number }
  | { type: "boatHit"; amount: number; hull: number }
  | { type: "boatSunk"; boat: BoatId }
  | { type: "embarked"; boat: BoatId }
  | { type: "landed"; zone: number; newIsland: boolean }
  | { type: "dived"; wreck: number }
  /** Powrót na łódź. `dusk` oznacza, że na górę wygonił gracza zmrok. */
  | { type: "surfaced"; dusk: boolean }
  | { type: "tankOpened"; left: number }
  | { type: "airLow"; seconds: number }
  | { type: "damaged"; cause: DamageCause; amount: number }
  | { type: "attacked"; animal: AnimalId; amount: number }
  /** Zwierzę podeszło, ale obóz je zatrzymał. */
  | { type: "attackAvoided"; animal: AnimalId }
  | { type: "nightPassed"; sleptWell: boolean; sheltered: boolean; inside: boolean; atSea: boolean; health: number; hungerLost: number; thirstLost: number }
  | { type: "dayStarted"; day: number; weather: WeatherId; thirst: number }
  | { type: "nightFell" }
  | { type: "gameWon" }
  | { type: "gameLost"; cause: DamageCause };

export interface TurnResult {
  state: GameState;
  events: GameEvent[];
}

/**
 * Wykonuje akcję na kopii stanu. Akcja może zwrócić powód odmowy:
 * wtedy stan zostaje bez zmian i nic nie kosztuje.
 *
 * Pod wodą wolno tylko to, co ma znacznik `underwater`. Zmrok kończy nurkowanie.
 * Czynność, która zajmuje czas, jest możliwa tylko za dnia. Ciężkiej pracy nie da się zacząć o pustym żołądku ani bez wody.
 */
export function takeTurn(state: GameState, { minutes, effort = "light", underwater = false }: { minutes: number; effort?: Effort; underwater?: boolean }, action: (turn: TurnResult) => Rejection | void): TurnResult {
  const reject = (reason: Rejection): TurnResult => ({ state, events: [{ type: "actionRejected", reason }] });
  if (state.status !== "playing") return reject("gameOver");
  if (state.dive && !underwater) return reject("underwater");
  if (minutes > 0) {
    if (isNight(state)) return reject("night");
    if (effort === "hard" && state.hunger <= 0) return reject("tooHungry");
    if (effort === "hard" && state.thirst <= 0) return reject("tooThirsty");
  }
  const turn: TurnResult = { state: structuredClone(state), events: [] };
  passTime(turn, minutes, effort);
  burnLight(turn, minutes);
  const reason = action(turn);
  if (reason) return reject(reason);
  if (minutes > 0 && turn.state.status === "playing" && isNight(turn.state)) {
    comeUp(turn, true);
    turn.events.push({ type: "nightFell" });
  }
  return turn;
}

export const isNight = (state: GameState) => state.minute >= CLOCK.dusk;

/** Czy w ciemnym wnętrzu cokolwiek widać. */
export const hasLight = (state: GameState) => state.light > 0 || countItem(state, "flashlight") > 0;

/** Pochodnia pali się tylko we wnętrzach. Gdy zgaśnie, od razu zapala się następna z ekwipunku. */
export function burnLight(turn: TurnResult, minutes: number): void {
  const { state } = turn, before = state.light;
  if (state.site === null || countItem(state, "flashlight") > 0) return;
  state.light -= minutes;
  while (state.light <= 0 && removeItem(turn, "torch", 1)) {
    state.light += LIGHT.torch;
    turn.events.push({ type: "torchLit", left: countItem(state, "torch") });
  }
  state.light = Math.max(0, state.light);
  if (before > 0 && state.light === 0) turn.events.push({ type: "lightOut" });
  else if (before > LIGHT.low && state.light <= LIGHT.low && countItem(state, "torch") === 0) turn.events.push({ type: "lightLow", minutes: Math.ceil(state.light) });
}

/** Wraca na łódź, która czeka tam, gdzie gracz ją zostawił. */
export function comeUp({ state, events }: TurnResult, dusk = false): void {
  if (!state.dive) return;
  state.position = state.dive.from;
  state.dive = null;
  events.push({ type: "surfaced", dusk });
}

/** Czy na tej głębokości da się oddychać: przy powierzchni zawsze, a z rurką trochę niżej. */
export const canBreathe = (state: GameState) => state.dive !== null && state.dive.y >= -(countItem(state, "snorkel") > 0 ? DIVE.snorkel : DIVE.surface);
/** Ile sekund powietrza zostało razem ze wszystkimi butlami. */
export const airLeft = (state: GameState) => Math.max(0, state.dive?.breath ?? 0) + state.air + countItem(state, "airTank") * DIVE.tank;

/** Zużywa powietrze: najpierw wdech, potem butle. Gdy nie ma już nic, gracz zaczyna tonąć. */
export function breathe(turn: TurnResult, seconds: number): void {
  const { state } = turn, { dive } = state;
  if (!dive) return;
  if (canBreathe(state)) return void (dive.breath = Math.min(DIVE.lungs, Math.max(0, dive.breath) + seconds * DIVE.refill));
  const before = airLeft(state), lungs = Math.min(seconds, Math.max(0, dive.breath));
  dive.breath -= lungs;
  let left = seconds - lungs;
  while (left > 0) {
    if (state.air <= 0) {
      if (!removeItem(turn, "airTank", 1)) break;
      state.air = DIVE.tank;
      turn.events.push({ type: "tankOpened", left: countItem(state, "airTank") });
    }
    const used = Math.min(left, state.air);
    state.air -= used;
    left -= used;
  }
  const after = airLeft(state);
  if (before > DIVE.low && after <= DIVE.low && after > 0) turn.events.push({ type: "airLow", seconds: Math.ceil(after) });
  dive.breath -= left;
  const missed = Math.max(0, Math.floor(-dive.breath));
  if (missed === 0) return;
  dive.breath += missed;
  damage(turn, missed * DIVE.drowning, "drowning");
}

/** Czy gracz stoi blisko danego miejsca. */
export function isNear({ zone, site, sailing, position }: GameState, place: Place | null): boolean {
  return place !== null && site === null && sailing === null && position !== null && place.zone === zone && Math.hypot(place.x - position.x, place.z - position.z) <= CAMP_RANGE;
}

export function hasNearby(state: GameState, id: BuildingId): boolean {
  return state.buildings.some((building) => building.id === id && isNear(state, building));
}

/** Przesuwa zegar i zabiera tyle sytości, ile kosztuje ten czas. */
export function passTime(turn: TurnResult, minutes: number, effort: Effort = "light"): void {
  turn.state.minute += minutes;
  changeStat(turn, "hunger", (-PER_HOUR[effort].hunger * minutes) / 60);
  changeStat(turn, "thirst", (-PER_HOUR[effort].thirst * minutes) / 60);
}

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
export function changeStat({ state }: TurnResult, stat: "health" | "hunger" | "thirst", delta: number): number {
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
