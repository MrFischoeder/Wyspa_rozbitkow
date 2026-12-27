import { CircleGeometry, Color, BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry } from "three";
import { createRng } from "../game/rng";
import { palette } from "../world/palette";
import { merge, part, roughen } from "./mesh";
import { meshy } from "./meshy";

/** Pień palmy z Meshy, wygięty tak, żeby korona wypadła dokładnie nad `bend`. */
const palmStem = (height: number, bend: number) => meshy("palmTrunk", { scale: [2.3, height + 0.12, 2.3] }, (p) => { p.x += (bend / 2.3 - 0.03) * p.y * p.y; });
const frondColors = [0x8fa83c, 0x6f9436, 0xa3ac48, 0x5d8733];
/**
 * Liść palmy według projektu z Meshy: żebro i pary szerokich listków, każdy złamany wzdłuż na dwa trójkąty.
 * Leży wzdłuż x, ma długość 1, a `fall` mówi, jak mocno zwisa. `pairs` to liczba par listków.
 */
function palmFrond({ length, wide, fall, pairs, turn, tilt, at = [0, 0, 0], shade = 0 }: { length: number; wide: number; fall: number; pairs: number; turn: number; tilt: number; at?: [number, number, number]; shade?: number }): BufferGeometry {
  const rib = (t: number, side = 0, down = 0): [number, number, number] => [t, -fall * t * t - down, side], sheets: number[][] = frondColors.map(() => []), spine: number[] = [];
  const face = (to: number[], ...points: [number, number, number][]) => { for (const p of points) to.push(...p); };
  for (let i = 0; i < pairs; i++) {
    const t = 0.13 + (i / pairs) * 0.83, step = 0.95 / pairs, reach = wide * Math.sin(Math.PI * Math.min(1, 0.24 + (i / pairs) * 0.72)), sheet = (side: number) => sheets[(i * 2 + (side > 0 ? 1 : 0) + shade) % 2 + (i % 3 === 2 ? 2 : 0)]!;
    for (const side of [-1, 1]) {
      const a = rib(t), b = rib(Math.min(1, t + step)), tip = rib(Math.min(1.02, t + step * 1.35 + reach * 0.42), side * reach, 0.16 * reach), fold = rib(t + step * 0.72 + reach * 0.2, side * reach * 0.52, -0.055);
      face(sheet(side), ...(side > 0 ? [a, tip, fold, fold, tip, b] as const : [a, fold, tip, fold, b, tip] as const));
    }
  }
  for (const [from, to] of [[0, 0.5], [0.5, 1]] as const) face(spine, rib(from, -0.022, -0.012), rib(from, 0.022, -0.012), rib(to, 0, -0.012));
  const made = (points: number[], color: number) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
    return part(geometry, color, { at, rotate: [0, turn, tilt], scale: [length, length, length] });
  };
  return merge([...sheets.map((points, i) => made(points, frondColors[i]!)), made(spine, 0xb9b04a)].filter((one) => one.getAttribute("position").count > 0));
}
/** Korona: dolne liście zwisają, a górne sterczą. */
function palmCrown(rng: () => number, count: number, size: number, droop: number): BufferGeometry[] {
  return Array.from({ length: count }, (_, i) => {
    const upper = i % 3 === 2, length = size * (upper ? 0.82 : 0.95 + rng() * 0.2), fall = droop * (upper ? 0.35 : 0.8 + rng() * 0.5);
    return palmFrond({ length, wide: 0.42, fall, pairs: 5, turn: (i / count) * Math.PI * 2 + rng() * 0.35, tilt: upper ? 0.75 : 0.35, shade: i });
  });
}
export function createPalm({ seed, height, bend }: { seed: number; height: number; bend: number }): BufferGeometry {
  return merge([palmStem(height, bend), ...palmCrown(createRng(seed), 8, 1.95, 0.6).map((leaf) => leaf.translate(bend, height - 0.03, 0))]);
}

/** Powalona palma: pień leży wzdłuż x, a korona się rozłożyła. */
export function createFallenPalm({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge([
    meshy("palmTrunk", { at: [-1.5, 0.2, 0], rotate: [0, 0, -Math.PI / 2 + 0.02], scale: [1.9, 2.7, 1.9] }),
    ...[0.1, -0.5, 0.75, -1.15, 1.45].map((turn, i) => palmFrond({ length: 1.35 + rng() * 0.3, wide: 0.42, fall: 0.12 + i * 0.03, pairs: 7, turn, tilt: 0.1, at: [1.05, 0.22, 0], shade: i })),
  ]);
}
/** Liść, który spadł z palmy: trochę jaśniejszy niż na drzewie, żeby było go widać w trawie. */
export function createFallenLeaf(): BufferGeometry {
  const leaf = palmFrond({ length: 1.7, wide: 0.42, fall: 0.05, pairs: 8, turn: 0, tilt: 0.02, at: [-0.8, 0.1, 0] }), color = leaf.getAttribute("color"), tones = [new Color(0xb9ab55), new Color(0x9d9443), new Color(0xd0bf6c)];
  for (let i = 0; i < color.count; i++) { const tone = tones[Math.floor(i / 3) % 3]!; color.setXYZ(i, tone.r, tone.g, tone.b); }
  return leaf;
}
/** Liść leżący na ziemi. */
export const createPalmLeaf = (at: [number, number, number] = [-0.6, 0.1, 0], turn = 0): BufferGeometry => palmFrond({ length: 1.3, wide: 0.36, fall: 0.07, pairs: 8, turn, tilt: 0.02, at });

/** Zwykły długi liść: załamana na środku wstęga, która opada łukiem. */
function frond(length: number, drop: number): BufferGeometry {
  const steps = 3, vertices: number[] = [];
  const at = (i: number, side: number) => {
    const t = i / steps, width = 0.34 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.15));
    return [t * length, 0.45 * Math.sin(t * Math.PI * 0.8) - drop * t * t * 1.5 - Math.abs(side) * 0.13, side * width];
  };
  for (let i = 0; i < steps; i++) {
    for (const side of [-1, 1]) {
      const a = at(i, 0), b = at(i + 1, 0), c = at(i, side), d = at(i + 1, side);
      const triangles = side > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c];
      for (const p of triangles) vertices.push(...p);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(vertices), 3));
  return geometry;
}

