import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry } from "three";
import type { CropId } from "../game/data/crops";
import type { StationId } from "../game/data/recipes";
import { palette as c } from "../world/palette";
import { createCornPlant, createPineapple, createAgave, createPotatoPlant } from "./plants";
import { merge, part, roughen } from "./mesh";
import { createRng } from "../game/rng";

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

/** Skrobak na korbę: rama z desek, bęben z ostrzami, kamień, który dociska liść, i korba z prawej strony. */
function createDecorticator(): BufferGeometry {
  const high = 1.02, knives = 8;
  return merge([
    ...[-0.42, 0.42].flatMap((x) => [...[-0.32, 0.32].map((z) => box(0.09, 1.05, 0.09, c.trunkDark, [x, 0.52, z], [z * -0.25, 0, 0])), box(0.1, 0.1, 0.8, c.plank, [x, high, 0]), box(0.07, 0.07, 0.7, c.trunkDark, [x, 0.32, 0])]),
    box(0.9, 0.08, 0.08, c.plank, [0, 0.32, -0.28]), box(0.9, 0.08, 0.08, c.plank, [0, 0.32, 0.28]),
    pole(0.2, 0.7, c.trunk, [0, high, 0], [0, 0, Math.PI / 2]), ...[-0.36, 0.36].map((x) => pole(0.21, 0.03, c.plankLight, [x, high, 0], [0, 0, Math.PI / 2])),
    ...Array.from({ length: knives }, (_, i) => { const angle = (i / knives) * Math.PI * 2; return box(0.62, 0.09, 0.025, c.rockDark, [0, high + Math.cos(angle) * 0.22, Math.sin(angle) * 0.22], [angle, 0, 0]); }),
    // Podajnik z liściem, kamień pod bębnem i gotowe włókna z tyłu.
    box(0.62, 0.05, 0.55, c.plankLight, [0, high - 0.13, 0.5], [0.16, 0, 0]), box(0.13, 0.05, 0.8, c.agave, [0.08, high - 0.06, 0.5], [0.16, 0, 0]), box(0.13, 0.05, 0.7, c.agaveLight, [-0.13, high - 0.06, 0.52], [0.16, 0.08, 0]),
    part(roughen(new IcosahedronGeometry(0.22, 0), 0.12, 5), c.rock, { at: [0, high - 0.4, 0.02], scale: [1.4, 0.7, 0.9] }),
    ...Array.from({ length: 7 }, (_, i) => box(0.05, 0.5 + (i % 3) * 0.09, 0.03, i % 2 ? c.straw : c.sail, [-0.27 + i * 0.09, high - 0.32, -0.34], [0.1, 0, 0])),
    // Korba.
    pole(0.035, 0.34, c.trunkDark, [0.52, high, 0], [0, 0, Math.PI / 2]), box(0.05, 0.36, 0.06, c.plankDark, [0.66, high + 0.13, 0.05], [0.4, 0, 0]), pole(0.03, 0.24, c.trunk, [0.77, high + 0.27, 0.11], [0, 0, Math.PI / 2]),
  ]);
}

function createTailorTable(): BufferGeometry {
  return merge([
    ...table(1.8, 0.95, c.plank),
    box(1, 0.04, 0.99, c.sail, [0.2, 0.91, 0]), box(1, 0.42, 0.03, c.sail, [0.2, 0.7, 0.5]), box(1, 0.06, 0.035, c.flag, [0.2, 0.55, 0.502]),
    ...[[c.flag, -0.62, 0.2], [c.straw, -0.45, -0.1], [c.palmLeaf, -0.7, -0.2]].map(([color, x, z]) => pole(0.08, 0.2, color!, [x!, 0.99, z!])), pole(0.13, 0.95, c.thatch, [0.2, 1.04, -0.3], [0, 0, Math.PI / 2]),
  ]);
}

