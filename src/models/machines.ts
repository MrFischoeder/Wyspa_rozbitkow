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

/** Klucz zawieszony na kołku wbitym w skrzynkę, żeby było go widać z daleka. */
export const createKeyStand = (color: number): BufferGeometry => merge([
  box(0.5, 0.42, 0.5, c.plankDark, [0, 0.21, 0]), box(0.56, 0.06, 0.56, c.plank, [0, 0.45, 0]), box(0.07, 0.8, 0.07, c.iron, [0, 0.85, -0.14]), box(0.07, 0.07, 0.3, c.iron, [0, 1.22, 0]),
  part(new TorusGeometry(0.13, 0.035, 5, 10), color, { at: [0, 1.08, 0.12] }), box(0.06, 0.42, 0.05, color, [0, 0.75, 0.12]), box(0.14, 0.05, 0.05, color, [0.08, 0.58, 0.12]), box(0.12, 0.05, 0.05, color, [0.07, 0.68, 0.12]),
]);
/** Krata na całą szerokość korytarza, stoi w płaszczyźnie z = 0. Brama ma zamek i okucia w swoim kolorze. */
export const createGate = (width: number, height: number, lock: number | null): BufferGeometry => merge([
  ...Array.from({ length: 11 }, (_, i) => part(new CylinderGeometry(0.05, 0.05, height, 5), c.iron, { at: [-width / 2 + 0.15 + (i * (width - 0.3)) / 10, height / 2, 0] })),
  ...[0.35, height * 0.5, height - 0.3].map((y) => box(width, 0.12, 0.1, lock ?? c.iron, [0, y, 0])),
  ...(lock === null ? [] : [box(0.5, 0.6, 0.22, lock, [0, 1.15, 0]), box(0.1, 0.2, 0.26, c.darkness, [0, 1.12, 0]), ...[-1, 1].map((side) => box(0.16, height, 0.16, lock, [(side * (width - 0.16)) / 2, height / 2, 0]))]),
]);

/** Legowisko z gałęzi i liści. W forcie leży w nim klucz. */
export const createNest = (key: number | null): BufferGeometry => merge([
  part(new CylinderGeometry(0.75, 0.85, 0.12, 11), c.plankDark, { at: [0, 0.06, 0] }), part(new CylinderGeometry(0.55, 0.6, 0.06, 9), c.straw, { at: [0, 0.14, 0] }),
  ...Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return box(0.62, 0.09, 0.1, i % 3 ? c.plankDark : c.plank, [Math.cos(a) * 0.72, 0.16 + (i % 2) * 0.09, Math.sin(a) * 0.72], [0.12 * (i % 3), -a + Math.PI / 2 + (i % 2 ? 0.25 : -0.25), 0.15]); }),
  ...[0.4, 2.3, 4.4].map((a) => box(0.4, 0.06, 0.06, c.bone, [Math.cos(a) * 0.35, 0.2, Math.sin(a) * 0.35], [0, a * 1.7, 0])),
  ...(key === null ? [] : [part(new TorusGeometry(0.13, 0.04, 5, 10), key, { at: [-0.12, 0.24, 0.05], rotate: [Math.PI / 2, 0, 0] }), box(0.42, 0.06, 0.07, key, [0.18, 0.24, 0.05]), box(0.05, 0.05, 0.16, key, [0.32, 0.24, 0.12])]),
]);
