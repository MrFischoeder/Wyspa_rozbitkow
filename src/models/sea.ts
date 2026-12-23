import { BoxGeometry, BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, OctahedronGeometry, SphereGeometry } from "three";
import { palette } from "../world/palette";
import { merge, part, roughen } from "./mesh";

/** Otwarta skrzynia pełna monet. */
export const createGoldChest = (): BufferGeometry => merge([
  part(new BoxGeometry(1.1, 0.5, 0.7), palette.plankDark, { at: [0, 0.27, 0] }),
  part(new BoxGeometry(1.1, 0.12, 0.7), palette.plank, { at: [0, 0.82, -0.42], rotate: [-1.15, 0, 0] }),
  ...[-0.38, 0.38].map((x) => part(new BoxGeometry(0.1, 0.54, 0.74), palette.iron, { at: [x, 0.28, 0] })),
  part(roughen(new IcosahedronGeometry(0.42, 1), 0.12, 3), palette.gold, { at: [0, 0.5, 0], scale: [1.05, 0.5, 0.68] }),
  ...[[0.72, 0.3], [-0.68, 0.42], [0.5, 0.62]].map(([x, z], i) => part(new CylinderGeometry(0.09, 0.09, 0.04, 6), palette.gold, { at: [x!, 0.07, z!], rotate: [0.2 * i, 0, 0.15] })),
]);

/** Stojak z butlą. Żółty, żeby było go widać w mroku wraku. */
export const createAirRack = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.2, 0.2, 0.85, 8), palette.tank, { at: [0, 0.5, 0] }),
  part(new IcosahedronGeometry(0.2, 1), palette.tank, { at: [0, 0.92, 0], scale: [1, 0.6, 1] }),
  part(new CylinderGeometry(0.06, 0.06, 0.2, 6), palette.iron, { at: [0, 1.08, 0] }),
  part(new BoxGeometry(0.26, 0.06, 0.08), palette.iron, { at: [0, 1.18, 0] }),
  part(new BoxGeometry(0.62, 0.1, 0.5), palette.rust, { at: [0, 0.05, 0] }),
]);

const fin = (x: number) => [
  part(new BoxGeometry(0.2, 0.12, 0.3), palette.rubber, { at: [x, 0.12, -0.2] }),
  part(new ConeGeometry(0.24, 0.62, 4), palette.fins, { at: [x, 0.1, 0.22], rotate: [-Math.PI / 2, Math.PI / 4, 0], scale: [1, 1, 0.25] }),
];
export const createDivingGear = (): BufferGeometry => merge([part(new BoxGeometry(0.9, 0.1, 0.9), palette.rust, { at: [0, 0.03, 0] }), ...fin(-0.22), ...fin(0.22)]);

export const createTimber = (): BufferGeometry => merge([-0.3, 0, 0.3].map((z, i) =>
  part(new BoxGeometry(1.7 - i * 0.2, 0.24, 0.24), palette.mahogany, { at: [i * 0.08, 0.14 + (i === 1 ? 0.22 : 0), z * 0.9], rotate: [0, (i - 1) * 0.14, 0] })));

/** Długie wstęgi wodorostów. */
export const createKelp = (): BufferGeometry => merge([0, 1, 2, 3].flatMap((i) => {
  const x = Math.cos(i * 1.8) * 0.3, z = Math.sin(i * 1.8) * 0.3, height = 1.7 + (i % 3) * 0.8;
  return [0, 1].map((half) => part(new ConeGeometry(0.17 - half * 0.05, height * 0.6, 3), half ? palette.kelpLight : palette.kelp, {
    at: [x + half * 0.16, height * (0.28 + half * 0.45), z], rotate: [half * 0.12, i, half ? -0.22 : 0.1], scale: [1, 1, 0.35],
  }));
}));

