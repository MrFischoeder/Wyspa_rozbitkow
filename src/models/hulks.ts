import { lidded } from "./lid";
import { BoxGeometry, BufferGeometry, CylinderGeometry, IcosahedronGeometry } from "three";
import { createRng } from "../game/rng";
import { palette as c } from "../world/palette";
import { merge, part } from "./mesh";

type V = [number, number, number];
const box = (w: number, h: number, d: number, color: number, at: V, rotate: V = [0, 0, 0]) => part(new BoxGeometry(w, h, d), color, { at, rotate });

/** Otwarty kontener. Drzwi są z prawej. */
export function createContainer(): BufferGeometry {
  const wall = c.buoy, dark = c.rust;
  return merge([
    box(6, 0.14, 2.4, dark, [0, 0.12, 0]), box(6, 0.1, 2.4, wall, [0, 2.55, 0]), box(0.1, 2.4, 2.4, wall, [-2.95, 1.35, 0]),
    ...[-1, 1].flatMap((side) => [box(6, 2.4, 0.07, wall, [0, 1.35, side * 1.16]), ...Array.from({ length: 9 }, (_, i) => box(0.2, 2.25, 0.07, i % 4 === 1 ? dark : wall, [-2.6 + i * 0.65, 1.35, side * 1.22])),
      box(0.16, 2.6, 0.16, dark, [2.95, 1.35, side * 1.15]), box(0.16, 2.6, 0.16, dark, [-2.95, 1.35, side * 1.15])]),
    // Drzwi odchylone na boki.
    box(1.15, 2.35, 0.08, wall, [3.35, 1.35, 1.62], [0, -0.95, 0]), box(1.15, 2.35, 0.08, dark, [3.45, 1.35, -1.5], [0, 0.75, 0]),
    box(1.2, 0.5, 0.03, c.sail, [-0.6, 1.75, 1.28]), box(0.05, 2, 2.2, c.darkness, [0.6, 1.2, 0]),
  ]);
}

/** Walizka. Z otwartej wystają ubrania. */
export const createSuitcase = (open = false): BufferGeometry => lidded(
  [box(0.7, 0.24, 0.5, c.mahogany, [0, 0.13, 0]), box(0.2, 0.05, 0.05, c.iron, [0, 0.16, 0.27]), ...(open ? [box(0.55, 0.08, 0.38, c.flag, [0, 0.27, 0]), box(0.25, 0.09, 0.2, c.sail, [0.12, 0.3, 0.08])] : [box(0.14, 0.03, 0.1, c.sail, [0.2, 0.25, 0.27])])],
  [box(0.7, 0.08, 0.5, c.mahogany, [0, 0.29, 0]), ...[-0.22, 0.22].map((x) => box(0.06, 0.1, 0.52, c.trunkDark, [x, 0.29, 0]))], open, { y: 0.25, z: -0.25, wide: 0.62, deep: 0.42 });
/** Drewniana skrzynia ładunkowa. */
export const createShipBox = (open = false): BufferGeometry => lidded(
  [box(1, 0.8, 0.8, c.plankLight, [0, 0.42, 0]), ...[-0.42, 0.42].flatMap((x) => [-0.4, 0.4].map((z) => box(0.12, 0.8, 0.05, c.plankDark, [x, 0.42, z * 1.03]))), box(1.04, 0.1, 0.05, c.plankDark, [0, 0.42, 0.42], [0, 0, 0.65])],
  [box(1.06, 0.07, 0.86, c.plank, [0, 0.86, 0]), ...[-0.3, 0.3].map((x) => box(0.1, 0.04, 0.88, c.plankDark, [x, 0.91, 0]))], open, { y: 0.825, z: -0.42, wide: 0.88, deep: 0.68 });

/** Czerwona skrzynka z narzędziami. */
export const createToolbox = (open = false): BufferGeometry => lidded(
  [box(0.8, 0.3, 0.42, c.flag, [0, 0.17, 0]), ...(open ? [box(0.5, 0.12, 0.02, c.wreckSteel, [-0.05, 0.37, 0.06], [0, 0.15, 0.1]), box(0.14, 0.14, 0.05, c.plankLight, [0.25, 0.39, 0.06])] : [])],
  [box(0.82, 0.08, 0.44, c.flag, [0, 0.36, 0]), box(0.5, 0.04, 0.05, c.iron, [0, 0.47, 0]), ...[-0.22, 0.22].map((x) => box(0.04, 0.08, 0.05, c.iron, [x, 0.43, 0])), box(0.1, 0.1, 0.03, c.gold, [0, 0.33, 0.23])], open, { y: 0.32, z: -0.21, wide: 0.72, deep: 0.34 });
