import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry } from "three";
import type { AnimalId } from "../game/data/animals";
import { palette } from "../world/palette";
import { merge, part } from "./mesh";

/** Zwierzę patrzy w stronę +z. Oczy są osobno, bo świecą w ciemności. */
export interface AnimalModel {
  body: BufferGeometry;
  eyes: BufferGeometry;
}

const legs = (x: number, z: number, height: number, radius: number, color: number) =>
  [-1, 1].flatMap((side) => [-1, 1].map((end) => part(new CylinderGeometry(radius, radius * 0.7, height, 5), color, { at: [side * x, height / 2, end * z] })));
const eyes = (x: number, y: number, z: number, size: number) =>
  merge([-1, 1].map((side) => part(new IcosahedronGeometry(size, 0), palette.nightEyes, { at: [side * x, y, z] })));

/** Dzik bez nóg i oczu. */
export const boarBody = () => merge([
  part(new IcosahedronGeometry(0.5, 1), palette.boar, { at: [0, 0.68, -0.1], scale: [0.78, 0.8, 1.35] }),
  part(new IcosahedronGeometry(0.34, 1), palette.boar, { at: [0, 0.7, 0.62], scale: [0.85, 0.9, 1.1] }),
  part(new CylinderGeometry(0.12, 0.19, 0.36, 6), palette.boarSnout, { at: [0, 0.6, 0.98], rotate: [Math.PI / 2, 0, 0] }),
  // Szczecina na grzbiecie, szable i uszy.
  ...[0, 1, 2, 3, 4].map((i) => part(new ConeGeometry(0.08, 0.26, 4), palette.boarSnout, { at: [0, 1.1 - Math.abs(i - 2) * 0.03, 0.4 - i * 0.24], rotate: [-0.4, 0, 0] })),
  ...[-1, 1].map((side) => part(new ConeGeometry(0.035, 0.24, 4), palette.tusk, { at: [side * 0.17, 0.66, 1], rotate: [0.3, 0, -side * 0.45] })),
  ...[-1, 1].map((side) => part(new ConeGeometry(0.09, 0.24, 4), palette.boar, { at: [side * 0.2, 1.02, 0.52], rotate: [0, 0, -side * 0.35] })),
]);
function createBoar(): AnimalModel {
  return { body: merge([boarBody(), ...legs(0.24, 0.42, 0.5, 0.09, palette.boarSnout)]), eyes: eyes(0.17, 0.82, 0.88, 0.05) };
}

/** Wielki kot bez nóg i oczu. */
export const pantherBody = (fur: number = palette.panther, light: number = palette.pantherLight) => merge([
  part(new IcosahedronGeometry(0.42, 1), fur, { at: [0, 0.82, 0.38], scale: [0.72, 0.8, 1.05] }),
  part(new IcosahedronGeometry(0.4, 1), fur, { at: [0, 0.8, -0.38], scale: [0.66, 0.74, 1.15] }),
  part(new CylinderGeometry(0.16, 0.22, 0.4, 6), fur, { at: [0, 0.98, 0.8], rotate: [0.9, 0, 0] }),
  part(new IcosahedronGeometry(0.25, 1), fur, { at: [0, 1.12, 1.02], scale: [0.95, 0.85, 1.05] }),
  part(new BoxGeometry(0.2, 0.14, 0.18), light, { at: [0, 1.04, 1.25] }),
  ...[-1, 1].map((side) => part(new ConeGeometry(0.08, 0.16, 4), fur, { at: [side * 0.15, 1.36, 0.96] })),
  ...[-1, 1].map((side) => part(new ConeGeometry(0.02, 0.1, 4), palette.tusk, { at: [side * 0.06, 0.95, 1.31], rotate: [Math.PI, 0, 0] })),
  part(new CylinderGeometry(0.05, 0.07, 0.6, 5), fur, { at: [0, 0.86, -1.02], rotate: [1.2, 0, 0] }),
  part(new CylinderGeometry(0.04, 0.05, 0.5, 5), fur, { at: [0, 0.95, -1.44], rotate: [2.1, 0, 0] }),
]);
function createPanther(): AnimalModel {
  return { body: merge([pantherBody(), ...legs(0.2, 0.5, 0.72, 0.085, palette.panther)]), eyes: eyes(0.11, 1.17, 1.24, 0.045) };
}

export const createAnimal = (id: AnimalId): AnimalModel => (id === "boar" ? createBoar() : createPanther());
