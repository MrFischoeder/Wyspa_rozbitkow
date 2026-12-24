import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry } from "three";
import { palette } from "../world/palette";
import { meshy } from "./meshy";
import { merge, part } from "./mesh";

// Narzędzia do ręki, w układzie zwieszonego ramienia: dłoń jest w punkcie [0, -0.64, 0], trzonek idzie w stronę +z, a ostrze patrzy w -y.
// Trzyma je rozbitek (`objects.ts`) i ludzie z osady i bazy (`people.ts`).

/** Siekiera z kamienia. Ostrze patrzy w dół zamachu. */
export const createHatchet = () => meshy("axe", { at: [0, -0.62, -0.1], rotate: [Math.PI / 2, -Math.PI / 2, 0], scale: 0.86 });
/** Młotek przy budowaniu, a większy to młot kamieniarski. */
export const createMallet = (size = 0.62) => meshy("hammer", { at: [0, -0.64, size * 0.36], rotate: [0, Math.PI / 2, 0], scale: size });
/** Piła: zwężająca się blacha z zębami i drewniana rękojeść. */
export const createSaw = (): BufferGeometry => {
  const blade = new BoxGeometry(0.014, 0.17, 0.72).translate(0, -0.66, 0.5), spots = blade.getAttribute("position");
  // Przy końcu blacha jest węższa, ale zęby idą prosto.
  for (let i = 0; i < spots.count; i++) if (spots.getZ(i) > 0.8 && spots.getY(i) > -0.66) spots.setY(i, -0.66);
  return merge([
    part(blade, palette.iron),
    ...Array.from({ length: 9 }, (_, i) => part(new ConeGeometry(0.036, 0.045, 3), palette.plate, { at: [0, -0.766, 0.18 + i * 0.08], rotate: [Math.PI, 0, 0], scale: [0.25, 1, 1] })),
    ...([[0.17, 0.06, 0.08, -0.6], [0.17, 0.06, -0.06, -0.6]] as const).map(([tall, deep, z, y]) => part(new BoxGeometry(0.045, tall, deep), palette.trunk, { at: [0, y - 0.03, z] })),
    ...[-0.555, -0.705].map((y) => part(new BoxGeometry(0.045, 0.045, 0.2), palette.trunkDark, { at: [0, y, 0.01] })),
  ]);
};
/** Kilof: trzonek i wygięta głowica z dwoma ostrzami. */
export const createPick = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.032, 0.026, 0.86, 6), palette.trunk, { at: [0, -0.64, 0.3], rotate: [Math.PI / 2, 0, 0] }),
  part(new BoxGeometry(0.09, 0.16, 0.1), palette.rockDark, { at: [0, -0.64, 0.68] }),
  ...[-1, 1].map((side) => part(new ConeGeometry(0.055, 0.32, 5), palette.rock, { at: [0, -0.64 + side * 0.2, 0.655], rotate: [side > 0 ? -0.22 : Math.PI + 0.22, 0, 0] })),
]);
/** Łopata z drewnianym piórem. */
export const createSpade = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.026, 0.026, 1.1, 6), palette.trunk, { at: [0, -0.64, 0.25], rotate: [Math.PI / 2, 0, 0] }),
  part(new BoxGeometry(0.24, 0.03, 0.06), palette.trunkDark, { at: [0, -0.64, 0.78] }),
  part(new BoxGeometry(0.25, 0.025, 0.2), palette.plankLight, { at: [0, -0.64, 0.88] }),
  part(new CylinderGeometry(0.125, 0.125, 0.025, 6), palette.plankLight, { at: [0, -0.64, 0.98] }),
  part(new BoxGeometry(0.17, 0.034, 0.034), palette.trunkDark, { at: [0, -0.64, -0.3] }),
]);

/** Pieniek do rąbania, kłoda na nim i połówka po uderzeniu. */
export const createBlock = (): BufferGeometry => merge([part(new CylinderGeometry(0.32, 0.37, 0.5, 9), palette.trunkDark, { at: [0, 0.2, 0] }), part(new CylinderGeometry(0.3, 0.3, 0.02, 9), palette.plankLight, { at: [0, 0.455, 0] })]);
export const createBillet = (): BufferGeometry => merge([part(new CylinderGeometry(0.12, 0.13, 0.42, 7), palette.trunk, { at: [0, 0.21, 0] }), part(new CylinderGeometry(0.105, 0.105, 0.02, 7), palette.plankLight, { at: [0, 0.42, 0] })]);
export const createHalf = (): BufferGeometry => merge([part(new CylinderGeometry(0.12, 0.13, 0.42, 5, 1, false, 0, Math.PI), palette.trunk, { at: [0, 0.21, 0] }), part(new BoxGeometry(0.012, 0.42, 0.23), palette.plankLight, { at: [0, 0.21, 0] })]);
/** Kozioł z kłodą do piłowania. Kłoda leży w poprzek, wzdłuż x. */
export const createTrestle = (): BufferGeometry => merge([
  ...[-0.42, 0.42].flatMap((x) => [-1, 1].map((side) => part(new CylinderGeometry(0.035, 0.04, 1.08, 5), palette.trunkDark, { at: [x, 0.44, side * 0.02], rotate: [side * 0.62, 0, 0] }))),
  part(new CylinderGeometry(0.03, 0.03, 0.84, 5), palette.trunkDark, { at: [0, 0.42, 0], rotate: [0, 0, Math.PI / 2] }),
  meshy("log", { at: [0.12, 0.7, 0], scale: [1.25, 0.8, 0.8] }),
]);