/** Stół z pochyłym blatem, a na nim plan domu, linijka i węgiel. */
function createDrafting(): BufferGeometry {
  const tilt: [number, number, number] = [0.32, 0, 0], on = (x: number, z: number, up = 0): [number, number, number] => [x, 1 - z * 0.33 + up, z];
  const line = (w: number, d: number, x: number, z: number) => box(w, 0.012, d, c.tar, on(x, z, 0.062), tilt);
  return merge([
    ...[-0.72, 0.72].flatMap((x) => [box(0.1, 1.08, 0.1, c.trunkDark, [x, 0.54, -0.36]), box(0.1, 0.8, 0.1, c.trunkDark, [x, 0.4, 0.36]), box(0.07, 0.07, 0.74, c.trunkDark, [x, 0.28, 0])]),
    box(1.5, 0.07, 0.07, c.trunkDark, [0, 0.28, -0.3]), box(1.8, 0.07, 1.05, c.plank, on(0, 0), tilt), box(1.8, 0.09, 0.05, c.trunkDark, on(0, 0.5, 0.05), tilt),
    box(1.15, 0.02, 0.78, c.sail, on(-0.18, -0.03, 0.045), tilt),
    line(0.62, 0.025, -0.2, -0.27), line(0.62, 0.025, -0.2, 0.2), line(0.025, 0.48, -0.51, -0.035), line(0.025, 0.48, 0.11, -0.035), line(0.025, 0.24, -0.16, -0.15), line(0.33, 0.025, -0.34, -0.04),
    box(0.62, 0.03, 0.07, c.thatch, on(0.1, 0.38, 0.06), tilt), box(0.16, 0.03, 0.03, c.tar, on(0.62, 0.1, 0.055), tilt),
    pole(0.06, 0.6, c.sail, on(0.68, -0.32, 0.1), [0, 0, Math.PI / 2]),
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

function createCollector(): BufferGeometry {
  const legs = [-1, 1].flatMap((x) => [-1, 1].map((z) => pole(0.05, 1.8, c.bamboo, [x * 0.7, 0.9, z * 0.7])));
  const rim = [0, 1, 2, 3].map((i) => pole(0.04, 1.5, c.bambooDark, [Math.sin((i * Math.PI) / 2) * 0.7, 1.75, Math.cos((i * Math.PI) / 2) * 0.7], [0, (i * Math.PI) / 2, Math.PI / 2]));
  return merge([
    ...legs, ...rim,
    // Lejek z liści, a pod nim beczka z wodą.
    part(new CylinderGeometry(0.98, 0.14, 0.55, 4, 1, true), c.palmLeaf, { at: [0, 1.5, 0], rotate: [0, Math.PI / 4, 0] }), part(new CylinderGeometry(0.93, 0.1, 0.5, 4, 1, true).scale(-1, 1, 1), c.bigLeaf, { at: [0, 1.53, 0], rotate: [0, Math.PI / 4, 0] }),
    part(new CylinderGeometry(0.36, 0.32, 0.75, 9), c.plank, { at: [0, 0.38, 0] }), ...[0.16, 0.6].map((y) => part(new CylinderGeometry(0.375, 0.365, 0.06, 9), c.plankDark, { at: [0, y, 0] })), part(new CylinderGeometry(0.31, 0.31, 0.02, 9), c.pond, { at: [0, 0.765, 0] }),
  ]);
}

function createKitchen(): BufferGeometry {
  return merge([
    box(1.9, 0.75, 0.85, c.rock, [0, 0.375, 0]), ...[-0.7, -0.1, 0.62].map((x, i) => part(roughen(new IcosahedronGeometry(0.24, 0), 0.06, 80 + i), c.rockDark, { at: [x, 0.16, 0.4], scale: [1.2, 0.8, 0.5] })),
    box(2, 0.09, 0.95, c.clay, [0, 0.79, 0]), box(0.8, 0.08, 0.9, c.plankLight, [0.58, 0.86, 0]),
    box(0.5, 0.36, 0.1, c.tar, [-0.45, 0.4, 0.42]), box(0.36, 0.14, 0.08, c.flame, [-0.45, 0.3, 0.46]), box(0.18, 0.1, 0.08, c.flameCore, [-0.45, 0.31, 0.48]),
    ...[0.2, 0.92].map((x) => pole(0.04, 1.2, c.trunkDark, [x, 1.45, -0.4])), pole(0.035, 0.85, c.trunkDark, [0.56, 1.95, -0.4], [0, 0, Math.PI / 2]), ...[0.38, 0.56, 0.74].map((x, i) => box(0.1, 0.3, 0.05, [c.palmLeaf, c.berry, c.straw][i]!, [x, 1.76, -0.4])),
    part(new CylinderGeometry(0.16, 0.1, 0.1, 8), c.thatch, { at: [0.6, 0.95, 0.12] }), part(new IcosahedronGeometry(0.08, 0), c.mango, { at: [0.57, 1.03, 0.12] }), part(new IcosahedronGeometry(0.07, 0), c.banana, { at: [0.67, 1.02, 0.14] }),
  ]);
}

function createDryer(): BufferGeometry {
  const colors = [c.mango, c.banana, c.berry];
  return merge([
    ...[-0.8, 0.8].flatMap((x) => [-1, 1].map((z) => pole(0.05, 1.8, c.trunk, [x, 0.87, z * 0.3], [z * -0.32, 0, 0]))), pole(0.045, 1.9, c.trunkDark, [0, 1.68, 0], [0, 0, Math.PI / 2]),
    ...[0.65, 1.15].flatMap((y, row) => [box(1.6, 0.05, row ? 0.5 : 0.8, c.thatch, [0, y, 0]), ...Array.from({ length: 12 }, (_, i) => box(0.15, 0.04, 0.11, colors[(i + row) % 3]!, [-0.62 + (i % 6) * 0.25, y + 0.045, (i < 6 ? -1 : 1) * (row ? 0.12 : 0.2)], [0, i, 0]))]),
  ]);
}

/** Dwie ramy oparte o siebie. Skóry wiszą na nich rozpięte: mokre są różowe, a suche brązowe. */
export function createRack(count = 0, dry = false): BufferGeometry {
  const frames = [-0.75, 0, 0.75].flatMap((x) => [-1, 1].map((side) => pole(0.04, 1.75, c.trunk, [x, 0.8, side * 0.33], [side * -0.4, 0, 0])));
  const rails = [pole(0.04, 1.8, c.trunkDark, [0, 1.58, 0], [0, 0, Math.PI / 2]), ...[-1, 1].map((side) => pole(0.03, 1.75, c.trunkDark, [0, 0.32, side * 0.56], [0, 0, Math.PI / 2]))];
  const hides = Array.from({ length: count }, (_, i) => {
    const side = i % 2 ? -1 : 1, x = i < 2 ? -0.38 : 0.38, skin = dry ? c.hide : c.rawHide, at = (y: number, out = 0.05): [number, number, number] => [x, y, side * ((1.6 - y) * 0.42 + out)];
    return [box(0.5, 0.8, 0.03, skin, at(0.92), [side * -0.4, 0, 0]), ...[-1, 1].flatMap((end) => [0.58, 1.25].map((y) => box(0.18, 0.13, 0.03, dry ? c.hideDark : skin, [x + end * 0.29, y, side * ((1.6 - y) * 0.42 + 0.05)], [side * -0.4, 0, end * (y > 1 ? 0.5 : -0.5)])))];
  }).flat();
  return merge([...frames, ...rails, ...hides]);
}

/** Trzy żerdzie nad ogniskiem i garnek na lince. Płomienie rysuje osobno `campView.ts`. */
function createTripod(): BufferGeometry {
  const legs = [0, 1, 2].map((i) => { const turn = (i / 3) * Math.PI * 2 + 0.5; return part(new CylinderGeometry(0.035, 0.05, 2.05, 5).rotateX(-0.42).translate(0, 0.93, 0.4).rotateY(turn), i ? c.trunk : c.trunkDark); });
  return merge([
    ...Array.from({ length: 8 }, (_, i) => part(roughen(new IcosahedronGeometry(0.17, 0), 0.2, 120 + i), i % 2 ? c.rock : c.rockDark, { at: [Math.cos((i * Math.PI) / 4) * 0.56, 0.09, Math.sin((i * Math.PI) / 4) * 0.56] })),
    ...[0, 1, 2].map((i) => pole(0.06, 0.8, c.trunkDark, [0, 0.14, 0], [0, i * 2.1, 1.2])),
    ...legs, part(new IcosahedronGeometry(0.09, 0), c.straw, { at: [0, 1.8, 0] }), pole(0.015, 0.55, c.straw, [0, 1.52, 0]),
  ]);
}

/** Dno garnka nad ziemią: na kamieniach stoi, a z rusztu i trójnogu zwisa na lince. */
const kettleAt = { campfire: 0.3, fireRing: 0.42, spit: 0.5, tripod: 0.86, kitchen: 0.835 };
/** Garnek nad ogniem: pusty, z zupą albo z gotowym daniem i łyżką. Osobno od paleniska, bo gracz sam go stawia i zdejmuje. */
export function createKettle(id: keyof typeof kettleAt, full: boolean): BufferGeometry {
  const x = id === "kitchen" ? -0.45 : 0, y = kettleAt[id], hangs = id === "spit" || id === "tripod";
  return merge([
    part(new CylinderGeometry(0.27, 0.2, 0.32, 9), c.brickDark, { at: [x, y + 0.16, 0] }), part(new CylinderGeometry(0.3, 0.3, 0.05, 9), c.clay, { at: [x, y + 0.33, 0] }), part(new CylinderGeometry(0.24, 0.24, 0.02, 9), full ? c.mango : c.tar, { at: [x, y + 0.355, 0] }),
    // Na trzech kamieniach w ogniu, żeby garnek nie wisiał w powietrzu.
    ...(id === "fireRing" || id === "campfire" ? [0, 1, 2].map((i) => part(roughen(new IcosahedronGeometry(0.13, 0), 0.05, 170 + i), c.rock, { at: [Math.sin(i * 2.1) * 0.22, y - 0.17, Math.cos(i * 2.1) * 0.22], scale: [1, 1.7, 1] })) : []),
    ...(hangs ? [-1, 1].map((side) => pole(0.015, 0.3, c.trunkDark, [side * 0.14, y + 0.44, 0], [0, 0, side * 1.05])) : []),
    ...(full ? [pole(0.02, 0.5, c.trunkDark, [x + 0.12, y + 0.5, 0.04], [0, 0, -0.45])] : []),
  ]);
}

/** Kopuła z kamieni na podmurówce: w dole ogień, wyżej otwór na chleb i mięso. */
function createOven(): BufferGeometry {
  const ring = (count: number, radius: number, y: number, size: number, from: number) => Array.from({ length: count }, (_, i) => {
    const angle = ((i + (from % 2) / 2) / count) * Math.PI * 2, front = Math.cos(angle) > 0.86 && y > 0.45 && y < 0.95;
    return front ? [] : [part(roughen(new IcosahedronGeometry(size, 0), 0.06, from + i), (i + from) % 3 ? c.rock : c.rockDark, { at: [Math.sin(angle) * radius, y, Math.cos(angle) * radius] })];
  }).flat();
  return merge([
    ...ring(10, 0.72, 0.18, 0.27, 131), ...ring(9, 0.66, 0.55, 0.25, 142), ...ring(8, 0.55, 0.92, 0.24, 153), ...ring(5, 0.32, 1.2, 0.23, 164),
    part(new CylinderGeometry(0.45, 0.66, 1.15, 9), c.clay, { at: [0, 0.6, -0.04] }), part(new CylinderGeometry(0.15, 0.2, 0.6, 7), c.brickDark, { at: [0, 1.5, -0.2] }),
    box(0.46, 0.4, 0.2, c.tar, [0, 0.72, 0.6]), box(0.34, 0.12, 0.1, c.flame, [0, 0.58, 0.68]), box(0.17, 0.1, 0.1, c.flameCore, [0, 0.59, 0.7]), box(0.72, 0.09, 0.4, c.rockDark, [0, 0.46, 0.74]),
    // Drążek z rybami, które się wędzą.
    ...[-0.8, 0.8].map((x) => pole(0.04, 1.75, c.trunkDark, [x, 0.87, 0.1])), pole(0.03, 1.8, c.trunk, [0, 1.72, 0.1], [0, 0, Math.PI / 2]), ...[-0.5, 0.45, 0.62].map((x) => box(0.09, 0.3, 0.04, c.fish, [x, 1.54, 0.1])),
  ]);
}

function createBed(): BufferGeometry {
  return merge([
    box(1.7, 0.2, 1.3, c.soil, [0, 0.14, 0]), ...[-0.4, 0, 0.4].map((z) => box(1.6, 0.09, 0.2, c.soilDark, [0, 0.27, z])),
    ...[-1, 1].flatMap((side) => [box(1.84, 0.28, 0.07, c.plank, [0, 0.16, side * 0.68]), box(0.07, 0.28, 1.3, c.plankDark, [side * 0.88, 0.16, 0])]),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(0.1, 0.36, 0.1, c.trunkDark, [x * 0.88, 0.18, z * 0.68]))),
  ]);
}

/** Dołek i studzienka: wał z wykopanej ziemi z mokrym środkiem, a studzienka jest obłożona kamieniami i ma kij do schodzenia. */
function createHole(deep: boolean): BufferGeometry {
  const around = 11, rings = deep ? [[1.15, -0.2], [0.95, 0.24], [0.68, 0.34], [0.6, 0.06]] : [[0.9, -0.2], [0.68, 0.17], [0.48, 0.2], [0.36, 0.05]], tones = [c.trodden, c.pitWall, c.clayWet], rng = createRng(deep ? 61 : 60);
  const wobble = rings.map(([r, y]) => Array.from({ length: around }, () => [r! * (1 + (rng() - 0.5) * 0.14), y! > 0.1 ? y! * (0.7 + rng() * 0.5) : y!] as const));
  const at = (ring: number, i: number) => { const angle = ((i % around) / around) * Math.PI * 2, [r, y] = wobble[ring]![i % around]!; return [Math.sin(angle) * r, y, Math.cos(angle) * r]; };
  const inner = rings[3]![0]!;
  return merge([
    ...tones.map((tone, ring) => {
      const points: number[] = [], band = new BufferGeometry();
      for (let i = 0; i < around; i++) points.push(...at(ring, i), ...at(ring, i + 1), ...at(ring + 1, i + 1), ...at(ring, i), ...at(ring + 1, i + 1), ...at(ring + 1, i));
      band.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
      return part(band, tone);
    }),
    part(new CylinderGeometry(inner * 1.05, inner * 1.05, 0.03, around), c.pond, { at: [0, deep ? 0.1 : 0.07, 0] }),
    ...Array.from({ length: deep ? 11 : 3 }, (_, i) => { const angle = (i / (deep ? 11 : 3)) * Math.PI * 2 + 0.3, r = deep ? 0.76 : 0.6; return part(roughen(new IcosahedronGeometry(deep ? 0.17 : 0.13, 0), 0.05, i + 3), i % 3 ? c.rock : c.rockDark, { at: [Math.sin(angle) * r, deep ? 0.32 : 0.2, Math.cos(angle) * r], rotate: [0, angle, 0], scale: [1.25, 0.75, 0.9] }); }),
    ...(deep ? [pole(0.035, 1.5, c.trunk, [0.35, 0.6, 0.1], [0, 0, -0.35])] : []),
  ]);
}

function createWell(): BufferGeometry {
  return merge([
    ...[0, 1, 2].flatMap((row) => Array.from({ length: 10 }, (_, i) => { const angle = ((i + (row % 2) / 2) / 10) * Math.PI * 2; return part(new BoxGeometry(0.5, 0.25, 0.26), (i + row) % 3 ? c.rock : c.rockDark, { at: [Math.sin(angle) * 0.78, 0.13 + row * 0.26, Math.cos(angle) * 0.78], rotate: [0, angle, 0] }); })),
    part(new CylinderGeometry(0.68, 0.68, 0.04, 10), c.pond, { at: [0, 0.42, 0] }),
    ...[-1, 1].map((x) => box(0.12, 2, 0.12, c.trunkDark, [x * 0.8, 1, 0])), pole(0.07, 1.7, c.trunk, [0, 1.45, 0], [0, 0, Math.PI / 2]), pole(0.12, 0.5, c.vine, [0, 1.45, 0], [0, 0, Math.PI / 2]), box(0.06, 0.32, 0.06, c.trunkDark, [0.98, 1.33, 0]),
    ...[-1, 1].map((side) => box(2, 0.07, 0.75, c.thatch, [0, 2.12, side * 0.3], [side * 0.6, 0, 0])),
    pole(0.015, 0.5, c.vine, [0.05, 1.2, 0]), part(new CylinderGeometry(0.16, 0.12, 0.24, 7), c.plank, { at: [0.05, 0.9, 0] }),
  ]);
}

function createComposter(): BufferGeometry {
  return merge([
    ...[0.18, 0.45, 0.72].flatMap((y, i) => [-1, 1].flatMap((side) => [box(1.3, 0.17, 0.06, i % 2 ? c.plank : c.plankDark, [0, y, side * 0.6]), box(0.06, 0.17, 1.2, i % 2 ? c.plankDark : c.plank, [side * 0.64, y, 0])])),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(0.1, 0.95, 0.1, c.trunkDark, [x * 0.62, 0.47, z * 0.58]))),
    part(roughen(new IcosahedronGeometry(0.6, 1), 0.08, 95), c.soil, { at: [0, 0.6, 0], scale: [0.95, 0.5, 0.88] }), ...[[0.2, 0.1], [-0.25, -0.12], [0, 0.32], [-0.1, 0.1]].map(([x, z], i) => box(0.24, 0.03, 0.12, i % 2 ? c.straw : c.palmLeaf, [x!, 0.89 - Math.hypot(x!, z!) * 0.3, z!], [0.2, i * 1.3, 0.2])),
  ]);
}

