import type { NodeKind } from "../game/data/nodes";
import { CRATE_IDS } from "../game/crates";
import type { Point } from "./hex";

// Kształt kontenera ze sztormu: ściany, części do odkręcenia i miejsca w środku. Bez Three.js. Drzwi są od strony +x.

export const SEA_CRATE = { long: 9.6, wide: 4, high: 3.2, /** Tyle wolnego miejsca musi być wokół środka. */ room: 6.2 } as const;
const { long, wide } = SEA_CRATE;
/** Środki blach na jednym boku i szerokość pola między słupkami. */
export const crateBays: readonly number[] = [-3.6, -1.2, 1.2, 3.6];
export const BAY = 2.4;
export interface CratePart { id: number; kind: Extract<NodeKind, "cratePlate" | "crateDoor">; x: number; z: number; turn: number }
/** Blachy na bokach i dwoje otwartych drzwi. */
export const crateParts: readonly CratePart[] = [
  ...[-1, 1].flatMap((side) => crateBays.map((x) => ({ kind: "cratePlate" as const, x, z: (side * wide) / 2, turn: side > 0 ? 0 : Math.PI }))),
  { kind: "crateDoor" as const, x: long / 2 + 0.6, z: wide / 2 + 0.68, turn: -0.85 },
  { kind: "crateDoor" as const, x: long / 2 + 0.6, z: -wide / 2 - 0.68, turn: Math.PI + 0.85 },
].map((one, i) => ({ ...one, id: CRATE_IDS.parts + i }));
/** Miejsca na ładunek w głębi. */
export const crateSpots: readonly Point[] = [{ x: -3.9, z: -1 }, { x: -2.7, z: 1.1 }, { x: -1.1, z: -1.15 }, { x: 0.6, z: 1.15 }];
/** Koła, które zatrzymują postać. Po odkręceniu blachy da się przejść przez dziurę. */
export function crateWalls(gone: (part: number) => boolean): readonly (Point & { radius: number })[] {
  const radius = 0.24, walls: (Point & { radius: number })[] = [];
  for (let z = -wide / 2; z <= wide / 2 + 0.01; z += wide / 10) walls.push({ x: -long / 2, z, radius });
  for (const [i, side] of [-1, 1].entries()) for (const [j, middle] of crateBays.entries()) {
    const hole = gone(CRATE_IDS.parts + i * crateBays.length + j);
    for (const dx of [-1.15, -0.77, -0.38, 0, 0.38, 0.77, 1.15]) if (!hole || Math.abs(dx) === 1.15) walls.push({ x: middle + dx, z: (side * wide) / 2, radius: hole ? 0.12 : radius });
  }
  return walls;
}
/** Czy punkt z układu kontenera jest w środku. */
export const inCrate = ({ x, z }: Point, spare = 0) => Math.abs(x) < long / 2 + spare && Math.abs(z) < wide / 2 + spare;
/** Punkt z mapy w układzie kontenera. */
export const toCrate = ({ x, z, turn }: Point & { turn: number }, p: Point): Point => { const dx = p.x - x, dz = p.z - z; return { x: dx * Math.cos(turn) - dz * Math.sin(turn), z: dx * Math.sin(turn) + dz * Math.cos(turn) }; };
export const fromCrate = ({ x, z, turn }: Point & { turn: number }, p: Point): Point => ({ x: x + p.x * Math.cos(turn) + p.z * Math.sin(turn), z: z - p.x * Math.sin(turn) + p.z * Math.cos(turn) });
/** Części przyczepione do wraków i kontenerów. Podświetlają się, gdy gracz może je zdjąć. */
export const isAttached = (kind: string) => ["tornPlate", "plating", "hangingWire", "cratePlate", "crateDoor"].includes(kind);
