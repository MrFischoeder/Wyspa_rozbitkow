import type { ItemId } from "./data/items";

// Wspólny opis części, z których powstają domy i tratwy.

export type Needs = Partial<Record<ItemId, number>>;
export interface PartType {
  name: string;
  minutes: number;
  needs: Needs;
}
export const needsList = (needs: Needs) => Object.entries(needs) as [ItemId, number][];

/** Materiały i czas na wszystkie podane części razem. */
export function total(parts: readonly PartType[]): { needs: Needs; minutes: number } {
  const needs: Needs = {};
  let minutes = 0;
  for (const part of parts) {
    minutes += part.minutes;
    for (const [id, count] of needsList(part.needs)) needs[id] = (needs[id] ?? 0) + count;
  }
  return { needs, minutes };
}
