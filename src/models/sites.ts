import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, TorusGeometry } from "three";
import { createRng } from "../game/rng";
import { palette as c } from "../world/palette";
import { merge, part, roughen } from "./mesh";

// Wejścia na heksach. Drzwi są zawsze od strony +z, około 4,4 m od środka.

const box = (w: number, h: number, d: number, color: number, at: [number, number, number], rotate: [number, number, number] = [0, 0, 0]) => part(new BoxGeometry(w, h, d), color, { at, rotate });
const boulder = (size: number, color: number, at: [number, number, number], seed: number) => part(roughen(new IcosahedronGeometry(size, 1), 0.14, seed), color, { at });

/** Skalny kopiec z ciemnym otworem. */
export function createCaveMouth(): BufferGeometry {
  return merge([
    boulder(3.7, c.rock, [0, 0.7, -0.9], 1), boulder(2.3, c.rockDark, [-2.7, 0.8, 1], 2), boulder(2.4, c.rock, [2.7, 0.7, 0.8], 3),
    boulder(1.35, c.rockDark, [-2.1, 0.8, 3.2], 4), boulder(1.25, c.rock, [2.1, 0.7, 3.3], 5), boulder(1.7, c.rock, [0, 3.7, 2.1], 6),
    boulder(1, c.rockDark, [-1.5, 2.9, 3], 7), boulder(0.95, c.rock, [1.5, 2.8, 3.1], 8),
    // Otwór to czarna bryła wystająca ze skały.
    part(new CylinderGeometry(1.45, 1.6, 3, 7), c.darkness, { at: [0, 1.1, 2.55], scale: [1, 1, 0.6] }),
    part(new ConeGeometry(0.16, 0.7, 4), c.rock, { at: [-0.5, 2.6, 3.5], rotate: [Math.PI, 0, 0] }), part(new ConeGeometry(0.13, 0.5, 4), c.rock, { at: [0.4, 2.65, 3.5], rotate: [Math.PI, 0, 0] }),
  ]);
}

/** Schodkowa piramida porośnięta mchem. */
export function createTemple(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const w = 8 - i * 1.6;
    parts.push(box(w, 1.25, w, i % 2 ? c.templeDark : c.temple, [0, 0.6 + i * 1.2, -0.4]), box(w + 0.18, 0.14, w + 0.18, c.moss, [0, 1.22 + i * 1.2, -0.4]));
  }
  parts.push(box(2.6, 1.6, 2.2, c.temple, [0, 5.7, -0.4]), box(3, 0.3, 2.6, c.templeDark, [0, 6.6, -0.4]), box(1, 1.1, 0.2, c.darkness, [0, 5.5, 0.72]));
  // Portal w podstawie, z maską nad wejściem.
  parts.push(box(3.4, 3, 1.6, c.templeDark, [0, 1.4, 3.6]), box(1.7, 2.3, 0.3, c.darkness, [0, 1.1, 4.35]), box(2.5, 0.45, 0.6, c.temple, [0, 2.45, 4.4]));
  for (const side of [-1, 1]) parts.push(box(0.55, 2.9, 0.55, c.temple, [side * 1.35, 1.4, 4.45]), box(0.75, 0.3, 0.75, c.moss, [side * 1.35, 2.95, 4.45]), box(0.28, 0.22, 0.12, c.gold, [side * 0.4, 3.2, 4.5]));
  parts.push(box(1.5, 1, 0.4, c.temple, [0, 3.25, 4.25]), box(0.8, 0.16, 0.12, c.darkness, [0, 2.92, 4.48]));
  return merge(parts);
}

/** Róg murów z jedną całą i jedną zawaloną basztą. */
export function createFort(): BufferGeometry {
  const rng = createRng(5), parts: BufferGeometry[] = [];
  const tower = (x: number, height: number) => {
    parts.push(part(new CylinderGeometry(1.35, 1.6, height, 9), c.fort, { at: [x, height / 2 - 0.1, 2] }));
    const teeth = height > 4 ? 8 : 3;
    for (let i = 0; i < teeth; i++) { const a = (i / 8) * Math.PI * 2; parts.push(box(0.5, 0.6, 0.4, c.fortDark, [x + Math.sin(a) * 1.2, height + 0.1, 2 + Math.cos(a) * 1.2], [0, a, 0])); }
  };
  tower(-3, 5);
  tower(3, 2.7);
  parts.push(box(4.6, 3.6, 1.5, c.fort, [0, 1.7, 3.3]), box(1.9, 2.1, 0.3, c.darkness, [0, 1, 4.1]), part(new CylinderGeometry(0.95, 0.95, 0.3, 10), c.darkness, { at: [0, 2.05, 4.1], rotate: [Math.PI / 2, 0, 0] }));
  for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI; parts.push(box(0.36, 0.34, 0.3, c.fortDark, [Math.sin(a) * 1.13, 2.05 + Math.cos(a) * 1.13, 4.15], [0, 0, -a])); }
  for (const x of [-1.8, -0.6, 0.6]) parts.push(box(0.7, 0.6, 0.5, c.fortDark, [x, 3.75, 3.7]));
  parts.push(box(1.3, 2.4, 6, c.fort, [-3.4, 1.1, -1.4]), box(1.3, 1.3, 4.6, c.fortDark, [3.3, 0.55, -0.8], [0, 0.1, 0]), box(6.5, 1.8, 1.2, c.fort, [-0.2, 0.8, -3.7]));
  for (let i = 0; i < 9; i++) parts.push(part(new BoxGeometry(0.6, 0.45, 0.5), i % 2 ? c.fort : c.fortDark, { at: [1.6 + rng() * 2.8, 0.15, 3.6 + rng() * 1.6], rotate: [rng(), rng() * 3, rng()], scale: 0.6 + rng() * 0.7 }));
  return merge(parts);
}