/** Kolor koralowca nadaje dopiero rozstawienie, więc model jest biały. */
export const createCoral = (): BufferGeometry => merge([
  part(roughen(new IcosahedronGeometry(0.3, 0), 0.2, 5), 0xffffff, { at: [0, 0.14, 0], scale: [1.2, 0.7, 1] }),
  ...[0, 1, 2, 3, 4].map((i) => part(new CylinderGeometry(0.1, 0.05, 0.55 + (i % 2) * 0.25, 5), i % 2 ? 0xffffff : 0xe4dcd8, { at: [Math.cos(i * 1.26) * 0.2, 0.42, Math.sin(i * 1.26) * 0.2], rotate: [Math.sin(i * 1.26) * 0.5, 0, -Math.cos(i * 1.26) * 0.5] })),
]);

/** Wielki głaz z dna, porośnięty glonami od góry. Szczyt jest 0,95 nad środkiem. */
export const createSeaBoulder = (): BufferGeometry => merge([
  part(roughen(new IcosahedronGeometry(1, 1), 0.2, 41), palette.rock, { at: [0, 0.2, 0], scale: [1, 0.86, 0.92] }),
  part(roughen(new IcosahedronGeometry(0.62, 1), 0.18, 42), palette.rockDark, { at: [0.62, -0.05, 0.4], scale: [1, 0.8, 1] }),
  part(roughen(new IcosahedronGeometry(0.74, 1), 0.2, 43), palette.kelp, { at: [-0.08, 0.52, -0.05], scale: [1, 0.55, 0.95] }),
]);

/** Bryła rafy: wapienna skała oblepiona koralowcami mózgowymi. */
export const createReefRock = (): BufferGeometry => merge([
  part(roughen(new IcosahedronGeometry(1, 1), 0.18, 51), palette.reefRock, { scale: [1, 0.78, 1] }),
  ...palette.corals.map((shade, i) => part(roughen(new IcosahedronGeometry(0.3 + (i % 3) * 0.06, 1), 0.08, 60 + i), shade, { at: [Math.cos(i * 1.31) * 0.74, 0.22 + (i % 2) * 0.2, Math.sin(i * 1.31) * 0.74], scale: [1, 0.75, 1] })),
]);

/** Wachlarz morski. Kolor nadaje rozstawienie. */
export const createSeaFan = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.03, 0.06, 0.4, 4), 0xe4dcd8, { at: [0, 0.16, 0] }),
  ...[-2, -1, 0, 1, 2].map((i) => part(new ConeGeometry(0.17, 0.95 - Math.abs(i) * 0.12, 3), i % 2 ? 0xe4dcd8 : 0xffffff, { at: [i * 0.2, 0.72 - Math.abs(i) * 0.09, 0], rotate: [Math.PI, 0, i * 0.3], scale: [1, 1, 0.16] })),
]);

export const createTubeSponge = (): BufferGeometry => merge([[0, 0, 0.9], [0.24, 0.1, 0.62], [-0.16, 0.2, 0.72], [0.02, -0.24, 0.5]].flatMap(([x, z, h]) => [
  part(new CylinderGeometry(0.13, 0.09, h!, 6), 0xffffff, { at: [x!, h! / 2 - 0.05, z!] }), part(new CylinderGeometry(0.08, 0.08, 0.02, 6), palette.darkness, { at: [x!, h! - 0.04, z!] }),
]));

export const createSeaGrass = (): BufferGeometry => merge([0, 1, 2, 3, 4].map((i) =>
  part(new ConeGeometry(0.05, 0.55 + (i % 3) * 0.18, 3), i % 2 ? palette.kelp : palette.kelpLight, { at: [Math.cos(i * 1.7) * 0.16, 0.26, Math.sin(i * 1.7) * 0.16], rotate: [Math.sin(i) * 0.22, 0, Math.cos(i * 2) * 0.22], scale: [1, 1, 0.4] })));

