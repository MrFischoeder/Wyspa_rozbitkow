import type { ItemId } from "./data/items";
import { preys, TRAPPING, traps } from "./data/traps";
import { needsList } from "./parts";
import { bagRoom, countOwned, isNear, randomInt, spend, stow, takeTurn, type TurnResult } from "./turn";
import { isSet } from "./trapping";
import type { GameState } from "./state";

// Akcje przy pułapkach: zabranie zdobyczy, przynęta i naprawa.

const at = (state: GameState, index: number) => { const one = state.buildings[index]; return one && isSet(one) && state.sailing === null && state.site === null && isNear(state, one) ? one : null; };

/** Wyjmuje zdobycz z pułapki. Gdy nie ma miejsca na nic, zwierzę czeka dalej. */
export function emptyTrap(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: TRAPPING.work }, (turn) => {
    const one = at(turn.state, index), prey = one?.trap.prey;
    if (!one || !prey) return "notHere";
    if (bagRoom(turn.state, preys[prey].gives[0]!.id) < 1) return "inventoryFull";
    delete one.trap.prey;
    delete one.trap.since;
    for (const { id, min, max } of preys[prey].gives) {
      const quantity = stow(turn, id, randomInt(turn, min, max));
      if (quantity) turn.events.push({ type: "itemFound", itemId: id, quantity });
    }
  });
}

/** Czym gracz może zanęcić tę pułapkę. */
export function baitFor(state: GameState, index: number): ItemId | null {
  const one = at(state, index);
  return one && one.trap.left > 0 && !one.trap.prey && !one.trap.bait ? traps[one.id].baits.find((id) => countOwned(state, id) > 0) ?? null : null;
}
export function baitTrap(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: TRAPPING.work }, (turn) => {
    const one = at(turn.state, index), bait = baitFor(state, index);
    if (!one) return "notHere";
    if (!bait || !spend(turn, bait, 1)) return "missingItem";
    one.trap.bait = true;
    turn.events.push({ type: "trapBaited", trap: one.id, bait });
  });
}

/** Naprawia pułapkę do nowości. */
export function mendTrap(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: TRAPPING.work }, (turn) => {
    const one = at(turn.state, index);
    if (!one || one.trap.prey || one.trap.left >= traps[one.id].uses) return "notHere";
    const needs = needsList(traps[one.id].mend);
    if (needs.some(([id, count]) => countOwned(state, id) < count)) return "missingMaterials";
    for (const [id, count] of needs) spend(turn, id, count);
    one.trap.left = traps[one.id].uses;
    turn.events.push({ type: "trapMended", trap: one.id });
  });
}
