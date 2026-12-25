import { BoxGeometry, CylinderGeometry, IcosahedronGeometry, type BufferGeometry } from "three";
import { palette } from "../world/palette";
import { merge, part } from "./mesh";

// Pancerze, hełmy i buty na postaci oraz te, które stoją w podziemiach.

/** Osłona tułowia: płaszcz nad koszulą, naramienniki i to, czym różni się materiał. */
const vest = (color: number, trim: number, extra: () => BufferGeometry[]) => () => [
  part(new CylinderGeometry(0.29, 0.34, 0.6, 8), color, { at: [0, 1.07, 0] }),
  part(new CylinderGeometry(0.345, 0.36, 0.08, 8), trim, { at: [0, 0.78, 0] }),
  ...[-0.3, 0.3].map((x) => part(new IcosahedronGeometry(0.15, 0), trim, { at: [x, 1.36, 0], scale: [1, 0.6, 1.1] })),
  ...extra(),
];
export const vests = {
  // Pasy kory związane liną.
  barkArmor: vest(palette.trunk, palette.trunkDark, () => [0.92, 1.2].map((y) => part(new CylinderGeometry(0.335, 0.335, 0.05, 8), palette.thatch, { at: [0, y, 0] }))),
  // Skóra ze szwem na środku i kołnierzem.
  hideArmor: vest(palette.hide, palette.hideDark, () => [part(new BoxGeometry(0.05, 0.56, 0.05), palette.thatch, { at: [0, 1.07, 0.3] }), part(new CylinderGeometry(0.2, 0.27, 0.09, 8), palette.hideDark, { at: [0, 1.4, 0] })]),
  // Napierśnik i plecy z blachy na nitach.
  plateArmor: vest(palette.plate, palette.plateDark, () => [part(new BoxGeometry(0.42, 0.4, 0.1), palette.plate, { at: [0, 1.14, 0.28] }), ...[-0.16, 0.16].flatMap((x) => [1, 1.28].map((y) => part(new IcosahedronGeometry(0.03, 0), palette.plateDark, { at: [x, y, 0.34] })))]),
  // Rozpięta kurtka z szerokim kołnierzem.
  hideJacket: vest(palette.hide, palette.hideDark, () => [part(new BoxGeometry(0.13, 0.52, 0.04), palette.hat, { at: [0, 1.1, 0.31] }), ...[-0.12, 0.12].map((x) => part(new BoxGeometry(0.13, 0.2, 0.05), palette.hideDark, { at: [x, 1.32, 0.29], rotate: [0, 0, x * 3] }))]),
  // Cztery naszyte kieszenie z klapkami.
  pocketVest: vest(palette.thatchDark, palette.hideDark, () => [-0.15, 0.15].flatMap((x) => [0.92, 1.2].flatMap((y) => [part(new BoxGeometry(0.2, 0.18, 0.1), palette.hide, { at: [x, y, 0.31] }), part(new BoxGeometry(0.22, 0.06, 0.12), palette.hideDark, { at: [x, y + 0.08, 0.32] })]))),
  // Czarna, z płytami z przodu i z tyłu i taśmami na ładownice.
  kevlar: vest(palette.kevlar, palette.kevlarDark, () => [...[-0.28, 0.28].map((z) => part(new BoxGeometry(0.44, 0.46, 0.12), palette.kevlar, { at: [0, 1.12, z] })), ...[1, 1.12, 1.24].map((y) => part(new BoxGeometry(0.46, 0.035, 0.02), palette.kevlarDark, { at: [0, y, 0.35] })), part(new CylinderGeometry(0.2, 0.26, 0.1, 8), palette.kevlarDark, { at: [0, 1.4, 0] })]),
  // Wypukły napierśnik z ością i fartuchem z blachy.
  cuirass: vest(palette.steel, palette.brass, () => [part(new IcosahedronGeometry(0.3, 1), palette.steel, { at: [0, 1.12, 0.1], scale: [0.95, 0.95, 0.85] }), part(new BoxGeometry(0.03, 0.44, 0.04), palette.brass, { at: [0, 1.12, 0.35] }), part(new CylinderGeometry(0.36, 0.42, 0.18, 8), palette.plateDark, { at: [0, 0.7, 0] })]),
};
export const caps = {
  hideCap: () => [part(new IcosahedronGeometry(0.31, 1), palette.hide, { at: [0, 1.72, -0.02], scale: [1, 0.72, 1.02] }), part(new CylinderGeometry(0.31, 0.32, 0.08, 8), palette.hideDark, { at: [0, 1.7, -0.01] }), ...[-0.27, 0.27].map((x) => part(new BoxGeometry(0.06, 0.22, 0.16), palette.hideDark, { at: [x, 1.6, -0.02] }))],
  helmet: () => [part(new IcosahedronGeometry(0.33, 1), palette.plate, { at: [0, 1.74, -0.02], scale: [1, 0.82, 1.05] }), part(new CylinderGeometry(0.36, 0.4, 0.06, 8), palette.plateDark, { at: [0, 1.7, 0] }), part(new BoxGeometry(0.05, 0.12, 0.5), palette.plateDark, { at: [0, 1.98, -0.02] })],
  // Hełm z wysokim grzebieniem i rondem zadartym z przodu i z tyłu.
  morion: () => [
    part(new IcosahedronGeometry(0.31, 1), palette.steel, { at: [0, 1.76, -0.02], scale: [0.95, 0.85, 1.05] }),
    part(new CylinderGeometry(0.3, 0.3, 0.035, 10), palette.brass, { at: [0, 2, -0.02], rotate: [0, 0, Math.PI / 2], scale: [0.45, 1, 1] }),
    part(new CylinderGeometry(0.33, 0.33, 0.045, 10), palette.steel, { at: [0, 1.69, -0.02], scale: [1.05, 1, 1.25] }),
    ...[-1, 1].map((end) => part(new BoxGeometry(0.2, 0.04, 0.24), palette.steel, { at: [0, 1.74, -0.02 + end * 0.46], rotate: [end * -0.6, 0, 0] })),
  ],
};
/** Buty na stopach modelu: z cholewką albo same podeszwy z rzemieniami. Zero jest na ziemi, `side` to -1 albo 1. */
export const shoes = {
  hideBoots: (side: number) => [
    part(new BoxGeometry(0.17, 0.13, 0.33), palette.hide, { at: [side * 0.13, 0.075, 0.06] }),
    part(new BoxGeometry(0.19, 0.04, 0.36), palette.hideDark, { at: [side * 0.13, 0.02, 0.065] }),
    part(new CylinderGeometry(0.105, 0.09, 0.26, 7), palette.hide, { at: [side * 0.13, 0.25, -0.03] }),
    part(new CylinderGeometry(0.118, 0.112, 0.06, 7), palette.hideDark, { at: [side * 0.13, 0.36, -0.03] }),
  ],
  sandals: (side: number) => [
    part(new BoxGeometry(0.17, 0.04, 0.35), palette.thatch, { at: [side * 0.13, 0.02, 0.065] }),
    ...[0.12, 0.02].map((z) => part(new BoxGeometry(0.16, 0.03, 0.04), palette.thatchDark, { at: [side * 0.13, 0.11, z] })),
  ],
};

