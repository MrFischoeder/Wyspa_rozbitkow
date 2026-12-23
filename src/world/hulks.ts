import type { HulkKind } from "../game/data/hulks";
import type { Point } from "./hex";

// Kształt wraków na lądzie: koła, które zatrzymują postać, i miejsca na rzeczy. Bez Three.js.

export interface HulkShape {
  /** Koła wzdłuż bryły: środek i promień w układzie wraku, x wzdłuż kadłuba. */
  hull: readonly { x: number; z: number; radius: number }[];
  /** Kolejne miejsca na łupy. */
  spots: readonly Point[];
}

export const hulkShapes: Record<HulkKind, HulkShape> = {
  plane: {
    hull: [...[-6.5, -4.4, -2.2, 0, 2.2].map((x) => ({ x, z: 0, radius: 1.35 })), { x: -1.2, z: 2.6, radius: 0.8 }, { x: -1.2, z: 4.2, radius: 0.8 }, { x: 7.4, z: 1.2, radius: 1.1 }, { x: 9.3, z: 1.9, radius: 0.9 }],
    spots: [{ x: 4.6, z: -0.6 }, { x: 4.9, z: 2.6 }, { x: 1.6, z: -3.2 }, { x: 7, z: -2.2 }, { x: 2, z: 3.4 }, { x: -3.6, z: -3 }],
  },
  ship: {
    hull: [-10, -7.6, -5, -2.4, 0.2, 2.8, 5.4, 7.8].map((x) => ({ x, z: 0, radius: Math.abs(x) > 9 ? 1.6 : 2.5 })),
    spots: [{ x: -3.4, z: 4.6 }, { x: 0.6, z: 5 }, { x: 4, z: 4.4 }, { x: -7, z: 4.4 }, { x: 8.4, z: 4.8 }],
  },
  container: {
    hull: [-1.95, 0, 1.95].map((x) => ({ x, z: 0, radius: 1.35 })),
    spots: [{ x: 4.7, z: 0.4 }, { x: 5.6, z: -1.8 }],
  },
};

/** Punkt z układu wraku na mapie. Tak samo obraca się jego model. */
export const fromHulk = ({ x, z, turn }: Point & { turn: number }, p: Point): Point => ({ x: x + p.x * Math.cos(turn) + p.z * Math.sin(turn), z: z - p.x * Math.sin(turn) + p.z * Math.cos(turn) });
