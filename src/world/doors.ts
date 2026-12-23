import { siteAt } from "../game/data/sites";
import type { Position } from "../game/state";
import type { Land } from "./field";
import type { Point } from "./hex";
import { createInterior, DOORWAY, placeInterior, type Interior } from "./interior";
import { DOOR, ruinShape, type Ruin } from "./ruins";

// Drzwi, w których powierzchnia spotyka się z podziemiami. Jedno i drugie leży na tej samej mapie, więc przez drzwi po prostu się przechodzi. Czysta matematyka, bez Three.js.

/** Podłoga korytarza leży odrobinę nad gruntem przed drzwiami, żeby się nie przenikały. */
const SILL = 0.05;
/** Tyle metrów za drzwiami zaczyna się wnętrze, a tyle przed nimi kończy. Odstęp nie pozwala migać na progu. */
const CROSS = { in: 0.8, out: -0.3 };

export interface Doorway extends Point { site: number; y: number; turn: number }

export const doorwaysOf = (land: Land): Doorway[] => [...land.ruins, ...land.mounds].map((ruin: Ruin) => ({ ...ruin.toWorld(0, DOOR), site: ruin.site, y: ruin.y + ruinShape(ruin.kind).door + SILL, turn: ruin.turn }));

/** Miejsce na ziemi kilka kroków przed drzwiami. */
export const beforeDoor = ({ x, z, turn }: Doorway, away = 3): Point => ({ x: x + Math.sin(turn) * away, z: z + Math.cos(turn) * away });

/** Wnętrze razem ze schodami, ustawione pod swoim wejściem na mapie. */
export function interiorBelow(land: Land, site: number): Interior {
  const door = doorwaysOf(land).find((o) => o.site === site);
  if (!door) throw new Error(`Miejsce ${site} (${siteAt(site).name}) nie ma wejścia na mapie`);
  return placeInterior(createInterior(land.seed, site), door);
}

/** Czy gracz stojący na powierzchni, na podanej wysokości, wszedł w drzwi. */
export function goesIn({ x, z, y, turn }: Doorway, p: Point, footing: number): boolean {
  const dx = p.x - x, dz = p.z - z, side = dx * Math.cos(turn) - dz * Math.sin(turn), inward = -(dx * Math.sin(turn) + dz * Math.cos(turn));
  return inward > CROSS.in && inward < 2 && Math.abs(side) < DOORWAY.half + 0.2 && Math.abs(footing - y) < 0.6;
}
/** Czy gracz wychodzący z wnętrza jest już na zewnątrz. */
export const goesOut = (interior: Interior, p: Point) => interior.fromDoor(p) < CROSS.out;

/** Miejsce z dawnego zapisu, w którym każde wnętrze miało własny układ, przekłada na mapę. Miejsca zapisane już na mapie zostawia. */
export function moveBelow<T extends Position>(interior: Interior, p: T): T {
  if (interior.margin(p) > 0) return p;
  const { spot, start } = interior, moved = interior.toWorld(p.x, p.z), y = (p as { y?: number }).y;
  const at = interior.margin(moved) > 0 ? moved : start;
  return { ...p, ...at, ...(y !== undefined && { y: y + spot.y }) };
}