/** Zbroja konkwistadora na drewnianym stojaku. */
export const createArmourStand = (): BufferGeometry => merge([
  ...vests.cuirass(), ...caps.morion(),
  part(new CylinderGeometry(0.04, 0.05, 1.6, 6), palette.trunk, { at: [0, 0.8, 0] }),
  ...[0, Math.PI / 2].map((turn) => part(new BoxGeometry(0.7, 0.07, 0.09), palette.trunkDark, { at: [0, 0.04, 0], rotate: [0, turn, 0] })),
]);
/** Wojskowa skrzynia z podniesionym wiekiem, a w niej złożona kamizelka. */
export const createVestCase = (): BufferGeometry => merge([
  part(new BoxGeometry(0.9, 0.34, 0.6), palette.army, { at: [0, 0.17, 0] }),
  part(new BoxGeometry(0.92, 0.06, 0.6), palette.army, { at: [0, 0.56, -0.38], rotate: [1.25, 0, 0] }),
  part(new BoxGeometry(0.6, 0.12, 0.4), palette.kevlar, { at: [0, 0.38, 0] }),
  ...[-0.08, 0.08].map((z) => part(new BoxGeometry(0.62, 0.02, 0.04), palette.kevlarDark, { at: [0, 0.445, z] })),
  ...[-0.3, 0.3].map((x) => part(new BoxGeometry(0.05, 0.36, 0.63), palette.plateDark, { at: [x, 0.17, 0] })),
]);