function createForge(): BufferGeometry {
  return merge([
    ...[0, 1, 2].flatMap((row) => [-0.45, 0, 0.45].map((x, i) => box(0.43, 0.25, 0.95, (row + i) % 2 ? c.clay : c.brickDark, [x - 0.3, 0.14 + row * 0.27, -0.2]))), box(1.5, 0.08, 1.05, c.rockDark, [-0.3, 0.84, -0.2]),
    box(0.75, 0.06, 0.5, c.tar, [-0.4, 0.89, -0.1]), ...[[-0.55, 0], [-0.3, -0.2], [-0.25, 0.05]].map(([x, z], i) => part(new IcosahedronGeometry(0.1, 0), i % 2 ? c.flameCore : c.flame, { at: [x!, 0.94, z!] })),
    ...[0, 1, 2, 3].map((i) => box(0.8 - i * 0.12, 0.3, 0.45 - i * 0.05, i % 2 ? c.brickDark : c.clay, [-0.3, 1.15 + i * 0.3, -0.5])),
    // Kowadło na pniu i młot.
    pole(0.24, 0.5, c.trunk, [0.8, 0.25, 0.35]), box(0.3, 0.14, 0.2, c.iron, [0.8, 0.57, 0.35]), box(0.62, 0.13, 0.24, c.iron, [0.8, 0.7, 0.35]), pole(0.025, 0.45, c.plankLight, [0.85, 0.81, 0.35], [0, 0.6, Math.PI / 2]), box(0.12, 0.1, 0.2, c.rockDark, [0.66, 0.83, 0.48], [0, 0.6, 0]),
  ]);
}

