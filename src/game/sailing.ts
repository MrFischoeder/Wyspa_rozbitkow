import { placeFor, type Spot } from "./actions";
import { CANOE, WORK, SEA, VOYAGE } from "./data/balance";
import { craftWear } from "./crafting";
import { items, type ItemId } from "./data/items";
import { weathers } from "./data/weather";
import { isCoastal, zoneAt, zones } from "./data/zones";
import { needsList } from "./parts";
import { isCanoe, hasEngine, affordable, builtPlan, builtTraits, cargoSlots, floorId, movedPlace, oceanGoing, precious, rarest, raftCost, raftPieces, raftProblem, seaworthy, tidyRaft, traitsOf, type RaftPiece } from "./raftPlan";
import type { GameState, Raft, RaftPlan } from "./state";
import { countItem, countOwned, damage, isNear, slotsUsed, spend, stow, takeTurn, useTool, type TurnResult } from "./turn";
import { chance } from "./effects";
import { canDesign } from "./house";

/** Najwyżej tyle części powstaje za jednym razem. */
const AT_ONCE = 4;

/** Najbliższa tratwa, przy której stoi gracz, albo null. Z `home` szuka tylko takiej, która dopłynie do domu. */
export function boatNearby(state: GameState, home = false): { index: number; boat: Raft } | null {
  const { position } = state, near = state.boats.map((boat, index) => ({ index, boat })).filter(({ boat }) => isNear(state, boat) && (!home || oceanGoing(boat)));
  if (!position || near.length === 0) return null;
  const distance = ({ boat }: { boat: Raft }) => Math.hypot(boat.x - position.x, boat.z - position.z);
  return near.reduce((best, one) => (distance(one) < distance(best) ? one : best));
}

/** Wytycza tratwę albo dłubankę na brzegu. Materiały są potrzebne dopiero przy budowaniu. */
export function placeRaft(state: GameState, plan: RaftPlan, spot?: Spot): TurnResult {
  return takeTurn(state, { work: WORK.stakeOut }, (turn) => {
    if (state.sailing !== null) return "atSea";
    if (state.site !== null || !isCoastal(state.zone)) return "notOnBeach";
    if (raftProblem(plan)) return "badPlan";
    if (countItem(state, "axe") === 0) return "missingTools";
    turn.state.boats.push({ ...placeFor(state, spot), plan: tidyRaft(plan), built: [], hull: 0, food: 0, cargo: [] });
    turn.events.push({ type: "raftPlanned" });
  });
}

export const missingRaftPieces = (raft: Raft): RaftPiece[] => raftPieces(raft.plan).filter(({ id }) => !raft.built.includes(id));
/** Części, które gracz może teraz zbudować za jednym razem. */
export const nextRaftPieces = (state: GameState, raft: Raft): RaftPiece[] => affordable(raft.plan, raft.built, (id) => countOwned(state, id), AT_ONCE);

/** Buduje kilka następnych części tratwy obok gracza. */
export function buildRaft(state: GameState): TurnResult {
  const near = boatNearby(state), pieces = near ? nextRaftPieces(state, near.boat) : [], { needs, work } = raftCost(pieces);
  return takeTurn(state, { work }, (turn) => {
    if (!near) return "farFromBoat";
    if (pieces.length === 0) return missingRaftPieces(near.boat).length ? "missingMaterials" : "alreadyBuilt";
    for (const [id, count] of needsList(needs)) if (!spend(turn, id, count)) return "missingMaterials";
    const tool = isCanoe(near.boat) ? "axe" : "hammer";
    if (!useTool(turn, tool, craftWear(tool, pieces.length))) return tool === "axe" ? "needsAxe" : "needsHammer";
    const raft = turn.state.boats[near.index]!, before = builtTraits(raft).hull;
    raft.built.push(...pieces.map(({ id }) => id));
    raft.hull += builtTraits(raft).hull - before;
    const left = missingRaftPieces(raft).length;
    if (left === 0) turn.state.stats.itemsCrafted++;
    turn.events.push({ type: "raftPiecesBuilt", count: pieces.length, left, floats: seaworthy(raft) && !seaworthy(near.boat), ...(isCanoe(raft) && { canoe: true }) });
  });
}

/** Oddaje połowę zwykłych materiałów i wszystkie rzadkie. Rzadkie nie mogą przepaść, więc wtedy zwraca false. */
export function salvage(turn: TurnResult, pieces: readonly RaftPiece[]): boolean {
  if (pieces.length === 0) return true;
  const returned: { id: ItemId; quantity: number }[] = [], order = needsList(raftCost(pieces).needs).sort(([a], [b]) => rarest.indexOf(a) - rarest.indexOf(b));
  for (const [id, count] of order) {
    const rare = precious.includes(id), quantity = rare ? count : Math.floor(count / 2);
    const kept = stow(turn, id, quantity);
    if (kept > 0) returned.push({ id, quantity: kept });
    if (rare && kept < quantity) return false;
  }
  turn.events.push({ type: "raftPiecesTaken", count: pieces.length, returned });
  return true;
}

