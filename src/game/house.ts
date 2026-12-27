import { isTribal } from "./data/tribe";
import type { ItemId } from "./data/items";
import { DESIGN, WORK } from "./data/balance";
import { atStation } from "./effects";
import { cellCenter, cellUnder, costOf, edgeKind, isWeaker, LEVELS, madeOf, materialOf, piecesOf, pieceType, planProblem, ROOM, tidy, toPlan, type Level, type Piece } from "./plan";
import { join, refreshJoints, touches } from "./joining";
import { craftWear } from "./crafting";
import { needsList, total } from "./parts";
import type { GameState, House, HousePlan, Place } from "./state";
import { countOwned, spend, stow, takeTurn, useTool, type TurnResult } from "./turn";

// Budowanie domu: wytyczenie, kolejne części, przebudowa i rozbiórka.

/** Z tylu metrów od planu można budować. */
export const BUILD_REACH = 5;
/** Najwyżej tyle części powstaje za jednym razem. */
const AT_ONCE = 4;

/** Czy gracz stoi przy stole projektowym, z którego może zmienić plan tego domu albo tej tratwy. */
export const canDesign = (state: GameState, at: { x: number; z: number }): boolean => atStation(state, "drafting") && state.position !== null && Math.hypot(at.x - state.position.x, at.z - state.position.z) <= DESIGN.reach;

/** Odległość gracza od najbliższego pola domu. Zero oznacza, że stoi w środku. */
export function distanceToHouse({ site, sailing, position }: GameState, house: House): number {
  if (site !== null || sailing !== null || !position) return Infinity;
  const p = toPlan(house.place, position);
  return Math.min(...house.plan.rooms[0].map((cell) => { const o = cellCenter(cell); return Math.hypot(Math.max(0, Math.abs(p.x - o.x) - ROOM / 2), Math.max(0, Math.abs(p.z - o.z) - ROOM / 2)); }));
}
/** Numer domu, przy którym stoi gracz, albo -1. */
export function houseNearby(state: GameState): number {
  const near = state.houses.map((house, index) => ({ index, distance: distanceToHouse(state, house) })).filter(({ distance }) => distance <= BUILD_REACH);
  return near.sort((a, b) => a.distance - b.distance)[0]?.index ?? -1;
}

/** Czego brakuje według planu, a potem to, co jest ze słabszego materiału i czeka na wymianę. */
export function missingPieces(house: House): Piece[] {
  const pieces = piecesOf(house.plan);
  return [...pieces.filter(({ id }) => !house.built.includes(id)), ...pieces.filter((piece) => house.built.includes(piece.id) && isWeaker(house, piece))];
}
export const houseCost = (house: House, pieces: readonly Piece[]) => costOf(pieces, materialOf(house.plan));
/** Części, które gracz może teraz zbudować za jednym razem. */
export function nextPieces(state: GameState, house: House): Piece[] {
  const left = new Map<ItemId, number>(), chosen: Piece[] = [];
  for (const piece of missingPieces(house).slice(0, AT_ONCE)) {
    const needs = Object.entries(pieceType(piece.kind, materialOf(house.plan)).needs) as [ItemId, number][], have = (id: ItemId) => left.get(id) ?? countOwned(state, id);
    if (needs.some(([id, count]) => have(id) < count)) break;
    for (const [id, count] of needs) left.set(id, have(id) - count);
    chosen.push(piece);
  }
  return chosen;
}

/** Wytycza dom. Materiały są potrzebne dopiero przy budowaniu. */
export function placeHouse(state: GameState, plan: HousePlan, place: Omit<Place, "zone">): TurnResult {
  return takeTurn(state, { work: WORK.stakeOut }, (turn) => {
    if (state.sailing !== null) return "atSea";
    if (state.site !== null) return "insideSite";
    if (isTribal(state.zone)) return "tribalLand";
    if (planProblem(plan)) return "badPlan";
    turn.state.houses.push({ place: { zone: state.zone, x: place.x, z: place.z, turn: place.turn }, plan: tidy(plan), built: [] });
    join(turn.state.houses, turn.state.houses.length - 1);
    turn.events.push({ type: "housePlanned" });
  });
}