/** Kocioł na ceglanym palenisku, kolumna, rura i beczka na paliwo. */
function createRefinery(): BufferGeometry {
  return merge([
    ...[0, 1].flatMap((row) => [-0.4, 0, 0.4].map((x, i) => box(0.38, 0.25, 0.95, (row + i) % 2 ? c.clay : c.brickDark, [x - 0.5, 0.14 + row * 0.27, 0]))),
    ...[-0.2, 0.05, 0.25].map((x, i) => part(new IcosahedronGeometry(0.1, 0), i % 2 ? c.flameCore : c.flame, { at: [x - 0.5, 0.2, 0.5] })),
    pole(0.48, 0.85, c.wreckSteel, [-0.5, 0.98, 0]), pole(0.51, 0.07, c.rust, [-0.5, 0.75, 0]), pole(0.51, 0.07, c.rust, [-0.5, 1.2, 0]), pole(0.3, 0.16, c.wreckSteelDark, [-0.5, 1.48, 0]),
    // Kolumna, w której skrapla się paliwo.
    pole(0.2, 2.3, c.wreckSteelDark, [0.45, 1.15, -0.15]), pole(0.23, 0.07, c.rust, [0.45, 1.5, -0.15]), pole(0.23, 0.07, c.rust, [0.45, 2.2, -0.15]),
    pole(0.06, 0.4, c.iron, [-0.5, 1.72, 0]), pole(0.06, 1, c.iron, [-0.02, 1.9, -0.08], [0, 0.16, Math.PI / 2]), pole(0.05, 0.6, c.iron, [0.7, 0.85, 0.05], [0, -0.6, Math.PI / 2 - 0.4]),
    pole(0.3, 0.72, c.flag, [0.95, 0.36, 0.3]), pole(0.32, 0.06, c.iron, [0.95, 0.22, 0.3]), pole(0.32, 0.06, c.iron, [0.95, 0.52, 0.3]),
  ]);
}

