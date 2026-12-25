import { items, type ItemId } from "./data/items";
import { isPack, stores, type PackKind } from "./data/stores";
import { placeFor } from "./actions";
import { vessels, waters } from "./data/liquids";
import { apartIn, bagSlots, bagUsed, countIn, packed, pieceOf, pourAlong, put, roomIn, takeFrom, transfer, waterAlong, wornPack } from "./effects";
import type { GameState, InventorySlot, Place, Store } from "./state";
import { takeTurn, type TurnResult } from "./turn";

// Plecak na plecach to rzecz w ekwipunku, a zdjęty to zwykły pojemnik na ziemi: da się go otworzyć, nieść w rękach, przesunąć i założyć z powrotem.

/** To zostaje przy graczu, dopóki ma na to miejsce w kieszeniach. */
const pocketed = (id: ItemId) => id === "compass" || id === "map" || items[id].carry !== undefined || vessels[id] !== undefined;
/** Czemu nie da się teraz nic zdjąć ani założyć. */
export const packProblem = (state: GameState) => (state.sailing !== null ? "atSea" as const : state.site !== null ? "insideSite" as const : state.swimming || state.dive ? "swimming" as const : null);

/** Przekłada do zdejmowanego plecaka to, co się w nim zmieści, bez rzeczy trzymanych w rękach. */
function fill(state: GameState, box: InventorySlot[], slots: number, takes: (id: ItemId) => boolean): void {
  for (const { id, quantity, apart } of packed(state)) {
    if (waters.includes(id) || !takes(id)) continue;
    const single = items[id].stack === 1, list = state.inventory, inHand = state.hand === id || state.offhand === id ? pieceOf(list, id, true) : undefined;
    for (let left = quantity; left > 0;) {
      const only = apartIn(list, id, apart) ?? (single ? list.find((one) => one.id === id && one !== inHand && one.apart === undefined) : undefined), part = Math.min(single ? 1 : left, roomIn(box, slots, id));
      if (part <= 0) break;
      const along = waterAlong(list, id, part, true);
      transfer(list, box, id, part, only, apart !== undefined);
      pourAlong(list, along, (water, portion) => (put(box, water, portion), true));
      left -= part;
    }
  }
}
/** Zdejmuje noszony plecak razem z tym, co w nim jest. Bez niego gracz ma tylko kieszenie. */
function shed(state: GameState, kind: PackKind, place: Place): boolean {
  const box: InventorySlot[] = [], { slots } = stores[kind];
  takeFrom(state.inventory, kind, 1);
  fill(state, box, slots, (id) => !pocketed(id));
  // Czego nie pomieszczą kieszenie, to też idzie do plecaka.
  if (bagUsed(state) > bagSlots(state)) fill(state, box, slots, (id) => items[id].carry === undefined);
  state.stores.push({ kind, items: box, ...place });
  return bagUsed(state) <= bagSlots(state);
}
/** Zdejmuje plecak z pleców i kładzie go obok. Pusty, noszony tylko jako bagaż, po prostu odkłada. */
export function takeOffPack(state: GameState, spot?: Omit<Place, "zone">, id: ItemId | null = wornPack(state)): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const no = packProblem(state);
    if (no) return no;
    if (!id || !isPack(id) || countIn(state.inventory, id) === 0) return "missingItem";
    const place = placeFor(state, spot);
    if (id !== wornPack(state)) { takeFrom(turn.state.inventory, id, 1); turn.state.stores.push({ kind: id, items: [], ...place }); }
    else if (!shed(turn.state, id, place)) return "backpackInUse";
    turn.events.push({ type: "packOff", kind: id });
  });
}
/** Zakłada plecak, który leży obok albo jest w rękach. Dotychczasowy zostaje na jego miejscu, też z zawartością. */
export function putOnPack(state: GameState, index: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const no = packProblem(state), next = turn.state, box: Store | undefined = next.stores[index], worn = wornPack(state);
    if (no) return no;
    if (!box || !isPack(box.kind)) return "farFromStore";
    const { kind, items: inside, ...place } = box;
    next.stores.splice(index, 1);
    if (worn && isPack(worn) && !shed(next, worn, place)) return "backpackInUse";
    put(next.inventory, kind, 1);
    for (const slot of [...inside]) transfer(inside, next.inventory, slot.id, slot.quantity, slot, slot.apart !== undefined);
    if (bagUsed(next) > bagSlots(next)) return "inventoryFull";
    turn.events.push({ type: "packOn", kind, swapped: worn !== null });
  });
}
