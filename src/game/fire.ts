import { burnsFor, fuelIn, lay, mostLogs, type Log } from "./hearth";
import { addItem, atStation, countOwned, hasLight, isNear, houseCover, isNight, isSheltered, removeItem, spend, takesWood, takeTurn, useTool, type TurnResult } from "./turn";
import { LIGHT } from "./data/balance";
import type { Building, GameState } from "./state";

// Skąd wziąć ogień: z ogniska obok, z palącej się pochodni, z zapalniczki, z krzesiwa i hubki albo wiórów, z zapałek albo z dwóch patyków.

export type FireSource = "hearth" | "torch" | "lighter" | "fireSteel" | "matches" | "sticks";
/** Wysiłek przy każdym sposobie. Pocieranie patyków trwa najdłużej i zabiera najwięcej sił. */
export const KINDLE = { work: { hearth: 3, torch: 3, lighter: 3, matches: 4, fireSteel: 10, sticks: 30 } satisfies Record<FireSource, number>, sticks: 2 } as const;

/** W burzy pod gołym niebem dwa patyki są za mokre. */
export const tooWet = (state: GameState) => state.weather === "storm" && state.site === null && houseCover(state) === null && !isSheltered(state);
const ready: Record<FireSource, (state: GameState) => boolean> = {
  hearth: (state) => state.site === null && atStation(state, "campfire"),
  torch: (state) => state.light > 0,
  lighter: (state) => countOwned(state, "lighter") > 0,
  fireSteel: (state) => countOwned(state, "fireSteel") > 0 && (countOwned(state, "shavings") > 0 || countOwned(state, "tinder") > 0),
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
  spend(turn, countOwned(turn.state, "shavings") > 0 ? "shavings" : "tinder", 1);
  useTool(turn, "fireSteel", 4);
}
/** Podpałka pod ognisko i ile jej trzeba, od najłatwiejszej do zdobycia. Liści palmowych jest najwięcej, więc idą pierwsze. */
export const kindling = { leaf: 1, shavings: 1, bark: 1, tinder: 1 } as const;
export type Kindling = keyof typeof kindling;
export const kindlingOf = (state: GameState): Kindling | null => (Object.keys(kindling) as Kindling[]).find((id) => countOwned(state, id) >= kindling[id]) ?? null;
/** Ułożone, ale jeszcze zimne ognisko, trójnóg, kuchnia albo piec. */
export const isCold = ({ id, cold }: Building) => takesWood(id) && cold === true;

/** Rozpala ułożone ognisko: podpałka idzie pod patyki, a potem trzeba ją od czegoś zapalić. */
export function lightHearth(state: GameState, index: number): TurnResult {
  const source = fireSource(state), hearth = state.buildings[index];
  return takeTurn(state, { work: source ? KINDLE.work[source] : 0, effort: source === "sticks" ? "hard" : "light" }, (turn) => {
    if (!hearth || !isNear(state, hearth) || !isCold(hearth)) return "notHere";
    if (fuelIn(hearth) <= 0) return "needsFuel";
    const under = kindlingOf(state);
    if (!under) return "needsKindling";
    if (!source) return tooWet(state) ? "tooWetForFire" : "needsFire";
    // Iskry z krzesiwa łapie ta sama hubka albo wióry, które leżą już pod patykami.
    if (source === "fireSteel" && (under === "shavings" || under === "tinder")) useTool(turn, "fireSteel", 4);
    else useUp(turn, source);
    if (!spend(turn, under, Math.min(kindling[under], countOwned(turn.state, under)))) return "needsKindling";
    delete turn.state.buildings[index]!.cold;
    turn.events.push({ type: "fireLit", source });
  });
}
/** Dokłada do ognia tyle kawałków drewna, ile wybrał gracz. Do zimnego też można, na zapas. */
export function feedHearth(state: GameState, index: number, log: Log, count = 1): TurnResult {
  return takeTurn(state, { work: 2 }, (turn) => {
    const hearth = turn.state.buildings[index];
    if (!hearth || !isNear(state, hearth) || !takesWood(hearth.id)) return "notHere";
    if (!Number.isInteger(count) || count < 1 || mostLogs(hearth, log) < count) return "fireFull";
    if (!spend(turn, log, count)) return "missingMaterials";
    for (let i = 0; i < count; i++) lay(hearth, log);
    turn.events.push({ type: "fireFed", itemId: log, minutes: Math.round(burnsFor(hearth)) });
  });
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
    if (state.offhand !== "torch" || state.light > 0 || !turn.state.inventory.some(({ id }) => id === "torch")) return "missingItem";
    if (!source) return tooWet(state) ? "tooWetForFire" : "needsFire";
    ignite(turn, source);
  });
}
/** Pochodnia wzięta do ręki w ciemności zapala się od razu, gdy jest od czego. Patyki trzeba już pocierać samemu. */
export function lightInDark(turn: TurnResult): void {
  const { state } = turn;
  if (state.offhand !== "torch" || state.light > 0 || state.swimming || state.sailing !== null || (state.site === null && !isNight(state))) return;
  const source = fireSource(state);
  if (source && source !== "sticks") ignite(turn, source);
  else if (!hasLight(state)) turn.events.push({ type: "torchCold" });
}
/** Czy pokazać przycisk zapalania. */
export const canKindle = (state: GameState): boolean => state.offhand === "torch" && state.light <= 0 && state.sailing === null && !state.swimming && state.inventory.some(({ id }) => id === "torch");

/** Uderza trzymaną muszlą o skałę. Zostaje ostrze, od razu w ręce. Że skała jest obok, pilnuje świat. */
export function crackShell(state: GameState): TurnResult {
  return takeTurn(state, { work: 4 }, (turn) => {
    if (state.hand !== "shell" || !removeItem(turn, "shell", 1)) return "missingItem";
    if (!addItem(turn, "shellBlade", 1)) return "inventoryFull";
    turn.state.hand = "shellBlade";
    turn.events.push({ type: "itemFound", itemId: "shellBlade", quantity: 1 });
  });
}