/** Stół z cewkami, zegarami i zwojem kabla. */
function createElectrics(): BufferGeometry {
  return merge([
    ...table(1.8, 0.85, c.plankDark), box(1.6, 0.7, 0.07, c.wreckSteelDark, [0, 1.35, -0.38]),
    // Zegary i przełączniki na tablicy.
    ...[-0.5, 0, 0.5].flatMap((x, i) => [pole(0.15, 0.05, c.plankLight, [x, 1.45, -0.33], [Math.PI / 2, 0, 0]), box(0.02, 0.13, 0.02, c.flag, [x, 1.48, -0.29], [0, 0, 0.5 - i * 0.5]), box(0.07, 0.12, 0.06, c.rust, [x, 1.14, -0.32])]),
    // Cewka, akumulator i zwój przewodu.
    pole(0.12, 0.34, c.rust, [-0.55, 1.08, 0.1]), pole(0.16, 0.04, c.iron, [-0.55, 0.93, 0.1]), pole(0.16, 0.04, c.iron, [-0.55, 1.25, 0.1]),
    box(0.36, 0.24, 0.24, c.iron, [0.05, 1.02, 0.08]), ...[-0.08, 0.18].map((x) => pole(0.03, 0.08, c.gold, [x, 1.17, 0.08])),
    pole(0.2, 0.1, c.trunkDark, [0.58, 0.95, 0.08]), pole(0.08, 0.16, c.wreckSteel, [0.58, 0.98, 0.08]),
  ]);
}

