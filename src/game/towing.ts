import { CAMP_RANGE, TOW } from "./data/balance";
import { placeFor, type Spot } from "./actions";
import { isCanoe, builtPlan, builtTraits, seaworthy, type RaftTraits } from "./raftPlan";
import { boatNearby } from "./sailing";
import type { GameState, Raft } from "./state";
import { spend, stow, takeTurn, type TurnResult } from "./turn";

// Holowanie: segment masztu nie mieści się w plecaku ani w skrzyni, więc na inną wyspę płynie na linie za tratwą.

/** Ile segmentów uciągnie tratwa. */
export const towLimit = (raft: Pick<Raft, "plan" | "built">) => (seaworthy(raft) && !isCanoe(raft) ? (builtPlan(raft).deck.length >= TOW.bigDeck ? 2 : 1) : 0);
/** Osiągi tratwy razem z tym, co ciągnie. */
export function towedTraits(raft: Pick<Raft, "plan" | "built" | "fuel" | "tow">): RaftTraits {
  const traits = builtTraits(raft), tow = raft.tow ?? 0;
  return tow ? { ...traits, speed: traits.speed * TOW.speed ** tow, turning: traits.turning * TOW.turning ** tow } : traits;
}

/** Najbliższy graczowi segment, który da się przywiązać do tratwy obok. */
export function segmentNearby(state: GameState): number {
  const { position } = state, near = boatNearby(state);
  if (!position || !near) return -1;
  const found = state.stores.map((one, index) => ({ one, index })).filter(({ one }) => one.kind === "girder" && Math.hypot(one.x - near.boat.x, one.z - near.boat.z) <= TOW.reach && Math.hypot(one.x - position.x, one.z - position.z) <= CAMP_RANGE);
  return found.sort((a, b) => Math.hypot(a.one.x - position.x, a.one.z - position.z) - Math.hypot(b.one.x - position.x, b.one.z - position.z))[0]?.index ?? -1;
}

/** Przywiązuje segment do tratwy obok. */
export function hitch(state: GameState): TurnResult {
  return takeTurn(state, { work: TOW.work }, (turn) => {
    const near = boatNearby(state), index = segmentNearby(state);
    if (!near) return "farFromBoat";
    if (index < 0) return "missingItem";
    const raft = turn.state.boats[near.index]!, tow = raft.tow ?? 0;
    if (!seaworthy(raft)) return "raftUnfinished";
    if (tow >= towLimit(raft)) return "towFull";
    if (!spend(turn, "rope", 1)) return "needsRope";
    turn.state.stores.splice(index, 1);
    raft.tow = tow + 1;
    turn.events.push({ type: "hitched", tow: raft.tow });
  });
}

/** Odwiązuje jeden segment. Staje w podanym miejscu, a lina wraca do gracza, jeśli ma na nią miejsce. */
export function unhitch(state: GameState, spot?: Spot): TurnResult {
  return takeTurn(state, { work: TOW.work }, (turn) => {
    const near = boatNearby(state);
    if (!near) return "farFromBoat";
    const raft = turn.state.boats[near.index]!;
    if (!raft.tow) return "missingItem";
    if (raft.tow > 1) raft.tow--;
    else delete raft.tow;
    turn.state.stores.push({ kind: "girder", items: [], ...placeFor(state, spot) });
    stow(turn, "rope", 1);
    turn.events.push({ type: "unhitched" });
  });
}

/** Po zatonięciu tratwy fale wyrzucają holowany segment na brzeg w podanym miejscu, więc nigdy nie przepada. */
export function castUp(state: GameState, spot?: Spot): GameState {
  if (!state.adrift) return state;
  const { adrift, ...rest } = state;
  return { ...rest, ...(adrift > 1 && { adrift: adrift - 1 }), stores: [...state.stores, { kind: "girder", items: [], ...placeFor(state, spot) }] };
}
