import { BoxGeometry, CylinderGeometry, IcosahedronGeometry, type BufferGeometry } from "three";
import { palette } from "../world/palette";
import { merge, part } from "./mesh";

// Plecaki na plecach figurki. `front` to odległość szelek od pleców, bo model z Meshy jest szczuplejszy.

const straps = (front: number, color: number) => [-0.15, 0.15].map((x) => part(new BoxGeometry(0.06, 0.62, 0.05), color, { at: [x, 1.08, front], rotate: [-0.08, 0, 0] }));
const roll = (y: number, color: number) => part(new CylinderGeometry(0.075, 0.075, 0.54, 6), color, { at: [0, y, -0.38], rotate: [0, 0, Math.PI / 2] });
/** Worek związany u góry, z jedną szelką na skos. */
const bundle = (front: number, size: number) => [
  part(new IcosahedronGeometry(0.24, 1), palette.hat, { at: [0, 1.02, -0.36], scale: [size, 1.15 * size, 0.8 * size] }),
  part(new CylinderGeometry(0.13, 0.06, 0.14, 6), palette.hat, { at: [0, 1.02 + 0.33 * size, -0.36] }),
  part(new CylinderGeometry(0.075, 0.075, 0.04, 6), palette.trunkDark, { at: [0, 1.02 + 0.27 * size, -0.36] }),
  part(new BoxGeometry(0.06, 0.74, 0.05), palette.trunkDark, { at: [0, 1.08, front], rotate: [-0.08, 0, 0.6] }),
];

/** Uszczelniony worek zwijany u góry, z klamrą. Stoi na ziemi. */
const diveSack = () => [
  part(new CylinderGeometry(0.17, 0.19, 0.44, 9), palette.hideDark, { at: [0, 0.22, 0] }), part(new CylinderGeometry(0.196, 0.2, 0.06, 9), palette.rubber, { at: [0, 0.05, 0] }),
  part(new BoxGeometry(0.34, 0.09, 0.09), palette.rubber, { at: [0, 0.48, 0] }), part(new BoxGeometry(0.06, 0.1, 0.1), palette.tank, { at: [0, 0.48, 0] }), part(new CylinderGeometry(0.187, 0.19, 0.04, 9), palette.tank, { at: [0, 0.3, 0] }),
];
export const createDiveBag = (): BufferGeometry => merge(diveSack());
/** Worek trzymany w dłoni: wisi na szyjce tuż pod palcami. */
export const inFist = (id: "sack" | "diveBag"): BufferGeometry[] => id === "diveBag" ? diveSack().map((one) => one.scale(0.85, 0.85, 0.85).translate(0, -1.08, 0.02)) : [
  part(new IcosahedronGeometry(0.2, 1), palette.hat, { at: [0, -0.92, 0.02], scale: [1, 1.15, 0.9] }), part(new CylinderGeometry(0.1, 0.05, 0.14, 6), palette.hat, { at: [0, -0.66, 0.02] }), part(new CylinderGeometry(0.06, 0.06, 0.035, 6), palette.trunkDark, { at: [0, -0.71, 0.02] }),
];

export const packs = {
  sack: (front = 0.27) => bundle(front, 0.95),
  diveBag: (front = 0.27) => [...diveSack().map((one) => one.translate(0, 0.78, -0.36)), ...straps(front, palette.rubber)],
  bigSack: (front = 0.27) => [...bundle(front, 1.2), part(new BoxGeometry(0.34, 0.24, 0.1), palette.hide, { at: [0, 0.92, -0.55] }), ...[-0.1, 0, 0.1].map((x) => part(new BoxGeometry(0.02, 0.06, 0.02), palette.foam, { at: [x, 1.04, -0.6] }))],
  palmBasket: (front = 0.27) => [
    part(new CylinderGeometry(0.27, 0.18, 0.56, 8), palette.thatch, { at: [0, 1.04, -0.44] }),
    ...[0.86, 1.06, 1.26].map((y, i) => part(new CylinderGeometry(0.235 + i * 0.022, 0.225 + i * 0.022, 0.05, 8), palette.thatchDark, { at: [0, y, -0.44] })),
    part(new CylinderGeometry(0.22, 0.22, 0.02, 8), palette.trunkDark, { at: [0, 1.32, -0.44] }),
    ...straps(front, palette.thatchDark),
  ],
  backpack: (front = 0.27) => [
    part(new BoxGeometry(0.46, 0.5, 0.24), palette.thatch, { at: [0, 1.06, -0.38] }),
    part(new BoxGeometry(0.5, 0.16, 0.29), palette.thatchDark, { at: [0, 1.29, -0.38] }),
    part(new BoxGeometry(0.3, 0.2, 0.08), palette.thatchDark, { at: [0, 0.98, -0.53] }),
    roll(1.44, palette.hat),
    ...straps(front, palette.trunkDark),
  ],
  hidePack: (front = 0.27) => [
    part(new BoxGeometry(0.52, 0.64, 0.3), palette.hide, { at: [0, 1.06, -0.41] }),
    part(new BoxGeometry(0.56, 0.2, 0.35), palette.hideDark, { at: [0, 1.35, -0.41] }),
    ...[-0.32, 0.32].map((x) => part(new BoxGeometry(0.14, 0.3, 0.22), palette.hideDark, { at: [x, 0.95, -0.4] })),
    part(new BoxGeometry(0.34, 0.26, 0.09), palette.hideDark, { at: [0, 0.95, -0.59] }),
    ...[-0.13, 0.13].map((x) => part(new BoxGeometry(0.04, 0.4, 0.02), palette.thatch, { at: [x, 1.16, -0.6] })),
    roll(1.53, palette.hat), roll(0.68, palette.thatchDark),
    ...straps(front, palette.hideDark),
  ],
};
/** Plecak zdjęty z pleców: ten sam kształt, tylko stoi na ziemi, klapą do gracza. */
export function createLaidPack(id: Exclude<keyof typeof packs, "sack" | "diveBag">): BufferGeometry {
  const geometry = merge(packs[id](-0.2)).rotateX(-0.12).rotateY(Math.PI);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  return geometry.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
}
/** Worek leżący na plaży. */
export function createSack(): BufferGeometry {
  return merge([
    part(new IcosahedronGeometry(0.3, 1), palette.hat, { at: [0, 0.2, 0], scale: [1.1, 0.72, 0.95] }),
    part(new CylinderGeometry(0.17, 0.07, 0.2, 6), palette.hat, { at: [0.38, 0.17, 0], rotate: [0, 0, -1.3] }),
    part(new CylinderGeometry(0.09, 0.09, 0.05, 6), palette.trunkDark, { at: [0.28, 0.18, 0], rotate: [0, 0, -1.3] }),
    part(new BoxGeometry(0.05, 0.04, 0.6), palette.trunkDark, { at: [-0.05, 0.4, 0.05], rotate: [0, 0.5, 0] }),
  ]);
}