/** Panel na stelażu i akumulatory w skrzynce. */
function createSolar(): BufferGeometry {
  const tilt = 0.6, on = (z: number) => 1.15 - z * Math.sin(tilt);
  return merge([
    box(2, 0.08, 1.2, c.wreckSteel, [0, 1.15, 0], [tilt, 0, 0]), ...[-0.72, -0.24, 0.24, 0.72].flatMap((x) => [-0.28, 0.28].map((z) => box(0.44, 0.05, 0.52, c.solar, [x, on(z) + 0.05, z * Math.cos(tilt) + 0.03], [tilt, 0, 0]))),
    ...[-0.85, 0.85].flatMap((x) => [pole(0.05, 1.45, c.iron, [x, 0.72, -0.42]), pole(0.05, 0.85, c.iron, [x, 0.42, 0.42])]), box(1.8, 0.06, 0.06, c.iron, [0, 0.3, -0.42]),
    box(0.8, 0.42, 0.5, c.army, [0, 0.21, -0.15]), box(0.86, 0.06, 0.56, c.iron, [0, 0.45, -0.15]), ...[-0.2, 0.2].map((x) => box(0.1, 0.08, 0.1, x < 0 ? c.flag : c.gold, [x, 0.51, 0]))
  ]);
}
/** Słup z kloszem. Świecąca żarówka to osobna siatka. */
function createLamp(): BufferGeometry {
  return merge([
    pole(0.09, 2.9, c.trunkDark, [0, 1.45, 0]), box(0.75, 0.08, 0.08, c.iron, [0.3, 2.78, 0]), box(0.28, 0.34, 0.2, c.wreckSteelDark, [0, 1.15, 0.13]), box(0.05, 0.05, 0.03, c.flag, [0, 1.22, 0.24]),
    part(new ConeGeometry(0.3, 0.24, 8), c.army, { at: [0.6, 2.68, 0] }), part(new IcosahedronGeometry(0.11, 0), c.sail, { at: [0.6, 2.52, 0] }), ...[0, 1, 2, 3].map((i) => box(0.24, 0.16, 0.24, c.rock, [Math.cos(i * 1.6) * 0.2, 0.07, Math.sin(i * 1.6) * 0.2], [0, i, 0])),
  ]);
}
export const createBulb = (): BufferGeometry => part(new IcosahedronGeometry(0.15, 1), c.flameCore, { at: [0.6, 2.52, 0] });
function createPump(): BufferGeometry {
  return merge([
    box(1.1, 0.12, 0.7, c.plankDark, [0, 0.06, 0]), part(new CylinderGeometry(0.26, 0.26, 0.6, 9), c.door, { at: [-0.18, 0.42, 0], rotate: [0, 0, Math.PI / 2] }), box(0.36, 0.4, 0.36, c.iron, [0.32, 0.32, 0]),
    pole(0.07, 0.9, c.wreckSteel, [0.32, 0.9, 0]), pole(0.07, 0.6, c.wreckSteel, [0.6, 1.3, 0], [0, 0, Math.PI / 2]), pole(0.07, 0.3, c.wreckSteel, [0.88, 1.17, 0]), pole(0.07, 0.8, c.wreckSteel, [0.32, 0.25, 0.4], [Math.PI / 2, 0, 0]), part(new CylinderGeometry(0.16, 0.16, 0.04, 8), c.flag, { at: [0.32, 0.75, 0.13], rotate: [Math.PI / 2, 0, 0] }),
  ]);
}
/** Naprawiona sprężarka, a obok stojak z butlami i wąż. */
function createCompressor(): BufferGeometry {
  return merge([
  part(new CylinderGeometry(0.3, 0.3, 1.1, 9), c.door, { at: [0, 0.42, 0], rotate: [0, 0, Math.PI / 2] }), ...[-0.4, 0.4].map((x) => box(0.1, 0.2, 0.5, c.iron, [x, 0.1, 0])),
  box(0.42, 0.32, 0.36, c.iron, [-0.2, 0.84, 0]), part(new CylinderGeometry(0.2, 0.2, 0.08, 9), c.tar, { at: [0.22, 0.86, 0], rotate: [Math.PI / 2, 0, 0] }), part(new CylinderGeometry(0.09, 0.09, 0.05, 8), c.sail, { at: [0.42, 0.78, 0.12], rotate: [Math.PI / 2, 0, 0] }),
  box(1.5, 0.08, 1, c.plankDark, [0, 0.03, 0.1]), ...[-0.3, 0, 0.3].map((x) => part(new CylinderGeometry(0.12, 0.12, 0.6, 8), c.tank, { at: [x, 0.37, 0.48] })), pole(0.04, 0.5, c.tar, [0.42, 0.6, 0.3], [0.9, 0, 0]),
  ]);
}
/** Kratownica z bali, pomost i antena. */
function createTower(): BufferGeometry {
  const half = (y: number) => 0.95 - y * 0.075, tall = 6.4;
  return merge([
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => pole(0.1, tall + 0.05, c.trunkDark, [x * half(tall / 2), tall / 2, z * half(tall / 2)], [-z * 0.075, 0, x * 0.075]))),
    ...[0.9, 2.7, 4.5].flatMap((y) => [0, 1, 2, 3].flatMap((side) => { const w = half(y), high = half(y + 0.9); return [box(w * 2, 0.1, 0.08, c.plank, [0, y, w]), box(Math.hypot(w * 2, 1.7), 0.08, 0.06, c.plankDark, [0, y + 0.9, high], [0, 0, (side % 2 ? 1 : -1) * Math.atan2(1.7, w * 2)])].map((one) => one.rotateY((side * Math.PI) / 2)); })),
    box(1.5, 0.12, 1.5, c.plank, [0, tall, 0]), pole(0.04, 2.6, c.iron, [-0.25, tall + 1.35, 0]), ...[0.9, 1.5, 2.1].map((y, i) => box(1.1 - i * 0.28, 0.04, 0.04, c.wreckSteel, [-0.25, tall + y + 0.3, 0])), part(new IcosahedronGeometry(0.09, 0), c.flag, { at: [-0.25, tall + 2.7, 0] }),
    box(0.45, 0.6, 0.3, c.wreckSteelDark, [0, 1.1, 0.98]), box(0.25, 0.12, 0.03, c.pond, [0, 1.25, 1.14]), ...[-0.1, 0.1].map((x) => box(0.06, 0.06, 0.05, c.gold, [x, 1, 1.14])),
  ]);
}

