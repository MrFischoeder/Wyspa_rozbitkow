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
  /** Dalszy ciąg modelu, przez który da się przejść. Też musi leżeć na równym i pustym miejscu. */
  trail?: readonly { x: number; z: number; radius: number }[];
  /** Tyle metrów wokół środka nic innego nie leży. */
  room: number;
}

const at = (x: number, z: number): Point => ({ x, z });
const along = (from: number, to: number, count: number, radius: number) => Array.from({ length: count }, (_, i) => ({ x: from + ((to - from) * i) / (count - 1), z: 0, radius }));

export const hulkShapes: Record<HulkKind, HulkShape> = {
  // Bagaże leżą rzędem z jednej strony, a części samolotu z drugiej, pulpity przy kabinie.
  plane: {
    hull: [...along(-6.5, 2.2, 5, 1.35), { x: -1.2, z: 2.6, radius: 0.8 }, { x: -1.2, z: 4.2, radius: 0.8 }, { x: 7.4, z: 1.2, radius: 1.1 }, { x: 9.3, z: 1.9, radius: 0.9 }],
    spots: [at(5.2, -2.4), at(3.4, -3.2), at(1.6, -3.4), at(-0.2, -3.4), at(-2, -3.4), at(-3.8, -3.4)],
    salvage: {
      toolbox: [at(-3.4, 2.8)], fuelCan: [at(-3.4, 4.6)], wiring: [at(-9.4, 0.4)], console: [at(-5.2, 2.8), at(-6.9, 2.8)], wreckRadio: [at(-8.7, 2.2)],
      scrapPile: [at(1.4, 3.2), at(3.2, 3.4), at(5, 3.6), at(1.4, 5.1), at(3.2, 5.3)], plating: [at(5, 5.5), at(6.9, 4.4), at(8.7, 4.6)],
    },
    trail: [12.5, 16, 19.5, 23].map((x) => ({ x, z: 2, radius: 2.4 })),
    room: 14,
  },
  // Ładunek wypadł przez dziurę w burcie, z lewej jest złom, a z prawej, przy maszynowni, paliwo.
  ship: {
    hull: along(-10, 7.8, 8, 2.5).map((o, i) => (i === 0 ? { ...o, radius: 1.6 } : o)),
    spots: [at(-2.4, 4.6), at(-0.4, 4.6), at(1.6, 4.4), at(3.2, 4.4), at(-1.4, 6.4)],
    salvage: {
      toolbox: [at(0.8, 6.4)], wiring: [at(3, 6.4), at(4.7, 6.4)], console: [at(5, 4.5)], wreckPanel: [at(9.8, 6)], wreckEngine: [at(11, 2)],
      scrapPile: [at(-4.8, 4.4), at(-6.5, 4.3), at(-8.2, 4), at(-4.8, 6.2), at(-6.5, 6.1), at(-8.2, 5.8)], plating: [at(-10, 3.6), at(-10, 5.4), at(-11.8, 3.2)], fuelCan: [at(6.9, 4.4), at(8.1, 4.4), at(7.5, 5.7)],
    },
    room: 16,
  },
  // Kadłub pękł na pół, więc ładunek leży przy przełomie.
  freighter: {
    hull: [{ x: -16, z: 0, radius: 1.8 }, ...along(-13.5, -4.6, 5, 3.3), { x: 0, z: -0.4, radius: 1.7 }, ...along(5, 12.5, 4, 3.3)],
    spots: [at(-1.6, 4.4), at(0.6, 3.8), at(-0.6, 6.2), at(2.4, 5.2), at(1.4, 7)],
    salvage: {
      toolbox: [at(4.6, 5.4)], wiring: [at(4.6, 7.2), at(6.4, 7.2)], console: [at(6.6, 5.4)], wreckPanel: [at(8.8, 5.6)], wreckEngine: [at(16.8, 1.6)],
      scrapPile: [at(-4.4, 5.4), at(-6.2, 5.4), at(-8, 5.4), at(-4.4, 7.2), at(-6.2, 7.2), at(-8, 7.2)], plating: [at(-10.4, 5.2), at(-12.4, 5), at(-14.4, 4.4)], fuelCan: [at(10.8, 5.2), at(12, 5.2), at(11.4, 6.5)],
    },
    room: 21,
  },
  container: {
    hull: along(-1.95, 1.95, 3, 1.35),
    spots: [at(4.7, 0.4), at(5.6, -1.8)],
    salvage: { toolbox: [at(4.6, 2.7)], scrapPile: [at(-1.8, 2.8), at(0, 2.9), at(1.8, 2.8)], plating: [at(-1.8, -2.9), at(0, -2.9)], fuelCan: [at(1.7, -2.8)], wiring: [at(3.4, -3.4)], wreckPanel: [at(-4.5, 0)] },
    room: 9,
  },
};

/** Punkt z układu wraku na mapie. Tak samo obraca się jego model. */
export const fromHulk = ({ x, z, turn }: Point & { turn: number }, p: Point): Point => ({ x: x + p.x * Math.cos(turn) + p.z * Math.sin(turn), z: z - p.x * Math.sin(turn) + p.z * Math.cos(turn) });
