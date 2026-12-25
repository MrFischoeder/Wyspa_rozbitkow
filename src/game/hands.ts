import { items, type ItemId } from "./data/items";
import { bagSlots, bagUsed, canGrip } from "./effects";
import type { GameState } from "./state";

// Dwie ręce. Prawa (`hand`) używa i atakuje, lewa (`offhand`) trzyma światło albo tarczę. Rzecz z ręki dalej jest w ekwipunku, ale nie zajmuje miejsca w plecaku.

export type Side = "right" | "left";
const keys = { right: "hand", left: "offhand" } as const;
/** Która ręka trzyma tę rzecz. */
export const sideOf = (id: ItemId): Side => (items[id].hold === "light" || items[id].block !== undefined ? "left" : "right");
export const inHand = (state: GameState, side: Side): ItemId | null => state[keys[side]];
export const isHeld = (state: GameState, id: ItemId) => state[keys[sideOf(id)]] === id;

/** Zmienia to, co jest w ręce. Zwraca false i nic nie zmienia, gdy odkładana rzecz nie zmieści się w plecaku. */
export function setHand(state: GameState, side: Side, id: ItemId | null): boolean {
  const { hand, offhand } = state, before = bagUsed(state);
  state[keys[side]] = id;
  // Broń oburęczna potrzebuje obu dłoni.
  if (side === "right" && id && items[id].both) state.offhand = null;
  if (side === "left" && id && hand && items[hand].both) state.hand = null;
  const used = bagUsed(state);
  if (used <= bagSlots(state) || used <= before) return true;
  Object.assign(state, { hand, offhand });
  return false;
}
/** Puszcza rzeczy, których gracz już nie ma. */
export function dropLost(state: GameState): void {
  for (const key of ["hand", "offhand"] as const) if (state[key] && !canGrip(state, state[key])) state[key] = null;
}
