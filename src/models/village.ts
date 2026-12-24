import { BoxGeometry, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry } from "three";
import { palette as c } from "../world/palette";
import { PEN, ruinShape } from "../world/ruins";
import { createFlames, createTorchFlame } from "./flames";
import { merge, part } from "./mesh";
import { meshy } from "./meshy";
import { stationModels } from "./stations";

// To, co w osadzie nie jest zwykłą bryłą: strzechy, ognisko z garnkiem, krosno, ogród, dzwon i krzyż.

type V3 = [number, number, number];
const box = (color: number, w: number, h: number, d: number, at: V3, rotate: V3 = [0, 0, 0]) => part(new BoxGeometry(w, h, d), color, { at, rotate });
const rod = (color: number, top: number, bottom: number, h: number, at: V3, rotate: V3 = [0, 0, 0], sides = 5) => part(new CylinderGeometry(top, bottom, h, sides), color, { at, rotate });
const ball = (color: number, r: number, at: V3, scale: V3 = [1, 1, 1]) => part(new IcosahedronGeometry(r, 1), color, { at, scale });

/** Posłania pod tylną ścianą. */
const beds = () => [...[-1.35, 1.35].map((x) => box(c.straw, 1, 0.16, 2, [x, 0.1, -1.1])), ...[-1.35, 1.35].map((x) => box(c.hide, 0.9, 0.05, 1.1, [x, 0.2, -0.75]))];
/** Okrągła chata ze strzechą i długi dom wodza. Ściany do chodzenia są w `village` w `ruins.ts`, więc rozmiary muszą się zgadzać. */
const hut = () => [meshy("hutBody", { scale: 1.08 }), ...beds()];
const chiefHut = () => {
  // Ściany z mat: projekt miał je niebieskawe, a tu mają kolor suchej trzciny.
  const house = meshy("chiefHutBody"), colors = house.getAttribute("color"), color = new Color(), mat = new Color(c.straw);
  for (let i = 0; i < colors.count; i++) {
    color.fromBufferAttribute(colors, i);
    if (color.b < color.r * 0.55) continue;
    const light = 0.6 + (Math.floor(i / 3) % 3) * 0.08;
    colors.setXYZ(i, mat.r * light, mat.g * light, mat.b * light);
  }
  return [house, ...beds()];
};
const hearth = () => [
  ...Array.from({ length: 9 }, (_, i) => ball(i % 2 ? c.rock : c.rockDark, 0.27, [Math.sin(i * 0.7) * 0.85, 0.12, Math.cos(i * 0.7) * 0.85], [1, 0.8, 1])),
  ...[0, 2.1, 4.2].flatMap((a) => [rod(c.trunkDark, 0.07, 0.09, 1.1, [Math.sin(a) * 0.25, 0.18, Math.cos(a) * 0.25], [Math.PI / 2 - 0.25, a, 0]), rod(c.trunk, 0.04, 0.05, 2.5, [Math.sin(a) * 0.52, 1.15, Math.cos(a) * 0.52], [Math.cos(a) * -0.42, 0, Math.sin(a) * 0.42])]),
  rod(c.iron, 0.015, 0.015, 0.8, [0, 1.85, 0]), ball(c.iron, 0.42, [0, 1.15, 0], [1, 0.85, 1]), rod(c.berry, 0.36, 0.36, 0.05, [0, 1.42, 0], [0, 0, 0], 8),
];
const rack = () => [
  ...[-1.5, 1.5].flatMap((x) => [rod(c.trunk, 0.06, 0.08, 1.9, [x, 0.95, 0])]), ...[1.1, 1.75].map((y) => rod(c.trunkDark, 0.04, 0.04, 3.2, [0, y, 0], [0, 0, Math.PI / 2])),
  ...[-1.1, -0.6, -0.1, 0.4, 0.9].map((x, i) => ball(i % 2 ? c.fish : c.fishBelly, 0.16, [x, 1.5, 0], [0.45, 1.5, 0.8])), ...[-0.9, -0.3, 0.3, 0.9].map((x) => ball(c.fish, 0.14, [x, 0.88, 0], [0.45, 1.4, 0.8])),
];
const block = () => [
  rod(c.trunkDark, 0.38, 0.42, 0.6, [0, 0.3, 0], [0, 0, 0], 8), rod(c.trunk, 0.36, 0.36, 0.04, [0, 0.61, 0], [0, 0, 0], 8), rod(c.plank, 0.035, 0.035, 0.8, [0.12, 0.95, 0.05], [0.3, 0, -0.5]), box(c.iron, 0.26, 0.16, 0.05, [-0.02, 0.68, 0.0], [0, 0, -0.5]),
  ...[0, 1, 2].flatMap((row) => Array.from({ length: 4 - row }, (_, i) => rod((i + row) % 2 ? c.trunk : c.trunkDark, 0.16, 0.16, 1.1, [1.5 + (i + row * 0.5) * 0.33, 0.17 + row * 0.28, 0.1], [Math.PI / 2, 0, 0], 6))),
];
const garden = () => [-1.6, 0, 1.6].flatMap((z, row) => [
  box(c.soil, 5, 0.18, 1, [0, 0.08, z]),
  ...[-2, -1.2, -0.4, 0.4, 1.2, 2].map((x) => (row === 1 ? ball(c.bigLeaf, 0.24, [x, 0.32, z], [1.2, 0.8, 1.2]) : part(new ConeGeometry(0.16, 0.6 + row * 0.15, 5), row ? c.jungleLeafLight : c.bambooLeaf, { at: [x, 0.45, z] }))),
]);
const bell = () => [
  rod(c.gold, 0.26, 0.52, 0.8, [0, 0.5, 0], [0.5, 0, 0.25], 10), rod(c.rust, 0.54, 0.56, 0.1, [0.02, 0.2, -0.2], [0.5, 0, 0.25], 10), ball(c.gold, 0.14, [-0.12, 0.92, 0.22]),
];
const cross = () => [box(c.plankDark, 0.22, 2.6, 0.18, [0, 7.8, 0]), box(c.plankDark, 1.4, 0.22, 0.18, [0, 8.2, 0]), box(c.gold, 0.12, 0.9, 0.08, [0, 1.65, 1.35]), box(c.gold, 0.5, 0.12, 0.08, [0, 1.8, 1.35])];
const seat = () => [rod(c.trunkDark, 0.42, 0.46, 0.5, [0, 0.25, 0], [0, 0, 0], 8), box(c.jaguar, 0.9, 0.06, 0.8, [0, 0.53, 0]), box(c.mahogany, 0.9, 1.2, 0.12, [0, 1.05, -0.38]), ball(c.bone, 0.16, [0, 1.75, -0.38]), ...[-1, 1].map((x) => rod(c.tusk, 0.02, 0.06, 0.5, [x * 0.42, 1.8, -0.38], [0, 0, x * -0.5]))];
const giftStone = () => [
  box(c.rockDark, 1.5, 0.5, 1.1, [0, 0.25, 0]), box(c.rock, 1.7, 0.16, 1.25, [0, 0.58, 0], [0, 0.05, 0]), ball(c.shell, 0.1, [-0.5, 0.7, 0.2]), ball(c.mango, 0.12, [0.35, 0.72, -0.1]), rod(c.trunk, 0.05, 0.06, 2.1, [-1.1, 1.05, 0]), box(c.sail, 0.7, 0.4, 0.03, [-0.75, 1.85, 0]),
];
const torch = () => [rod(c.trunkDark, 0.05, 0.07, 2, [0, 1, 0]), rod(c.hideDark, 0.12, 0.08, 0.28, [0, 2.05, 0])];
/** Zagroda z żerdzi, z daszkiem w rogu i matami. */
const pen = () => {
  const half = PEN.half, posts = Array.from({ length: 9 }, (_, i) => -half + (i * half) / 4);
  return [
    ...posts.flatMap((at, i) => [[at, half], [at, -half], [half, at], [-half, at]].map(([x, z], k) => rod((i + k) % 2 ? c.trunk : c.trunkDark, 0.05, 0.07, 1.75, [x!, 0.87, z!]))),
    ...[-1, 1].flatMap((side) => [0.55, 1.35].flatMap((y) => [rod(c.bambooDry, 0.04, 0.04, half * 2, [0, y, side * half], [0, 0, Math.PI / 2]), rod(c.bambooDry, 0.04, 0.04, half * 2, [side * half, y, 0], [Math.PI / 2, 0, 0])])),
    box(c.thatch, half * 2, 0.1, 2.1, [0, 2.05, -half + 0.9], [0.18, 0, 0]), ...[-1, 1].map((x) => rod(c.trunkDark, 0.06, 0.07, 2.1, [x * (half - 0.2), 1.05, -0.8])),
    ...[-1.3, 1.3].map((x) => box(c.straw, 1, 0.14, 1.9, [x, 0.08, -1.35])),
  ];
};
const models = { hut, chiefHut, hearth, loom: () => [stationModels.loom()], rack, block, garden, bell, cross, seat, giftStone, torch, pen } as const;
export type VillageProp = keyof typeof models;
export const isVillageProp = (kind: string): kind is VillageProp => Object.hasOwn(models, kind);
export const villageProp = (kind: VillageProp): BufferGeometry[] => models[kind]();

/** Płomienie ogniska i pochodni. Osobno, bo świecą w nocy. */
export function createVillageFlames(): BufferGeometry {
  const at = (flame: BufferGeometry, x: number, y: number, z: number, scale: number) => flame.scale(scale, scale, scale).translate(x, y, z);
  return merge(ruinShape("village").props.flatMap(({ kind, x, z }) => (kind === "hearth" ? [at(createFlames(), x, 0, z, 1.3)] : kind === "torch" ? [at(createTorchFlame(), x, 2.08, z, 1.3)] : [])));
}
