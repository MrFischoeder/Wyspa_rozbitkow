import type { NodeKind } from "../game/data/nodes";
import { CRATE_IDS } from "../game/crates";
import type { Point } from "./hex";

// Kształt kontenera ze sztormu: ściany, części do odkręcenia i miejsca w środku. Bez Three.js. Drzwi są od strony +x.

export const SEA_CRATE = { long: 6.4, wide: 2.8, high: 2.55, /** Tyle wolnego miejsca musi być wokół środka. */ room: 4.6 } as const;
const { long, wide } = SEA_CRATE;
export interface CratePart { id: number; kind: Extract<NodeKind, "cratePlate" | "crateDoor">; x: number; z: number; turn: number }
/** Blachy na bokach i dwoje otwartych drzwi. */
export const crateParts: readonly CratePart[] = [
  ...[-1, 1].flatMap((side) => [-2.05, 0, 2.05].map((x) => ({ kind: "cratePlate" as const, x, z: (side * wide) / 2, turn: side > 0 ? 0 : Math.PI }))),
  { kind: "crateDoor" as const, x: long / 2 + 0.42, z: wide / 2 + 0.45, turn: -0.85 },
  { kind: "crateDoor" as const, x: long / 2 + 0.42, z: -wide / 2 - 0.45, turn: Math.PI + 0.85 },
].map((one, i) => ({ ...one, id: CRATE_IDS.parts + i }));
/** Miejsca na skrzynie w głębi. */
export const crateSpots: readonly Point[] = [{ x: -2.45, z: -0.5 }, { x: -1.2, z: 0.6 }, { x: -0.1, z: -0.65 }];
/** Koła, które zatrzymują postać. Po odkręceniu blachy da się przejść przez dziurę. */
export function crateWalls(gone: (part: number) => boolean): readonly (Point & { radius: number })[] {
  const radius = 0.24, walls: (Point & { radius: number })[] = [];
  for (let z = -wide / 2; z <= wide / 2 + 0.01; z += wide / 7) walls.push({ x: -long / 2, z, radius });
  for (const [i, side] of [-1, 1].entries()) for (const [j, middle] of [-2.05, 0, 2.05].entries()) {
    const hole = gone(CRATE_IDS.parts + i * 3 + j);
    for (const dx of [-1, -0.62, -0.2, 0.2, 0.62, 1]) if (!hole || Math.abs(dx) === 1) walls.push({ x: middle + dx, z: (side * wide) / 2, radius: hole ? 0.12 : radius });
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