/** Kupka zardzewiałego złomu: blachy, rury i pręty. */
export function createScrapPile({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), colors = [c.rust, c.wreckSteel, c.wreckSteelDark, c.iron];
  return merge([
    ...Array.from({ length: 6 }, (_, i) => box(0.35 + rng() * 0.3, 0.04, 0.25 + rng() * 0.25, colors[i % 4]!, [(rng() - 0.5) * 0.6, 0.06 + i * 0.05, (rng() - 0.5) * 0.6], [(rng() - 0.5) * 0.8, rng() * 3, (rng() - 0.5) * 0.8])),
    ...[0.3, 1.5, 2.4].map((turn, i) => part(new CylinderGeometry(0.05, 0.05, 0.9, 6), colors[(i * 2) % 4]!, { at: [(i - 1) * 0.12, 0.22 + i * 0.07, 0.1], rotate: [0.15, turn, Math.PI / 2 - 0.25] })), part(new CylinderGeometry(0.17, 0.17, 0.06, 8), c.iron, { at: [0.35, 0.2, -0.2], rotate: [1, 0, 0.4] }),
  ]);
}
/** Dwa kanistry: czerwony stoi, zielony leży. */
export const createFuelCan = (): BufferGeometry => merge([
  box(0.4, 0.55, 0.2, c.flag, [-0.15, 0.28, 0]), box(0.28, 0.06, 0.06, c.iron, [-0.18, 0.62, 0]), box(0.09, 0.12, 0.09, c.gold, [0.01, 0.59, 0]), box(0.42, 0.06, 0.22, c.rust, [-0.15, 0.3, 0]),
  box(0.55, 0.2, 0.4, c.army, [0.35, 0.11, 0.2], [0, 0.6, 0]), box(0.12, 0.08, 0.08, c.iron, [0.58, 0.12, 0.02], [0, 0.6, 0]),
]);
/** Czerwona beczka paliwa z obręczami. */
export const createFuelDrum = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.36, 0.36, 0.95, 10), c.flag, { at: [0, 0.48, 0] }), ...[0.05, 0.34, 0.63, 0.93].map((y) => part(new CylinderGeometry(0.385, 0.385, 0.06, 10), c.rust, { at: [0, y, 0] })),
  part(new CylinderGeometry(0.06, 0.06, 0.06, 6), c.gold, { at: [0.18, 0.98, 0.05] }), box(0.3, 0.26, 0.04, c.gold, [0, 0.48, 0.35]),
]);
/** Kanister wyrzucony przez morze: przewrócony, w piasku i wodorostach. */
export const createWashedCan = (): BufferGeometry => merge([
  box(0.6, 0.24, 0.44, c.flag, [0, 0.12, 0], [0.12, 0.3, 0.16]), box(0.14, 0.1, 0.1, c.gold, [0.36, 0.2, -0.16], [0, 0.3, 0.16]), box(0.62, 0.06, 0.1, c.rust, [0, 0.24, 0], [0.12, 0.3, 0.16]),
  ...[0.4, 2, 3.7, 5].map((a) => box(0.4, 0.04, 0.08, c.kelp, [Math.cos(a) * 0.42, 0.04, Math.sin(a) * 0.36], [0, a, 0])),
]);
/** Złoże ropy: czarna kałuża z bąblami, otoczona kamieniami. */
export const createOilSeep = (): BufferGeometry => merge([
  part(new CylinderGeometry(1.05, 1.2, 0.08, 11), c.tar, { at: [0, 0.05, 0] }), part(new CylinderGeometry(0.5, 0.55, 0.03, 9), c.wreckSteelDark, { at: [0.2, 0.1, -0.1] }),
  ...[[0.3, 0.2, 0.16], [-0.35, -0.2, 0.11], [0.05, -0.5, 0.09], [-0.4, 0.45, 0.07]].map(([x, z, r]) => part(new IcosahedronGeometry(r!, 1), c.tar, { at: [x!, 0.1, z!] })),
  ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2 + (i % 3) * 0.12, r = 0.17 + (i % 4) * 0.05; return part(new IcosahedronGeometry(r, 0), i % 2 ? c.rockDark : c.rock, { at: [Math.cos(a) * 1.2, r * 0.45, Math.sin(a) * 1.2], rotate: [i, i * 2, 0] }); }),
]);
/** Zardzewiały silnik okrętowy ze śrubą. */
export const createWreckEngine = (): BufferGeometry => merge([
  box(1, 0.5, 0.55, c.wreckSteelDark, [0, 0.36, 0], [0, 0, 0.08]), box(0.8, 0.22, 0.4, c.rust, [0, 0.72, 0], [0, 0, 0.08]), ...[-0.27, 0, 0.27].map((x) => part(new CylinderGeometry(0.09, 0.1, 0.2, 7), c.iron, { at: [x, 0.9 + x * 0.08, 0] })),
  part(new CylinderGeometry(0.05, 0.05, 0.8, 6), c.iron, { at: [0.8, 0.3, 0], rotate: [0, 0, Math.PI / 2] }), ...[0, Math.PI / 2].map((turn) => box(0.06, 0.62, 0.16, c.gold, [1.18, 0.32, 0], [turn, 0.3, 0])), box(1.2, 0.08, 0.7, c.rust, [0, 0.06, 0]),
]);
/** Zwój przewodów na kawałku blachy. */
export const createWiring = (): BufferGeometry => merge([
  box(0.6, 0.05, 0.45, c.wreckSteelDark, [0, 0.03, 0], [0, 0.4, 0]),
  ...[c.flag, c.gold, c.door].flatMap((color, k) => Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2, r = 0.2 + k * 0.05; return part(new CylinderGeometry(0.025, 0.025, r * 0.95, 4), color, { at: [Math.cos(a) * r, 0.09 + k * 0.04, Math.sin(a) * r], rotate: [Math.PI / 2, 0, a] }); })),
  box(0.5, 0.03, 0.03, c.flag, [0.4, 0.05, 0.15], [0, 0.5, 0]), box(0.45, 0.03, 0.03, c.gold, [-0.35, 0.05, -0.2], [0, 0.8, 0]),
]);
/** Wyrwany pulpit z zegarami. */
export const createConsole = (): BufferGeometry => merge([
  box(0.95, 0.35, 0.45, c.wreckSteelDark, [0, 0.18, 0]), box(0.95, 0.42, 0.08, c.iron, [0, 0.5, -0.12], [-0.5, 0, 0]),
  ...[-0.3, 0, 0.3].map((x, i) => part(new CylinderGeometry(0.1, 0.1, 0.03, 9), i === 1 ? c.pond : c.sail, { at: [x, 0.54, -0.06], rotate: [Math.PI / 2 - 0.5, 0, 0] })),
  ...[-0.36, -0.18, 0.18, 0.36].map((x, i) => box(0.06, 0.05, 0.06, i % 2 ? c.flag : c.gold, [x, 0.37, 0.12])),
]);
/** Pęknięty panel oparty o ziemię. */
export const createWreckPanel = (): BufferGeometry => merge([
  box(1.3, 0.07, 0.9, c.wreckSteel, [0, 0.36, 0], [0.7, 0, 0]), ...[-0.42, 0, 0.42].flatMap((x) => [-0.2, 0.2].map((z) => box(0.38, 0.05, 0.36, c.solar, [x, 0.4 - z * 0.64, z * 0.76 + 0.03], [0.7, 0, 0]))), box(0.08, 0.5, 0.08, c.rust, [0.4, 0.25, -0.35]),
]);
/** Zardzewiała sprężarka: zbiornik, silnik, koło pasowe i zegar. */
export const createWreckCompressor = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.3, 0.3, 1.1, 9), c.rust, { at: [0, 0.42, 0], rotate: [0, 0, Math.PI / 2] }), ...[-0.4, 0.4].map((x) => box(0.1, 0.2, 0.5, c.iron, [x, 0.1, 0])),
  box(0.42, 0.32, 0.36, c.iron, [-0.2, 0.84, 0]), part(new CylinderGeometry(0.2, 0.2, 0.08, 9), c.tar, { at: [0.22, 0.86, 0], rotate: [Math.PI / 2, 0, 0] }), part(new CylinderGeometry(0.09, 0.09, 0.05, 8), c.sail, { at: [0.42, 0.78, 0.12], rotate: [Math.PI / 2, 0, 0] }),
]);
/** Radio pokładowe z anteną. */
export const createWreckRadio = (): BufferGeometry => merge([
  box(0.62, 0.36, 0.3, c.army, [0, 0.18, 0]), box(0.26, 0.24, 0.03, c.iron, [-0.14, 0.18, 0.16]), box(0.2, 0.08, 0.03, c.sail, [0.17, 0.25, 0.16]), ...[0.1, 0.23].map((x) => box(0.05, 0.05, 0.05, c.gold, [x, 0.12, 0.17])),
  box(0.03, 0.75, 0.03, c.iron, [0.25, 0.7, -0.08], [0, 0, -0.35]),
]);
