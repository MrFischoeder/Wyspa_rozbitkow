import { WELL, WELLS, type WellKind } from "./data/crops";
import type { Building } from "./state";

// Trzy studnie: dołek, głębsza studzienka i studnia z wiadrem. Bez akcji gracza, bo woła je upływ czasu.

export const isWell = (id: string): id is WellKind => id === "well" || Object.hasOwn(WELLS, id);
/** Ile porcji da się teraz wziąć. Studnia z wiadrem nie wysycha. */
export const portionsIn = ({ id, water = 0 }: Building): number => (id === "well" ? Infinity : isWell(id) ? Math.floor(water + 1e-6) : 0);
export function drawFrom(one: Building, portions: number): void {
  if (one.id !== "well") one.water = Math.max(0, (one.water ?? 0) - portions);
}
/** Woda sama podchodzi do dołka przez cały czas, a w deszcz szybciej. */
export function seep(buildings: Building[], minutes: number, rainy: boolean): void {
  for (const one of buildings) {
    if (one.id !== "waterHole" && one.id !== "dugWell") continue;
    const { holds, fills } = WELLS[one.id];
    one.water = Math.min(holds, (one.water ?? 0) + (holds * minutes * (rainy ? WELL.rain : 1)) / fills);
  }
}
/** Za ile godzin będzie następna porcja, gdy nie pada. */
export function hoursToDrink({ id, water = 0 }: Building): number {
  if (id !== "waterHole" && id !== "dugWell") return 0;
  const { holds, fills } = WELLS[id];
  return Math.max(0, ((1 - water) * fills) / holds / 60);
}