export function createJungleTree({ kind, height }: { kind: 0 | 1; height: number }): BufferGeometry {
  // Kapok ma gładki pień z przyporami, a figowiec gruby, spleciony. Konary dokłada `createBough`, każdemu drzewu inaczej.
  const trunk = kind ? meshy("trunkFig", { scale: [0.95, height + 0.2, 0.95] }) : meshy("trunkKapok", { scale: [2, height + 0.2, 2] });
  const crown = [[0.4, 0.2, 0.2, 2.4], [-0.45, 0.65, -0.25, 2]] as const;
  return merge([trunk, ...crown.map(([x, y, z, size], i) => meshy("clumpLow", { at: [kind ? z : x, height + y, kind ? -x : z], rotate: [0.25, i * 2.1 + kind, 0], scale: [size, size * 0.62, size * 0.95] }))]);
}

/** Konar o długości 1, który rośnie w górę od punktu zaczepienia i kończy się kępą liści. */
export function createBough(): BufferGeometry {
  return merge([
    part(new CylinderGeometry(0.035, 0.08, 1, 3, 1, true), palette.trunkDark, { at: [0, 0.5, 0] }),
    meshy("tuft", { at: [0.04, 1.02, 0], rotate: [0.5, 0, 0.3], scale: [1.05, 0.7, 1] }),
  ]);
}

/** Mahoń: gruby, czerwony pień z przyporami i szeroka, ruda korona, żeby było go widać z daleka. */
export function createMahogany({ height }: { height: number }): BufferGeometry {
  const parts = [meshy("trunkSlim", { scale: [2.5, height + 0.2, 2.5] })];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    parts.push(part(roughen(new IcosahedronGeometry(0.8, 0), 0.16, 5 + i), i % 2 ? palette.mahoganyLeaf : palette.jungleLeafLight, { at: [Math.cos(a) * 0.7, height + (i % 2) * 0.4, Math.sin(a) * 0.7], scale: [1.2, 0.6, 1.2] }));
  }
  return merge(parts);
}

export function createBush({ seed }: { seed: number }): BufferGeometry {
  return merge([
    part(roughen(new IcosahedronGeometry(0.42, 0), 0.2, seed), palette.bush, { at: [0, 0.22, 0], scale: [1.2, 0.8, 1] }),
    part(roughen(new IcosahedronGeometry(0.3, 0), 0.2, seed + 1), palette.jungleLeafLight, { at: [0.36, 0.16, 0.12] }),
  ]);
}

/** Źdźbło: szerokie u nasady, złamane w połowie i ostre. Czubek jest jaśniejszy. */
function blade(sheets: { base: number[]; tip: number[] }, turn: number, length: number, lean: number, wide: number, from = 0.03): void {
  const cos = Math.cos(turn), sin = Math.sin(turn), at = (out: number, up: number, side: number) => [cos * out - sin * side, up, sin * out + cos * side];
  const half = length * 0.58, knee = from + Math.sin(lean) * half, high = Math.cos(lean) * half, bent = lean * 2.1;
  const a = at(from, 0, -wide), b = at(from, 0, wide), c = at(knee, high, wide * 0.8), d = at(knee, high, -wide * 0.8);
  sheets.base.push(...a, ...c, ...b, ...a, ...d, ...c);
  sheets.tip.push(...d, ...at(knee + Math.sin(bent) * length * 0.48, high + Math.cos(bent) * length * 0.48, 0), ...c);
}
const tuft = (base: number, tip: number, draw: (sheets: { base: number[]; tip: number[] }) => void) => {
  const sheets = { base: [] as number[], tip: [] as number[] };
  draw(sheets);
  return ([[sheets.base, base], [sheets.tip, tip]] as const).map(([points, color]) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
    return part(geometry, color);
  });
};
/**
 * Kępki trawy według projektów z Meshy: rozłożysta łąkowa, wysoka z kłosami i niska z koniczyną.
 * Gra składa z nich różne kępy, dokładając losowo `createSprig` (`sprigsOf` w `boughs.ts`).
 */