/** Buduje kilka następnych części, na ile wystarczy materiałów. */
export function buildHouse(state: GameState, index: number): TurnResult {
  const house = state.houses[index], pieces = house ? nextPieces(state, house) : [];
  return takeTurn(state, { work: house ? houseCost(house, pieces).work : 0 }, (turn) => {
    if (!house || distanceToHouse(state, house) > BUILD_REACH) return "farFromHouse";
    if (pieces.length === 0) return missingPieces(house).length ? "missingMaterials" : "alreadyBuilt";
    for (const [id, count] of Object.entries(houseCost(house, pieces).needs) as [ItemId, number][]) if (!spend(turn, id, count)) return "missingMaterials";
    if (!useTool(turn, "hammer", craftWear("hammer", pieces.length))) return "needsHammer";
    const next = turn.state.houses[index]!;
    // Wymieniona część oddaje połowę swoich materiałów.
    salvage(turn, house, pieces.filter(({ id }) => house.built.includes(id)));
    const material = materialOf(next.plan), made = { ...next.made };
    for (const { id, kind } of pieces) {
      if (!next.built.includes(id)) next.built.push(id);
      delete made[id];
      if (material !== "wood" && pieceType(kind, material) !== pieceType(kind)) made[id] = material;
    }
    remember(next, made);
    takeWalls(turn, next, pieces);
    turn.events.push({ type: "housePiecesBuilt", count: pieces.length, left: missingPieces(next).length });
  });
}

/** Nowa ściana albo drzwi na styku domów zastępują ścianę sąsiada, bo wspólna ściana jest jedna. */
function takeWalls(turn: TurnResult, house: House, pieces: readonly Piece[]): void {
  const mine = pieces.filter(({ edge }) => edge);
  if (!house.plan.joints || mine.length === 0) return;
  for (const { level, edge, other } of touches(turn.state.houses, house)) {
    const kind = edgeKind(other.house.plan, level, other.edge);
    if (kind === null || kind === "open" || !mine.some((one) => one.level === level && one.edge === edge)) continue;
    const next = other.house, id = `${kind}${level}:${other.edge}`, gone = piecesOf(next.plan).filter((piece) => piece.id === id && next.built.includes(id));
    salvage(turn, next, gone);
    next.plan = tidy({ ...next.plan, edges: next.plan.edges.map((kinds, i) => (i === level ? { ...kinds, [other.edge]: "open" as const } : kinds)) as HousePlan["edges"] });
    keepPlanned(next);
  }
}
/** Zostawia w spisie gotowych tylko te części, które są w planie. */
function keepPlanned(house: House): void {
  const kept = new Set(piecesOf(house.plan).map(({ id }) => id));
  house.built = house.built.filter((id) => kept.has(id));
  remember(house, Object.fromEntries(Object.entries(house.made ?? {}).filter(([id]) => kept.has(id))));
}

/** Pojemnik z piętra, którego podłoga znikła, ląduje na dole. */
function settleStores({ state }: TurnResult, before: House, built: readonly string[]): void {
  for (const store of state.stores) {
    const cell = cellUnder(before.place, store);
    if (!store.level || !before.plan.rooms[store.level].includes(cell)) continue;
    // Spada na najbliższą podłogę niżej.
    const lower = LEVELS.filter((level) => level > 0 && level <= store.level! && built.includes(`floor${level}:${cell}`)).at(-1);
    if (lower) store.level = lower;
    else delete store.level;
  }
}

/** Zapisuje, z czego są części. Dom z samych desek nie ma tego spisu. */
function remember(house: House, made: NonNullable<House["made"]>): void {
  if (Object.keys(made).length) house.made = made;
  else delete house.made;
}

