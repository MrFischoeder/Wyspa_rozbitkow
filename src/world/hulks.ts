import type { HulkKind } from "../game/data/hulks";
import type { NodeKind } from "../game/data/nodes";
import type { Point } from "./hex";

// Kształt wraków na lądzie: koła, które zatrzymują postać, i miejsca na rzeczy. Bez Three.js.

export interface HulkShape {
  /** Koła wzdłuż bryły: środek i promień w układzie wraku, x wzdłuż kadłuba. */
  hull: readonly { x: number; z: number; radius: number }[];
  /** Kolejne miejsca na łupy. */
  spots: readonly Point[];
  /** Miejsca na odzysk, osobno dla każdej rzeczy: złom przy złomie, kanistry przy kanistrach. */
  salvage: Partial<Record<NodeKind, readonly Point[]>>;
  /** Części, które wiszą na samym wraku. `y` to wysokość w jego modelu, a `turn` obrót względem niego. */
  parts?: Partial<Record<NodeKind, readonly HulkPart[]>>;
  /** Dalszy ciąg modelu, przez który da się przejść. Też musi leżeć na równym i pustym miejscu. */
  trail?: readonly { x: number; z: number; radius: number }[];
  /** Tyle metrów wokół środka nic innego nie leży. */
  room: number;
}

export interface HulkPart extends Point { y: number; turn: number }
/** Miejsca na burcie: `wide` podaje, jak daleko od osi jest burta w tym miejscu. */
const onSide = (xs: readonly number[], y: number, side: 1 | -1, wide: (x: number) => number): HulkPart[] => xs.map((x) => ({ x, y, z: side * wide(x), turn: side > 0 ? Math.atan(wide(x - 0.5) - wide(x + 0.5)) : Math.PI - Math.atan(wide(x - 0.5) - wide(x + 0.5)) }));
const between = (points: readonly (readonly [number, number])[]) => (x: number) => { const i = Math.max(1, points.findIndex(([end]) => x <= end)), [a, b] = points[i - 1]!, [c, d] = points[i]!; return b + ((d - b) * (x - a)) / (c - a); };
/** Burta kutra i frachtowca od strony lądu na wysokości pasa. */
const shipSide = between([[-11.6, 0.55], [-9, 1.72], [-5.5, 2.6], [0, 2.88], [5.5, 2.78], [12, 2.3]]);
const bowSide = between([[-15, 2.05], [-10.5, 3.08], [-1.9, 3.16], [0, 3.16]]), sternSide = between([[2, 2.82], [9, 2.82], [14.6, 2.3]]), planeSide = () => 1.42;

const at = (x: number, z: number): Point => ({ x, z });
const along = (from: number, to: number, count: number, radius: number) => Array.from({ length: count }, (_, i) => ({ x: from + ((to - from) * i) / (count - 1), z: 0, radius }));