/** Zmienia plan tratwy obok gracza albo tej o numerze `index`, gdy gracz stoi przy stole projektowym. Części, które zostają na swoim miejscu, nie wymagają pracy. */
export function changeRaft(state: GameState, plan: RaftPlan, index?: number): TurnResult {
  return takeTurn(state, { work: WORK.stakeOut }, (turn) => {
    const chosen = index === undefined ? undefined : state.boats[index], near = chosen && index !== state.sailing && canDesign(state, chosen) ? { index: index!, boat: chosen } : boatNearby(state);
    if (!near) return "farFromBoat";
    if (raftProblem(plan) || isCanoe(near.boat) || plan.canoe) return "badPlan";
    const raft = turn.state.boats[near.index]!, next = tidyRaft(plan), floors = new Set(raftPieces(next).map(({ id }) => id).filter((id) => raft.built.includes(id))), kept = new Set(raftPieces(next).filter(({ id, cell }) => floors.has(id) && floors.has(floorId(next, cell))).map(({ id }) => id)), strength = traitsOf(builtPlan(raft)).hull;
    const taken = raftPieces(raft.plan).filter(({ id }) => raft.built.includes(id) && !kept.has(id));
    Object.assign(raft, movedPlace(raft.plan, next, raft));
    raft.plan = next;
    raft.built = raft.built.filter((id) => kept.has(id));
    if (slotsUsed(raft.cargo) > cargoSlots(raft)) return "storeNotEmpty";
    if (!salvage(turn, taken)) return "inventoryFull";
    // Uszkodzony kadłub po zmniejszeniu tratwy dalej jest tak samo uszkodzony.
    if (strength > 0) raft.hull = (raft.hull / strength) * builtTraits(raft).hull;
    turn.events.push({ type: "raftPlanned" });
  });
}

/** Rozbiera całą tratwę. Zapakowany zapas wraca jako kokosy. */
export function dismantleRaft(state: GameState): TurnResult {
  return takeTurn(state, { work: WORK.demolish }, (turn) => {
    const near = boatNearby(state);
    if (!near) return "farFromBoat";
    if (near.boat.cargo.length > 0 || near.boat.packs) return "storeNotEmpty";
    if (near.boat.tow) return "stillTowing";
    turn.state.boats.splice(near.index, 1);
    if (!salvage(turn, raftPieces(near.boat.plan).filter(({ id }) => near.boat.built.includes(id)))) return "inventoryFull";
    const cans = Math.floor((near.boat.fuel ?? 0) / SEA.can);
    if (stow(turn, "fuel", cans) < cans) return "inventoryFull";
    const coconuts = Math.floor(near.boat.food / items.coconut.restores!.hunger!);
    if (stow(turn, "coconut", coconuts) < coconuts) return "inventoryFull";
  });
}

/** Naprawia kadłub jedną kłodą. */
export function repairBoat(state: GameState): TurnResult {
  return takeTurn(state, { work: WORK.repair }, (turn) => {
    const near = boatNearby(state);
    if (!near) return "farFromBoat";
    const boat = turn.state.boats[near.index]!, { hull } = builtTraits(boat);
    if (boat.hull >= hull) return "boatHasEnough";
    if (!spend(turn, "wood", 1)) return "missingItem";
    boat.hull = Math.min(hull, boat.hull + SEA.repairPerWood);
    turn.events.push({ type: "boatRepaired", hull: boat.hull });
  });
}

/** Ile sytości trzeba odłożyć na powrót do domu. */
export const provisionsNeeded = (state: GameState) => (countItem(state, "compass") > 0 ? VOYAGE.foodWithCompass : VOYAGE.food);

/** Pakuje jedną sztukę trwałego jedzenia na łódź, która dopłynie do domu. */
export function packFood(state: GameState, itemId: ItemId): TurnResult {
  return takeTurn(state, { work: WORK.packFood }, (turn) => {
    const { restores, spoils, poisons } = items[itemId], near = boatNearby(state, true) ?? boatNearby(state);
    if (!restores?.hunger || poisons) return "notFood";
    if (spoils) return "foodWouldSpoil";
    if (!near) return "farFromBoat";
    if (!oceanGoing(near.boat)) return "notOceanGoing";
    if (near.boat.food >= provisionsNeeded(state)) return "boatHasEnough";
    if (!spend(turn, itemId, 1)) return "missingItem";
    turn.state.boats[near.index]!.food = Math.min(VOYAGE.food, near.boat.food + restores.hunger);
    turn.events.push({ type: "boatSupplied", itemId, quantity: 1 });
  });
}

