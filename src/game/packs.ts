import { items, type ItemId } from "./data/items";
import { isPack, stores, type PackKind } from "./data/stores";
import { placeFor } from "./actions";
import { vessels, waters } from "./data/liquids";
import { tanksOn } from "./air";
import { apartIn, bagSlots, bagUsed, binSlots, countIn, isNear, packed, pieceOf, pileSize, pourAlong, put, roomIn, takeFrom, transfer, waterAlong, wornPack } from "./effects";
import type { GameState, InventorySlot, Place, Store } from "./state";
import { takeTurn, type TurnResult } from "./turn";

// Plecak na plecach to rzecz w ekwipunku, a zdjęty to zwykły pojemnik na ziemi: da się go otworzyć, nieść w rękach, przesunąć i założyć z powrotem.

/** Na pokładzie plecak przyjmuje też to, co gracz miał w kieszeniach, bo nie ma tam gdzie położyć reszty. */
export const DECK_PACK = 40;
/** To zostaje przy graczu, dopóki ma na to miejsce w kieszeniach. */
const pocketed = (id: ItemId) => id === "compass" || id === "map" || items[id].carry !== undefined || vessels[id] !== undefined;
/** Czemu nie da się teraz nic zdjąć ani założyć. Na tratwie plecak kładzie się na pokładzie. */
export const packProblem = (state: GameState) => (state.site !== null ? "insideSite" as const : state.swimming || state.dive ? "swimming" as const : null);

/** Przekłada do zdejmowanego plecaka to, co się w nim zmieści, bez rzeczy trzymanych w rękach. */
function fill(state: GameState, box: InventorySlot[], slots: number, takes: (id: ItemId) => boolean, enough = () => false): void {
  const own = binSlots(state);
  for (const { id, quantity, apart, bin } of packed(state)) {
    // Co leży w kurtce i w worku w ręce, zostaje przy graczu.
    if (waters.includes(id) || !takes(id) || (bin && own[bin])) continue;
    const single = items[id].stack === 1, list = state.inventory, inHand = state.hand === id || state.offhand === id ? pieceOf(list, id, true) : undefined;
    for (let left = quantity; left > 0 && !enough();) {
      const only = apartIn(list, id, apart) ?? (single ? list.find((one) => one.id === id && one !== inHand && one.apart === undefined) : undefined), part = Math.min(single ? 1 : left, roomIn(box, slots, id), pileSize(id));
      if (part <= 0) break;
      const along = waterAlong(list, id, part, true);
      transfer(list, box, id, part, only, apart !== undefined);
      pourAlong(list, along, (water, portion) => (put(box, water, portion), true));
      left -= part;
    }
  }
}
/** Zdejmuje noszony plecak razem z tym, co w nim jest. Bez niego gracz ma tylko kieszenie. */
export function layPack(state: GameState, kind: PackKind, place: Place): boolean {
  const deck = state.sailing === null ? undefined : state.boats[state.sailing], box: InventorySlot[] = [], slots = stores[kind].slots + (deck ? DECK_PACK : 0), fitsNow = () => bagUsed(state) <= bagSlots(state);
  takeFrom(state.inventory, kind, 1);
  fill(state, box, slots, (id) => !pocketed(id));
  // Czego nie pomieszczą kieszenie, to też idzie do plecaka.
  fill(state, box, slots, (id) => items[id].carry === undefined, fitsNow);
  if (deck) deck.packs = [...(deck.packs ?? []), { kind, items: box }];
  else state.stores.push({ kind, items: box, ...place });
  return fitsNow();
}
/** Czego nie mieści ani zdjęty plecak, ani to, co zostało na graczu, leży obok w zawiniątku. */
export function layRest(state: GameState, place: Place): void {
  if (state.sailing !== null || bagUsed(state) <= bagSlots(state)) return;
  const box: InventorySlot[] = [];
  fill(state, box, stores.bundle.slots, (id) => items[id].carry === undefined, () => bagUsed(state) <= bagSlots(state));
  if (box.length) state.stores.push({ kind: "bundle", items: box, ...place, x: place.x + 0.8 });
}
/** Plecaki na pokładzie tratwy, na której gracz płynie albo przy której stoi. */
export const deckPacks = (state: GameState): { boat: number; index: number; kind: PackKind; items: InventorySlot[] }[] => state.boats.flatMap((raft, boat) =>
  (state.sailing !== null ? boat === state.sailing : !state.dive && !state.swimming && state.site === null && isNear(state, raft)) ? (raft.packs ?? []).map((one, index) => ({ boat, index, ...one })) : []);
/** Zdejmuje plecak z pleców i kładzie go obok. Pusty, noszony tylko jako bagaż, po prostu odkłada. */
export function takeOffPack(state: GameState, spot?: Omit<Place, "zone">, id: ItemId | null = wornPack(state)): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const no = packProblem(state);
    if (no) return no;
    if (!id || !isPack(id) || countIn(state.inventory, id) === 0) return "missingItem";
    const place = placeFor(state, spot);
    if (id !== wornPack(state)) {
      if (state.sailing !== null) return "atSea";
      takeFrom(turn.state.inventory, id, 1);
      if (turn.state.offhand === id && countIn(turn.state.inventory, id) === 0) turn.state.offhand = null;
      if (bagUsed(turn.state) > bagSlots(turn.state)) return "backpackInUse";
      turn.state.stores.push({ kind: id, items: [], ...place });
    } else if (!layPack(turn.state, id, place)) return "backpackInUse";
    turn.events.push({ type: "packOff", kind: id, ...(state.sailing !== null && { deck: true }) });
  });
}
/** Zakłada plecak, który leży obok, na pokładzie (`boat`) albo jest w rękach. Dotychczasowy zostaje na jego miejscu, też z zawartością. */
export function putOnPack(state: GameState, index: number, boat?: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const no = packProblem(state), next = turn.state, worn = wornPack(state);
    if (no) return no;
    if (tanksOn(state).length) return "tanksOnBack";
    if (boat !== undefined) {
      const raft = next.boats[boat], laid = raft?.packs?.[index];
      if (!raft || !laid || !deckPacks(state).some((one) => one.boat === boat && one.index === index)) return "farFromStore";
      raft.packs!.splice(index, 1);
      if (!raft.packs!.length) delete raft.packs;
      if (worn && isPack(worn) && !layPack(next, worn, placeFor(state))) return "backpackInUse";
      put(next.inventory, laid.kind, 1);
      for (const slot of [...laid.items]) transfer(laid.items, next.inventory, slot.id, slot.quantity, slot, slot.apart !== undefined);
      if (bagUsed(next) > bagSlots(next)) return "inventoryFull";
      return void turn.events.push({ type: "packOn", kind: laid.kind, swapped: worn !== null });
    }
    if (state.sailing !== null) return "atSea";
    const box: Store | undefined = next.stores[index];
    if (!box || !isPack(box.kind)) return "farFromStore";
    const { kind, items: inside, ...place } = box;
    next.stores.splice(index, 1);
    if (worn && isPack(worn) && !layPack(next, worn, place)) return "backpackInUse";
    put(next.inventory, kind, 1);
    for (const slot of [...inside]) transfer(inside, next.inventory, slot.id, slot.quantity, slot, slot.apart !== undefined);
    if (bagUsed(next) > bagSlots(next)) return "inventoryFull";
    turn.events.push({ type: "packOn", kind, swapped: worn !== null });
  });
}
