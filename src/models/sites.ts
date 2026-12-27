import { lidded } from "./lid";
import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, TorusGeometry } from "three";
import { palette as c } from "../world/palette";
import { merge, part, roughen } from "./mesh";
import { meshy } from "./meshy";

// Wejścia na heksach. Drzwi są zawsze od strony +z, około 4,4 m od środka.

const box = (w: number, h: number, d: number, color: number, at: [number, number, number], rotate: [number, number, number] = [0, 0, 0]) => part(new BoxGeometry(w, h, d), color, { at, rotate });
const boulder = (size: number, color: number, at: [number, number, number], seed: number) => part(roughen(new IcosahedronGeometry(size, 1), 0.14, seed), color, { at });

/** Skała z Meshy: szerokość, wysokość i głębokość w metrach. */
const crag = (id: "rockB" | "rockRound", at: [number, number, number], scale: [number, number, number], turn = 0, lean = 0) => meshy(id, { at, scale, rotate: [0, turn, lean] });

/** Skalne wzgórze z grotą, w której głębi czernieje otwór. Bryły, które zatrzymują, są w `mound` w `ruins.ts`. */
export function createCaveMouth(): BufferGeometry {
  const both = [-1, 1] as const;
  return merge([
    // Wzgórze: trzon, ramiona i szczyt.
    crag("rockRound", [0, -0.8, -2.6], [13.5, 11.5, 11], 0.4), crag("rockRound", [-4.6, -0.8, -1.6], [8, 9, 9], 2.1), crag("rockRound", [4.8, -0.8, -2], [8, 8, 9.5], 4),
    crag("rockRound", [-2.2, 4.4, -2.4], [7, 5.6, 6], 0.7), crag("rockRound", [3, 3.6, -3.4], [6.5, 4.6, 5.5], 3.2),
    // Skrzydła, które wychodzą przed otwór i robią przed nim zatokę.
    ...both.flatMap((side) => [crag("rockRound", [side * 4.6, -0.6, 3.3], [4.6, 6.4, 5.4], side), crag("rockRound", [side * 5.2, -0.3, 5.4], [3.4, 2.6, 2.8], side * 1.8), crag("rockB", [side * 7, -0.3, 2.8], [3.2, 2.4, 3], side * 0.6)]),
    // Okap nad wejściem.
    crag("rockRound", [0.2, 3.7, 3.4], [7.4, 4.4, 5.4], 1.2), crag("rockRound", [-2.6, 3.3, 4.2], [3.6, 2.6, 2.8], 0.5), crag("rockRound", [2.7, 3.2, 4.3], [3.4, 2.4, 2.6], 2.4),
    // Słupy groty, a między nimi u góry skała, która zamyka otwór.
    ...both.map((side) => crag("rockRound", [side * 2.95, -0.4, 3.7], [2.7, 4.8, 2.6], 2 + side)), boulder(1.3, c.rockDark, [0, 4.1, 3.5], 9),
    // Kamienie u stóp otworu i przy jego ramionach, żeby brzeg był nierówny.
    ...both.flatMap((side) => [crag("rockRound", [side * 2.05, -0.35, 4.7], [1.3, 1.25, 1.4], side * 1.3 + 1), crag("rockRound", [side * 1.75, 2.25, 4.3], [1.5, 1.3, 1.4], side * 2.2)]),
    // Otwór to czarna bryła wystająca ze skały.
    part(roughen(new IcosahedronGeometry(1, 2), 0.06, 4), c.darkness, { at: [0, 1.25, 3.05], scale: [1.42, 1.6, 1.2] }),
    ...([[-1, 3.7, 5, 0.9], [-0.35, 3.6, 5.2, 0.6], [0.8, 3.7, 5, 1.1], [1.5, 3.6, 4.7, 0.6]] as const).map(([x, y, z, long]) => part(new ConeGeometry(0.2, long, 4), c.rock, { at: [x, y - long / 2 + 0.2, z], rotate: [Math.PI, 0, 0] })),
  ]);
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
export const createStrongbox = (open = false): BufferGeometry => lidded(
  [box(1.3, 0.6, 0.8, c.hatBand, [0, 0.33, 0]), ...[-0.45, 0.45].map((x) => box(0.12, 0.62, 0.86, c.gold, [x, 0.32, 0]))],
  [box(1.36, 0.3, 0.86, c.plankDark, [0, 0.78, 0]), ...[-0.45, 0.45].map((x) => box(0.12, 0.33, 0.92, c.gold, [x, 0.79, 0])), box(0.24, 0.28, 0.1, c.gold, [0, 0.66, 0.44])], open, { y: 0.63, z: -0.42, wide: 1.16, deep: 0.68 });
export const createCrate = (open = false): BufferGeometry => lidded(
  [box(0.95, 0.55, 0.65, c.army, [0, 0.3, 0]), box(0.3, 0.2, 0.02, c.sail, [0, 0.33, 0.335]), ...[-0.36, 0.36].map((x) => box(0.08, 0.54, 0.68, c.armyDark, [x, 0.29, 0]))],
  [box(1, 0.12, 0.7, c.armyDark, [0, 0.635, 0]), ...[-0.36, 0.36].map((x) => box(0.08, 0.14, 0.73, c.army, [x, 0.635, 0]))], open, { y: 0.575, z: -0.34, wide: 0.86, deep: 0.55 });
/** Otwarte pudełko z bateriami. */
export const createBatteryBox = (): BufferGeometry => merge([
  box(0.6, 0.06, 0.42, c.armyDark, [0, 0.03, 0]), box(0.6, 0.26, 0.05, c.army, [0, 0.16, 0.19]), box(0.6, 0.26, 0.05, c.army, [0, 0.16, -0.19]), box(0.05, 0.26, 0.42, c.army, [-0.28, 0.16, 0]), box(0.05, 0.26, 0.42, c.army, [0.28, 0.16, 0]),
  ...[-0.17, 0, 0.17].flatMap((x) => [-0.09, 0.09].flatMap((z) => [part(new CylinderGeometry(0.065, 0.065, 0.26, 8), c.iron, { at: [x, 0.2, z] }), part(new CylinderGeometry(0.067, 0.067, 0.08, 8), c.gold, { at: [x, 0.31, z] })])),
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
/** Stalaktyty: wiszą w dół od punktu zaczepienia w sklepieniu. */
export const createStalactite = (): BufferGeometry => merge(([[0, 0, 0.3, 1.5, 6], [0.34, 0.12, 0.2, 0.9, 5], [-0.26, 0.24, 0.16, 0.65, 5], [0.05, -0.34, 0.14, 0.45, 5]] as const).map(([x, z, wide, long, edges], i) =>
  part(roughen(new ConeGeometry(wide, long, edges, 2), 0.06, 20 + i), i % 2 ? c.rockDark : c.rock, { at: [x, 0.1 - long / 2, z], rotate: [Math.PI, i, 0] })));
/** Głaz z mniejszymi kamieniami u podnóża. */
export const createCaveRock = (look: number): BufferGeometry => merge(look
  ? [boulder(0.85, c.rock, [0, 0.42, 0], 31), boulder(0.42, c.rockDark, [0.72, 0.2, 0.35], 32), boulder(0.3, c.rock, [-0.5, 0.15, 0.7], 33)]
  : [part(roughen(new IcosahedronGeometry(0.8, 1), 0.16, 34), c.rockDark, { at: [0, 0.62, 0], scale: [1, 1.35, 0.9] }), boulder(0.5, c.rock, [-0.62, 0.25, 0.3], 35)]);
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
