import { neighborOf, sides, zones } from "../src/game/data/zones";
import { createLand, type Land } from "../src/world/field";
import { scatterField, type FieldItem } from "../src/world/fieldItems";
import { createWalker, type Walker } from "../src/world/walker";

export interface TestWorld { land: Land; itemsOf(zone: number): FieldItem[]; /** Postać na heksie i na wszystkich sąsiednich. */ walkerOn(zone: number): Walker }
const worlds = new Map<number, TestWorld>();
/** Świat dla podanego seeda. Rzeczy na heksach powstają dopiero, gdy są potrzebne, i zostają w pamięci. */
export function worldOf(seed: number): TestWorld {
  let world = worlds.get(seed);
  if (world) return world;
  const land = createLand(seed), items = zones.map((): FieldItem[] | null => null);
  const itemsOf = (zone: number) => (items[zone] ??= scatterField(land, zone));
  const around = (zone: number) => [zone, ...sides.flatMap((_, side) => neighborOf(zone, side) ?? [])];
  world = { land, itemsOf, walkerOn: (zone) => createWalker(land, around(zone).flatMap(itemsOf)) };
  worlds.set(seed, world);
  return world;
}