export function createGrass({ kind }: { kind: 0 | 1 | 2 }): BufferGeometry {
  if (kind === 1) return merge([
    ...tuft(0x5f8a35, 0xd2b45c, (to) => { for (const [turn, length, lean] of [[0.3, 0.95, 0.12], [2.2, 0.8, 0.22], [4.1, 0.7, 0.3]] as const) blade(to, turn, length, lean, 0.045); }),
    part(new OctahedronGeometry(0.05), 0xd9a441, { at: [0.12, 0.92, 0.05], scale: [1, 2.4, 1], rotate: [0, 0, -0.2] }),
  ]);
  if (kind === 2) return merge([
    ...tuft(0x35724a, 0x55935a, (to) => { for (let i = 0; i < 4; i++) blade(to, i * 1.6 + 0.4, 0.42 + (i % 2) * 0.12, 0.35, 0.06, 0.07); }),
    ...[0, 1].map((i) => part(new CircleGeometry(0.09, 4), 0x9a9a35, { at: [i ? -0.16 : 0.15, 0.27, i ? 0.1 : 0.12], rotate: [-Math.PI / 2 + 0.3, 0, i] })),
  ]);
  return merge(tuft(0x6f9a33, 0xa3bd4c, (to) => { for (let i = 0; i < 5; i++) blade(to, i * 1.26, 0.55 + (i % 3) * 0.1, i % 2 ? 0.5 : 0.28, 0.05); }));
}
/** Trzy źdźbła, które rosną w losowych miejscach wokół kępy i łączą kępy w łąkę. */
export const createSprig = (): BufferGeometry => merge(tuft(0x7ba23c, 0xb9c25a, (to) => { blade(to, 0.2, 0.7, 0.2, 0.05); blade(to, 2.5, 0.55, 0.4, 0.05); blade(to, 4.4, 0.6, 0.3, 0.05); }));

/** Kępka kwiatów. Płatki są białe, a właściwy kolor nadaje każdy egzemplarz z osobna. */
export function createFlowers({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 4 }, () => {
    const x = (rng() - 0.5) * 0.8, z = (rng() - 0.5) * 0.8, h = 0.35 + rng() * 0.25;
    return [
      part(new BoxGeometry(0.035, h, 0.035), palette.grass, { at: [x, h / 2, z] }),
      part(new ConeGeometry(0.17, 0.13, 5), 0xffffff, { at: [x, h, z], rotate: [Math.PI, 0, 0] }),
    ];
  }).flat());
}

/** Uproszczona palma na dużą odległość. */
export function createFarPalm({ height, bend }: { height: number; bend: number }, leaves = 6): BufferGeometry {
  const parts = [part(new ConeGeometry(0.19, height * 1.15, 3, 1, true), 0xa06a45, { at: [bend / 2, height * 0.575, 0], rotate: [0, 0, -Math.atan2(bend, height)] })];
  // Sześć złamanych liści z dwóch trójkątów każdy: z daleka widać pióropusz, a nie parasol.
  for (let i = 0; i < leaves; i++) {
    const leaf = new BufferGeometry();
    leaf.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, 0, 0.95, 0.12, 0.42, 1.95, -0.62, 0, 0, 0, 0, 1.95, -0.62, 0, 0.95, 0.12, -0.42]), 3));
    parts.push(part(leaf, frondColors[i % 4]!, { at: [bend, height, 0], rotate: [0, (i / leaves) * Math.PI * 2, i % 2 ? 0.42 : 0.12] }));
  }
  return merge(parts);
}

const farTrunk = (height: number) => part(new CylinderGeometry(0.13, 0.24, height, 3, 1, true), 0x7b5a3c, { at: [0, height / 2, 0] });
/** Drzewo w średniej odległości: te same poszarpane kępy liści co z bliska, tylko na prostym pniu i bez konarów. */
export function createMidTree({ height }: { height: number }): BufferGeometry {
  return merge([farTrunk(height), ...([[0.4, 0.2, 0.2, 2.6], [-0.5, 0.75, -0.3, 2.2]] as const).map(([x, y, z, size], i) => meshy("clumpLow", { at: [x, height + y, z], rotate: [0.25, i * 2.1, 0], scale: [size, size * 0.62, size * 0.95] }))]);
}
/** Uproszczone drzewo na dużą odległość: nierówna, płaska od spodu korona, żeby nie wyglądała jak romb. */
export function createFarTree({ height }: { height: number }, horizon = false): BufferGeometry {
  // Na horyzoncie wystarczy pięć rogów i pień z trzech trójkątów.
  const rim = ([[1.5, 0.05], [1.05, 0.5], [1.4, 0.2], [1.6, 0.55], [1, 0.1], [1.35, 0.45]] as const).slice(horizon ? 1 : 0).map(([out, up], i, { length }) => { const a = (i / length) * Math.PI * 2; return [Math.cos(a) * out, up, Math.sin(a) * out]; });
  const top = [0.25, 1.35, -0.2], low = [0, -0.2, 0], points: number[] = [];
  rim.forEach((one, i) => { const next = rim[(i + 1) % rim.length]!; points.push(...one, ...top, ...next, ...one, ...next, ...low); });
  const crown = new BufferGeometry();
  crown.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  return merge([horizon ? part(new ConeGeometry(0.26, height * 1.2, 3, 1, true), 0x7b5a3c, { at: [0, height * 0.6, 0] }) : farTrunk(height), part(crown, 0x4a8a3c, { at: [0, height, 0] })]);
}

export function createStump(): BufferGeometry {
  return merge([
    part(new CylinderGeometry(0.17, 0.22, 0.3, 6, 1, true), palette.trunkDark, { at: [0, 0.12, 0] }),
    part(new CylinderGeometry(0.17, 0.17, 0.02, 6), palette.plank, { at: [0, 0.27, 0] }),
  ]);
}

export function createBerryBush({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  const berries = Array.from({ length: 11 }, () => {
    const angle = rng() * Math.PI * 2, y = 0.25 + rng() * 0.45;
    return part(new OctahedronGeometry(0.075), palette.berry, { at: [Math.cos(angle) * 0.5, y, Math.sin(angle) * 0.44] });
  });
  return merge([part(roughen(new IcosahedronGeometry(0.5, 0), 0.12, seed), palette.bush, { at: [0, 0.38, 0], scale: [1.05, 0.95, 0.95] }), ...berries]);
}

/** Roślina o dużych liściach, jasna, żeby odcinała się od krzaków. */
export function createLeafPlant({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 6 }, (_, i) =>
    part(frond(0.95 + rng() * 0.25, 0.12 + rng() * 0.2), palette.bigLeaf, { at: [0, 0.12, 0], rotate: [0, (i / 6) * Math.PI * 2 + rng() * 0.3, 0.45], scale: [1, 1, 1.7] })));
}