/** Stół z naprawionym radiem, mikrofonem i słuchawkami pod daszkiem. Kabel idzie w górę po słupku. */
function createRadio(): BufferGeometry {
  return merge([
    ...table(1.7, 0.85, c.plankLight), ...[-0.85, 0.85].map((x) => pole(0.06, 2.3, c.trunkDark, [x, 1.15, -0.42])), ...[-0.85, 0.85].map((x) => pole(0.06, 2, c.trunkDark, [x, 1, 0.42])),
    box(2.1, 0.06, 1.3, c.wreckSteel, [0, 2.17, 0], [0.32, 0, 0]),
    // Radio pokładowe: skrzynka, skala, głośnik i pokrętła.
    box(0.95, 0.5, 0.42, c.army, [-0.15, 1.16, -0.12]), box(0.85, 0.4, 0.03, c.armyDark, [-0.15, 1.16, 0.1]), box(0.36, 0.12, 0.03, c.flameCore, [0.02, 1.27, 0.12]),
    part(new CylinderGeometry(0.13, 0.13, 0.03, 10), c.tar, { at: [-0.42, 1.16, 0.12], rotate: [Math.PI / 2, 0, 0] }), ...[-0.1, 0.05, 0.2].map((x) => part(new CylinderGeometry(0.045, 0.045, 0.06, 7), c.gold, { at: [x, 1.05, 0.13], rotate: [Math.PI / 2, 0, 0] })),
    // Mikrofon na podstawce.
    pole(0.1, 0.04, c.iron, [0.55, 0.92, 0.18]), pole(0.02, 0.26, c.iron, [0.55, 1.05, 0.18]), part(new IcosahedronGeometry(0.07, 0), c.tar, { at: [0.55, 1.2, 0.18] }),
    pole(0.02, 1.2, c.flag, [0.8, 1.6, -0.36]), box(0.4, 0.3, 0.34, c.wreckSteelDark, [0.35, 0.5, -0.1]),
  ]);
}

