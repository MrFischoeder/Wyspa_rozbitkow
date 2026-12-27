import { MEND, RAID, toughness } from "./data/raid";
import { wound, type Beast } from "./fight";
import { needsList } from "./parts";
import { loseRunaway, closeRaid, fallen, giveBackLoot, grab, add, isRaider } from "./raid";
import { chance, countOwned, isNear, randomInt, spend, stow, takeTurn, type TurnResult } from "./turn";
import type { GameState } from "./state";

// Skutki walki o bazę, którą widzi gracz: kradzieże, uderzenia w palisadę, pale, wieża i naprawy.

const ashore = (state: GameState) => state.raid?.phase === "ashore";
/** Gracz jest na miejscu, więc o wyniku zdecyduje walka. */
export const joinRaid = (state: GameState): TurnResult => takeTurn(state, {}, (turn) => { if (!ashore(state)) return "notHere"; turn.state.raid!.seen = true; });
/** Napastnik dobrał się do pojemnika. */
export function pillage(state: GameState, index: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const box = turn.state.stores[index], one = ashore(state) && box ? grab(turn, box) : null;
    if (!one) return "notHere";
    add(turn.state.raid!.loot, one);
    turn.events.push({ type: "raidLoot", itemId: one.id, quantity: one.quantity });
  });
}
/** Napastnik dociągnął uciekiniera do łodzi. */
export const catchRunaway = (state: GameState): TurnResult => takeTurn(state, {}, (turn) => { if (!ashore(state) || state.raid!.runaway === undefined || state.raid!.caught) return "notHere"; loseRunaway(turn); });
/** Uderzenie w palisadę albo bramę. */
export function batter(state: GameState, index: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const one = turn.state.buildings[index], hits = one && toughness[one.id as "palisade"]?.hits;
    if (!one || !hits) return "notHere";
    one.hurt = (one.hurt ?? 0) + 1;
    if (one.hurt < hits) return;
    turn.state.buildings.splice(index, 1);
    turn.events.push({ type: "fenceBroken", id: one.id as "palisade" });
  });
}
/** Napastnik wbiegł na pale albo trafiono go z wieży. */
export const wing = (state: GameState, beast: Beast, by: "spikes" | "tower"): TurnResult => takeTurn(state, {}, (turn) => {
  if (!isRaider(beast.id) || !wound(turn, beast, by === "spikes" ? RAID.spikes : RAID.tower.power)) return "alreadyGathered";
});
/** Nikt już nie walczy: łodzie są porzucone albo odpływają z tym, co zabrały. */
export function endRaid(state: GameState): TurnResult {
  return takeTurn(state, {}, (turn) => {
    if (!ashore(state)) return "notHere";
    const { size, loot } = state.raid!, down = fallen(state).length, won = !state.raid!.caught && down >= Math.ceil(size * RAID.rout);
    // Kto ucieka w popłochu, ten rzuca zdobycz.
    if (won) giveBackLoot(turn);
    turn.events.push({ type: "raidOver", won, stolen: won ? [] : loot });
    closeRaid(turn);
    if (!won) return;
    const gold = stow(turn, "gold", randomInt(turn, RAID.gold[0], RAID.gold[1]));
    if (gold) turn.events.push({ type: "itemFound", itemId: "gold", quantity: gold });
    if (chance(turn, RAID.pearl) && stow(turn, "pearl", 1)) turn.events.push({ type: "itemFound", itemId: "pearl", quantity: 1 });
  });
}
export function mendFence(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: MEND }, (turn) => {
    const one = turn.state.buildings[index], needs = one && toughness[one.id as "palisade"]?.mend;
    if (!one?.hurt || !needs || !isNear(state, one)) return "notHere";
    if (needsList(needs).some(([id, count]) => countOwned(state, id) < count)) return "missingMaterials";
    for (const [id, count] of needsList(needs)) spend(turn, id, count);
    delete one.hurt;
    turn.events.push({ type: "fenceMended", id: one.id as "palisade" });
  });
}

/** Zapisuje znacznik palisady narysowany na ziemi. Pusty go usuwa. */
export function markFence(state: GameState, spots: readonly { x: number; z: number; turn: number }[]): GameState {
  const { fencePlan: _, ...rest } = state, plan = spots.slice(0, RAID.plan).map(({ x, z, turn }) => ({ x, z, turn }));
  return plan.length ? { ...rest, fencePlan: plan } : rest;
}
