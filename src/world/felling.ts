import type { ItemId } from "../game/data/items";
import { treeKinds } from "../game/data/nodes";
import { createRng } from "../game/rng";
import type { FieldItem } from "./fieldItems";
import type { Point } from "./hex";
import type { Spot } from "./projectiles";
import { scatterFrom, track, type Around, type Tumbler } from "./tumble";

// Gdzie ląduje to, co spada ze ściętego drzewa i z rozbitego głazu. Bez Three.js.

export interface Landing extends Spot { turn?: number; /** Ruch do pokazania na ekranie, gdy rzecz tam dolatuje. */ path?: Tumbler[] }
/** Długość pnia na ziemi. */
export const TRUNK_LENGTH = 2.2;

/** `from` to miejsce gracza: drzewo pada w przeciwną stronę. `dry` mówi, czy w danym miejscu rzecz da się potem podnieść. */
export function landingsOf(item: FieldItem, from: Point, around: Around, dry: (p: Point) => boolean): (id: ItemId, index: number) => Landing {
  const away = Math.hypot(item.x - from.x, item.z - from.z) || 1, way = { x: (item.x - from.x) / away, z: (item.z - from.z) / away }, turn = Math.atan2(way.x, way.z);
  const stay = (p: Point): Spot => ({ ...p, y: around.ground(p.x, p.z, item.y + 1) }), kept = new Map<string, Landing>();
  /** Najpierw tam, gdzie upadło drzewo, a gdy jest tam woda, ściana albo zbocze, to coraz bliżej gracza. */
  const settle = (along: number, side: number): Spot => {
    for (let k = 0; k < 12; k++) {
      const reach = along * (1 - k / 8), p = { x: item.x + way.x * reach + way.z * side, z: item.z + way.z * reach - way.x * side }, spot = stay(p);
      if (dry(p) && Math.abs(spot.y - item.y) < 2.5 && !around.solid(p.x, spot.y + 0.4, p.z)) return spot;
    }
    return stay(from);
  };
  const find = (id: ItemId, index: number): Landing => {
    if (treeKinds.has(item.kind)) {
      if (id === "trunk") return { ...settle(1.8 + index * (TRUNK_LENGTH + 0.2), 0), turn };
      if (id !== "coconut") return settle(id === "leaf" ? 4.4 : 1.6 + index * 0.9, id === "leaf" ? 0.6 : index % 2 ? 0.8 : -0.8);
    }
    // Odłamki rozlatują się na wszystkie strony, a kokosy wypadają z leżącej już korony.
    const start = id === "coconut" ? { ...settle(4.6, 0) } : { x: item.x, y: item.y, z: item.z }, random = createRng(item.id * 31 + index * 977 + 5);
    const [first] = scatterFrom({ ...start, y: start.y + 0.7 }, [id], random, { out: id === "coconut" ? 1.2 : 1.7, up: id === "coconut" ? 1.2 : 3 }), path = track(first!, around), end = path.at(-1)!;
    return dry(end) && Math.abs(end.y - item.y) < 4 ? { x: end.x, y: end.y, z: end.z, path } : settle(1, index % 2 ? 0.7 : -0.7);
  };
  return (id, index) => {
    const key = `${id}${index}`;
    if (!kept.has(key)) kept.set(key, find(id, index));
    return kept.get(key)!;
  };
}