/** Roślina w grządce na każdym etapie: rządki sadzonek, podrośnięte i dojrzałe. */
export function createCropRows(kind: CropId, stage: number): BufferGeometry {
  const one = stage === 0 ? merge([0, 1].map((i) => part(new ConeGeometry(0.05, 0.24, 3), c.jungleLeafLight, { at: [i ? 0.05 : -0.05, 0.1, 0], rotate: [0, 0, i ? -0.5 : 0.5] }))) : { sweetPotato: createPotatoPlant, corn: createCornPlant, agave: createAgave, pineapple: createPineapple }[kind]({ seed: 40 });
  const size = stage === 0 ? 1 : (stage === 1 ? 0.5 : 0.85) * (kind === "corn" ? 0.8 : 0.85);
  return merge([-0.5, 0, 0.5].flatMap((x) => [-0.32, 0.32].map((z) => one.clone().scale(size, size, size).rotateY(x * 7 + z * 3).translate(x, 0.27, z))));
}

export const stationModels: Record<StationId, () => BufferGeometry> = { workshop: createWorkshop, loom: createLoom, decorticator: createDecorticator, tailor: createTailorTable, kiln: createKiln, collector: createCollector, kitchen: createKitchen, dryer: createDryer, rack: () => createRack(), tripod: createTripod, oven: createOven, bed: createBed, waterHole: () => createHole(false), dugWell: () => createHole(true), well: createWell, composter: createComposter, forge: createForge, drafting: createDrafting, electrics: createElectrics, refinery: createRefinery, solar: createSolar, lamp: createLamp, pump: createPump, compressor: createCompressor, tower: createTower, radio: createRadio };

/** Zimny piec: te same bryły, tylko płomienie i żar są czarne. */
export function quenched(geometry: BufferGeometry): BufferGeometry {
  const colors = geometry.getAttribute("color"), hot = [c.flame, c.flameCore].map((one) => new Color(one)), ash = new Color(c.tar);
  for (let i = 0; i < colors.count; i++) if (hot.some(({ r, g, b }) => Math.abs(colors.getX(i) - r) + Math.abs(colors.getY(i) - g) + Math.abs(colors.getZ(i) - b) < 0.01)) colors.setXYZ(i, ash.r, ash.g, ash.b);
  return geometry;
}
