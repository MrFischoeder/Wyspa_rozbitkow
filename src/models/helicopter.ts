import { BoxGeometry, type BufferGeometry, CylinderGeometry, IcosahedronGeometry } from "three";
import { palette as c } from "../world/palette";
import { merge, part } from "./mesh";

// Helikopter ratunkowy. Przód jest od strony +z.

type Spot = [number, number, number];
const box = (w: number, h: number, d: number, color: number, at: Spot, rotate: Spot = [0, 0, 0]) => part(new BoxGeometry(w, h, d), color, { at, rotate });

export const createHelicopter = (): BufferGeometry => merge([
  part(new IcosahedronGeometry(1.3, 1), c.flag, { at: [0, 0, 0], scale: [0.85, 0.9, 1.35] }), part(new IcosahedronGeometry(0.95, 1), c.solar, { at: [0, 0.12, 0.85], scale: [0.85, 0.8, 1] }),
  box(1.9, 0.22, 2.1, c.sail, [0, -0.25, -0.1]), box(0.5, 0.5, 1.2, c.sail, [0, 1.15, -0.2]), part(new CylinderGeometry(0.09, 0.09, 0.5, 6), c.iron, { at: [0, 1.6, -0.1] }),
  part(new CylinderGeometry(0.16, 0.42, 3.6, 7), c.flag, { at: [0, 0.3, -3.1], rotate: [-Math.PI / 2, 0, 0] }), box(0.1, 1.3, 0.6, c.sail, [0, 0.85, -4.8], [-0.3, 0, 0]), box(1.4, 0.08, 0.4, c.sail, [0, 0.35, -4.4]),
  // Płozy i otwarte drzwi z drabinką dla rozbitka.
  ...[-0.8, 0.8].flatMap((x) => [box(0.09, 0.09, 3, c.iron, [x, -1.5, 0.1]), ...[-0.7, 0.8].map((z) => box(0.07, 0.6, 0.07, c.iron, [x * 0.9, -1.2, z]))]),
  ...[-0.16, 0.16].map((x) => box(0.03, 3.4, 0.03, c.sail, [1.15 + x, -1.9, 0.2])), ...Array.from({ length: 8 }, (_, i) => box(0.36, 0.05, 0.06, c.plankLight, [1.15, -0.4 - i * 0.43, 0.2])), box(0.5, 0.06, 0.4, c.iron, [1, -0.2, 0.2]),
]);
export const createRotor = (): BufferGeometry => merge([0, 1, 2, 3].map((i) => box(4.6, 0.05, 0.26, c.iron, [Math.cos((i * Math.PI) / 2) * 2.3, 0, -Math.sin((i * Math.PI) / 2) * 2.3], [0, (i * Math.PI) / 2, 0])));
