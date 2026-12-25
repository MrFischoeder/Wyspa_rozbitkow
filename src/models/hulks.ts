import { lidded } from "./lid";
import { BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry } from "three";
import { createRng } from "../game/rng";
import { BELLY, ribs, SIDE, sideAt, type Rib } from "../world/beached";
import { palette as c } from "../world/palette";
import { createRuinModel } from "./ruins";
import { merge, part } from "./mesh";

type V = [number, number, number];
const box = (w: number, h: number, d: number, color: number, at: V, rotate: V = [0, 0, 0]) => part(new BoxGeometry(w, h, d), color, { at, rotate });

/** Bryła rozpięta na przekrojach wzdłuż osi x. Każdy przekrój ma tyle samo punktów (y, z). Widać ją z obu stron. */
function loft(rings: readonly { x: number; points: readonly [number, number][] }[], color: (ring: number, side: number) => number, closed: boolean): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1]!, b = rings[i]!, count = a.points.length;
    for (let j = 0; j < (closed ? count : count - 1); j++) {
      const k = (j + 1) % count, p: V = [a.x, ...a.points[j]!], q: V = [a.x, ...a.points[k]!], r: V = [b.x, ...b.points[k]!], s: V = [b.x, ...b.points[j]!];
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(new Float32Array([p, s, r, p, r, q, p, r, s, p, q, r].flat()), 3));
      parts.push(part(geometry, color(i, j)));
    }
  }
  return parts;
}
const circle = (radius: number, y: number, z = 0, sides = 9): [number, number][] => Array.from({ length: sides }, (_, i) => { const angle = (i / sides) * Math.PI * 2 + 0.3; return [y + Math.cos(angle) * radius, z + Math.sin(angle) * radius]; });

/** Samolot transportowy złamany za skrzydłami. Dziób jest z lewej, ogon leży osobno. */
export function createPlane(): BufferGeometry {
  const skin = (ring: number, side: number) => (side === 1 || side === 6 ? c.flag : (ring + side) % 5 === 0 ? c.concrete : c.sail);
  return merge([
    ...loft([{ x: -8, points: circle(0.35, 0.9) }, { x: -7.2, points: circle(0.95, 1) }, { x: -5.6, points: circle(1.3, 1.1) }, { x: -2.5, points: circle(1.35, 1.1) }, { x: 0.5, points: circle(1.35, 1.1) }, { x: 3.1, points: circle(1.32, 1.05) }], skin, true),
    // Postrzępiona krawędź przełomu i wręgi w środku.
    ...[0.4, 1.7, 2.9, 4.3, 5.6].map((a) => box(0.7, 0.05, 0.5, c.concrete, [3.35, 1.05 + Math.cos(a) * 1.28, Math.sin(a) * 1.28], [-a, 0, 0.2])),
    box(5.6, 0.1, 1.9, c.concreteDark, [0.2, 0.42, 0]),
    box(1.1, 0.5, 1.5, c.darkness, [-6.5, 1.75, 0], [0, 0, 0.42]),
    ...[-4.4, -3.2, -2, -0.8, 0.4, 1.6].flatMap((x) => [-1, 1].map((side) => box(0.42, 0.36, 0.06, c.darkness, [x, 1.4, side * 1.31], [side * -0.2, 0, 0]))),
    // Jedno skrzydło sterczy z ziemi, drugie leży oderwane obok.
    box(1.9, 0.18, 5.2, c.sail, [-1.2, 0.95, 3.3], [0.14, 0, 0]), box(1.95, 0.2, 0.7, c.flag, [-1.2, 0.6, 5.7], [0.14, 0, 0]),
    part(new CylinderGeometry(0.42, 0.5, 1.7, 8), c.armyDark, { at: [-2, 0.95, 3.1], rotate: [0, 0, Math.PI / 2] }), box(0.08, 2, 0.2, c.iron, [-2.95, 0.95, 3.1], [0.6, 0, 0]), box(0.08, 1.5, 0.2, c.iron, [-2.95, 0.95, 3.1], [2.1, 0, 0]),
    box(1.8, 0.14, 4, c.concrete, [-8.6, 0.2, -5.2], [0.03, 0.7, 0.06]),
    // Bruzda wyorana przy lądowaniu: wały ziemi po bokach i złamane pnie.
    ...Array.from({ length: 16 }, (_, i) => { const side = i % 2 ? 1 : -1, x = 11.5 + i * 0.95; return box(1.7, 0.75 - i * 0.02, 0.95, i % 3 ? c.soil : c.soilDark, [x, 0.02, 2.1 + side * (1.7 + (i % 4) * 0.12)], [side * 0.5, i * 0.7, 0.2]); }),
    ...[[-9.2, 1.4], [-9.5, -0.9], [-8.4, -1.9]].map(([x, z], i) => box(1.5, 0.8, 1.2, i % 2 ? c.soilDark : c.soil, [x!, 0.05, z!], [0.3, i, 0.3])),
    ...[[13.5, -0.9], [18, 5], [22, -0.4]].flatMap(([x, z], i) => [part(new CylinderGeometry(0.26, 0.34, 1.1, 7), c.trunk, { at: [x!, 0.4, z!] }), part(new CylinderGeometry(0.2, 0.26, 3.6, 7), c.trunk, { at: [x! + 0.6, 0.25, z! + (i % 2 ? 1.9 : -1.9)], rotate: [Math.PI / 2 - 0.05, 0.2 + i * 0.3, 0] })]),
    ...loft([{ x: 6.2, points: circle(1.05, 0.95, 0.8) }, { x: 8, points: circle(0.8, 0.95, 1.4) }, { x: 10.4, points: circle(0.35, 1.2, 2.2) }], skin, true),
    box(1.5, 2.1, 0.12, c.flag, [9.8, 2.4, 2.05], [0.12, -0.32, -0.25]), box(1, 0.1, 3.4, c.sail, [9.8, 1.35, 2.05], [0.12, -0.32, 0]),
  ]);
}

