import type { ItemId } from "./data/items";
import { CLOCK, TAP } from "./data/balance";
import { addItem, countItem, countOwned, spend, useTool, type Rejection, type TurnResult } from "./effects";
import type { GameState } from "./state";

// Kauczukowce: nacięta kora, kubek z kokosa i sok, który kapie do niego z czasem. Akcją jest zwykłe `gather`.

/** Czym łapie się sok. */
export const CUP: ItemId = "coconutCup";
/** Minuty od początku gry. Dzień zmienia się o świcie, więc godziny po północy należą jeszcze do poprzedniego. */
export const clockNow = ({ day, minute }: Pick<GameState, "day" | "minute">): number => day * 1440 + minute + (minute < CLOCK.dawn ? 1440 : 0);

const find = (state: GameState, zone: number, id: number) => state.taps?.find((tap) => tap.zone === zone && tap.id === id);
/** Ile porcji soku jest w kubku pod tym drzewem. Null, gdy nic pod nim nie wisi. */
export function sapIn(state: GameState, zone: number, id: number): number | null {
  const tap = find(state, zone, id);
  return tap ? Math.min(TAP.holds, Math.floor(Math.max(0, clockNow(state) - tap.at) / TAP.minutes)) : null;
}
/** Za ile godzin kapnie następna porcja. */
export function sapDue(state: GameState, zone: number, id: number): number {
  const tap = find(state, zone, id);
  return tap ? Math.max(1, Math.ceil((TAP.minutes - (Math.max(0, clockNow(state) - tap.at) % TAP.minutes)) / 60)) : 0;
}

/** Nacina korę i wiesza kubek, a potem za każdym razem zabiera sok i odświeża nacięcie. */
export function tapTree(turn: TurnResult, zone: number, id: number): Rejection | void {
  const { state } = turn, sap = sapIn(state, zone, id);
  const tool: ItemId = countItem(state, "knife") > 0 ? "knife" : "shellBlade";
  if (countItem(state, tool) === 0) return "needsKnife";
  if (sap === null) {
    if (countOwned(state, CUP) < 1) return "needsCup";
    useTool(turn, "knife", TAP.wear);
    if (!spend(turn, CUP, 1)) return "needsCup";
    state.taps = [...(state.taps ?? []), { zone, id, at: clockNow(state) }];
    return void turn.events.push({ type: "treeTapped" });
  }
  if (sap < 1) return "sapSlow";
  if (!addItem(turn, "latex", sap)) return "inventoryFull";
  useTool(turn, "knife", TAP.wear);
  state.taps = state.taps!.map((tap) => (tap.zone === zone && tap.id === id ? { ...tap, at: clockNow(state) } : tap));
  turn.events.push({ type: "itemFound", itemId: "latex", quantity: sap });
}
/** Napis na przycisku przy kauczukowcu. */
export function tapLabel(state: GameState, zone: number, id: number): { verb: string; detail: string } {
  const sap = sapIn(state, zone, id);
  if (sap === null) return { verb: "Natnij", detail: countOwned(state, CUP) > 0 ? "Kauczukowiec · kubek na sok" : "Kauczukowiec · potrzebny pusty kokos" };
  return sap > 0 ? { verb: "Zbierz sok", detail: `Kubek ${sap}/${TAP.holds}` } : { verb: "Zbierz sok", detail: `Kubek pusty · jeszcze ${sapDue(state, zone, id)} godz.` };
}
