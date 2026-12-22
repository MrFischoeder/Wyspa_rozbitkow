import { placeFor, type Spot } from "./actions";
import { MINUTES, SEA, VOYAGE } from "./data/balance";
import { boatTypes, type BoatId } from "./data/boats";
import { items, type ItemId } from "./data/items";
import { weathers } from "./data/weather";
import { isCoastal, zoneAt, zones } from "./data/zones";
import type { Boat, GameState, Yard } from "./state";
import { addItem, countItem, damage, isNear, removeItem, takeTurn, type TurnResult } from "./turn";

/** Najbliższa łódź, przy której stoi gracz, albo null. Z `home` szuka tylko takiej, która dopłynie do domu. */
export function boatNearby(state: GameState, home = false): { index: number; boat: Boat } | null {
  const { position } = state, near = state.boats.map((boat, index) => ({ index, boat })).filter(({ boat }) => isNear(state, boat) && (!home || boatTypes[boat.id].home));
  if (!position || near.length === 0) return null;
  const distance = ({ boat }: { boat: Boat }) => Math.hypot(boat.x - position.x, boat.z - position.z);
  return near.reduce((best, one) => (distance(one) < distance(best) ? one : best));
}

/** Łódź zaczęta na wyspie, na której jest gracz. */
export const yardHere = (state: GameState): Yard | undefined => state.yards.find((yard) => zoneAt(yard.place.zone).island === zoneAt(state.zone).island);

/** Zaczyna budowę przy brzegu. Na każdej wyspie można budować jedną łódź, więc rozbitek nigdzie nie utknie. */
export function startBoat(state: GameState, id: BoatId, spot?: Spot): TurnResult {
  return takeTurn(state, { minutes: MINUTES.supplyBoat }, (turn) => {
    if (yardHere(state)) return "yardBusy";
    if (state.sailing !== null) return "atSea";
    if (state.site !== null || !isCoastal(state.zone)) return "notOnBeach";
    if (boatTypes[id].tools.some((tool) => countItem(state, tool) === 0)) return "missingTools";
    turn.state.yards.push({ boat: id, place: placeFor(state, spot), stored: {} });
  });
}

/** Odkłada tyle materiału, ile jest w ekwipunku i ile jeszcze brakuje. Ostatni materiał kończy budowę. */
export function supplyBoat(state: GameState, itemId: ItemId): TurnResult {
  return takeTurn(state, { minutes: MINUTES.supplyBoat }, (turn) => {
    const yard = yardHere(turn.state);
    if (!yard) return "noYard";
    if (!isNear(state, yard.place)) return "farFromBoat";
    const { materials, hull } = boatTypes[yard.boat];
    const missing = (materials[itemId] ?? 0) - (yard.stored[itemId] ?? 0);
    if (missing <= 0) return "boatHasEnough";
    const quantity = Math.min(missing, countItem(state, itemId));
    if (quantity === 0) return "missingItem";
    removeItem(turn, itemId, quantity);
    yard.stored[itemId] = (yard.stored[itemId] ?? 0) + quantity;
    turn.events.push({ type: "boatSupplied", itemId, quantity });
    if (!(Object.keys(materials) as ItemId[]).every((id) => (yard.stored[id] ?? 0) >= materials[id]!)) return;
    turn.state.boats.push({ ...yard.place, id: yard.boat, hull, food: 0 });
    turn.state.yards = turn.state.yards.filter((one) => one !== yard);
    turn.state.stats.itemsCrafted++;
    turn.events.push({ type: "boatBuilt", boat: yard.boat });
  });
}

/** Rozbiera zaczętą łódź i oddaje materiały. */
export function dismantleBoat(state: GameState): TurnResult {
  return takeTurn(state, { minutes: MINUTES.supplyBoat }, (turn) => {
    const yard = yardHere(turn.state);
    if (!yard) return "noYard";
    if (!isNear(state, yard.place)) return "farFromBoat";
    for (const [id, quantity] of Object.entries(yard.stored) as [ItemId, number][]) if (!addItem(turn, id, quantity)) return "inventoryFull";
    turn.state.yards = turn.state.yards.filter((one) => one !== yard);
  });
}

/** Naprawia kadłub jednym drewnem. */
export function repairBoat(state: GameState): TurnResult {
  return takeTurn(state, { minutes: MINUTES.repair }, (turn) => {
    const near = boatNearby(state);
    if (!near) return "farFromBoat";
    const boat = turn.state.boats[near.index]!, { hull } = boatTypes[boat.id];
    if (boat.hull >= hull) return "boatHasEnough";
    if (!removeItem(turn, "wood", 1)) return "missingItem";
    boat.hull = Math.min(hull, boat.hull + SEA.repairPerWood);
    turn.events.push({ type: "boatRepaired", hull: boat.hull });
  });
}

