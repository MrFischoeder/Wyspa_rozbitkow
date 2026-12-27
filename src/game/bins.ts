import { items, type ItemId } from "./data/items";
import { accepts, apartIn, binSlots, nextApart, openSlots, packed, pileSize, slotsUsed, takeFrom, wornPack } from "./effects";
import type { Bin, GameState, InventorySlot } from "./state";
import { splittable } from "./storage";
import { takeTurn, type TurnResult } from "./turn";

// Osobne schowki obok plecaka: kieszenie kurtki (`body`), worek trzymany w lewej ręce (`hand`), pas na małe rzeczy (`belt`) i pochwa na nóż (`sheath`).
// Rzeczy są dalej na jednej liście. Znacznik `bin` mówi, gdzie gracz je włożył, a co się nie mieści w plecaku, samo ląduje w wolnym schowku.

export const bins: readonly Bin[] = ["sheath", "belt", "body", "hand"];
export type Pouch = Bin | "pack";
export interface Pouches { lists: Record<Pouch, InventorySlot[]>; slots: Record<Pouch, number> }

/** Rzeczy, które naprawdę leżą w plecaku i kieszeniach. Plecak na plecach nie leży w samym sobie, więc go tu nie ma. */
export function stowed(state: GameState): InventorySlot[] {
  const all = packed(state), pack = wornPack(state), at = pack ? all.findIndex(({ id }) => id === pack) : -1;
  if (at >= 0) all.splice(at, 1);
  return all;
}
/** Co leży w plecaku i kieszeniach spodni, co w kurtce, a co w worku w ręce. Noszony plecak i rzeczy z rąk są pominięte. */
export function pouches(state: GameState): Pouches {
  const own = binSlots(state), all = stowed(state);
  const slots = { ...own, pack: openSlots(state) - own.body - own.hand }, lists: Pouches["lists"] = { pack: [], body: [], hand: [], belt: [], sheath: [] };
  for (const slot of all) lists[slot.bin && lists[slot.bin].length < own[slot.bin] ? slot.bin : "pack"].push(slot);
  // Nadmiar z plecaka idzie do wolnych schowków, od ostatniej rzeczy.
  for (let i = lists.pack.length - 1; i >= 0 && slotsUsed(lists.pack) > slots.pack;) {
    const slot = lists.pack[i]!, free = bins.find((bin) => lists[bin].length < own[bin] && accepts(bin, slot.id));
    if (!free || !splittable(slot.id)) { i--; continue; }
    const size = pileSize(slot.id), part = slot.quantity % size || Math.min(size, slot.quantity);
    lists[free].push({ ...slot, quantity: part });
    if (part === slot.quantity) { lists.pack.splice(i, 1); i--; } else slot.quantity -= part;
  }
  return { lists, slots };
}

/** Wkłada rzecz do kieszeni kurtki, worka w ręce, do pasa albo do pochwy, najwyżej jeden stos naraz. Null oddaje ją do plecaka. */
export function stash(state: GameState, id: ItemId, bin: Bin | null, { apart, index }: { apart?: number; index?: number } = {}): TurnResult {
  return takeTurn(state, { underwater: true }, (turn) => {
    const list = turn.state.inventory, own = apartIn(list, id, apart), slot = own ?? (index !== undefined && list[index]?.id === id ? list[index] : list.find((one) => one.id === id && one.apart === undefined && !one.held && !one.back));
    if (!slot || !splittable(id)) return "missingItem";
    if (!bin) { delete slot.bin; return; }
    if (!accepts(bin, id)) return "binFull";
    if (list.filter((one) => one.bin === bin && one !== slot).length >= binSlots(turn.state)[bin]) return "binFull";
    const part = Math.min(slot.quantity, pileSize(id));
    if (part === slot.quantity) { slot.apart ??= nextApart(list); slot.bin = bin; return; }
    const old = Math.min(part, slot.old ?? 0), number = nextApart(list);
    takeFrom(list, id, part, slot);
    list.push({ id, quantity: part, apart: number, bin, ...(old > 0 && { old }) });
  });
}
/** Nazwa schowka, na przykład „Kurtka z kieszeniami”. */
export const pouchItem = (state: GameState, pouch: Bin): ItemId | null => (binSlots(state)[pouch] ? (pouch === "body" ? state.worn!.body!.id : pouch === "hand" ? state.offhand : state.worn!.waist!.id) : null);
export const canStash = (id: ItemId) => splittable(id) && !items[id].handy;