export const createStarfish = (): BufferGeometry => merge([0, 1, 2, 3, 4].map((i) => {
  const a = (i / 5) * Math.PI * 2;
  return part(new ConeGeometry(0.1, 0.34, 4), i % 2 ? 0xffffff : 0xe4dcd8, { at: [Math.sin(a) * 0.17, 0.05, Math.cos(a) * 0.17], rotate: [Math.PI / 2, 0, -a], scale: [1, 1, 0.45] });
}));

export const createUrchin = (): BufferGeometry => merge([
  part(new IcosahedronGeometry(0.13, 0), palette.urchin, { at: [0, 0.12, 0] }),
  ...Array.from({ length: 11 }, (_, i) => { const tilt = i === 0 ? 0 : i < 5 ? 0.8 : 1.45, a = i * 1.27; return part(new ConeGeometry(0.018, 0.32, 3), palette.urchin, { at: [Math.sin(a) * Math.sin(tilt) * 0.22, 0.12 + Math.cos(tilt) * 0.22, Math.cos(a) * Math.sin(tilt) * 0.22], rotate: [Math.cos(a) * tilt, 0, -Math.sin(a) * tilt] }); }),
]);

/** Ośmiornica rozłożona na dnie. */
export const createOctopus = (): BufferGeometry => merge([
  part(roughen(new IcosahedronGeometry(0.28, 1), 0.06, 71), palette.octopus, { at: [0, 0.46, -0.1], rotate: [-0.5, 0, 0], scale: [0.95, 1.25, 1] }),
  part(new IcosahedronGeometry(0.2, 1), palette.octopus, { at: [0, 0.2, 0.05] }),
  ...[-1, 1].map((side) => part(new IcosahedronGeometry(0.05, 0), palette.foam, { at: [side * 0.13, 0.33, 0.18] })),
  ...Array.from({ length: 8 }, (_, i) => { const a = i * 0.785 + 0.39; return [part(new ConeGeometry(0.085, 0.5, 5), palette.octopus, { at: [Math.sin(a) * 0.36, 0.09, Math.cos(a) * 0.36], rotate: [Math.PI / 2, 0, -a] }), part(new ConeGeometry(0.045, 0.32, 4), palette.octopusLight, { at: [Math.sin(a + 0.3) * 0.62, 0.06, Math.cos(a + 0.3) * 0.62], rotate: [Math.PI / 2, 0, -a - 0.9] })]; }).flat(),
]);

/** Pysk jest po stronie dodatniej osi z, tak jak przód postaci. */
export const createShark = (): BufferGeometry => merge([
  part(new OctahedronGeometry(0.55, 1), palette.shark, { scale: [0.8, 0.85, 2.9] }),
  part(new OctahedronGeometry(0.5, 1), palette.sharkBelly, { at: [0, -0.12, 0.12], scale: [0.76, 0.75, 2.6] }),
  part(new ConeGeometry(0.34, 0.75, 3), palette.shark, { at: [0, 0.62, -0.05], rotate: [-0.45, 0, 0], scale: [0.22, 1, 1] }),
  ...[-1, 1].map((side) => part(new ConeGeometry(0.3, 1, 3), palette.shark, { at: [side * 0.68, -0.18, 0.25], rotate: [-0.35, 0, side * -1.95], scale: [1, 1, 0.2] })),
  part(new ConeGeometry(0.3, 1, 3), palette.shark, { at: [0, 0.42, -1.75], rotate: [-0.7, 0, 0], scale: [0.18, 1, 1] }),
  part(new ConeGeometry(0.24, 0.7, 3), palette.shark, { at: [0, -0.28, -1.68], rotate: [-2.3, 0, 0], scale: [0.18, 1, 1] }),
  ...[-1, 1].map((side) => part(new IcosahedronGeometry(0.06, 0), palette.rubber, { at: [side * 0.3, 0.12, 1.02] })),
  part(new BoxGeometry(0.36, 0.05, 0.16), palette.rubber, { at: [0, -0.24, 1.04] }),
]);