/** Ile sytości trzeba odłożyć na powrót do domu. */
export const provisionsNeeded = (state: GameState) => (countItem(state, "compass") > 0 ? VOYAGE.foodWithCompass : VOYAGE.food);

/** Pakuje jedną sztukę trwałego jedzenia na łódź, która dopłynie do domu. */
export function packFood(state: GameState, itemId: ItemId): TurnResult {
  return takeTurn(state, { minutes: MINUTES.packFood }, (turn) => {
    const { restores, spoils } = items[itemId], near = boatNearby(state, true) ?? boatNearby(state);
    if (!restores?.hunger) return "notFood";
    if (spoils) return "foodWouldSpoil";
    if (!near) return "farFromBoat";
    if (!boatTypes[near.boat.id].home) return "notOceanGoing";
    if (near.boat.food >= provisionsNeeded(state)) return "boatHasEnough";
    if (!removeItem(turn, itemId, 1)) return "missingItem";
    turn.state.boats[near.index]!.food = Math.min(VOYAGE.food, near.boat.food + restores.hunger);
    turn.events.push({ type: "boatSupplied", itemId, quantity: 1 });
  });
}

/** Powrót do domu przez ocean, czyli wygrana. Kadłub musi być choć w połowie sprawny. */
export function sailHome(state: GameState): TurnResult {
  return takeTurn(state, { minutes: 0 }, (turn) => {
    const near = boatNearby(state, true) ?? boatNearby(state);
    if (!near) return "farFromBoat";
    const { home, hull } = boatTypes[near.boat.id];
    if (!home) return "notOceanGoing";
    if (near.boat.food < provisionsNeeded(state)) return "needsProvisions";
    if (near.boat.hull < hull / 2) return "boatDamaged";
    turn.state.status = "won";
    turn.events.push({ type: "gameWon" });
  });
}

/** Wypłynięcie. `at` to miejsce na mapie morza. */
export function embark(state: GameState, at: { x: number; z: number }): TurnResult {
  return takeTurn(state, { minutes: MINUTES.embark }, (turn) => {
    const near = boatNearby(state);
    if (!near) return state.sailing !== null ? "atSea" : "farFromBoat";
    turn.state.sailing = near.index;
    turn.state.position = { x: at.x, z: at.z };
    turn.events.push({ type: "embarked", boat: near.boat.id });
  });
}

/** Przybicie do brzegu. Łódź zostaje tam, gdzie wylądowała. */
export function land(state: GameState, zone: number, spot: Spot): TurnResult {
  return takeTurn(state, { minutes: MINUTES.land }, (turn) => {
    if (state.sailing === null) return "notAtSea";
    if (!zones[zone] || !isCoastal(zone)) return "notOnBeach";
    const next = turn.state, { island } = zoneAt(zone);
    Object.assign(next.boats[state.sailing]!, { ...spot, zone });
    arrive(next, zone);
    next.stats.distanceTraveled++;
    turn.events.push({ type: "landed", zone, newIsland: !zones.some((other, id) => other.island === island && state.discovered[id]) });
  });
}

function arrive(next: GameState, zone: number): void {
  next.sailing = null;
  next.zone = zone;
  next.discovered[zone] = true;
}

/** Uszkadza kadłub. Gdy łódź zatonie, morze wyrzuca gracza na heks `shore`. */
function wear(turn: TurnResult, amount: number, shore: number): void {
  const next = turn.state, index = next.sailing!, boat = next.boats[index]!;
  boat.hull = Math.max(0, boat.hull - amount);
  if (boat.hull > 0) return;
  next.boats.splice(index, 1);
  arrive(next, shore);
  // Miejsce na brzegu wskaże dopiero świat.
  next.position = null;
  turn.events.push({ type: "boatSunk", boat: boat.id });
  damage(turn, SEA.wreckDamage, "sea");
}

/** Czas mijający podczas żeglugi. */
export function sail(state: GameState, minutes: number, shore: number): TurnResult {
  return takeTurn(state, { minutes, effort: "walk" }, (turn) => {
    if (state.sailing === null) return "notAtSea";
    if (weathers[state.weather].moveDamage > 0) wear(turn, SEA.stormPerMinute * minutes, shore);
  });
}

/** Uderzenie w skałę z podaną prędkością. */
export function hitRock(state: GameState, speed: number, shore: number): TurnResult {
  return takeTurn(state, { minutes: 0 }, (turn) => {
    if (state.sailing === null) return "notAtSea";
    const amount = Math.round(SEA.minHit + (SEA.maxHit - SEA.minHit) * Math.min(1, Math.max(0, speed) / SEA.hitSpeed));
    turn.events.push({ type: "boatHit", amount, hull: Math.max(0, state.boats[state.sailing]!.hull - amount) });
    wear(turn, amount, shore);
  });
}
