import type { ItemId } from "./data/items";
import { atStation, countOwned, hasLight, houseCover, isNight, isSheltered, removeItem, spend, takeTurn, useTool, type Rejection, type TurnResult } from "./turn";
import { LIGHT } from "./data/balance";
import type { GameState } from "./state";

// Skąd wziąć ogień: z ogniska obok, z palącej się pochodni, z zapalniczki, z krzesiwa i hubki, z zapałek albo z dwóch patyków.

export type FireSource = "hearth" | "torch" | "lighter" | "fireSteel" | "matches" | "sticks";
/** Wysiłek przy każdym sposobie. Pocieranie patyków trwa najdłużej i zabiera najwięcej sił. */
export const KINDLE = { work: { hearth: 3, torch: 3, lighter: 3, matches: 4, fireSteel: 10, sticks: 30 } satisfies Record<FireSource, number>, sticks: 2 } as const;

/** W burzy pod gołym niebem dwa patyki są za mokre. */
export const tooWet = (state: GameState) => state.weather === "storm" && state.site === null && houseCover(state) === null && !isSheltered(state);
const ready: Record<FireSource, (state: GameState) => boolean> = {
  hearth: (state) => state.site === null && atStation(state, "campfire"),
  torch: (state) => state.light > 0,
  lighter: (state) => countOwned(state, "lighter") > 0,
  fireSteel: (state) => countOwned(state, "fireSteel") > 0 && countOwned(state, "tinder") > 0,
  matches: (state) => countOwned(state, "matches") > 0,
  sticks: (state) => countOwned(state, "stick") >= KINDLE.sticks && !tooWet(state),
};
/** Najwygodniejsze źródło ognia, jakie gracz ma teraz pod ręką. */
export const fireSource = (state: GameState): FireSource | null => (["hearth", "torch", "lighter", "fireSteel", "matches", "sticks"] as const).find((one) => ready[one](state)) ?? null;

function useUp(turn: TurnResult, source: FireSource): void {
  if (source === "lighter") useTool(turn, "lighter", 5);
  if (source === "matches") spend(turn, "matches", 1);
  if (source === "sticks") spend(turn, "stick", KINDLE.sticks);
  if (source !== "fireSteel") return;
  spend(turn, "tinder", 1);
  useTool(turn, "fireSteel", 4);
}
/** Rozpala ognisko. Patyki i tak trafiają do ognia, więc bierze się je z samego ogniska, a zapałki dopiero wtedy, gdy jest za mokro. */
export function lightHearth(turn: TurnResult): Rejection | void {
  const before = structuredClone(turn.state), source = ready.hearth(before) ? "hearth" : ready.torch(before) ? "torch" : tooWet(before) ? fireSource(before) : "sticks";
  if (!source) return "tooWetForFire";
  if (source !== "sticks") useUp(turn, source);
  turn.events.push({ type: "fireLit", source });
}
function ignite(turn: TurnResult, source: FireSource): void {
  removeItem(turn, "torch", 1);
  turn.state.light = LIGHT.torch;
  useUp(turn, source);
  turn.events.push({ type: "torchLit", left: countOwned(turn.state, "torch"), source });
}
/** Zapala pochodnię trzymaną w ręce. */
export function lightTorch(state: GameState): TurnResult {
  const source = fireSource(state);
  return takeTurn(state, { work: source ? KINDLE.work[source] : 0, effort: source === "sticks" ? "hard" : "light" }, (turn) => {
    if (state.sailing !== null) return "atSea";
    if (state.swimming) return "swimming";
    if (state.hand !== "torch" || state.light > 0 || !turn.state.inventory.some(({ id }) => id === "torch")) return "missingItem";
    if (!source) return tooWet(state) ? "tooWetForFire" : "needsFire";
    ignite(turn, source);
  });
}
/** Pochodnia wzięta do ręki w ciemności zapala się od razu, gdy jest od czego. Patyki trzeba już pocierać samemu. */
export function lightInDark(turn: TurnResult): void {
  const { state } = turn;
  if (state.hand !== "torch" || state.light > 0 || state.swimming || state.sailing !== null || (state.site === null && !isNight(state))) return;
  const source = fireSource(state);
  if (source && source !== "sticks") ignite(turn, source);
  else if (!hasLight(state)) turn.events.push({ type: "torchCold" });
}
/** Czy pokazać przycisk zapalania. */
export const canKindle = (state: GameState): boolean => state.hand === "torch" && state.light <= 0 && state.sailing === null && !state.swimming && state.inventory.some(({ id }) => id === "torch");
export const fireItems: readonly ItemId[] = ["lighter", "fireSteel", "matches"];