/** Powrót do domu przez ocean, czyli wygrana. Kadłub musi być choć w połowie sprawny. */
export function sailHome(state: GameState): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const near = boatNearby(state, true) ?? boatNearby(state);
    if (!near) return "farFromBoat";
    if (!oceanGoing(near.boat)) return "notOceanGoing";
    if (near.boat.food < provisionsNeeded(state)) return "needsProvisions";
    if (near.boat.hull < builtTraits(near.boat).hull / 2) return "boatDamaged";
    turn.state.status = "won";
    turn.events.push({ type: "gameWon", by: "raft" });
  });
}

/** Wypłynięcie z brzegu albo wejście z wody na tratwę na kotwicy. `at` to miejsce na mapie morza. */
export function embark(state: GameState, at: { x: number; z: number }): TurnResult {
  return takeTurn(state, { work: WORK.embark, underwater: state.swimming && !state.dive }, (turn) => {
    const near = boatNearby(state);
    if (state.carrying) return "handsFull";
    if (!near) return state.sailing !== null ? "atSea" : "farFromBoat";
    if (!seaworthy(near.boat)) return "raftUnfinished";
    turn.state.sailing = near.index;
    turn.state.swimming = false;
    burnFuel(turn, 0);
    turn.state.position = { x: at.x, z: at.z };
    turn.events.push({ type: "embarked" });
    if (isCanoe(near.boat) && state.weather === "storm") turn.events.push({ type: "canoeWobbles" });
  });
}

/** Przybicie do brzegu. Łódź zostaje tam, gdzie wylądowała. */
export function land(state: GameState, zone: number, spot: Spot): TurnResult {
  return takeTurn(state, { work: WORK.land }, (turn) => {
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
  if (boat.tow) next.adrift = (next.adrift ?? 0) + boat.tow;
  arrive(next, shore);
  // Miejsce na brzegu wskaże dopiero świat.
  next.position = null;
  turn.events.push({ type: "boatSunk" });
  damage(turn, SEA.wreckDamage, "sea");
}

/** Fala wywraca dłubankę: gracz ląduje w wodzie, a łódka kołysze się obok i da się na nią wrócić. */
function capsize(turn: TurnResult, minutes: number): void {
  const next = turn.state, boat = next.sailing === null ? undefined : next.boats[next.sailing];
  if (!boat || !isCanoe(boat) || !next.position || !chance(turn, (1 - (1 - CANOE.tips / 100) ** minutes) * 100)) return;
  const { x, z } = next.position;
  Object.assign(boat, { x, z });
  next.sailing = null;
  next.swimming = true;
  next.position = { x: x + Math.cos(boat.turn) * CANOE.spill, z: z - Math.sin(boat.turn) * CANOE.spill };
  turn.events.push({ type: "capsized" });
}

/** Silnik zużywa paliwo. Pusty bak gracz napełnia od razu, jeśli ma kanister przy sobie albo w skrzyni na pokładzie. */
function burnFuel(turn: TurnResult, minutes: number): void {
  const raft = turn.state.boats[turn.state.sailing!];
  if (!raft || !hasEngine(raft)) return;
  const before = raft.fuel ?? 0;
  raft.fuel = Math.max(0, before - minutes);
  if (raft.fuel > 0) return;
  if (spend(turn, "fuel", 1)) {
    raft.fuel = SEA.can;
    // Pusty kanister zostaje na następne paliwo albo wodę.
    stow(turn, "canister", 1);
    turn.events.push({ type: "refueled", left: countOwned(turn.state, "fuel") });
  } else if (before > 0 || minutes === 0) turn.events.push({ type: "fuelOut" });
}

/** Czas mijający podczas żeglugi. */
export function sail(state: GameState, minutes: number, shore: number): TurnResult {
  return takeTurn(state, { minutes, effort: "walk" }, (turn) => {
    if (state.sailing === null) return "notAtSea";
    burnFuel(turn, minutes);
    if (weathers[state.weather].moveDamage > 0) wear(turn, SEA.stormPerMinute * minutes, shore);
    if (state.weather === "storm") capsize(turn, minutes);
  });
}

/** Uderzenie w skałę z podaną prędkością. */
export function hitRock(state: GameState, speed: number, shore: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    if (state.sailing === null) return "notAtSea";
    const amount = Math.round(SEA.minHit + (SEA.maxHit - SEA.minHit) * Math.min(1, Math.max(0, speed) / SEA.hitSpeed));
    turn.events.push({ type: "boatHit", amount, hull: Math.max(0, state.boats[state.sailing]!.hull - amount) });
    wear(turn, amount, shore);
  });
}
