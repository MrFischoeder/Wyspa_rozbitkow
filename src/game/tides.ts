import { STORM } from "./data/balance";
import { randomInt, type TurnResult } from "./effects";
import type { GameState } from "./state";

// Co pojawia się na wyspach samo: rzeczy po burzy i spadające kokosy. Gdzie dokładnie leżą, mówi `world/finds.ts`.

/** Od tych numerów zaczynają się na każdym heksie rzeczy po ostatniej burzy i kokosy pod palmami. */
export const FINDS = { storm: 17_000, nuts: 19_900 } as const;
/** Najwięcej kokosów, które mogą naraz leżeć na heksie, i co ile dni każdy z nich spada od nowa. */
export const NUTS = { most: 10, days: 7 } as const;

/** Który to już kokos z tego miejsca na liście. Zero oznacza, że żaden jeszcze nie spadł. */
export const nutTurn = (day: number, slot: number) => Math.floor((day - 1 + (slot % NUTS.days)) / NUTS.days);

/** Świt: spada kilka nowych kokosów, a po burzy na plażach i w lesie leżą nowe rzeczy zamiast poprzednich. */
export function dropFinds(turn: TurnResult, stormy: boolean): void {
  const { state } = turn, fallen = new Set(Array.from({ length: NUTS.most }, (_, i) => i).filter((i) => nutTurn(state.day, i) !== nutTurn(state.day - 1, i)).map((i) => FINDS.nuts + i));
  if (stormy) state.storms++;
  for (const [key, ids] of Object.entries(state.gathered)) {
    const left = ids.filter((id) => !fallen.has(id) && !(stormy && id >= FINDS.storm && id < FINDS.nuts));
    if (left.length < ids.length) state.gathered[Number(key)] = left;
  }
  if (stormy) turn.events.push({ type: "stormPassed" });
}

/** Dzień pierwszej burzy. Nie przesuwa generatora losowego, więc świat z tego samego seeda się nie zmienia. */
export const firstStorm = (seed: number) => STORM.first + (seed % 3);
/** Po burzy wiadomo już, kiedy przyjdzie następna. */
export function planStorm(turn: TurnResult): void {
  const { state } = turn;
  if (state.weather === "storm") state.stormDay = state.day + randomInt(turn, STORM.every[0], STORM.every[1]);
}
/** Jutro burza: wiatr i chmury widać już dziś. */
export const isBrewing = ({ stormDay, day, weather }: GameState) => stormDay === day + 1 && weather !== "storm";