/** Wysoka, sucha kępa z jasnymi kitami, żeby odróżnić ją od zwykłej trawy. */
export function createFiberPlant({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 9) * Math.PI * 2 + rng(), lean = 0.12 + rng() * 0.3, height = 0.9 + rng() * 0.45, out = Math.sin(lean) * height;
    const at = (part: number) => [Math.sin(angle) * (0.08 + out * part), Math.cos(lean) * height * part, Math.cos(angle) * (0.08 + out * part)] as [number, number, number];
    return [
      part(new ConeGeometry(0.05, height, 3), palette.straw, { at: at(0.5), rotate: [Math.cos(angle) * lean, 0, -Math.sin(angle) * lean] }),
      ...(i % 3 === 0 ? [part(new OctahedronGeometry(0.1), palette.strawTip, { at: at(1), scale: [0.8, 2, 0.8] })] : []),
    ];
  }).flat());
}

/** Aloes: niska rozeta mięsistych, jasnozielonych liści i pęd z pomarańczowymi kwiatami. */
export function createAloe({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), leaves = Array.from({ length: 12 }, (_, i) => {
    const long = 0.42 + rng() * 0.14;
    return merge([part(new ConeGeometry(0.075, long, 4), i % 3 ? palette.jungleLeafLight : palette.agaveLight, { at: [0, long / 2, 0], scale: [1, 1, 0.5] })]).rotateX(0.2 + (i / 12) * 0.95).rotateY(i * 2.4 + rng() * 0.3);
  });
  const bells = Array.from({ length: 6 }, (_, i) => { const angle = i * 2.4; return part(new ConeGeometry(0.035, 0.11, 4), palette.flame, { at: [Math.sin(angle) * 0.045, 0.62 + i * 0.045, Math.cos(angle) * 0.045], rotate: [Math.PI, 0, 0] }); });
  return merge([...leaves, part(new CylinderGeometry(0.012, 0.018, 0.9, 4), palette.trunk, { at: [0, 0.45, 0] }), ...bells]);
}

/** Guako: pnącze na niskim krzaku, z sercowatymi liśćmi i kępkami białych kwiatów. */
export function createGuaco({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), stems = Array.from({ length: 5 }, (_, i) => {
    const turn = i * 1.26 + rng() * 0.4, lean = 0.35 + rng() * 0.4, tall = 0.7 + rng() * 0.35;
    const leaves = Array.from({ length: 5 }, (_, n) => part(new ConeGeometry(0.11, 0.24, 4), n % 2 ? palette.jungleLeaf : palette.jungleLeafLight, { at: [n % 2 ? 0.1 : -0.1, 0.2 + (n / 5) * tall, 0.02], rotate: [0.5, 0, n % 2 ? -1.9 : 1.9], scale: [1, 1, 0.25] }));
    return merge([part(new CylinderGeometry(0.012, 0.02, tall, 4), palette.vine, { at: [0, tall / 2, 0] }), ...leaves, ...[-0.05, 0.05].map((x) => part(new OctahedronGeometry(0.05, 0), palette.foam, { at: [x, tall + 0.03, 0] }))]).rotateX(lean).rotateY(turn);
  });
  return merge(stems);
}

/** Agawa: rozeta grubych, szarozielonych liści, a na końcu każdego ciemny kolec. */
export function createAgave({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 17 }, (_, i) => {
    const angle = i * 2.4 + rng() * 0.25, lean = 0.1 + (i / 17) * 1.1, long = 0.85 + (i / 17) * 0.35 + rng() * 0.15, color = i % 3 ? palette.agave : palette.agaveLight;
    // Liść stoi najpierw prosto, spłaszczony i najszerszy w połowie, a potem cały pochyla się na bok.
    const piece = (from: number, to: number, base: number, tip: number, paint: number) => part(new CylinderGeometry(tip, base, to - from, 4), paint, { at: [0, (from + to) / 2, 0], scale: [1, 1, 0.32] });
    return merge([piece(0, long * 0.45, 0.08, 0.15, color), piece(long * 0.45, long, 0.15, 0.02, color), piece(long, long + 0.13, 0.024, 0.001, palette.trunkDark)]).rotateX(lean).rotateY(angle).translate(0, 0.03, 0);
  }));
}

/** Kępa wysokiego bambusa z kolankami i pękami liści. */
export function createBamboo({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), parts: BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + rng() * 0.6, out = i ? 0.22 + rng() * 0.3 : 0, height = 3 + rng() * 1.5, lean = 0.05 + rng() * 0.1;
    const at = (t: number) => [Math.sin(angle) * (out + Math.sin(lean) * height * t), Math.cos(lean) * height * t, Math.cos(angle) * (out + Math.sin(lean) * height * t)] as [number, number, number];
    const rotate = [Math.cos(angle) * lean, 0, -Math.sin(angle) * lean] as [number, number, number];
    for (let k = 0; k < 3; k++) parts.push(part(new CylinderGeometry(0.05 - k * 0.008, 0.058 - k * 0.008, height / 3 - 0.03, 5, 1, true), (i + k) % 2 ? palette.bamboo : palette.bambooDark, { at: at((k + 0.5) / 3), rotate }));
    for (const t of [0.72, 1]) parts.push(part(new ConeGeometry(0.3, 0.75, 4), t === 1 ? palette.jungleLeafLight : palette.palmLeaf, { at: at(t), rotate: [0.9 * Math.cos(angle + t), rng() * 3, -0.9 * Math.sin(angle + t)], scale: [1, 1, 0.35] }));
  }
  return merge(parts);
}

