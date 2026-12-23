import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry } from "three";
import type { StationId } from "../game/data/recipes";
import { palette as c } from "../world/palette";
import { merge, part, roughen } from "./mesh";

// Stanowiska pracy. Przód jest od strony +z, tak jak w skrzyniach.

type Spot = [number, number, number];
const box = (w: number, h: number, d: number, color: number, at: Spot, rotate: Spot = [0, 0, 0]) => part(new BoxGeometry(w, h, d), color, { at, rotate });
const pole = (radius: number, length: number, color: number, at: Spot, rotate: Spot = [0, 0, 0]) => part(new CylinderGeometry(radius, radius, length, 6), color, { at, rotate });
const table = (width: number, deep: number, light: number): BufferGeometry[] => [
  ...[-1, 0, 1].map((i) => box(width, 0.09, deep / 3 - 0.02, i ? light : c.plank, [0, 0.85, (i * deep) / 3])),
  ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(0.11, 0.82, 0.11, c.trunkDark, [x * (width / 2 - 0.12), 0.41, z * (deep / 2 - 0.1)]))),
  box(width - 0.2, 0.08, 0.08, c.trunkDark, [0, 0.3, 0]),
];

function createWorkshop(): BufferGeometry {
  return merge([
    ...table(1.9, 0.9, c.plankLight),
    // Tablica z narzędziami.
    ...[-0.85, 0.85].map((x) => box(0.1, 1.9, 0.1, c.trunkDark, [x, 0.95, -0.48])), box(1.8, 0.75, 0.06, c.plankDark, [0, 1.5, -0.48]),
    pole(0.03, 0.5, c.plankLight, [-0.5, 1.45, -0.42]), box(0.26, 0.13, 0.08, c.rockDark, [-0.5, 1.72, -0.42]), pole(0.03, 0.5, c.plankLight, [0, 1.45, -0.42], [0, 0, 0.25]), box(0.2, 0.2, 0.05, c.rock, [-0.1, 1.68, -0.42], [0, 0, 0.6]), box(0.09, 0.42, 0.04, c.iron, [0.5, 1.5, -0.42]),
    box(0.7, 0.05, 0.16, c.plankLight, [0.35, 0.93, 0.12], [0, 0.4, 0]), pole(0.11, 0.6, c.trunk, [-0.45, 1, 0.05], [0, 0.5, Math.PI / 2]),
  ]);
}

function createLoom(): BufferGeometry {
  return merge([
    ...[-0.75, 0.75].flatMap((x) => [pole(0.07, 2, c.bamboo, [x, 1, -0.1], [0.12, 0, 0]), pole(0.06, 0.9, c.bambooDark, [x, 0.08, 0.1], [Math.PI / 2, 0, 0])]),
    ...[0.55, 1.85].map((y, i) => pole(0.06, 1.7, i ? c.bambooDry : c.bambooDark, [0, y, i ? 0 : -0.16], [0, 0, Math.PI / 2])),
    ...Array.from({ length: 9 }, (_, i) => box(0.03, 1.3, 0.03, c.straw, [-0.56 + i * 0.14, 1.2, -0.08], [0.12, 0, 0])),
    box(1.25, 0.6, 0.05, c.sail, [0, 0.88, -0.1], [0.12, 0, 0]), box(1.25, 0.08, 0.055, c.flag, [0, 1, -0.085], [0.12, 0, 0]), pole(0.035, 1.5, c.trunk, [0, 1.25, 0.02], [0, 0, Math.PI / 2]),
  ]);
}

function createTailorTable(): BufferGeometry {
  return merge([
    ...table(1.8, 0.95, c.plank),
    box(1, 0.04, 0.99, c.sail, [0.2, 0.91, 0]), box(1, 0.42, 0.03, c.sail, [0.2, 0.7, 0.5]), box(1, 0.06, 0.035, c.flag, [0.2, 0.55, 0.502]),
    ...[[c.flag, -0.62, 0.2], [c.straw, -0.45, -0.1], [c.palmLeaf, -0.7, -0.2]].map(([color, x, z]) => pole(0.08, 0.2, color!, [x!, 0.99, z!])), pole(0.13, 0.95, c.thatch, [0.2, 1.04, -0.3], [0, 0, Math.PI / 2]),
  ]);
}

function createKiln(): BufferGeometry {
  const stones = Array.from({ length: 10 }, (_, i) => { const angle = (i / 10) * Math.PI * 2; return part(roughen(new IcosahedronGeometry(0.25, 0), 0.08, 60 + i), i % 2 ? c.rock : c.rockDark, { at: [Math.cos(angle) * 0.82, 0.14, Math.sin(angle) * 0.82] }); });
  return merge([
    ...stones, part(roughen(new CylinderGeometry(0.62, 0.8, 1, 9, 1), 0.04, 71), c.clay, { at: [0, 0.55, 0] }), part(roughen(new ConeGeometry(0.66, 0.6, 9, 1), 0.03, 72), c.clayWet, { at: [0, 1.32, 0] }),
    part(new CylinderGeometry(0.17, 0.2, 0.5, 7), c.brickDark, { at: [0, 1.75, 0] }),
    box(0.56, 0.5, 0.2, c.tar, [0, 0.42, 0.68]), box(0.44, 0.16, 0.12, c.flame, [0, 0.27, 0.74]), box(0.22, 0.14, 0.13, c.flameCore, [0, 0.3, 0.75]), box(0.76, 0.12, 0.22, c.brickDark, [0, 0.72, 0.68]),
  ]);
}

export const stationModels: Record<StationId, () => BufferGeometry> = { workshop: createWorkshop, loom: createLoom, tailor: createTailorTable, kiln: createKiln };
