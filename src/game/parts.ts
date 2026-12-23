import type { ItemId } from "./data/items";

// Wspólny opis części, z których powstają domy i tratwy.

export type Needs = Partial<Record<ItemId, number>>;
export interface PartType {
  name: string;
  work: number;
  needs: Needs;
  /** Narzędzie potrzebne poza młotkiem. */
  tool?: ItemId;
}
export const needsList = (needs: Needs) => Object.entries(needs) as [ItemId, number][];

/** Materiały i czas na wszystkie podane części razem. */
export function total(parts: readonly PartType[]): { needs: Needs; work: number } {
  const needs: Needs = {};
  let work = 0;
  for (const part of parts) {
    work += part.work;
    for (const [id, count] of needsList(part.needs)) needs[id] = (needs[id] ?? 0) + count;
  }
  return { needs, work };
}