/** Trzciny z brązowymi pałkami. */
export function createReeds({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 14 }, (_, i) => {
    const angle = rng() * Math.PI * 2, out = Math.sqrt(rng()) * 0.6, height = 1.2 + rng() * 0.6, x = Math.sin(angle) * out, z = Math.cos(angle) * out, rotate = [(rng() - 0.5) * 0.2, 0, (rng() - 0.5) * 0.2] as [number, number, number];
    return [part(new ConeGeometry(0.045, height, 3), i % 2 ? palette.reed : palette.bambooDark, { at: [x, height / 2, z], rotate }), ...(i % 2 ? [part(new CylinderGeometry(0.05, 0.05, 0.26, 5), palette.reedTip, { at: [x, height * 0.93, z] })] : [])];
  }).flat());
}

/** Kauczukowiec: jasny, gładki pień z ukośnym nacięciem i wysoka, rozłożysta korona. */
export function createRubberTree({ height }: { height: number }): BufferGeometry {
  const parts = [part(roughen(new CylinderGeometry(0.17, 0.27, height, 7, 3), 0.03, 71), palette.driftwood, { at: [0, height / 2, 0] })];
  // Rowek, którym spływa sok, i biały ślad po nim.
  for (let i = 0; i < 3; i++) parts.push(part(new BoxGeometry(0.34, 0.045, 0.05), palette.trunkDark, { at: [0, 1.02 + i * 0.16, 0.245 - i * 0.004], rotate: [0, 0, 0.5] }));
  parts.push(part(new BoxGeometry(0.03, 0.34, 0.04), palette.sail, { at: [-0.13, 0.92, 0.23] }));
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.3; parts.push(part(new CylinderGeometry(0.05, 0.09, 1.5, 5), palette.driftwood, { at: [Math.cos(a) * 0.55, height + 0.1, Math.sin(a) * 0.55], rotate: [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8] })); }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + 0.3, out = i === 4 ? 0 : 1.15;
    parts.push(part(roughen(new IcosahedronGeometry(1, 0), 0.2, 73 + i), i % 2 ? palette.jungleLeafLight : palette.jungleLeaf, { at: [Math.cos(a) * out, height + (i === 4 ? 1.35 : 0.6 + (i % 2) * 0.35), Math.sin(a) * out], scale: [1.25, 0.62, 1.25] }));
  }
  return merge(parts);
}
/** Ten sam kauczukowiec z daleka. */
export const createFarRubberTree = ({ height }: { height: number }): BufferGeometry => merge([
  part(new CylinderGeometry(0.17, 0.27, height, 4, 1, true), palette.driftwood, { at: [0, height / 2, 0] }),
  part(new OctahedronGeometry(2, 0), palette.jungleLeaf, { at: [0, height + 0.8, 0], scale: [1.1, 0.55, 1.1] }),
]);
/** Kubek z kokosa przywiązany pod nacięciem, z sokiem w środku. Środek to środek pnia. */
export const createSapCup = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.13, 0.07, 0.14, 8), palette.coconut, { at: [-0.13, 0.66, 0.36] }),
  part(new CylinderGeometry(0.105, 0.105, 0.02, 8), palette.sail, { at: [-0.13, 0.725, 0.36] }),
  part(new CylinderGeometry(0.285, 0.29, 0.03, 9, 1, true), palette.straw, { at: [0, 0.64, 0] }),
]);