/** Zwinięta mapa, trochę rozwinięta na końcu i przewiązana sznurkiem. */
export const createMapCase = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.09, 0.09, 0.8, 9), palette.sail, { at: [0, 0.1, 0], rotate: [0, 0, Math.PI / 2] }), part(new CylinderGeometry(0.098, 0.098, 0.05, 9), palette.flag, { at: [0.05, 0.1, 0], rotate: [0, 0, Math.PI / 2] }),
  part(new BoxGeometry(0.8, 0.015, 0.3), palette.sail, { at: [0, 0.03, 0.2], rotate: [0.08, 0, 0] }), part(new BoxGeometry(0.3, 0.017, 0.12), palette.trunkDark, { at: [-0.12, 0.035, 0.22], rotate: [0.08, 0.3, 0] }),
]);
/** Okrętowy kompas w drewnianej skrzynce z otwartym wiekiem. */
export const createCompassCase = (): BufferGeometry => merge([
  part(new BoxGeometry(0.42, 0.2, 0.42), palette.trunkDark, { at: [0, 0.1, 0] }), part(new BoxGeometry(0.42, 0.4, 0.04), palette.trunk, { at: [0, 0.38, -0.25], rotate: [-0.3, 0, 0] }),
  part(new CylinderGeometry(0.17, 0.17, 0.06, 12), palette.gold, { at: [0, 0.22, 0] }), part(new CylinderGeometry(0.14, 0.14, 0.02, 12), palette.sail, { at: [0, 0.255, 0] }),
  part(new BoxGeometry(0.03, 0.015, 0.12), palette.flag, { at: [0, 0.272, -0.055] }), part(new BoxGeometry(0.03, 0.015, 0.12), palette.trunkDark, { at: [0, 0.272, 0.055] }),
]);
/** Otwarte blaszane pudełko z igielnikiem i szpulkami nici. */
export const createSewingBox = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.27, 0.27, 0.13, 14), palette.flag, { at: [0, 0.07, 0] }), part(new CylinderGeometry(0.24, 0.24, 0.02, 14), palette.sail, { at: [0, 0.14, 0] }),
  part(new CylinderGeometry(0.28, 0.28, 0.05, 14), palette.gold, { at: [0.36, 0.13, 0.05], rotate: [0, 0, -1.05] }),
  ...([[-0.1, 0.06, palette.gold], [0.09, 0.09, palette.flag], [0.02, -0.11, palette.shell]] as const).flatMap(([x, z, color]) => [part(new CylinderGeometry(0.045, 0.045, 0.1, 8), color, { at: [x, 0.2, z] }), part(new CylinderGeometry(0.06, 0.06, 0.02, 8), palette.trunk, { at: [x, 0.26, z] })]),
]);
/** Biała skrzynka z czerwonym krzyżem na wieku. */
export const createFirstAidBox = (): BufferGeometry => merge([
  part(new BoxGeometry(0.62, 0.3, 0.42), palette.shell, { at: [0, 0.16, 0] }), part(new BoxGeometry(0.64, 0.03, 0.44), palette.plateDark, { at: [0, 0.24, 0] }),
  part(new BoxGeometry(0.24, 0.02, 0.08), palette.flag, { at: [0, 0.32, 0] }), part(new BoxGeometry(0.08, 0.02, 0.24), palette.flag, { at: [0, 0.32, 0] }),
  part(new BoxGeometry(0.16, 0.05, 0.01), palette.flag, { at: [0, 0.13, 0.215] }), part(new BoxGeometry(0.05, 0.16, 0.01), palette.flag, { at: [0, 0.13, 0.215] }), part(new BoxGeometry(0.2, 0.04, 0.05), palette.plateDark, { at: [0, 0.27, 0.23] }),
]);