/** Duża, plamista ryba, która stoi przy dnie. */
export const createGrouper = (): BufferGeometry => merge([
  part(new OctahedronGeometry(0.34, 1), palette.grouper, { at: [0, 0.55, 0], scale: [0.62, 0.95, 1.6] }),
  part(new OctahedronGeometry(0.26, 1), palette.grouperLight, { at: [0, 0.46, 0.06], scale: [0.66, 0.9, 1.7] }),
  part(new ConeGeometry(0.24, 0.34, 4), palette.grouper, { at: [0, 0.55, -0.66], rotate: [Math.PI / 2, 0, 0], scale: [0.25, 1, 1] }),
  part(new ConeGeometry(0.2, 0.42, 3), palette.grouperLight, { at: [0, 0.9, -0.08], rotate: [-0.7, 0, 0], scale: [0.2, 1, 1] }),
  ...[-1, 1].flatMap((side) => [part(new IcosahedronGeometry(0.045, 0), palette.foam, { at: [side * 0.17, 0.63, 0.34] }), part(new ConeGeometry(0.12, 0.26, 3), palette.grouperLight, { at: [side * 0.26, 0.46, 0.08], rotate: [-1.1, 0, side * -0.9], scale: [0.3, 1, 1] })]),
]);

/** Długa, srebrna i zębata. */
export const createBarracuda = (): BufferGeometry => merge([
  part(new OctahedronGeometry(0.2, 1), palette.barracuda, { scale: [0.6, 0.85, 4.2] }), part(new OctahedronGeometry(0.17, 1), palette.barracudaDark, { at: [0, 0.05, -0.05], scale: [0.55, 0.8, 4.2] }),
  part(new ConeGeometry(0.09, 0.42, 5), palette.barracuda, { at: [0, -0.02, 0.92], rotate: [Math.PI / 2, 0, 0] }), part(new BoxGeometry(0.1, 0.03, 0.3), palette.tusk, { at: [0, -0.05, 0.86] }),
  ...[-1, 1].flatMap((side) => [part(new IcosahedronGeometry(0.035, 0), palette.nightEyes, { at: [side * 0.09, 0.05, 0.68] }), part(new ConeGeometry(0.13, 0.4, 3), palette.barracudaDark, { at: [0, side * 0.16, -0.95], rotate: [side > 0 ? -0.8 : -2.3, 0, 0], scale: [0.18, 1, 1] })]),
  ...[0.1, -0.5].map((z) => part(new ConeGeometry(0.1, 0.24, 3), palette.barracudaDark, { at: [0, 0.2, z], rotate: [-0.5, 0, 0], scale: [0.18, 1, 1] })),
]);

/** Murena wychylona z nory: wygięta szyja i otwarta paszcza. */
export const createMoray = (): BufferGeometry => merge([
  part(roughen(new IcosahedronGeometry(0.62, 1), 0.16, 9), palette.rockDark, { at: [0, 0.12, -0.45], scale: [1.2, 0.75, 0.9] }), part(new CylinderGeometry(0.2, 0.2, 0.08, 7), palette.darkness, { at: [0, 0.42, 0.05], rotate: [1, 0, 0] }),
  ...[[0.42, 0.05, 0.9], [0.68, 0.24, 0.5], [0.86, 0.5, 1.1]].map(([y, z, tilt], i) => part(new CylinderGeometry(0.13 - i * 0.008, 0.14 - i * 0.008, 0.42, 7), palette.moray, { at: [0, y!, z!], rotate: [tilt!, 0, 0] })),
  part(new IcosahedronGeometry(0.17, 1), palette.moray, { at: [0, 0.96, 0.74], scale: [0.8, 0.85, 1.1] }), part(new BoxGeometry(0.16, 0.06, 0.34), palette.moray, { at: [0, 1.02, 0.96], rotate: [-0.3, 0, 0] }), part(new BoxGeometry(0.15, 0.05, 0.3), palette.moray, { at: [0, 0.86, 0.92], rotate: [0.35, 0, 0] }),
  ...[-1, 1].flatMap((side) => [part(new IcosahedronGeometry(0.035, 0), palette.foam, { at: [side * 0.12, 1.04, 0.82] }), part(new ConeGeometry(0.018, 0.09, 4), palette.tusk, { at: [side * 0.05, 0.97, 1.07], rotate: [Math.PI, 0, 0] }), part(new IcosahedronGeometry(0.05, 0), palette.moraySpot, { at: [side * 0.11, 0.7, 0.3] }), part(new IcosahedronGeometry(0.045, 0), palette.moraySpot, { at: [side * 0.1, 0.52, 0.16] })]),
]);

