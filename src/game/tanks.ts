import { DIVE, POWER, WORK } from "./data/balance";
import { sourceFor } from "./power";
import { containersNearby, spend, stow } from "./effects";
import { fullTank, isLow, tanksIn, tanksOn } from "./air";
import type { Building, GameState, InventorySlot } from "./state";
import { isNear, takeTurn, type TurnResult } from "./turn";

// Sprężarka: napełnia butle prądem z panelu albo jednym kanistrem paliwa.

const atHand = (state: GameState): InventorySlot[] => [state.inventory, tanksOn(state), ...containersNearby(state).filter(({ holds }) => !holds).map((box) => box.items)].flatMap(tanksIn);
export interface FillPlan { /** Butle do napełnienia, przy graczu i w pojemnikach obok. */ low: InventorySlot[]; /** Procent akumulatora. */ power: number; source: Building | undefined }
export function fillPlan(state: GameState, station: Building): FillPlan {
  const low = atHand(state).filter(isLow), power = Math.max(1, Math.ceil(low.reduce((sum, one) => sum + (one.wear ?? 0) / 100, 0) * POWER.compressor));
  return { low, power, source: sourceFor(state.buildings, station, power) };
}
/** Napełnia wszystkie butle naraz. Najpierw prądem, a gdy go brakuje, paliwem. */
export function fillTanks(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: WORK.fillTanks }, (turn) => {
    const station = turn.state.buildings[index];
    if (state.sailing !== null || state.site !== null || station?.id !== "compressor" || !isNear(turn.state, station)) return "notHere";
    if (atHand(turn.state).length === 0) return "noTanks";
    const { low, power, source } = fillPlan(turn.state, station);
    if (low.length === 0) return "tanksFull";
    if (source) source.power! -= power;
    else if (spend(turn, "fuel", 1)) stow(turn, "canister", 1);
    else return "compressorDry";
    low.forEach(fullTank);
    turn.events.push({ type: "tanksFilled", count: low.length, seconds: DIVE.tank, by: source ? "power" : "fuel" });
  });
}