/** Zwalony pień z odstającą korą i mchem. */
/** Złamany pień, po którym ścieka jasna żywica. */
export function createResinStump({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge([
    part(roughen(new CylinderGeometry(0.2, 0.32, 1.7, 7, 2), 0.04, seed), palette.trunk, { at: [0, 0.85, 0] }),
    part(new ConeGeometry(0.19, 0.55, 5), palette.trunkDark, { at: [0.03, 1.9, 0], rotate: [0.1, 0, -0.15] }),
    part(new CylinderGeometry(0.05, 0.08, 0.7, 5), palette.trunkDark, { at: [0.35, 1.35, 0.1], rotate: [0, 0, -1] }),
    ...Array.from({ length: 6 }, (_, i) => { const angle = (i / 6) * Math.PI * 2 + rng() * 0.5, y = 0.5 + rng() * 0.9; return part(new OctahedronGeometry(0.1 + rng() * 0.05), palette.amber, { at: [Math.sin(angle) * (0.34 - y * 0.06), y, Math.cos(angle) * (0.34 - y * 0.06)], scale: [0.8, 1.9, 0.8] }); }),
  ]);
}

/** Liany zwisające z konaru. Środek modelu jest pod lianami, a pień stoi `arm` metrów za nimi, po stronie ujemnego z. */
export function createVine(arm: number): BufferGeometry {
  const rng = createRng(18), top = 3.3, parts: BufferGeometry[] = [];
  const beam = (from: readonly [number, number, number], to: readonly [number, number, number], thick: number, thin: number, color: number, sides: number) => {
    const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2], length = Math.hypot(dx, dy, dz);
    // Walec stoi wzdłuż osi y, więc najpierw pochylamy go do przodu, a potem obracamy w stronę końca.
    const geometry = new CylinderGeometry(thin, thick, length + 0.04, sides, 1, true).rotateX(Math.acos(dy / length)).rotateY(Math.atan2(dx, dz));
    parts.push(part(geometry, color, { at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2] }));
  };
  beam([0, top - 0.55, -arm], [0, top, 0.1], 0.17, 0.11, palette.trunkDark, 5);
  beam([0, top, 0.1], [0.25, top + 0.3, 1], 0.11, 0.05, palette.trunkDark, 4);
  parts.push(meshy("clumpLow", { at: [0.28, top + 0.4, 1.15], rotate: [0, 0.8, 0], scale: [1.5, 0.95, 1.4] }));
  // Każda liana lekko się wygina i kończy na innej wysokości.
  for (const [x, z, end] of [[0.06, -0.15, 0.35], [0.14, 0.55, 1.1]] as const) parts.push(meshy("vineStrand", { at: [x, end, z], rotate: [0, z * 5, 0], scale: [1.9, top - end, 1.9] }));
  for (const [x, z, end] of [[-0.1, -0.5, 1.1], [-0.05, 0.2, 0.7]] as const) {
    let from: [number, number, number] = [x * 0.4, top + 0.05 + Math.min(0, z) * 0.3 + Math.max(0, z) * 0.3, z];
    for (let i = 1; i <= 3; i++) {
      const to: [number, number, number] = [x + (rng() - 0.5) * 0.3, from[1] + (end - from[1]) * (i / 3), z + (rng() - 0.5) * 0.3];
      beam(from, to, 0.08, 0.07, palette.vine, 3);
      if (i > 1) parts.push(part(new OctahedronGeometry(0.19), palette.vine, { at: [to[0] + 0.07, to[1] + 0.12, to[2]], scale: [1, 1.5, 0.45], rotate: [0, rng() * 3, 0.5] }));
      from = to;
    }
  }
  // Pętla liany przerzucona przez konar, żeby było widać, że da się ją zdjąć.
  parts.push(part(new TorusGeometry(0.36, 0.05, 3, 8), palette.vine, { at: [0, top - 0.3, -0.05], rotate: [0, Math.PI / 2, 0], scale: [1, 1.3, 1] }));
  return merge(parts);
}

/** Bananowiec: gruby zielony pień, wielkie liście i kiść bananów. */
export function createBananaPlant({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), height = 2.1;
  return merge([
    part(new CylinderGeometry(0.11, 0.17, height, 6, 1, true), palette.bambooDark, { at: [0, height / 2, 0] }), part(new CylinderGeometry(0.125, 0.15, 0.5, 6, 1, true), palette.straw, { at: [0, 0.8, 0] }),
    ...Array.from({ length: 7 }, (_, i) => part(frond(1.5 + rng() * 0.4, 0.35 + rng() * 0.4), i % 2 ? palette.bigLeaf : palette.jungleLeafLight, { at: [0, height, 0], rotate: [0, (i / 7) * Math.PI * 2 + rng() * 0.3, 0], scale: [1, 1, 2.1] })),
    part(new CylinderGeometry(0.03, 0.03, 0.6, 4), palette.bambooDark, { at: [0.2, height - 0.25, 0.1], rotate: [0, 0, 0.7] }),
    ...Array.from({ length: 12 }, (_, i) => { const angle = (i % 6) * (Math.PI / 3) + (i > 5 ? 0.5 : 0); return part(new CylinderGeometry(0.035, 0.03, 0.24, 4), palette.banana, { at: [0.36 + Math.cos(angle) * 0.09, height - 0.5 - (i > 5 ? 0.2 : 0), 0.1 + Math.sin(angle) * 0.09], rotate: [Math.sin(angle) * 0.5, 0, -Math.cos(angle) * 0.5] }); }),
  ]);
}

