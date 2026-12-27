import { treeKinds } from "../game/data/nodes";
import { barkOf, VINE_ARM } from "./boughs";
import type { FieldItem, ItemKind } from "./fieldItems";
import type { Point } from "./hex";

// Miejsca na rzeczy stawiane w wersji deweloperskiej. Bez Three.js.

/** Najbliższe wolne miejsce przed graczem, w stronę, w którą patrzy. Null, gdy przed nim jest woda albo wszystko jest zajęte. */
export function freeSpot(from: Point, way: Point, radius: number, isFree: (p: Point, radius: number) => boolean): Point | null {
  for (let away = 3 + radius; away < 70; away += 1) for (let i = 0; i <= Math.floor(away / 2.2); i++) for (const side of i ? [-1, 1] : [1]) {
    const across = side * i * 1.1, p = { x: from.x + way.x * away - way.z * across, z: from.z + way.z * away + way.x * across };
    if (isFree(p, radius)) return p;
  }
  return null;
}

/** Promień pnia lub kamienia, w którego nie da się wejść, i wielkość rzeczy. Te same liczby co w `scatterField`. */
const shapes: Partial<Record<ItemKind, readonly [radius: number, scale: number]>> = {
  palm: [0.35, 2.2], tree: [0.4, 2.6], mahogany: [0.55, 3], acacia: [0.35, 2.5], mangrove: [0.5, 2.5], copal: [0.35, 2.6], deadTree: [0.3, 2.3], giantMushroom: [0.5, 2.2],
  rock: [0.75, 2], spire: [0.9, 2.2], bush: [0, 1.7], grass: [0, 1.5], flowers: [0, 1.4], coconut: [0, 1.4], berryBush: [0, 1.4], gourdVine: [0, 1.4], leafPlant: [0, 1.3], bambooClump: [0.55, 1], fallenLog: [0.5, 1],
  resinStump: [0.35, 1], boulder: [0.6, 1], bananaPlant: [0.35, 1], mangoTree: [0.4, 1], obsidianRock: [0.7, 1], fallenObsidian: [0.7, 1], oreVein: [0.7, 1], mastPart: [0.8, 1], wreckEngine: [0.5, 1], fuelDrum: [0.45, 1], tiki: [1, 1], moai: [0.85, 1.1],
};
/** Ile miejsca zajmuje korona albo cała rzecz. */
export const roomOfThing = (kind: ItemKind): number => (treeKinds.has(kind) || kind === "vine" || kind === "treeFungus" || kind === "treeSnake" || kind === "mangoTree" ? 2.8 : kind === "oilSeep" || kind === "tiki" || kind === "moai" || kind === "spire" || kind === "rock" ? 2.4 : kind === "grass" || kind === "flowers" ? 0.8 : 1.2);

/** Roślina, skała albo znalezisko do postawienia. Liana wąż i grzyb na drzewie dostają swoje drzewo. */
export function thingsAt(kind: ItemKind, at: Point, toPlayer: number, nextId: () => number, heightAt: (x: number, z: number) => number): FieldItem[] {
  const make = (one: ItemKind, p: Point, turn: number): FieldItem => {
    const [radius, scale] = shapes[one] ?? [0, 1], id = nextId();
    return { id, kind: one, x: p.x, z: p.z, y: heightAt(p.x, p.z), scale, turn, tint: (id * 0.37) % 1, radius: radius * scale };
  };
  if (kind === "treeFungus") {
    const tree = make("tree", at, toPlayer - (5 * Math.PI) / 8), spot = barkOf(tree, 5)!;
    return [tree, make(kind, spot, spot.turn)];
  }
  if (kind !== "vine" && kind !== "treeSnake") return [make(kind, at, toPlayer)];
  return [make("tree", at, toPlayer), make(kind, { x: at.x + Math.sin(toPlayer) * VINE_ARM, z: at.z + Math.cos(toPlayer) * VINE_ARM }, toPlayer)];
}