/** Połowa materiałów z rozebranych części wraca do gracza albo do skrzyni obok. Gdy nie ma na nie miejsca, przepada. */
function salvage(turn: TurnResult, house: House, pieces: readonly Piece[]): void {
  const returned = needsList(total(pieces.map(({ id, kind }) => pieceType(kind, madeOf(house, id)))).needs).map(([id, count]) => ({ id, quantity: stow(turn, id, Math.floor(count / 2)) })).filter(({ quantity }) => quantity > 0);
  if (pieces.length) turn.events.push({ type: "housePiecesTaken", count: pieces.length, returned });
}

/** Zmienia plan stojącego domu. Części, które zostają na swoim miejscu, nie wymagają pracy. */
export function changePlan(state: GameState, index: number, plan: HousePlan): TurnResult {
  return takeTurn(state, { work: WORK.stakeOut }, (turn) => {
    const house = turn.state.houses[index];
    if (!house || (distanceToHouse(state, house) > BUILD_REACH && !canDesign(state, house.place))) return "farFromHouse";
    if (planProblem(plan)) return "badPlan";
    const before = piecesOf(house.plan);
    house.plan = tidy(plan);
    join(turn.state.houses, index);
    const kept = new Set(piecesOf(house.plan).map(({ id }) => id));
    salvage(turn, house, before.filter(({ id }) => house.built.includes(id) && !kept.has(id)));
    for (const one of turn.state.houses) keepPlanned(one);
    settleStores(turn, state.houses[index]!, house.built);
    turn.events.push({ type: "housePlanned" });
  });
}

export function demolishHouse(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: WORK.demolish }, (turn) => {
    const house = state.houses[index];
    if (!house || distanceToHouse(state, house) > BUILD_REACH) return "farFromHouse";
    salvage(turn, house, piecesOf(house.plan).filter(({ id }) => house.built.includes(id)));
    turn.state.houses.splice(index, 1);
    refreshJoints(turn.state.houses);
    for (const one of turn.state.houses) keepPlanned(one);
    settleStores(turn, house, []);
  });
}

/** Na co można wymienić kawałek ściany. */
export type Opening = "wall" | "door" | "window";
/** Wymienia jedną gotową ścianę, okno albo drzwi na coś innego, bez otwierania planu. */
export function refit(state: GameState, index: number, level: Level, edge: string, kind: Opening): TurnResult {
  const house = state.houses[index], type = pieceType(kind, house && materialOf(house.plan));
  return takeTurn(state, { work: type.work }, (turn) => {
    const now = house && edgeKind(house.plan, level, edge);
    if (!house || distanceToHouse(state, house) > BUILD_REACH) return "farFromHouse";
    if (!now || now === kind || !house.built.includes(`${now}${level}:${edge}`)) return "badPlan";
    const plan = tidy({ ...house.plan, edges: house.plan.edges.map((kinds, i) => (i === level ? { ...kinds, [edge]: kind } : kinds)) as HousePlan["edges"] });
    // Bez jedynych drzwi nie da się wejść, a drabina musi mieć o co stać.
    if (edgeKind(plan, level, edge) !== kind || planProblem(plan) || JSON.stringify(plan.stairs) !== JSON.stringify(house.plan.stairs)) return "badPlan";
    for (const [id, count] of needsList(type.needs)) if (!spend(turn, id, count)) return "missingMaterials";
    if (!useTool(turn, "hammer", craftWear("hammer", 1))) return "needsHammer";
    const next = turn.state.houses[index]!, material = materialOf(plan), id = `${kind}${level}:${edge}`;
    salvage(turn, house, piecesOf(house.plan).filter((piece) => piece.id === `${now}${level}:${edge}`));
    next.plan = plan;
    next.built.push(id);
    if (material !== "wood") next.made = { ...next.made, [id]: material };
    keepPlanned(next);
    takeWalls(turn, next, piecesOf(plan).filter((piece) => piece.id === id));
    turn.events.push({ type: "housePiecesBuilt", count: 1, left: missingPieces(next).length });
  });
}
