import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, TorusGeometry } from "three";
import { palette as c } from "../world/palette";
import { merge, part } from "./mesh";

// Znaleziska z fabuły: tablice, listy, meldunki, obóz Heleny i sejf z Sercem Góry.

type Three = [number, number, number];
const box = (w: number, h: number, d: number, color: number, at: Three, rotate: Three = [0, 0, 0]) => part(new BoxGeometry(w, h, d), color, { at, rotate });
const stand = (top: number, color: number, light: number) => [box(0.62, 0.1, 0.62, color, [0, 0.05, 0]), box(0.42, top - 0.2, 0.42, light, [0, top / 2, 0]), box(0.62, 0.1, 0.62, color, [0, top - 0.05, 0])];

/** Walizka z naklejką, na wpół zasypana piaskiem. */
export const createStoryCase = (): BufferGeometry => merge([
  box(0.95, 0.62, 0.28, c.rust, [0, 0.33, 0], [-0.25, 0, 0.12]), ...[-0.26, 0.26].map((x) => box(0.08, 0.64, 0.3, c.gold, [x, 0.33, 0], [-0.25, 0, 0.12])),
  box(0.26, 0.2, 0.31, c.bone, [0.02, 0.36, 0], [-0.25, 0, 0.12]), part(new TorusGeometry(0.1, 0.025, 5, 8, Math.PI), c.iron, { at: [-0.05, 0.66, -0.09], rotate: [-0.25, 0, 0.12] }),
]);
/** Stojąca tablica z rzędami znaków. */
export const createTablet = (): BufferGeometry => merge([
  box(1, 0.18, 0.6, c.templeDark, [0, 0.09, 0]), box(0.8, 1.15, 0.16, c.temple, [0, 0.72, 0], [-0.1, 0, 0]),
  ...Array.from({ length: 12 }, (_, i) => box(0.1 + (i % 3) * 0.03, 0.09, 0.04, i % 5 === 2 ? c.gold : c.moss, [-0.24 + (i % 3) * 0.24, 1.08 - Math.floor(i / 3) * 0.22, 0.05 + Math.floor(i / 3) * 0.022], [-0.1, 0, (i % 4) * 0.8])),
]);
export const createOldBook = (): BufferGeometry => merge([
  ...stand(0.9, c.plankDark, c.plank), ...[-1, 1].flatMap((side) => [box(0.27, 0.05, 0.38, c.rust, [side * 0.14, 0.95, 0], [0, 0, side * 0.16]), box(0.24, 0.05, 0.34, c.bone, [side * 0.13, 0.99, 0], [0, 0, side * 0.16])]), box(0.03, 0.02, 0.44, c.flag, [0.02, 1.02, 0.04]),
]);
export const createLetter = (): BufferGeometry => merge([
  ...stand(0.8, c.plankDark, c.plank), box(0.36, 0.02, 0.46, c.bone, [0, 0.82, 0], [0, 0.3, 0]), part(new CylinderGeometry(0.05, 0.05, 0.03, 8), c.flag, { at: [0.06, 0.84, 0.12] }), part(new CylinderGeometry(0.05, 0.05, 0.12, 7), c.darkness, { at: [-0.2, 0.86, -0.16] }), part(new ConeGeometry(0.03, 0.34, 4), c.bone, { at: [-0.2, 1.05, -0.16], rotate: [0, 0, 0.4] }),
]);
export const createReport = (): BufferGeometry => merge([
  box(0.9, 0.06, 0.55, c.army, [0, 0.7, 0]), ...[-0.38, 0.38].flatMap((x) => [-0.2, 0.2].map((z) => box(0.06, 0.68, 0.06, c.armyDark, [x, 0.34, z]))), box(0.34, 0.03, 0.42, c.plank, [-0.1, 0.745, 0], [0, 0.2, 0]), box(0.3, 0.02, 0.36, c.bone, [-0.1, 0.77, 0.01], [0, 0.2, 0]), box(0.12, 0.03, 0.05, c.flag, [-0.13, 0.785, -0.1], [0, 0.2, 0]), box(0.24, 0.2, 0.18, c.armyDark, [0.28, 0.83, 0]),
]);
/** Namiot, skrzynka i maszt z proporczykiem, przysypane popiołem. */
export const createCamp = (): BufferGeometry => merge([
  ...[-1, 1].map((side) => box(1.5, 0.07, 1.9, side < 0 ? c.flag : c.amber, [side * 0.5, 0.62, -0.5], [0, 0, side * -0.95])), box(0.07, 1.25, 0.07, c.plankDark, [0, 0.62, 0.42]), box(0.07, 1.25, 0.07, c.plankDark, [0, 0.62, -1.42]),
  box(0.6, 0.42, 0.42, c.plank, [0.95, 0.21, 0.75], [0, 0.4, 0]), box(0.34, 0.03, 0.26, c.bone, [0.95, 0.44, 0.75], [0, 0.7, 0]), box(0.05, 2.1, 0.05, c.iron, [-0.95, 1.05, 0.7]), box(0.42, 0.24, 0.03, c.bone, [-0.73, 1.95, 0.7]), box(0.42, 0.12, 0.035, c.flag, [-0.73, 1.89, 0.7]),
]);
/** Teczki i segregator na zakurzonym biurku polowym. */
export const createStationLog = (): BufferGeometry => merge([
  box(1.1, 0.06, 0.6, c.wreckSteel, [0, 0.72, 0]), ...[-0.48, 0.48].map((x) => box(0.05, 0.7, 0.5, c.iron, [x, 0.35, 0])), box(0.34, 0.07, 0.44, c.flag, [-0.25, 0.79, 0.02], [0, 0.2, 0]),
  box(0.3, 0.02, 0.4, c.bone, [0.2, 0.76, 0.03], [0, -0.3, 0]), box(0.28, 0.02, 0.38, c.bone, [0.3, 0.78, -0.02], [0, 0.4, 0]), part(new ConeGeometry(0.3, 0.12, 6), c.ash, { at: [0.42, 0.78, -0.18] }),
]);
/** Sejsmograf: bęben z papierem, igła i skrzynka z lampką, która dalej świeci. */
export const createSeismograph = (): BufferGeometry => merge([
  box(1.3, 0.08, 0.7, c.wreckSteel, [0, 0.76, 0]), ...[-0.55, 0.55].flatMap((x) => [-0.26, 0.26].map((z) => box(0.07, 0.74, 0.07, c.iron, [x, 0.37, z]))),
  part(new CylinderGeometry(0.2, 0.2, 0.62, 10), c.bone, { at: [-0.16, 1.02, 0], rotate: [0, 0, Math.PI / 2] }), ...[-0.5, 0.18].map((x) => box(0.05, 0.42, 0.3, c.iron, [x, 0.98, 0])),
  ...Array.from({ length: 7 }, (_, i) => box(0.05, 0.012, [0.05, 0.12, 0.2, 0.08, 0.26, 0.14, 0.06][i]!, c.flag, [-0.4 + i * 0.08, 1.222, 0])), box(0.03, 0.03, 0.4, c.gold, [0.02, 1.26, 0.16], [0.2, 0, 0]),
  box(0.34, 0.36, 0.44, c.army, [0.42, 0.98, 0]), box(0.2, 0.12, 0.02, c.darkness, [0.42, 1.04, 0.23]), part(new IcosahedronGeometry(0.035, 0), c.flameCore, { at: [0.52, 0.88, 0.23] }),
]);
/** Uchylony sejf, z którego bije czerwony blask. */
export const createHeartSafe = (): BufferGeometry => merge([
  box(1.1, 1.3, 0.12, c.armyDark, [0, 0.65, -0.4]), ...[-0.5, 0.5].map((x) => box(0.12, 1.3, 0.9, c.armyDark, [x, 0.65, 0])), ...[0.06, 1.24].map((y) => box(1.1, 0.12, 0.9, c.armyDark, [0, y, 0])),
  box(0.94, 1.08, 0.08, c.iron, [0, 0.65, 0.4]), box(0.5, 0.05, 0.02, c.lava, [0, 1.02, 0.45]), box(0.5, 0.05, 0.02, c.lava, [0, 0.28, 0.45]), part(new TorusGeometry(0.17, 0.035, 5, 12), c.gold, { at: [0, 0.65, 0.48] }), part(new CylinderGeometry(0.06, 0.06, 0.12, 8), c.gold, { at: [0, 0.65, 0.47], rotate: [Math.PI / 2, 0, 0] }), part(new IcosahedronGeometry(0.1, 0), c.lava, { at: [0, 1.36, 0] }),
]);
