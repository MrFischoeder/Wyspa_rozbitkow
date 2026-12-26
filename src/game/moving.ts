import type { BuildingId } from "./data/recipes";
import { recipes } from "./data/recipes";
import { isTribal } from "./data/tribe";
import type { ItemId } from "./data/items";
import { isHot, holdsCrowbar, holdsHammer, stow, useTool } from "./effects";
import type { Building, GameState, Place } from "./state";
import { takeTurn, type TurnResult } from "./turn";

// Przenoszenie postawionych rzeczy: składa się je, wybiera cieniem nowe miejsce i rozstawia.
// Dopóki rzecz nie stanie na nowo, w stanie gry jest na dawnym miejscu, więc zapis nigdy jej nie gubi.

/** Tego nie da się złożyć: dziury w ziemi, murowane piece, wieże i pomost. */
const rooted: ReadonlySet<BuildingId> = new Set(["pier", "waterHole", "dugWell", "well", "pit", "bed", "kiln", "oven", "kitchen", "forge", "refinery", "tower", "watchtower"]);
export const canFold = (id: BuildingId) => !rooted.has(id);
/** Wszystko składa się i rozbiera tylko z młotkiem w ręce. Bez niego nie ma nawet przycisku. */
export const canFoldNow = (state: Pick<GameState, "hand">, id: BuildingId) => canFold(id) && holdsHammer(state);
/** Złożenie i rozstawienie to razem mniej pracy niż budowa od nowa. */
export const foldWork = (id: BuildingId) => Math.max(8, Math.round(recipes[id].work / 3));

const one = (state: GameState, index: number): Building | undefined => state.buildings[index];
const refusal = (state: GameState, index: number) => {
  const thing = one(state, index);
  if (!thing || !canFold(thing.id)) return "notHere" as const;
  return state.sailing !== null ? "atSea" as const : state.site !== null ? "insideSite" as const : isHot(thing) ? "stillBurning" as const : null;
};
/** Składa rzecz. Samo miejsce zmienia dopiero `setUp`. */
export function foldUp(state: GameState, index: number): TurnResult {
  const thing = one(state, index);
  return takeTurn(state, { work: thing ? foldWork(thing.id) : 0, effort: "light" }, (turn) => refusal(state, index) ?? (canFoldNow(state, thing!.id) ? null : "missingTools" as const) ?? void turn.events.push({ type: "buildingFolded", buildingId: thing!.id }));
}
/** Tego nie rozbiera łom: dziury w ziemi zostają, a maszt trzymają trzy stalowe segmenty. */
const whole: ReadonlySet<BuildingId> = new Set(["waterHole", "dugWell", "pit", "tower"]);
export const canBreak = (state: Pick<GameState, "hand">, id: BuildingId) => !whole.has(id) && holdsCrowbar(state);
/** Rozbiera budowlę na części. Wraca połowa materiałów, a gdy nie ma na nie miejsca, przepada. */
export function breakDown(state: GameState, index: number): TurnResult {
  const thing = one(state, index);
  return takeTurn(state, { work: thing ? foldWork(thing.id) : 0 }, (turn) => {
    if (!thing) return "notHere";
    if (state.sailing !== null) return "atSea";
    if (state.site !== null) return "insideSite";
    if (isHot(thing)) return "stillBurning";
    if (!canBreak(state, thing.id)) return "missingTools";
    if (thing.hides?.count || thing.trap?.prey || thing.pot?.dish || thing.pot?.inside.length) return "storeNotEmpty";
    turn.state.buildings.splice(index, 1);
    const returned = (Object.entries(recipes[thing.id].requirements) as [ItemId, number][]).map(([id, count]) => ({ id, quantity: stow(turn, id, Math.floor(count / 2)) })).filter(({ quantity }) => quantity > 0);
    // Garnek wraca cały, a nie w połowie.
    if (thing.pot && stow(turn, "pot", 1)) returned.push({ id: "pot", quantity: 1 });
    useTool(turn, "crowbar", 3);
    turn.events.push({ type: "buildingTaken", buildingId: thing.id, returned });
  });
}
/** Rozstawia złożoną rzecz w nowym miejscu razem z tym, co w niej było: wodą, skórami albo przynętą. */
export function setUp(state: GameState, index: number, spot: Omit<Place, "zone">): TurnResult {
  const thing = one(state, index);
  return takeTurn(state, { work: thing ? foldWork(thing.id) : 0, effort: "light" }, (turn) => {
    const no = refusal(state, index);
    if (no) return no;
    if (isTribal(state.zone)) return "tribalLand";
    const { x, z, turn: facing } = spot;
    Object.assign(turn.state.buildings[index]!, { x, z, turn: facing, zone: state.zone });
    turn.events.push({ type: "buildingMoved", buildingId: thing!.id });
  });
}