/** Niski betonowy schron z wieżyczką i stalowymi drzwiami. */
export function createBunker(): BufferGeometry {
  const parts: BufferGeometry[] = [
    part(new CylinderGeometry(3.7, 4.6, 2.2, 8), c.concrete, { at: [0, 1, -0.6], rotate: [0, Math.PI / 8, 0] }), part(new CylinderGeometry(3.3, 3.75, 0.5, 8), c.moss, { at: [0, 2.3, -0.6], rotate: [0, Math.PI / 8, 0] }),
    part(new CylinderGeometry(1.4, 1.6, 0.9, 8), c.concreteDark, { at: [0, 2.9, -0.9] }), box(2, 0.26, 0.4, c.darkness, [0, 3, 0.35]), part(new CylinderGeometry(0.13, 0.13, 1.9, 6), c.iron, { at: [0, 3, 1.1], rotate: [Math.PI / 2, 0, 0] }),
    box(3, 2.7, 1.7, c.concrete, [0, 1.25, 3.4]), box(3.4, 0.35, 2.1, c.concreteDark, [0, 2.7, 3.4]), box(1.5, 2.1, 0.2, c.darkness, [0, 1.05, 4.22]),
    // Uchylone drzwi i worki z piaskiem.
    box(0.14, 2, 1.3, c.rust, [0.95, 1, 4.75], [0, 0.5, 0]),
  ];
  for (let i = 0; i < 10; i++) parts.push(part(new IcosahedronGeometry(0.38, 0), i % 2 ? c.sandbag : c.wetSand, { at: [(i < 5 ? -1 : 1) * (1.9 + (i % 5 % 3) * 0.6), 0.2 + (i % 5 > 2 ? 0.36 : 0), 4.3], scale: [1.2, 0.6, 0.8] }));
  return merge(parts);
}

// Rzeczy we wnętrzach.