export const hulkShapes: Record<HulkKind, HulkShape> = {
  // Bagaże leżą rzędem z jednej strony, a części samolotu z drugiej, pulpity przy kabinie.
  plane: {
    hull: [...along(-6.5, 2.2, 5, 1.35), { x: -1.2, z: 2.6, radius: 0.8 }, { x: -1.2, z: 4.2, radius: 0.8 }, { x: 7.4, z: 1.2, radius: 1.1 }, { x: 9.3, z: 1.9, radius: 0.9 }],
    spots: [at(5.2, -2.4), at(3.4, -3.2), at(1.6, -3.4), at(-0.2, -3.4), at(-2, -3.4), at(-3.8, -3.4)],
    salvage: {
      toolbox: [at(-3.4, 2.8)], fuelCan: [at(-3.4, 4.6)], console: [at(-5.2, 2.8), at(-6.9, 2.8)], wreckRadio: [at(-8.7, 2.2)],
    },
    parts: { tornPlate: onSide([-5.4, -4, -2.6, -1.2, 0.2], 1.1, -1, planeSide), plating: [...onSide([1.7], 1.1, -1, planeSide), ...onSide([0.7, 2.2], 1.1, 1, planeSide)], hangingWire: [{ x: 3.55, y: 0.35, z: 0.2, turn: Math.PI / 2 }] },
    trail: [12.5, 16, 19.5, 23].map((x) => ({ x, z: 2, radius: 2.4 })),
    room: 14,
  },
  // Ładunek wypadł przez dziurę w burcie, z lewej jest złom, a z prawej, przy maszynowni, paliwo.
  ship: {
    hull: along(-10, 7.8, 8, 2.5).map((o, i) => (i === 0 ? { ...o, radius: 1.6 } : o)),
    spots: [at(-2.4, 4.6), at(-0.4, 4.6), at(1.6, 4.4), at(3.2, 4.4), at(-1.4, 6.4)],
    salvage: {
      toolbox: [at(0.8, 6.4)], console: [at(5, 4.5)], wreckPanel: [at(9.8, 6)], wreckEngine: [at(11, 2)],
      fuelCan: [at(6.9, 4.4), at(8.1, 4.4), at(7.5, 5.7)],
    },
    parts: { tornPlate: onSide([-8.2, -5, 0.4, 3.6, 6.8, -3.5], 1.35, 1, shipSide), plating: onSide([-6.6, 2, 5.2], 1.35, 1, shipSide), hangingWire: [-2.1, -1.1].map((x) => ({ x, y: 0.15, z: 2.86, turn: 0 })) },
    room: 16,
  },
  // Kadłub pękł na pół, więc ładunek leży przy przełomie.
  freighter: {
    hull: [{ x: -16, z: 0, radius: 1.8 }, ...along(-13.5, -4.6, 5, 3.3), { x: 0, z: -0.4, radius: 1.7 }, ...along(5, 12.5, 4, 3.3)],
    spots: [at(-1.6, 4.4), at(0.6, 3.8), at(-0.6, 6.2), at(2.4, 5.2), at(1.4, 7)],
    salvage: {
      toolbox: [at(4.6, 5.4)], console: [at(6.6, 5.4)], wreckPanel: [at(8.8, 5.6)], wreckEngine: [at(16.8, 1.6)],
      fuelCan: [at(10.8, 5.2), at(12, 5.2), at(11.4, 6.5)],
    },
    parts: { tornPlate: [...onSide([-12.4, -9.2, -6, -2.9], 1.45, 1, bowSide), ...onSide([4.4, 7.6], 1.45, 1, sternSide)], plating: [...onSide([-10.8, -7.6], 1.45, 1, bowSide), ...onSide([6], 1.45, 1, sternSide)], hangingWire: [{ x: -1.55, y: 0.5, z: 1.6, turn: Math.PI / 2 }, { x: 2.2, y: 0.5, z: 1.6, turn: -Math.PI / 2 }] },
    room: 21,
  },
  // Dawne kontenery już nie leżą na wyspach, ale ich miejsca trzymają numery reszty rzeczy.
  container: {
    hull: along(-1.95, 1.95, 3, 1.35),
    spots: [at(4.7, 0.4), at(5.6, -1.8)],
    salvage: { toolbox: [at(4.6, 2.7)], scrapPile: [at(-1.8, 2.8), at(0, 2.9), at(1.8, 2.8)], plating: [at(-1.8, -2.9), at(0, -2.9)], fuelCan: [at(1.7, -2.8)], wiring: [at(3.4, -3.4)], wreckPanel: [at(-4.5, 0)] },
    room: 9,
  },
};

/** Punkt z układu wraku na mapie. Tak samo obraca się jego model. */
export const fromHulk = ({ x, z, turn }: Point & { turn: number }, p: Point): Point => ({ x: x + p.x * Math.cos(turn) + p.z * Math.sin(turn), z: z - p.x * Math.sin(turn) + p.z * Math.cos(turn) });
