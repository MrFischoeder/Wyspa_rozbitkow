import { BoxGeometry, type BufferGeometry, CylinderGeometry, TorusGeometry } from "three";
import { palette as c } from "../world/palette";
import { merge, part } from "./mesh";

// Urządzenia z dolnego poziomu bunkra.

const box = (w: number, h: number, d: number, color: number, at: [number, number, number], rotate: [number, number, number] = [0, 0, 0]) => part(new BoxGeometry(w, h, d), color, { at, rotate });

/** Generator na ramie, zwrócony przodem w stronę +x. */
export const createGenerator = (): BufferGeometry => merge([
  ...[-0.42, 0.42].map((x) => box(0.12, 0.14, 1.9, c.iron, [x, 0.07, 0])),
  box(0.8, 0.62, 0.85, c.armyDark, [0, 0.48, -0.42]), box(0.62, 0.16, 0.7, c.iron, [0, 0.86, -0.42]), ...[-0.65, -0.42, -0.19].map((z) => box(0.7, 0.08, 0.08, c.rust, [0, 0.96, z])),
  part(new CylinderGeometry(0.36, 0.36, 0.75, 10), c.army, { at: [0, 0.52, 0.42], rotate: [Math.PI / 2, 0, 0] }), part(new CylinderGeometry(0.24, 0.24, 0.08, 10), c.concreteDark, { at: [0, 0.52, 0.83], rotate: [Math.PI / 2, 0, 0] }),
  box(0.5, 0.26, 0.5, c.rust, [0, 1.05, 0.4]), part(new CylinderGeometry(0.07, 0.07, 0.08, 8), c.iron, { at: [0, 1.22, 0.4] }),
  part(new CylinderGeometry(0.07, 0.07, 1.7, 7), c.iron, { at: [-0.3, 1.75, -0.6] }), box(0.06, 0.34, 0.3, c.concrete, [0.42, 0.62, -0.4]),
]);

/** Klatka windy. Podłoga jest na wysokości zero, a wejścia ma z obu stron, wzdłuż osi x. */
export const createLiftCage = (size: number, height: number): BufferGeometry => {
  const half = size / 2 - 0.12;
  return merge([
    box(size, 0.12, size, c.iron, [0, -0.06, 0]), box(size, 0.1, size, c.concreteDark, [0, height, 0]), box(size, 0.03, 0.18, c.gold, [0, 0.015, half - 0.1]), box(size, 0.03, 0.18, c.gold, [0, 0.015, -half + 0.1]),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(0.12, height, 0.12, c.rust, [x * half, height / 2, z * half]))),
    // Kraty po bokach.
    ...[-1, 1].flatMap((z) => [...Array.from({ length: 7 }, (_, i) => box(0.05, height, 0.05, c.iron, [-half + ((i + 1) * half) / 4, height / 2, z * half])), box(size, 0.08, 0.07, c.rust, [0, 1.1, z * half])]),
  ]);
};
/** Kaseta z przyciskiem przy wejściu do szybu, przodem w stronę +x. */
export const createSwitch = (): BufferGeometry => merge([box(0.12, 0.46, 0.3, c.army, [0, 1.35, 0]), box(0.06, 0.1, 0.1, c.gold, [0.08, 1.25, 0]), box(0.05, 0.9, 0.06, c.iron, [0, 2, 0])]);

/** Drabina przy tylnej ścianie szybu, w płaszczyźnie z = 0. */
export const createShaftLadder = (height: number): BufferGeometry => merge([
  ...[-0.32, 0.32].map((x) => box(0.07, height, 0.07, c.rust, [x, height / 2, 0])),
  ...Array.from({ length: Math.floor(height / 0.4) }, (_, i) => box(0.6, 0.05, 0.05, c.iron, [0, 0.3 + i * 0.4, 0])),
]);
/** Stalowy właz na szybie. Zawias jest na krawędzi x = 0, a klapa sięga w stronę −x. */
export const createHatchLid = (size: number): BufferGeometry => merge([
  box(size, 0.12, size, c.armyDark, [-size / 2, 0.06, 0]), ...[-0.3, 0.3].map((z) => box(size * 0.86, 0.06, 0.16, c.rust, [-size / 2, 0.15, z * size])),
  part(new TorusGeometry(0.4, 0.05, 5, 12), c.gold, { at: [-size / 2, 0.2, 0], rotate: [Math.PI / 2, 0, 0] }), box(0.76, 0.05, 0.06, c.gold, [-size / 2, 0.2, 0]),
]);
/** Wielka szpula grubego kabla. */
export const createCableDrum = (): BufferGeometry => merge([
  ...[-0.38, 0.38].map((z) => part(new CylinderGeometry(0.62, 0.62, 0.09, 12), c.plankDark, { at: [0, 0.62, z], rotate: [Math.PI / 2, 0, 0] })),
  part(new CylinderGeometry(0.46, 0.46, 0.68, 12), c.darkness, { at: [0, 0.62, 0], rotate: [Math.PI / 2, 0, 0] }), ...[-0.2, 0, 0.2].map((z) => part(new TorusGeometry(0.47, 0.05, 5, 14), c.iron, { at: [0, 0.62, z] })),
]);