export const createTar = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.75, 0.8, 0.06, 9), c.tar, { at: [0, 0.08, 0] }), part(new IcosahedronGeometry(0.28, 1), c.tarShine, { at: [0.1, 0.1, 0.1], scale: [1.3, 0.7, 1.1] }), part(new IcosahedronGeometry(0.16, 1), c.tarShine, { at: [-0.4, 0.09, -0.2], scale: [1, 0.6, 1] }),
]);
export const createUrn = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.42, 0.26, 0.7, 8), c.clay, { at: [0, 0.4, 0] }), part(new CylinderGeometry(0.24, 0.42, 0.25, 8), c.clay, { at: [0, 0.87, 0] }), part(new CylinderGeometry(0.31, 0.26, 0.12, 8), c.gold, { at: [0, 1.04, 0] }), part(new CylinderGeometry(0.44, 0.43, 0.1, 8), c.snakeBand, { at: [0, 0.62, 0] }),
]);
export const createAltar = (): BufferGeometry => merge([
  box(1.5, 0.3, 1.1, c.templeDark, [0, 0.15, 0]), box(1.1, 0.6, 0.8, c.temple, [0, 0.55, 0]), box(1.4, 0.18, 1, c.templeDark, [0, 0.93, 0]),
  part(new ConeGeometry(0.22, 0.75, 4), c.obsidian, { at: [0, 1.35, 0], rotate: [0.12, 0.5, 0] }), part(new ConeGeometry(0.13, 0.4, 4), c.obsidianLight, { at: [0.28, 1.18, 0.1], rotate: [0, 0.2, -0.35] }),
  box(0.14, 0.14, 0.1, c.gold, [-0.3, 0.6, 0.42]), box(0.14, 0.14, 0.1, c.gold, [0.3, 0.6, 0.42]),
]);
export const createBarrel = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.4, 0.33, 0.45, 9), c.plank, { at: [0, 0.27, 0] }), part(new CylinderGeometry(0.33, 0.4, 0.45, 9), c.plank, { at: [0, 0.72, 0] }),
  part(new CylinderGeometry(0.42, 0.42, 0.08, 9), c.iron, { at: [0, 0.35, 0] }), part(new CylinderGeometry(0.42, 0.42, 0.08, 9), c.iron, { at: [0, 0.65, 0] }), part(new CylinderGeometry(0.29, 0.29, 0.05, 9), c.plankDark, { at: [0, 0.95, 0] }),
]);
export const createStrongbox = (): BufferGeometry => merge([
  box(1.3, 0.6, 0.8, c.hatBand, [0, 0.33, 0]), box(1.36, 0.3, 0.86, c.plankDark, [0, 0.76, 0]), box(0.12, 0.95, 0.92, c.gold, [-0.45, 0.47, 0]), box(0.12, 0.95, 0.92, c.gold, [0.45, 0.47, 0]), box(0.24, 0.28, 0.1, c.gold, [0, 0.6, 0.44]),
]);
export const createCrate = (): BufferGeometry => merge([
  box(0.95, 0.55, 0.65, c.army, [0, 0.3, 0]), box(1, 0.12, 0.7, c.armyDark, [0, 0.62, 0]), box(0.3, 0.2, 0.02, c.sail, [0, 0.33, 0.335]), box(0.08, 0.6, 0.68, c.armyDark, [-0.36, 0.3, 0]), box(0.08, 0.6, 0.68, c.armyDark, [0.36, 0.3, 0]),
]);
export const createLocker = (): BufferGeometry => merge([
  box(1, 1.9, 0.6, c.concreteDark, [0, 0.97, 0]), box(0.44, 1.7, 0.05, c.army, [-0.23, 0.97, 0.31]), box(0.44, 1.7, 0.05, c.army, [0.23, 0.97, 0.31]), box(0.06, 0.2, 0.08, c.gold, [0.06, 1, 0.36]), box(0.3, 0.04, 0.07, c.darkness, [-0.23, 1.6, 0.33]), box(0.3, 0.04, 0.07, c.darkness, [0.23, 1.6, 0.33]),
]);
/** Silnik z ciężarówki na drewnianym koźle. */
export const createMotor = (): BufferGeometry => merge([
  box(1.1, 0.14, 0.12, c.plankDark, [0, 0.3, 0.28]), box(1.1, 0.14, 0.12, c.plankDark, [0, 0.3, -0.28]), ...[-0.45, 0.45].flatMap((x) => [-0.28, 0.28].map((z) => box(0.12, 0.3, 0.12, c.plankDark, [x, 0.15, z]))),
  box(0.85, 0.42, 0.5, c.iron, [0, 0.58, 0]), box(0.75, 0.16, 0.34, c.rust, [0, 0.87, 0]), ...[-0.24, 0, 0.24].map((x) => box(0.1, 0.1, 0.4, c.concrete, [x, 0.97, 0])),
  part(new CylinderGeometry(0.2, 0.2, 0.08, 10), c.concreteDark, { at: [0.48, 0.58, 0], rotate: [0, 0, Math.PI / 2] }), box(0.16, 0.22, 0.14, c.gold, [-0.2, 0.6, 0.3]),
]);

export const createSpider = (): BufferGeometry => merge([
  part(new IcosahedronGeometry(0.3, 1), c.spider, { at: [0, 0.32, -0.2], scale: [1, 0.85, 1.2] }), part(new IcosahedronGeometry(0.17, 0), c.spider, { at: [0, 0.27, 0.22] }), box(0.16, 0.05, 0.22, c.snake, [0, 0.58, -0.2]),
  ...[0, 1, 2, 3].flatMap((i) => [-1, 1].flatMap((side) => {
    const z = -0.28 + i * 0.2;
    return [box(0.42, 0.045, 0.045, c.spider, [side * 0.36, 0.42, z], [0, 0, side * 0.5]), box(0.05, 0.5, 0.045, c.snake, [side * 0.62, 0.26, z + (i - 1.5) * 0.08], [0, 0, side * 0.3])];
  })),
]);
/** Płyta w podłodze, wyraźnie inna niż reszta. */
export const createDartTrap = (): BufferGeometry => merge([
  box(1.15, 0.08, 1.15, c.templeDark, [0, 0.09, 0]), box(0.95, 0.08, 0.95, c.snake, [0, 0.13, 0]), box(0.5, 0.05, 0.5, c.snakeBand, [0, 0.17, 0], [0, Math.PI / 4, 0]), box(0.2, 0.04, 0.2, c.darkness, [0, 0.2, 0]),
]);
export const createBrokenFloor = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.85, 0.9, 0.05, 8), c.darkness, { at: [0, 0.08, 0] }),
  ...[0, 1, 2, 3, 4].map((i) => box(1.1 - (i % 2) * 0.3, 0.06, 0.2, i % 2 ? c.plank : c.plankDark, [(i % 2 ? 0.35 : -0.3), 0.13, -0.6 + i * 0.3], [0, i * 0.16 - 0.3, 0.1 * (i % 2 ? 1 : -1)])),
]);
export const createMine = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.45, 0.52, 0.16, 10), c.armyDark, { at: [0, 0.12, 0] }), part(new CylinderGeometry(0.2, 0.24, 0.12, 8), c.rust, { at: [0, 0.25, 0] }),
  ...[0, 1, 2].map((i) => part(new CylinderGeometry(0.025, 0.025, 0.2, 4), c.snake, { at: [Math.cos(i * 2.1) * 0.12, 0.38, Math.sin(i * 2.1) * 0.12] })),
  box(0.9, 0.03, 0.1, c.snakeBand, [0, 0.21, 0.1], [0, 0.4, 0]),
]);