/** Niskie drzewko z owocami mango, po które da się sięgnąć. */
export function createMangoTree({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge([
    part(new CylinderGeometry(0.1, 0.17, 1.5, 5, 1, true), palette.trunk, { at: [0, 0.75, 0] }),
    ...[[0, 2.1, 0, 0.95], [0.55, 1.75, 0.25, 0.6], [-0.5, 1.8, -0.2, 0.62]].map(([x, y, z, size], i) => part(roughen(new IcosahedronGeometry(size!, 0), 0.14, seed + i), i ? palette.jungleLeafLight : palette.jungleLeaf, { at: [x!, y!, z!], scale: [1, 0.8, 1] })),
    ...Array.from({ length: 9 }, (_, i) => { const angle = (i / 9) * Math.PI * 2 + rng() * 0.3, out = 0.7 + rng() * 0.25; return part(new IcosahedronGeometry(0.12, 0), i % 3 ? palette.mango : palette.berry, { at: [Math.cos(angle) * out, 1.35 + rng() * 0.45, Math.sin(angle) * out], scale: [0.85, 1.2, 0.85] }); }),
  ]);
}

/** Ananas w rozecie sztywnych liści. */
export function createPineapple({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), blade = (count: number, y: number, length: number, spread: number, color: number) => Array.from({ length: count }, (_, i) => { const angle = (i / count) * Math.PI * 2 + rng() * 0.3; return part(new ConeGeometry(0.05, length, 3), color, { at: [Math.sin(angle) * Math.sin(spread) * length * 0.5, y + Math.cos(spread) * length * 0.5, Math.cos(angle) * Math.sin(spread) * length * 0.5], rotate: [Math.cos(angle) * spread, 0, -Math.sin(angle) * spread] }); });
  return merge([...blade(9, 0, 0.75, 1, palette.palmLeaf), part(new CylinderGeometry(0.14, 0.16, 0.36, 7, 2), palette.pineapple, { at: [0, 0.42, 0] }), ...blade(6, 0.58, 0.34, 0.4, palette.jungleLeafLight)]);
}

/** Płożący krzaczek batatów z fioletowymi kwiatami i bulwą wystającą z ziemi. */
export function createPotatoPlant({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge([
    ...Array.from({ length: 9 }, (_, i) => { const angle = (i / 9) * Math.PI * 2 + rng() * 0.4, out = 0.16 + (i % 3) * 0.12; return part(new IcosahedronGeometry(0.17, 0), i % 2 ? palette.jungleLeafLight : palette.palmLeaf, { at: [Math.cos(angle) * out, 0.16 + rng() * 0.1, Math.sin(angle) * out], scale: [1.2, 0.45, 1.2], rotate: [rng() * 0.6, 0, rng() * 0.6] }); }),
    ...[[0.2, 0.1], [-0.18, 0.2], [0, -0.24]].map(([x, z]) => part(new ConeGeometry(0.06, 0.1, 5), palette.petals[3], { at: [x!, 0.33, z!], rotate: [Math.PI, 0, 0] })),
    part(new IcosahedronGeometry(0.11, 0), palette.berry, { at: [0.4, 0.04, 0.12], scale: [1.6, 0.8, 0.9] }),
  ]);
}

/** Kilka łodyg kukurydzy z żółtymi kolbami. */
export function createCornPlant({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 4 }, (_, i) => {
    const x = (i % 2 ? 0.2 : -0.18) + rng() * 0.08, z = (i < 2 ? 0.17 : -0.2) + rng() * 0.08, height = 1.35 + rng() * 0.35, turn = rng() * Math.PI;
    return [
      part(new CylinderGeometry(0.025, 0.04, height, 4, 1, true), palette.bambooDark, { at: [x, height / 2, z] }), part(new ConeGeometry(0.05, 0.28, 4), palette.straw, { at: [x, height + 0.1, z] }),
      ...[0.35, 0.55, 0.75].map((t, k) => part(new ConeGeometry(0.07, 0.6, 3), k % 2 ? palette.jungleLeafLight : palette.palmLeaf, { at: [x + Math.cos(turn + k * 2.4) * 0.2, height * t + 0.12, z - Math.sin(turn + k * 2.4) * 0.2], rotate: [0, turn + k * 2.4, -1], scale: [1, 1, 0.4] })),
      part(new CylinderGeometry(0.035, 0.055, 0.24, 6), palette.banana, { at: [x + 0.07, height * 0.58, z + 0.03], rotate: [0, 0, -0.35] }),
    ];
  }).flat());
}

/** Krzaczek z gronami jagód. Czerwone rosną na jasnym, a wilcze na ciemnym, żeby trucizna odcinała się z daleka. */
export function createForageBush({ seed, berry }: { seed: number; berry: number }): BufferGeometry {
  const rng = createRng(seed), leaf = berry === palette.wolfBerry ? palette.wolfLeaf : palette.jungleLeafLight;
  const lumps = [[0, 0.32, 0, 0.42], [0.3, 0.22, 0.12, 0.28], [-0.26, 0.24, -0.14, 0.3]] as const;
  const berries = Array.from({ length: 16 }, () => {
    const angle = rng() * Math.PI * 2, up = 0.18 + rng() * 0.42, out = 0.5 - up * 0.32;
    return part(new OctahedronGeometry(0.055), berry, { at: [Math.cos(angle) * out, up, Math.sin(angle) * out * 0.92] });
  });
  return merge([...lumps.map(([x, y, z, size], i) => part(roughen(new IcosahedronGeometry(size, 0), 0.1, seed + i), leaf, { at: [x, y, z], scale: [1, 0.85, 1] })), ...berries]);
}

/** Mięta: kępka pędów z drobnymi listkami i fioletowymi kwiatami. */
export function createMint({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 9 }, (_, i) => {
    const turn = i * 2.4, out = 0.06 + rng() * 0.24, tall = 0.28 + rng() * 0.18, x = Math.sin(turn) * out, z = Math.cos(turn) * out;
    return [
      ...[0.35, 0.68, 1].map((k, n) => part(new ConeGeometry(0.1 - n * 0.02, 0.16, 4), palette.mintLeaf, { at: [x, tall * k, z], rotate: [0, n * 0.8 + i, 0], scale: [1.25, 1, 1.25] })),
      ...(i % 3 === 0 ? [part(new ConeGeometry(0.035, 0.14, 4), palette.mintTip, { at: [x, tall + 0.13, z] })] : []),
    ];
  }).flat());
}

/** Babka: płaska rozeta szerokich liści i kilka cienkich kłosków. */
export function createPlantain({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), leaves = Array.from({ length: 9 }, (_, i) => merge([part(new ConeGeometry(0.13, 0.48, 4), i % 2 ? palette.bigLeaf : palette.jungleLeafLight, { at: [0, 0.24, 0], scale: [1, 1, 0.18] })]).rotateX(0.85 + rng() * 0.35).rotateY(i * 0.7));
  const spikes = Array.from({ length: 4 }, (_, i) => { const x = Math.sin(i * 1.7) * 0.07, z = Math.cos(i * 1.7) * 0.07; return [part(new CylinderGeometry(0.01, 0.012, 0.42, 3), palette.jungleLeaf, { at: [x, 0.21, z] }), part(new CylinderGeometry(0.028, 0.034, 0.16, 5), palette.boleteCap, { at: [x, 0.48, z] })]; });
  return merge([...leaves, ...spikes.flat()]);
}