export const createJellyfish = (): BufferGeometry => merge([
  part(new SphereGeometry(0.46, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), palette.jelly, { at: [0, 0.1, 0], scale: [1, 0.85, 1] }),
  part(new CylinderGeometry(0.45, 0.3, 0.1, 9), palette.jellyLight, { at: [0, 0.07, 0] }),
  ...Array.from({ length: 7 }, (_, i) => part(new ConeGeometry(0.045, 0.85 + (i % 3) * 0.28, 3), i % 2 ? palette.jelly : palette.jellyLight, { at: [Math.cos(i * 0.9) * 0.26, -0.42 - (i % 3) * 0.12, Math.sin(i * 0.9) * 0.26], rotate: [Math.PI, 0, 0] })),
]);

export const createReefFish = (color: number): BufferGeometry => merge([
  part(new OctahedronGeometry(0.2), color, { scale: [0.4, 0.8, 1.5] }),
  part(new ConeGeometry(0.14, 0.2, 3), color, { at: [0, 0, -0.34], rotate: [Math.PI / 2, 0, 0], scale: [0.3, 1, 1] }),
]);

/** Złamany maszt z resztką żagla, widoczny z daleka na morzu. */
export const createMast = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.2, 0.34, 10, 6), palette.wreckWoodDark, { at: [0, 3.6, 0], rotate: [0, 0, 0.16] }),
  part(new BoxGeometry(5, 0.22, 0.22), palette.wreckWood, { at: [-0.5, 5.6, 0], rotate: [0, 0, 0.3] }),
  part(new BoxGeometry(2.3, 2.2, 0.06), palette.sail, { at: [-1.4, 4.1, 0.1], rotate: [0.1, 0, 0.3] }),
  part(new BoxGeometry(1.2, 0.7, 0.05), palette.flag, { at: [-1.7, 8.1, 0], rotate: [0, 0, 0.1] }),
]);
export const createFunnel = (): BufferGeometry => merge([
  part(new CylinderGeometry(1.15, 1.25, 6, 9), palette.rust, { at: [0, 1.6, 0], rotate: [0.12, 0, 0.14] }),
  part(new CylinderGeometry(1.19, 1.2, 1, 9), palette.sail, { at: [-0.3, 3.2, 0.25], rotate: [0.12, 0, 0.14] }),
  part(new CylinderGeometry(0.09, 0.09, 8, 5), palette.iron, { at: [2, 2.4, 0.4], rotate: [0, 0, -0.1] }),
  part(new BoxGeometry(1.2, 0.7, 0.05), palette.flag, { at: [3, 6, 0.4], rotate: [0, 0, -0.1] }),
]);
export const createBuoy = (): BufferGeometry => merge([
  part(new CylinderGeometry(1.1, 0.8, 1.2, 9), palette.buoy, { at: [0, 0.3, 0] }),
  part(new CylinderGeometry(1.12, 1.12, 0.3, 9), palette.sail, { at: [0, 0.5, 0] }),
  part(new ConeGeometry(0.75, 3.6, 4, 1, true), palette.iron, { at: [0, 2.6, 0] }),
  part(new IcosahedronGeometry(0.4, 0), palette.flag, { at: [0, 4.6, 0] }),
]);