/** Zaspy piasku po obu stronach kadłuba. */
const drift = (xs: readonly number[], z: number, high: number): BufferGeometry[] => xs.flatMap((x, i) => [-1, 1].map((side) => part(new ConeGeometry(2.1, high + (i % 3) * 0.14, 6), i % 2 ? c.sand : c.wetSand, { at: [x, 0.35, side * z], rotate: [0, i * 1.1, 0], scale: [1.35, 1, 0.8] })));

/** Poszycie z przekrojów `ribs`. `gap` to dziura w burcie od strony lądu, od i do. */
function plating(hull: readonly Rib[], paint: number, gap?: readonly [number, number]): BufferGeometry[] {
  const cuts = [...hull.map(([x]) => x), ...(gap ?? [])].sort((a, b) => a - b), at = (x: number): Rib => { const i = Math.max(1, hull.findIndex(([end]) => x <= end)), a = hull[i - 1]!, b = hull[i]!, t = (x - a[0]) / (b[0] - a[0]); return [x, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  const section = (x: number, side: 1 | -1) => { const [, wide, high] = at(x); return { x, points: ([[-0.5, 0], [-0.5, wide * 0.7], [high * BELLY, wide * SIDE], [high * 0.62, wide * 0.97], [high, wide]] as [number, number][]).map(([y, z]): [number, number] => [y, z * side]) }; };
  return ([1, -1] as const).flatMap((side) => cuts.slice(1).flatMap((to, i) => {
    const from = cuts[i]!;
    // Nad dziurą zostaje tylko górny pas blachy.
    if (gap && side > 0 && from >= gap[0] - 0.01 && to <= gap[1] + 0.01) return loft([from, to].map((x) => { const one = section(x, side); return { ...one, points: one.points.slice(3) }; }), () => paint, false);
    return loft([section(from, side), section(to, side)], (_, k) => (k === 3 ? paint : k === 2 ? c.wreckSteel : k === 0 ? c.wreckSteelDark : c.rust), false);
  }));
}
/** Bulaje w burtach: jasne szyby widać i z zewnątrz, i od środka, gdzie bez nich byłoby ponuro. */
const portholes = (hull: readonly Rib[], y: number, xs: readonly number[], skip: readonly number[] = []) => ([1, -1] as const).flatMap((side) => xs.filter((_, i) => side < 0 || !skip.includes(i)).flatMap((x) => {
  const z = sideAt(hull, x) + 0.01, turn = side * Math.atan(sideAt(hull, x - 0.5) - sideAt(hull, x + 0.5));
  return [part(new CylinderGeometry(0.36, 0.36, 0.3, 8), c.iron, { at: [x, y, side * z], rotate: [Math.PI / 2, turn, 0] }), part(new CylinderGeometry(0.26, 0.26, 0.42, 8), 0xd8f1f5, { at: [x, y, side * z], rotate: [Math.PI / 2, turn, 0] })];
}));
/** Drugie drzwi w grodzi, zacięte na dobre. Są czerwone tak jak we wrakach na dnie. */
const jammed = (x: number, z: number, y: number) => [box(0.32, 2, 0.95, 0x8e3b2c, [x, y + 1, z], [0, 0, 0.02]), box(0.4, 0.1, 0.5, c.iron, [x, y + 1.05, z], [0.5, 0, 0])];
/** Zardzewiały kuter na piasku. Dziób jest z lewej, a przez dziurę w burcie wchodzi się do ładowni. */
export function createShip(): BufferGeometry {
  const top = 3.84, hull = ribs.ship;
  return merge([
    createRuinModel("ship"), ...jammed(3.4, 1.2, 1), ...portholes(ribs.ship, 2.75, [-6.6, -4.2, -1.5, 1.6, 4.4, 6.9], [2]), ...plating(hull, c.wreckSteel, [-2.7, -0.3]), box(0.12, 4.4, 4.5, c.wreckSteelDark, [9, 1.8, 0]), box(0.12, 4.2, 3.2, c.wreckSteelDark, [-8.72, 1.9, 0]),
    // Postrzępione blachy wokół dziury, nadbudówka, komin i maszt.
    ...[[-2.75, 1.3, 0.3], [-2.65, 2.2, -0.2], [-0.25, 1.5, -0.35], [-0.35, 2.4, 0.2]].map(([x, y, turn]) => box(0.5, 0.7, 0.06, c.rust, [x!, y!, 2.95], [0.2, turn!, 0.3])),
    box(3.6, 2.2, 3, c.sail, [5, top + 1.1, 0]), box(4, 0.16, 3.4, c.rust, [5, top + 2.25, 0]), box(0.06, 0.7, 2.4, c.darkness, [3.17, top + 1.5, 0]),
    ...[-1, 1].map((side) => box(2.6, 0.6, 0.06, c.darkness, [5, top + 1.5, side * 1.52])),
    part(new CylinderGeometry(0.5, 0.55, 1.8, 8), c.rust, { at: [6, top + 3.1, 0] }), box(0.18, 4.4, 0.18, c.iron, [-4.4, top + 2.2, 0]), box(2.6, 0.12, 0.12, c.iron, [-3.2, top + 3.1, 0]),
    ...drift([-11, -8.5, -5.5, 3, 6, 9.4], 2.9, 0.9), box(0.12, 1.3, 0.12, c.iron, [-12.6, 0.75, 1.6], [0.5, 0, 0.3]), box(0.12, 0.12, 0.95, c.iron, [-12.4, 0.45, 1.9], [0.5, 0, 0]),
  ]);
}

/** Frachtowiec pęknięty na pół, z kontenerami na pokładzie. Dziób jest z lewej, a przez przełom wchodzi się do obu części. */
export function createFreighter(): BufferGeometry {
  const top = 5.34;
  return merge([
    createRuinModel("freighter"), ...jammed(-5, -1.4, 1), ...jammed(7, 1.6, 1), ...portholes(ribs.bow, 3.7, [-13, -11.4, -8.6, -6.2, -3.6]), ...portholes(ribs.stern, 3.7, [4.4, 6, 8.6, 11, 13.2]), ...plating(ribs.bow, c.door), ...plating(ribs.stern, c.door), box(0.12, 5.6, 5.6, c.wreckSteelDark, [14.6, 2.7, 0]), box(0.12, 5.6, 4.1, c.wreckSteelDark, [-14.75, 2.7, 0]),
    // Postrzępione blachy na przełomie.
    ...[-1, 1].flatMap((side) => [0.8, 2.1, 3.4, 4.6].flatMap((y, i) => [box(0.9 - (i % 2) * 0.3, 0.7, 0.07, i % 2 ? c.rust : c.wreckSteel, [-1.6, y, side * 3.38], [0, side * 0.3, 0.3]), box(0.7 + (i % 2) * 0.3, 0.7, 0.07, i % 2 ? c.wreckSteel : c.rust, [2.35, y, side * 3.38], [0, side * -0.3, -0.3])])),
    box(1.6, 0.9, 1.1, c.wreckSteelDark, [0.3, 0.4, -4.4], [0.2, 0.4, 0.3]), box(0.16, 0.16, 3.4, c.iron, [0.4, 0.5, 4.6], [0.1, 0.9, 0]),
    // Kabestan, maszt i kontenery na dziobie.
    box(0.9, 1.1, 0.9, c.iron, [-13.6, top + 0.5, 0]), box(0.2, 5.8, 0.2, c.iron, [-12, top + 2.9, 0]), box(3, 0.14, 0.14, c.iron, [-10.6, top + 4.3, 0]),
    ...([[-9.2, -1.4, c.buoy, 0], [-9.2, 1.4, c.pond, 0], [-4.9, -1.4, c.gold, 0], [-9, -1.3, c.door, 1]] as const).flatMap(([x, z, color, row]) => [box(4, 2.2, 2.3, color, [x, top + 1.1 + row * 2.25, z]), ...[-1.3, 0, 1.3].map((dx) => box(0.14, 2, 2.38, c.rust, [x + dx, top + 1.1 + row * 2.25, z]))]),
    // Nadbudówka z mostkiem i komin.
    box(5, 2.6, 5, c.sail, [10, top + 1.3, 0]), box(3.8, 2.2, 5.6, c.sail, [9.7, top + 3.7, 0]), box(4.3, 0.2, 6, c.rust, [9.7, top + 4.9, 0]), box(0.06, 0.8, 4.9, c.darkness, [7.78, top + 4, 0]),
    ...[-1, 1].flatMap((side) => [box(3, 0.7, 0.06, c.darkness, [9.7, top + 4, side * 2.82]), ...[8.4, 9.8, 11.2].map((x) => box(0.55, 0.55, 0.06, c.darkness, [x, top + 1.5, side * 2.52]))]),
    part(new CylinderGeometry(0.85, 0.95, 3, 9), c.buoy, { at: [12.9, top + 1.8, 0] }), part(new CylinderGeometry(0.9, 0.9, 0.5, 9), c.darkness, { at: [12.9, top + 3.3, 0] }),
    ...drift([-17, -14, -10.6, -7, 6, 9.6, 13], 3.7, 1.1),
  ]);
}

/** Otwarty kontener. Drzwi są z prawej. */
export function createContainer(): BufferGeometry {
  const wall = c.buoy, dark = c.rust;
  return merge([
    box(6, 0.14, 2.4, dark, [0, 0.12, 0]), box(6, 0.1, 2.4, wall, [0, 2.55, 0]), box(0.1, 2.4, 2.4, wall, [-2.95, 1.35, 0]),
    ...[-1, 1].flatMap((side) => [box(6, 2.4, 0.07, wall, [0, 1.35, side * 1.16]), ...Array.from({ length: 9 }, (_, i) => box(0.2, 2.25, 0.07, i % 4 === 1 ? dark : wall, [-2.6 + i * 0.65, 1.35, side * 1.22])),
      box(0.16, 2.6, 0.16, dark, [2.95, 1.35, side * 1.15]), box(0.16, 2.6, 0.16, dark, [-2.95, 1.35, side * 1.15])]),
    // Drzwi odchylone na boki.
    box(1.15, 2.35, 0.08, wall, [3.35, 1.35, 1.62], [0, -0.95, 0]), box(1.15, 2.35, 0.08, dark, [3.45, 1.35, -1.5], [0, 0.75, 0]),
    box(1.2, 0.5, 0.03, c.sail, [-0.6, 1.75, 1.28]), box(0.05, 2, 2.2, c.darkness, [0.6, 1.2, 0]),
  ]);
}

/** Walizka. Z otwartej wystają ubrania. */
export const createSuitcase = (open = false): BufferGeometry => lidded(
  [box(0.7, 0.24, 0.5, c.mahogany, [0, 0.13, 0]), box(0.2, 0.05, 0.05, c.iron, [0, 0.16, 0.27]), ...(open ? [box(0.55, 0.08, 0.38, c.flag, [0, 0.27, 0]), box(0.25, 0.09, 0.2, c.sail, [0.12, 0.3, 0.08])] : [box(0.14, 0.03, 0.1, c.sail, [0.2, 0.25, 0.27])])],
  [box(0.7, 0.08, 0.5, c.mahogany, [0, 0.29, 0]), ...[-0.22, 0.22].map((x) => box(0.06, 0.1, 0.52, c.trunkDark, [x, 0.29, 0]))], open, { y: 0.25, z: -0.25, wide: 0.62, deep: 0.42 });
/** Drewniana skrzynia ładunkowa. */
export const createShipBox = (open = false): BufferGeometry => lidded(
  [box(1, 0.8, 0.8, c.plankLight, [0, 0.42, 0]), ...[-0.42, 0.42].flatMap((x) => [-0.4, 0.4].map((z) => box(0.12, 0.8, 0.05, c.plankDark, [x, 0.42, z * 1.03]))), box(1.04, 0.1, 0.05, c.plankDark, [0, 0.42, 0.42], [0, 0, 0.65])],
  [box(1.06, 0.07, 0.86, c.plank, [0, 0.86, 0]), ...[-0.3, 0.3].map((x) => box(0.1, 0.04, 0.88, c.plankDark, [x, 0.91, 0]))], open, { y: 0.825, z: -0.42, wide: 0.88, deep: 0.68 });

/** Czerwona skrzynka z narzędziami. */
export const createToolbox = (open = false): BufferGeometry => lidded(
  [box(0.8, 0.3, 0.42, c.flag, [0, 0.17, 0]), ...(open ? [box(0.5, 0.12, 0.02, c.wreckSteel, [-0.05, 0.37, 0.06], [0, 0.15, 0.1]), box(0.14, 0.14, 0.05, c.plankLight, [0.25, 0.39, 0.06])] : [])],
  [box(0.82, 0.08, 0.44, c.flag, [0, 0.36, 0]), box(0.5, 0.04, 0.05, c.iron, [0, 0.47, 0]), ...[-0.22, 0.22].map((x) => box(0.04, 0.08, 0.05, c.iron, [x, 0.43, 0])), box(0.1, 0.1, 0.03, c.gold, [0, 0.33, 0.23])], open, { y: 0.32, z: -0.21, wide: 0.72, deep: 0.34 });
/** Kupka zardzewiałego złomu: blachy, rury i pręty. */
export function createScrapPile({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), colors = [c.rust, c.wreckSteel, c.wreckSteelDark, c.iron];
  return merge([
    ...Array.from({ length: 6 }, (_, i) => box(0.35 + rng() * 0.3, 0.04, 0.25 + rng() * 0.25, colors[i % 4]!, [(rng() - 0.5) * 0.6, 0.06 + i * 0.05, (rng() - 0.5) * 0.6], [(rng() - 0.5) * 0.8, rng() * 3, (rng() - 0.5) * 0.8])),
    ...[0.3, 1.5, 2.4].map((turn, i) => part(new CylinderGeometry(0.05, 0.05, 0.9, 6), colors[(i * 2) % 4]!, { at: [(i - 1) * 0.12, 0.22 + i * 0.07, 0.1], rotate: [0.15, turn, Math.PI / 2 - 0.25] })), part(new CylinderGeometry(0.17, 0.17, 0.06, 8), c.iron, { at: [0.35, 0.2, -0.2], rotate: [1, 0, 0.4] }),
  ]);
}
/** Dwa kanistry: czerwony stoi, zielony leży. */
export const createFuelCan = (): BufferGeometry => merge([
  box(0.4, 0.55, 0.2, c.flag, [-0.15, 0.28, 0]), box(0.28, 0.06, 0.06, c.iron, [-0.18, 0.62, 0]), box(0.09, 0.12, 0.09, c.gold, [0.01, 0.59, 0]), box(0.42, 0.06, 0.22, c.rust, [-0.15, 0.3, 0]),
  box(0.55, 0.2, 0.4, c.army, [0.35, 0.11, 0.2], [0, 0.6, 0]), box(0.12, 0.08, 0.08, c.iron, [0.58, 0.12, 0.02], [0, 0.6, 0]),
]);
/** Czerwona beczka paliwa z obręczami. */
export const createFuelDrum = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.36, 0.36, 0.95, 10), c.flag, { at: [0, 0.48, 0] }), ...[0.05, 0.34, 0.63, 0.93].map((y) => part(new CylinderGeometry(0.385, 0.385, 0.06, 10), c.rust, { at: [0, y, 0] })),
  part(new CylinderGeometry(0.06, 0.06, 0.06, 6), c.gold, { at: [0.18, 0.98, 0.05] }), box(0.3, 0.26, 0.04, c.gold, [0, 0.48, 0.35]),
]);
/** Kanister wyrzucony przez morze: przewrócony, w piasku i wodorostach. */
export const createWashedCan = (): BufferGeometry => merge([
  box(0.6, 0.24, 0.44, c.flag, [0, 0.12, 0], [0.12, 0.3, 0.16]), box(0.14, 0.1, 0.1, c.gold, [0.36, 0.2, -0.16], [0, 0.3, 0.16]), box(0.62, 0.06, 0.1, c.rust, [0, 0.24, 0], [0.12, 0.3, 0.16]),
  ...[0.4, 2, 3.7, 5].map((a) => box(0.4, 0.04, 0.08, c.kelp, [Math.cos(a) * 0.42, 0.04, Math.sin(a) * 0.36], [0, a, 0])),
]);
/** Złoże ropy: czarna kałuża z bąblami, otoczona kamieniami. */
export const createOilSeep = (): BufferGeometry => merge([
  part(new CylinderGeometry(1.05, 1.2, 0.08, 11), c.tar, { at: [0, 0.05, 0] }), part(new CylinderGeometry(0.5, 0.55, 0.03, 9), c.wreckSteelDark, { at: [0.2, 0.1, -0.1] }),
  ...[[0.3, 0.2, 0.16], [-0.35, -0.2, 0.11], [0.05, -0.5, 0.09], [-0.4, 0.45, 0.07]].map(([x, z, r]) => part(new IcosahedronGeometry(r!, 1), c.tar, { at: [x!, 0.1, z!] })),
  ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2 + (i % 3) * 0.12, r = 0.17 + (i % 4) * 0.05; return part(new IcosahedronGeometry(r, 0), i % 2 ? c.rockDark : c.rock, { at: [Math.cos(a) * 1.2, r * 0.45, Math.sin(a) * 1.2], rotate: [i, i * 2, 0] }); }),
]);
/** Zardzewiały silnik okrętowy ze śrubą. */
export const createWreckEngine = (): BufferGeometry => merge([
  box(1, 0.5, 0.55, c.wreckSteelDark, [0, 0.36, 0], [0, 0, 0.08]), box(0.8, 0.22, 0.4, c.rust, [0, 0.72, 0], [0, 0, 0.08]), ...[-0.27, 0, 0.27].map((x) => part(new CylinderGeometry(0.09, 0.1, 0.2, 7), c.iron, { at: [x, 0.9 + x * 0.08, 0] })),
  part(new CylinderGeometry(0.05, 0.05, 0.8, 6), c.iron, { at: [0.8, 0.3, 0], rotate: [0, 0, Math.PI / 2] }), ...[0, Math.PI / 2].map((turn) => box(0.06, 0.62, 0.16, c.gold, [1.18, 0.32, 0], [turn, 0.3, 0])), box(1.2, 0.08, 0.7, c.rust, [0, 0.06, 0]),
]);
/** Zwój przewodów na kawałku blachy. */
export const createWiring = (): BufferGeometry => merge([
  box(0.6, 0.05, 0.45, c.wreckSteelDark, [0, 0.03, 0], [0, 0.4, 0]),
  ...[c.flag, c.gold, c.door].flatMap((color, k) => Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2, r = 0.2 + k * 0.05; return part(new CylinderGeometry(0.025, 0.025, r * 0.95, 4), color, { at: [Math.cos(a) * r, 0.09 + k * 0.04, Math.sin(a) * r], rotate: [Math.PI / 2, 0, a] }); })),
  box(0.5, 0.03, 0.03, c.flag, [0.4, 0.05, 0.15], [0, 0.5, 0]), box(0.45, 0.03, 0.03, c.gold, [-0.35, 0.05, -0.2], [0, 0.8, 0]),
]);
/** Wyrwany pulpit z zegarami. */
export const createConsole = (): BufferGeometry => merge([
  box(0.95, 0.35, 0.45, c.wreckSteelDark, [0, 0.18, 0]), box(0.95, 0.42, 0.08, c.iron, [0, 0.5, -0.12], [-0.5, 0, 0]),
  ...[-0.3, 0, 0.3].map((x, i) => part(new CylinderGeometry(0.1, 0.1, 0.03, 9), i === 1 ? c.pond : c.sail, { at: [x, 0.54, -0.06], rotate: [Math.PI / 2 - 0.5, 0, 0] })),
  ...[-0.36, -0.18, 0.18, 0.36].map((x, i) => box(0.06, 0.05, 0.06, i % 2 ? c.flag : c.gold, [x, 0.37, 0.12])),
]);
/** Pęknięty panel oparty o ziemię. */
export const createWreckPanel = (): BufferGeometry => merge([
  box(1.3, 0.07, 0.9, c.wreckSteel, [0, 0.36, 0], [0.7, 0, 0]), ...[-0.42, 0, 0.42].flatMap((x) => [-0.2, 0.2].map((z) => box(0.38, 0.05, 0.36, c.solar, [x, 0.4 - z * 0.64, z * 0.76 + 0.03], [0.7, 0, 0]))), box(0.08, 0.5, 0.08, c.rust, [0.4, 0.25, -0.35]),
]);
/** Zardzewiała sprężarka: zbiornik, silnik, koło pasowe i zegar. */
export const createWreckCompressor = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.3, 0.3, 1.1, 9), c.rust, { at: [0, 0.42, 0], rotate: [0, 0, Math.PI / 2] }), ...[-0.4, 0.4].map((x) => box(0.1, 0.2, 0.5, c.iron, [x, 0.1, 0])),
  box(0.42, 0.32, 0.36, c.iron, [-0.2, 0.84, 0]), part(new CylinderGeometry(0.2, 0.2, 0.08, 9), c.tar, { at: [0.22, 0.86, 0], rotate: [Math.PI / 2, 0, 0] }), part(new CylinderGeometry(0.09, 0.09, 0.05, 8), c.sail, { at: [0.42, 0.78, 0.12], rotate: [Math.PI / 2, 0, 0] }),
]);
/** Radio pokładowe z anteną. */
export const createWreckRadio = (): BufferGeometry => merge([
  box(0.62, 0.36, 0.3, c.army, [0, 0.18, 0]), box(0.26, 0.24, 0.03, c.iron, [-0.14, 0.18, 0.16]), box(0.2, 0.08, 0.03, c.sail, [0.17, 0.25, 0.16]), ...[0.1, 0.23].map((x) => box(0.05, 0.05, 0.05, c.gold, [x, 0.12, 0.17])),
  box(0.03, 0.75, 0.03, c.iron, [0.25, 0.7, -0.08], [0, 0, -0.35]),
]);