/** Płożący się pęd z dużymi liśćmi i trzema tykwami w kształcie butelek. */
export function createGourdVine({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), stem = (i: number) => ({ x: Math.sin(i * 0.9) * 0.45, z: (i - 4) * 0.24 });
  const runner = Array.from({ length: 8 }, (_, i) => { const a = stem(i), b = stem(i + 1); return part(new CylinderGeometry(0.018, 0.022, Math.hypot(b.x - a.x, b.z - a.z), 4), palette.jungleLeaf, { at: [(a.x + b.x) / 2, 0.05, (a.z + b.z) / 2], rotate: [Math.PI / 2, 0, -Math.atan2(b.x - a.x, b.z - a.z)] }); });
  const leaves = Array.from({ length: 9 }, (_, i) => { const at = stem(i), side = i % 2 ? 1 : -1, wide = 0.2 + rng() * 0.07; return part(new CylinderGeometry(wide, 0.03, 0.05, 6), i % 3 ? palette.bigLeaf : palette.jungleLeafLight, { at: [at.x + side * (0.14 + rng() * 0.1), 0.13 + rng() * 0.1, at.z], rotate: [0.25 * side, rng() * 3, 0.3 * side] }); });
  const gourds = [[1, 1, 1], [4, -1, 0.85], [7, 1, 0.92]].flatMap(([i, side, size]) => { const at = stem(i!), x = at.x + side! * 0.42, turn = side! * 0.9 + rng(); return gourdAt(x, 0.15 * size!, at.z, turn, size!); });
  return merge([...runner, ...leaves, ...gourds]);
}
/** Tykwa leżąca na boku: duży brzusiec, szyjka i ogonek. */
export function gourdAt(x: number, y: number, z: number, turn: number, size: number): BufferGeometry[] {
  const along = (d: number) => [x + Math.sin(turn) * d * size, y, z + Math.cos(turn) * d * size] as const;
  return [
    part(new IcosahedronGeometry(0.17 * size, 1), palette.thatch, { at: [...along(0)], scale: [1, 0.95, 1] }),
    part(new IcosahedronGeometry(0.1 * size, 1), palette.hat, { at: [...along(0.2)], scale: [1, 1, 1] }),
    part(new CylinderGeometry(0.015 * size, 0.035 * size, 0.12 * size, 5), palette.jungleLeaf, { at: [...along(0.32)], rotate: [Math.PI / 2, 0, -turn] }),
  ];
}

/** Kępka grzybów: brązowe jadalne albo czerwone w białe kropki. */
export function createMushrooms({ seed, toad = false }: { seed: number; toad?: boolean }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 5 }, (_, i) => {
    const turn = i * 1.35, out = i ? 0.2 + rng() * 0.14 : 0, size = i ? 0.55 + rng() * 0.3 : 1, tall = 0.24 * size, x = Math.sin(turn) * out, z = Math.cos(turn) * out, wide = 0.17 * size;
    return [
      part(new CylinderGeometry(0.04 * size, 0.065 * size, tall, 6), palette.boleteStem, { at: [x, tall / 2, z] }),
      part(new SphereGeometry(wide, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), toad ? palette.toadRed : palette.boleteCap, { at: [x, tall, z], scale: [1, 0.75, 1] }),
      ...(toad ? [0, 1, 2, 3].map((n) => { const a = n * 1.7 + i, r = n ? wide * 0.62 : 0; return part(new OctahedronGeometry(0.024 * size), palette.foam, { at: [x + Math.sin(a) * r, tall + wide * 0.75 * Math.sqrt(1 - (r / wide) ** 2), z + Math.cos(a) * r] }); }) : []),
    ];
  }).flat());
}

/** Lakownica: trzy lśniące półki wyrastające z pnia. Przód modelu to +z, a pień stoi za nim. */
export function createTreeFungus({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), shelves = [[0, 1.15, 0.36], [0.12, 1.5, 0.29], [-0.13, 1.8, 0.22]] as const;
  return merge(shelves.flatMap(([x, y, size]) => {
    const tilt = (rng() - 0.5) * 0.2;
    return [
      part(new CylinderGeometry(size, size * 0.72, size * 0.3, 9), palette.reishi, { at: [x, y, 0], rotate: [0.12, 0, tilt] }),
      part(new CylinderGeometry(size * 1.09, size * 1.02, size * 0.13, 9), palette.boleteStem, { at: [x, y - size * 0.05, 0.01], rotate: [0.12, 0, tilt] }),
      part(new CylinderGeometry(size * 0.55, size * 0.7, size * 0.1, 9), palette.reishiDark, { at: [x, y + size * 0.17, -0.01], rotate: [0.12, 0, tilt] }),
    ];
  }));
}
/** Księżycowe grzyby: smukłe, blade nóżki i jasne kapelusze, które świecą w jaskini. */
export function createMooncaps({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 7 }, (_, i) => {
    const turn = i * 2.4, out = i ? 0.12 + rng() * 0.24 : 0, size = i ? 0.55 + rng() * 0.4 : 1.1, tall = 0.34 * size, x = Math.sin(turn) * out, z = Math.cos(turn) * out;
    return [
      part(new CylinderGeometry(0.022 * size, 0.04 * size, tall, 5, 1, true), palette.mooncapStem, { at: [x, tall / 2, z] }),
      part(new SphereGeometry(0.14 * size, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), i % 3 ? palette.mooncap : palette.glowDot, { at: [x, tall - 0.02, z], scale: [1, 0.95, 1] }),
    ];
  }).flat());
}
