import { BoxGeometry, type BufferGeometry, CylinderGeometry, IcosahedronGeometry, TorusGeometry } from "three";
import { palette as c } from "../world/palette";
import { merge, part } from "./mesh";

// Posągi ludu wysp. Przód jest po stronie +z.

const box = (w: number, h: number, d: number, color: number, at: [number, number, number], rotate: [number, number, number] = [0, 0, 0]) => part(new BoxGeometry(w, h, d), color, { at, rotate });

/** Wyryta spirala jak młody liść paproci: duży łuk, mniejszy w środku i oczko. `side` odwraca ją w lustrze. */
const spiral = (x: number, y: number, z: number, size: number, side: number, color: number) => [
  part(new TorusGeometry(size, size * 0.17, 4, 11, 4.7), color, { at: [x, y, z], rotate: [0, side < 0 ? Math.PI : 0, 0.5 * side] }),
  part(new TorusGeometry(size * 0.5, size * 0.16, 4, 8, 4.4), color, { at: [x + side * size * 0.14, y, z], rotate: [0, side < 0 ? Math.PI : 0, 2.4 * side] }),
  part(new IcosahedronGeometry(size * 0.2, 0), color, { at: [x + side * size * 0.16, y, z] }),
];

/** Rzeźbiony strażnik z symbolami w stylu maoryskim: spirale na twarzy, piersi i cokole, oczy z muszli i wysunięty język. */
export const createTiki = (): BufferGeometry => merge([
  box(1.5, 0.4, 1.3, c.rockDark, [0, 0.12, 0]), part(new CylinderGeometry(0.56, 0.66, 0.5, 8), c.templeDark, { at: [0, 0.55, 0] }),
  // Tułów z rękami na brzuchu.
  box(1.02, 1.15, 0.8, c.mahogany, [0, 1.36, 0]), ...[-1, 1].flatMap((side) => [
    box(0.24, 0.85, 0.36, c.mahogany, [side * 0.6, 1.5, 0.08], [0.15, 0, side * 0.08]), box(0.5, 0.2, 0.2, c.mahogany, [side * 0.32, 1.14, 0.46], [0, 0, side * 0.35]),
    ...spiral(side * 0.26, 1.62, 0.42, 0.18, side, c.bone),
    // Twarz.
    ...spiral(side * 0.36, 2.27, 0.52, 0.17, side, c.bone), part(new CylinderGeometry(0.15, 0.15, 0.08, 9), c.bone, { at: [side * 0.27, 2.68, 0.5], rotate: [Math.PI / 2, 0, 0] }), part(new CylinderGeometry(0.07, 0.07, 0.1, 7), c.darkness, { at: [side * 0.27, 2.68, 0.52], rotate: [Math.PI / 2, 0, 0] }),
    box(0.44, 0.1, 0.16, c.templeDark, [side * 0.27, 2.88, 0.5], [0, 0, side * 0.28]),
  ]),
  box(1.24, 1.12, 0.92, c.mahogany, [0, 2.46, 0]), box(0.2, 0.42, 0.24, c.templeDark, [0, 2.52, 0.54]), box(0.6, 0.18, 0.1, c.darkness, [0, 2.1, 0.46]), box(0.2, 0.34, 0.1, c.rust, [0, 1.98, 0.53]),
  // Pióropusz z kamienia i mech.
  box(1.4, 0.2, 1.04, c.templeDark, [0, 3.1, 0]), ...[-2, -1, 0, 1, 2].map((i) => box(0.22, 0.62 - Math.abs(i) * 0.1, 0.16, i % 2 ? c.templeDark : c.mahogany, [i * 0.27, 3.44 - Math.abs(i) * 0.05, 0], [0, 0, -i * 0.13])), box(0.6, 0.06, 0.7, c.moss, [-0.34, 3.22, -0.15]), box(0.5, 0.06, 0.4, c.moss, [0.42, 0.34, 0.4]),
]);

/** Kamienna głowa jak z Wyspy Wielkanocnej, wkopana w ziemię po ramiona. */
export const createMoai = (): BufferGeometry => merge([
  box(1.5, 0.75, 0.95, c.rockDark, [0, 0.25, -0.05], [-0.06, 0, 0]), box(0.95, 0.5, 0.8, c.rock, [0, 0.75, 0], [-0.06, 0, 0]),
  box(1.08, 2.15, 1, c.rock, [0, 1.95, -0.05], [-0.09, 0, 0]), box(1.02, 0.4, 0.42, c.rock, [0, 1.05, 0.42], [-0.05, 0, 0]),
  // Ciężkie czoło, cień oczu, długi nos i zaciśnięte usta.
  box(1.14, 0.3, 0.42, c.rock, [0, 2.6, 0.42], [-0.09, 0, 0]), ...[-1, 1].flatMap((side) => [box(0.36, 0.22, 0.06, c.rockDark, [side * 0.31, 2.36, 0.46], [-0.09, 0, 0]), box(0.13, 0.95, 0.34, c.rockDark, [side * 0.6, 2, -0.05], [-0.09, 0, 0])]),
  box(0.26, 0.85, 0.34, c.rock, [0, 2.05, 0.56], [-0.2, 0, 0]), box(0.4, 0.17, 0.3, c.rockDark, [0, 1.68, 0.62], [-0.09, 0, 0]), box(0.62, 0.1, 0.1, c.rockDark, [0, 1.4, 0.52], [-0.05, 0, 0]),
  box(1, 0.14, 0.95, c.rockDark, [0, 3.05, -0.15], [-0.09, 0, 0]), box(0.5, 0.05, 0.6, c.moss, [0.2, 3.14, -0.2], [-0.09, 0, 0]),
]);
