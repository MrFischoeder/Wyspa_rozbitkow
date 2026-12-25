import { items, type ItemId } from "./data/items";
import { bagSlots, bagUsed, canGrip, countItem } from "./effects";
import type { GameState } from "./state";

// Dwie ręce. Prawa (`hand`) używa i atakuje, lewa (`offhand`) trzyma światło albo tarczę. Rzecz z ręki dalej jest w ekwipunku, ale nie zajmuje miejsca w plecaku.

export type Side = "right" | "left";
const keys = { right: "hand", left: "offhand" } as const;
/** Światło i tarcza pasują tylko do lewej ręki, a broń i narzędzia tylko do prawej. Całą resztę, na przykład patyk albo owoc, trzyma dowolna ręka. */
export const fits = (id: ItemId, side: Side) => side === "left" ? items[id].hold === "light" || items[id].block !== undefined || eitherHand(id) : items[id].hold !== "light" && items[id].block === undefined;
export const eitherHand = (id: ItemId) => items[id].category !== "tool" || items[id].hold === undefined;
/** Ręka, do której rzecz trafia, gdy gracz sam jej nie wskaże. */
export const sideOf = (id: ItemId): Side => (fits(id, "right") ? "right" : "left");
/** Czy da się trzymać obie rzeczy naraz. */
export const together = (right: ItemId, left: ItemId) => !items[right].both || (items[right].both === "light" && items[left].hold === "light");
export const inHand = (state: GameState, side: Side): ItemId | null => state[keys[side]];
export const isHeld = (state: GameState, id: ItemId) => state.hand === id || state.offhand === id;

/** Zmienia to, co jest w ręce. Zwraca false i nic nie zmienia, gdy odkładana rzecz nie zmieści się w plecaku. */
export function setHand(state: GameState, side: Side, id: ItemId | null): boolean {
  const { hand, offhand } = state, before = bagUsed(state);
  state[keys[side]] = id;
  // Jedyna sztuka przechodzi z ręki do ręki.
  if (id && hand === id && side === "left" && countItem(state, id) < 2) state.hand = null;
  if (id && offhand === id && side === "right" && countItem(state, id) < 2) state.offhand = null;
  // Broń oburęczna potrzebuje obu dłoni. Obok łuku lewa ręka utrzyma jeszcze światło.
  if (state.hand && state.offhand && !together(state.hand, state.offhand)) state[side === "right" ? "offhand" : "hand"] = null;
  const used = bagUsed(state);
  if (used <= bagSlots(state) || used <= before) return true;
  Object.assign(state, { hand, offhand });
  return false;
}
/** Puszcza rzeczy, których gracz już nie ma. */
export function dropLost(state: GameState): void {
  for (const key of ["hand", "offhand"] as const) if (state[key] && !canGrip(state, state[key])) state[key] = null;
  // Po zużyciu jednej z dwóch takich samych rzeczy zostaje jedna, w prawej ręce.
  if (state.offhand && state.offhand === state.hand && countItem(state, state.hand) < 2) state[sideOf(state.hand) === "right" ? "offhand" : "hand"] = null;
}