export const createBones = (): BufferGeometry => merge([
  part(new IcosahedronGeometry(0.17, 1), c.bone, { at: [0.1, 0.18, 0.1] }), box(0.17, 0.1, 0.12, c.bone, [0.1, 0.08, 0.2]), box(0.05, 0.05, 0.03, c.darkness, [0.04, 0.19, 0.26]), box(0.05, 0.05, 0.03, c.darkness, [0.16, 0.19, 0.26]),
  ...[0, 1, 2, 3].map((i) => part(new CylinderGeometry(0.03, 0.03, 0.5 - i * 0.05, 4), c.bone, { at: [-0.25 + i * 0.05, 0.08, -0.25 + i * 0.14], rotate: [Math.PI / 2, i * 0.5, 0.9] })),
]);
export const createStalagmite = (): BufferGeometry => merge([
  part(roughen(new ConeGeometry(0.34, 1.7, 6, 2), 0.1, 3), c.rock, { at: [0, 0.8, 0] }), part(roughen(new ConeGeometry(0.22, 0.9, 5, 1), 0.1, 4), c.rockDark, { at: [0.32, 0.42, 0.12] }), part(roughen(new ConeGeometry(0.17, 0.6, 5, 1), 0.1, 5), c.rock, { at: [-0.24, 0.28, 0.26] }),
]);
export const createStatue = (): BufferGeometry => merge([
  box(0.85, 0.35, 0.85, c.templeDark, [0, 0.18, 0]), box(0.62, 0.9, 0.55, c.temple, [0, 0.8, 0]), box(0.74, 0.62, 0.65, c.templeDark, [0, 1.56, 0]), box(0.95, 0.14, 0.75, c.moss, [0, 1.94, 0]),
  box(0.15, 0.12, 0.06, c.gold, [-0.18, 1.64, 0.34]), box(0.15, 0.12, 0.06, c.gold, [0.18, 1.64, 0.34]), box(0.42, 0.12, 0.06, c.darkness, [0, 1.4, 0.34]),
]);
export const createCannon = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.15, 0.22, 1.3, 8), c.iron, { at: [0, 0.55, 0.05], rotate: [Math.PI / 2 - 0.12, 0, 0] }), box(0.4, 0.24, 0.9, c.plankDark, [0, 0.33, -0.1]),
  ...[-1, 1].flatMap((side) => [-0.3, 0.25].map((z) => part(new CylinderGeometry(0.17, 0.17, 0.1, 8), c.plank, { at: [side * 0.27, 0.18, z], rotate: [0, 0, Math.PI / 2] }))),
]);
export const createPipes = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.3, 0.3, 0.9, 9), c.rust, { at: [0, 0.5, 0] }), part(new CylinderGeometry(0.32, 0.32, 0.06, 9), c.iron, { at: [0, 0.75, 0] }), part(new CylinderGeometry(0.09, 0.09, 2.6, 6), c.concreteDark, { at: [0.32, 1.35, -0.12] }), part(new CylinderGeometry(0.07, 0.07, 2.6, 6), c.rust, { at: [-0.32, 1.35, -0.16] }),
  part(new TorusGeometry(0.16, 0.03, 4, 8), c.snake, { at: [0.32, 1.3, 0.05] }),
]);
/** Framuga wyjścia. Jasne światło dnia za nią dodaje samo wnętrze. */
export const createExit = (): BufferGeometry => merge([
  box(0.3, 2.7, 0.35, c.plankDark, [-1.05, 1.35, 0]), box(0.3, 2.7, 0.35, c.plankDark, [1.05, 1.35, 0]), box(2.6, 0.35, 0.4, c.plankDark, [0, 2.75, 0]),
]);
