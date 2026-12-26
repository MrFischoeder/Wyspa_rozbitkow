import { items, type ItemId } from "./data/items";
import { gatherNodes, type NodeKind } from "./data/nodes";
import { bagSlots, bagUsed, canGrip, countItem, pieceOf, slungOf } from "./effects";
import type { GameState } from "./state";

// Dwie ręce. Prawa (`hand`) używa i atakuje, lewa (`offhand`) trzyma światło albo tarczę. Rzecz z ręki dalej jest w ekwipunku, ale nie zajmuje miejsca w plecaku.

export type Side = "right" | "left";
const keys = { right: "hand", left: "offhand" } as const;
/** Mały worek, światło i tarcza pasują tylko do lewej ręki, a broń i narzędzia tylko do prawej. Całą resztę, na przykład patyk albo owoc, trzyma dowolna ręka. */
export const fits = (id: ItemId, side: Side) => items[id].handy ? side === "left" : side === "left" ? items[id].hold === "light" || items[id].block !== undefined || eitherHand(id) : items[id].hold !== "light" && items[id].block === undefined;
export const eitherHand = (id: ItemId) => items[id].category !== "tool" || items[id].hold === undefined;
/** Duże narzędzia i broń, które da się przewiesić przez plecy, bez sznurka. Drobiazgi i jedzenie zostają w plecaku. */
const long = new Set<ItemId>(["axe", "crowbar", "sledge", "pickaxe", "shovel", "saw", "stickSpear", "bambooSpear", "spear", "harpoon", "bow", "crossbow", "speargun", "obsidianClub", "fishingRod", "woodShield"]);
export const slings = (id: ItemId) => long.has(id);
/** Ręka, do której rzecz trafia, gdy gracz sam jej nie wskaże. */
export const sideOf = (id: ItemId): Side => (fits(id, "right") ? "right" : "left");
/** Czy da się trzymać obie rzeczy naraz. */
/** Worek wisi na lewym przedramieniu, więc nie przeszkadza nawet broni oburęcznej. */
export const together = (right: ItemId, left: ItemId) => items[left].handy === true || !items[right].both || (items[right].both === "light" && items[left].hold === "light");
export const inHand = (state: GameState, side: Side): ItemId | null => state[keys[side]];
export const isHeld = (state: GameState, id: ItemId) => state.hand === id || state.offhand === id;

/** Zmienia to, co jest w ręce. Zwraca false i nic nie zmienia, gdy odkładana rzecz nie zmieści się w plecaku. */
export function setHand(state: GameState, side: Side, id: ItemId | null): boolean {
  const { hand, offhand } = state, before = bagUsed(state), slots = bagSlots(state);
  state[keys[side]] = id;
  // Jedyna sztuka przechodzi z ręki do ręki.
  if (id && hand === id && side === "left" && countItem(state, id) < 2) state.hand = null;
  if (id && offhand === id && side === "right" && countItem(state, id) < 2) state.offhand = null;
  // Broń oburęczna potrzebuje obu dłoni. Obok łuku lewa ręka utrzyma jeszcze światło.
  if (state.hand && state.offhand && !together(state.hand, state.offhand)) state[side === "right" ? "offhand" : "hand"] = null;
  const used = bagUsed(state);
  // Bez worka w ręce miejsc jest mniej.
  if (used <= bagSlots(state) || (used <= before && bagSlots(state) >= slots)) return true;
  Object.assign(state, { hand, offhand });
  return false;
}
/** Wiesza na plecach rzecz o tym numerze w ekwipunku, a null chowa tę z pleców do plecaka. Zwraca false, gdy odkładana rzecz się nie zmieści. */
export function setBack(state: GameState, index: number | null): boolean {
  const before = bagUsed(state), slot = index === null ? null : state.inventory[index]!, was = slungOf(state);
  if (slot) for (const key of ["hand", "offhand"] as const) if (state[key] === slot.id) {
    // Druga taka sama rzecz zostaje w ręce i trzeba pamiętać, która to.
    const held = pieceOf(state.inventory, slot.id, true);
    if (held === slot) state[key] = null; else if (held) held.held = true;
  }
  if (was) delete was.back;
  if (slot) { delete slot.held; delete slot.apart; slot.back = true; }
  const used = bagUsed(state);
  return used <= bagSlots(state) || used <= before;
}
/** Puszcza rzeczy, których gracz już nie ma. */
export function dropLost(state: GameState): void {
  for (const key of ["hand", "offhand"] as const) if (state[key] && !canGrip(state, state[key])) state[key] = null;
  // Po zużyciu jednej z dwóch takich samych rzeczy zostaje jedna, w prawej ręce.
  if (state.offhand && state.offhand === state.hand && countItem(state, state.hand) < 2) state[sideOf(state.hand) === "right" ? "offhand" : "hand"] = null;
}

/** Rośliny, które tnie się nożem. Z bronią w ręce nie zabierają przycisku, żeby nie przeszkadzały w pogoni i w walce. */
const cuttings = new Set<NodeKind>(["bambooClump", "reedBed", "agavePlant", "fallenLog", "rubberTree"]);
/** Czy przycisk ma w ogóle pomijać tę rzecz. Drzewa istnieją dla niego tylko z siekierą w ręce. */
export const ignores = ({ hand }: Pick<GameState, "hand">, kind: NodeKind): boolean =>
  gatherNodes[kind].needs === "axe" ? hand !== "axe" : cuttings.has(kind) && hand !== null && !["knife", "shellBlade", "axe", "hammer"].includes(hand) && (items[hand].strike ?? 0) > 0;
