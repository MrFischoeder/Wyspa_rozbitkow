import { items, type ArmourSlot, type ItemId } from "./data/items";
import { tanksOn } from "./air";
import { placeOn } from "./armour";
import { layPack, layRest } from "./packs";
import { placeFor } from "./actions";
import type { GameState, InventorySlot, Place, Worn } from "./state";
import { bagRoom, bagSlots, bagUsed, burnLight, takeTurn, wornPack, type TurnResult } from "./turn";
import { isPack } from "./data/stores";

/** Sprzęt nurka i latarkę da się założyć także w wodzie. Ubrania i pancerza już nie. */
const inWater = (id: ItemId | undefined) => id !== undefined && items[id].on !== undefined;

/**
 * Zakłada rzecz z tego miejsca ekwipunku. To, co gracz miał na sobie, wraca do plecaka.
 * Na plecach mieszczą się dwie butle albo plecak: przy zakładaniu butli plecak z rzeczami zostaje w `spot`, a na tratwie na pokładzie.
 */
export function putOn(state: GameState, index: number, spot?: Omit<Place, "zone">): TurnResult {
  return takeTurn(state, { underwater: inWater(state.inventory[index]?.id) }, (turn) => {
    const next = turn.state, slot = next.inventory[index], place = slot && placeOn(slot.id);
    if (!slot || !place) return "missingItem";
    const tank = place === "back", at: ArmourSlot = !tank || !next.worn?.back ? place : next.worn.spare ? ((next.worn.back.wear ?? 0) >= (next.worn.spare.wear ?? 0) ? "back" : "spare") : "spare";
    const before = next.worn?.[at], pack = tank && !tanksOn(state).length ? wornPack(state) : null;
    if (pack && isPack(pack) && (state.swimming || state.dive || state.site !== null)) return "packInTheWay";
    next.inventory.splice(index, 1, ...(before ? [before] : []));
    for (const key of ["apart", "held", "back", "bin"] as const) delete slot[key];
    next.worn = { ...next.worn, [at]: slot };
    if (pack && isPack(pack)) {
      const ground = placeFor(state, spot);
      layPack(next, pack, ground);
      layRest(next, ground);
      turn.events.push({ type: "packOff", kind: pack, forTanks: true, ...(state.sailing !== null && { deck: true }) });
    }
    // Zamiana kurtki z kieszeniami na inną: rzeczy z kieszeni muszą się gdzieś zmieścić.
    if (bagSlots(next) < bagSlots(state) && bagUsed(next) > bagSlots(next)) return tank ? "tooMuchForTank" : "inventoryFull";
    turn.events.push({ type: "dressed", itemId: slot.id, on: true });
    if (slot.id === "headlamp") burnLight(turn, 0);
  });
}

/** Zdejmuje rzecz do plecaka. */
export function takeOff(state: GameState, slot: ArmourSlot): TurnResult {
  return takeTurn(state, { underwater: inWater(state.worn?.[slot]?.id) }, (turn) => {
    const rest: Worn = { ...turn.state.worn }, one = rest[slot];
    delete rest[slot];
    if (!one) return "missingItem";
    // Jedna butla wisi zawsze w pierwszym uchwycie.
    if (slot === "back" && rest.spare) { rest.back = rest.spare; delete rest.spare; }
    if (bagRoom({ ...state, worn: rest }, one.id) < 1) return "inventoryFull";
    turn.state.inventory.push(one as InventorySlot);
    if (Object.keys(rest).length) turn.state.worn = rest;
    else delete turn.state.worn;
    turn.events.push({ type: "dressed", itemId: one.id, on: false });
  });
}
