import { HAUL } from "./data/balance";
import { stores } from "./data/stores";
import { slotsUsed, takeTurn, type TurnResult } from "./turn";
import type { GameState, Position } from "./state";

// Pchanie i ciągnięcie ciężkich rzeczy: pojemników i tratw. Czy rzecz się mieści, sprawdza świat, a tu jest ciężar i siły.

export interface Load { kind: "store" | "raft"; index: number }

/** Ciężar rzeczy razem z zawartością. Null, gdy już jej nie ma. */
export function weightOf(state: GameState, { kind, index }: Load): number | null {
  if (kind === "store") {
    const store = state.stores[index];
    return store && store.kind !== "cellar" && store.kind !== "granary" && store.kind !== "woodshed" ? (store.kind === "girder" ? HAUL.girder : HAUL.store * stores[store.kind].size) + slotsUsed(store.items) * HAUL.slot : null;
  }
  const raft = state.boats[index];
  return raft && state.sailing !== index ? HAUL.raft + raft.built.length * HAUL.piece + slotsUsed(raft.cargo) * HAUL.slot + (raft.tow ?? 0) * HAUL.girder : null;
}
/** Jaka część zwykłego chodu zostaje przy takim ciężarze. */
export const haulPace = (weight: number) => 1 / (1 + weight * HAUL.slows);

/** Przesuwa rzecz razem z graczem. Zmienia tylko miejsce, więc można to robić w każdej klatce. */
export function shiftLoad(state: GameState, { kind, index }: Load, to: { x: number; z: number }, zone: number): GameState {
  if (kind === "store") return { ...state, stores: state.stores.map((one, i) => (i === index ? { ...one, x: to.x, z: to.z, zone } : one)) };
  return { ...state, boats: state.boats.map((one, i) => (i === index ? { ...one, x: to.x, z: to.z, zone } : one)) };
}

/** Metr przepychania ciężaru. Bez sił trzeba odpocząć. */
export function strain(state: GameState, load: Load, position: Position): TurnResult {
  const weight = weightOf(state, load) ?? 0;
  return takeTurn(state, { work: 1, stamina: Math.min(HAUL.most, weight * HAUL.stamina) }, (turn) => {
    if (state.sailing !== null) return "atSea";
    if (state.site !== null) return "insideSite";
    if (weight === 0) return "farFromStore";
    turn.state.position = position;
  });
}
