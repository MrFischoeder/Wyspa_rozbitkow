import { items, type ArmourSlot } from "./data/items";
import type { GameState, InventorySlot } from "./state";
import { bagRoom, bagSlots, bagUsed, takeTurn, type TurnResult } from "./turn";

/** Zakłada pancerz z tego miejsca ekwipunku. To, co gracz miał na sobie, wraca do plecaka. */
export function putOn(state: GameState, index: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const slot = turn.state.inventory[index], guard = slot && items[slot.id].guard;
    if (!slot || !guard) return "missingItem";
    const before = turn.state.worn?.[guard.slot];
    turn.state.inventory.splice(index, 1, ...(before ? [before] : []));
    delete slot.apart;
    delete slot.held;
    delete slot.back;
    turn.state.worn = { ...turn.state.worn, [guard.slot]: slot };
    // Zamiana kamizelki z kieszeniami na inny pancerz: rzeczy z kieszeni muszą się gdzieś zmieścić.
    if (bagSlots(turn.state) < bagSlots(state) && bagUsed(turn.state) > bagSlots(turn.state)) return "inventoryFull";
    turn.events.push({ type: "dressed", itemId: slot.id, on: true });
  });
}

/** Zdejmuje pancerz do plecaka. */
export function takeOff(state: GameState, slot: ArmourSlot): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const { [slot]: one, ...rest } = turn.state.worn ?? {};
    if (!one) return "missingItem";
    if (bagRoom({ ...state, worn: rest }, one.id) < 1) return "inventoryFull";
    turn.state.inventory.push(one as InventorySlot);
    if (Object.keys(rest).length) turn.state.worn = rest;
    else delete turn.state.worn;
    turn.events.push({ type: "dressed", itemId: one.id, on: false });
  });
}
