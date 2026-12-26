import { bite, conditionOf } from "./armour";
import type { ItemId } from "./data/items";
import { items } from "./data/items";
import { shooters } from "./data/ranged";
import { edged, finest, mends, UPKEEP, type Make } from "./data/upkeep";
import { needsList, type Needs } from "./parts";
import type { GameState, InventorySlot } from "./state";
import { atStation, countOwned, pieceOf, spend, takeTurn, type Rejection, type TurnResult } from "./turn";

// Stan narzędzi i broni: ile jeszcze wytrzymają, jak mocno biją i jak o nie dbać. Samo zużycie liczy `useTool` w `effects.ts`.

/** Czy rzecz się zużywa. */
export const wearsOut = (id: ItemId) => items[id].wear !== undefined || shooters[id]?.wear !== undefined || items[id].guard !== undefined;
export { bite, conditionOf };
const best = ({ make }: InventorySlot) => (make ? finest[make].full : UPKEEP.full);

/** Trzymana rzecz, która się zużywa. Z kilku takich samych używa się tej, którą gracz wziął z osobnego okienka, a bez niej najbardziej zniszczonej. */
export function heldTool(state: GameState): { id: ItemId; condition: number; make?: Make } | null {
  const { hand } = state;
  if (!hand || !wearsOut(hand)) return null;
  const slot = pieceOf(state.inventory, hand, true);
  return slot ? { id: hand, condition: conditionOf(slot), ...(slot.make && { make: slot.make }) } : null;
}

/** Dlaczego tej rzeczy nie da się teraz naostrzyć. */
export function honeProblem(state: GameState, index: number): Rejection | null {
  const slot = state.inventory[index];
  if (!slot || !edged.has(slot.id)) return "missingItem";
  if (conditionOf(slot) >= UPKEEP.honeTo) return "notWorn";
  return countOwned(state, "stone") < UPKEEP.stone ? "missingMaterials" : null;
}
export function hone(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: UPKEEP.honeWork }, (turn) => {
    const problem = honeProblem(state, index), slot = turn.state.inventory[index]!;
    if (problem) return problem;
    slot.wear = UPKEEP.full - Math.min(UPKEEP.honeTo, conditionOf(slot) + UPKEEP.hone);
    turn.events.push({ type: "toolMended", itemId: slot.id, ...(slot.make && { make: slot.make }), condition: conditionOf(slot), honed: true });
    if (!spend(turn, "stone", UPKEEP.stone)) return "missingMaterials";
  });
}

/** Co jest potrzebne do naprawy. `null`, gdy rzeczy nie da się naprawić. */
export const mendNeeds = (slot: InventorySlot): Needs | null => (mends[slot.id] ? (slot.make ? finest[slot.make].mend : mends[slot.id]!) : null);
/** Naprawiać warto dopiero, gdy ubyło trochę stanu, żeby nie marnować materiałów. */
export const worthMending = (slot: InventorySlot) => mendNeeds(slot) !== null && best(slot) - conditionOf(slot) >= UPKEEP.mend / 2;
export function mendProblem(state: GameState, index: number): Rejection | null {
  const slot = state.inventory[index], needs = slot && mendNeeds(slot);
  if (!slot || !needs) return "missingItem";
  if (!worthMending(slot)) return "notWorn";
  if (state.sailing !== null || state.site !== null || !atStation(state, "workshop")) return "needsWorkshop";
  return needsList(needs).some(([id, count]) => countOwned(state, id) < count) ? "missingMaterials" : null;
}
export function mend(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: UPKEEP.mendWork }, (turn) => {
    const problem = mendProblem(state, index), slot = turn.state.inventory[index]!;
    if (problem) return problem;
    slot.wear = UPKEEP.full - Math.min(best(slot), conditionOf(slot) + UPKEEP.mend);
    turn.events.push({ type: "toolMended", itemId: slot.id, ...(slot.make && { make: slot.make }), condition: conditionOf(slot), honed: false });
    for (const [id, count] of needsList(mendNeeds(state.inventory[index]!)!)) if (!spend(turn, id, count)) return "missingMaterials";
  });
}
