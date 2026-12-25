import { lidded } from "./lid";
import { BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry } from "three";
import { createRng } from "../game/rng";
import { palette as c } from "../world/palette";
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

/** Zardzewiały statek leżący na boku. Dziób jest z lewej. */
export function createShip(): BufferGeometry {
  const lean = 0.2, tip = ([y, z]: [number, number]): [number, number] => [y * Math.cos(lean) - z * Math.sin(lean) + 0.1, y * Math.sin(lean) + z * Math.cos(lean)];
  const section = (x: number, wide: number, high: number) => ({ x, points: ([[high, -wide], [high * 0.45, -wide * 0.94], [-0.4, -wide * 0.5], [-0.4, wide * 0.5], [high * 0.45, wide * 0.94], [high, wide]] as [number, number][]).map(tip) });
  const ribs = [section(-11.6, 0.12, 4.4), section(-9, 1.3, 3.8), section(-5.5, 2.2, 3.2), section(0, 2.5, 2.9), section(5.5, 2.4, 2.9), section(9, 2, 3.2)];
  const deck = (x: number, w: number, d: number, y: number, h: number, color: number, z = 0): BufferGeometry => { const [ty, tz] = tip([y, z]); return box(w, h, d, color, [x, ty, tz], [lean, 0, 0]); };
  return merge([
    ...loft(ribs, (_, side) => (side === 0 || side === 4 ? c.wreckSteel : side === 2 ? c.wreckSteelDark : c.rust), false),
    // Rufa, pokład z dziurą, nadbudówka, komin i maszt.
    deck(9, 0.12, 3.9, 1.5, 3.2, c.wreckSteelDark), deck(-5.6, 4.6, 3.4, 2.6, 0.12, c.plankDark), deck(4.6, 8.4, 4.4, 2.45, 0.12, c.plankDark),
    deck(5, 3.6, 3, 3.6, 2.2, c.sail), deck(5, 4, 3.4, 4.8, 0.16, c.rust), deck(3.15, 0.06, 2.4, 4, 0.7, c.darkness),
    ...[-1, 1].map((side) => deck(5, 2.6, 0.06, 4, 0.6, c.darkness, side * 1.5)),
    part(new CylinderGeometry(0.5, 0.55, 1.8, 8), c.rust, { at: [6, ...tip([5.7, 0])] as V, rotate: [lean, 0, 0] }), deck(-4.4, 0.18, 0.18, 4.7, 4.4, c.iron), deck(-3.2, 2.6, 0.12, 5.6, 0.12, c.iron),
    // Dziura w burcie od strony lądu i wyrwane blachy.
    deck(-1.6, 1.9, 0.08, 1.1, 1.2, c.darkness, 2.42), box(1.3, 0.05, 0.9, c.rust, [-1.4, 0.2, 3.5], [0.3, 0.4, 0.1]), box(0.9, 0.05, 1.1, c.wreckSteel, [1.6, 0.15, 3.7], [0.2, -0.5, 0.1]),
    // Kotwica i nawiany piasek.
    ...drift([-11, -8.5, -5.5, 3, 6, 9.4], 2.6, 0.9), box(0.12, 1.3, 0.12, c.iron, [-12.6, 0.75, 1.6], [0.5, 0, 0.3]), box(0.12, 0.12, 0.95, c.iron, [-12.4, 0.45, 1.9], [0.5, 0, 0]),
  ]);
}

/** Frachtowiec pęknięty na pół, z kontenerami na pokładzie. Dziób jest z lewej, a rufa z nadbudówką przechyliła się w drugą stronę. */
export function createFreighter(): BufferGeometry {
  const half = (lean: number, lift: number) => {
    const tip = ([y, z]: [number, number]): [number, number] => [y * Math.cos(lean) - z * Math.sin(lean) + lift, y * Math.sin(lean) + z * Math.cos(lean)];
    return {
      section: (x: number, wide: number, high: number) => ({ x, points: ([[high, -wide], [high * 0.45, -wide * 0.95], [-0.6, -wide * 0.6], [-0.6, wide * 0.6], [high * 0.45, wide * 0.95], [high, wide]] as [number, number][]).map(tip) }),
      on: (x: number, w: number, d: number, y: number, h: number, color: number, z = 0, turn = 0): BufferGeometry => { const [ty, tz] = tip([y, z]); return box(w, h, d, color, [x, ty, tz], [lean, turn, 0]); },
      tip,
    };
  };
  const paint = (_: number, side: number) => (side === 0 || side === 4 ? c.door : side === 2 ? c.wreckSteelDark : c.rust);
  const bow = half(0.13, 0.2), stern = half(-0.09, 0);
  return merge([
    ...loft([bow.section(-18.6, 0.15, 7), bow.section(-15, 2, 6), bow.section(-10.5, 3.2, 5.1), bow.section(-1.9, 3.3, 4.7)], paint, false),
    ...loft([stern.section(2.6, 3.3, 4.7), stern.section(9, 3.3, 4.8), stern.section(14.6, 2.7, 5.4)], paint, false),
    // Przełom: ciemne wnętrze, pokłady i postrzępione blachy.
    bow.on(-3, 0.1, 6, 2.2, 4.6, c.darkness), stern.on(3.6, 0.1, 6, 2.2, 4.6, c.darkness), ...[1.2, 2.9].flatMap((y) => [bow.on(-2.2, 1.4, 5.9, y, 0.12, c.rust), stern.on(2.9, 1.3, 5.9, y, 0.12, c.rust)]),
    ...[-2.6, -0.9, 0.9, 2.5].flatMap((z, i) => [bow.on(-1.6, 0.9, 0.5, 4.2 - (i % 2) * 1.5, 0.08, c.wreckSteel, z, 0.4), stern.on(2.3, 0.9, 0.5, 3.9 - (i % 3), 0.08, c.wreckSteel, z, -0.5)]),
    box(2.6, 0.14, 2, c.rust, [0.2, 0.55, -0.6], [0.3, 0.6, 0.25]), box(1.6, 1.1, 1.3, c.wreckSteelDark, [-0.3, 0.5, -0.8], [0.2, 0.4, 0.3]), box(0.16, 0.16, 3.4, c.iron, [0.6, 1, 0], [0.4, 0.3, 0]),
    // Pokład dziobowy, luki i kontenery.
    bow.on(-9, 14, 5.9, 4.5, 0.14, c.plankDark), bow.on(-14.5, 0.9, 0.9, 5.2, 1.1, c.iron), bow.on(-12.6, 0.2, 0.2, 7.4, 5.8, c.iron), bow.on(-11.2, 3, 0.14, 8.8, 0.14, c.iron),
    ...([[-9.4, -1.3, c.buoy, 0], [-9.4, 1.35, c.pond, 0], [-5, -1.3, c.gold, 0], [-9.2, -1.2, c.door, 1]] as const).flatMap(([x, z, color, row]) => [bow.on(x, 4, 2.3, 5.75 + row * 2.3, 2.2, color, z), ...[-1.3, 0, 1.3].map((dx) => bow.on(x + dx, 0.14, 2.38, 5.75 + row * 2.3, 2.1, c.wreckSteelDark, z))]),
    // Nadbudówka z mostkiem i komin.
    stern.on(8.6, 11.6, 5.9, 4.6, 0.14, c.plankDark), stern.on(14.4, 0.12, 5, 2.5, 5, c.wreckSteelDark), stern.on(10, 5, 5, 6, 2.6, c.sail), stern.on(9.7, 3.8, 5.6, 8.4, 2.2, c.sail), stern.on(9.7, 4.3, 6, 9.6, 0.2, c.rust),
    stern.on(7.78, 0.06, 4.9, 8.7, 0.8, c.darkness), ...[-1, 1].flatMap((side) => [stern.on(9.7, 3, 0.06, 8.7, 0.7, c.darkness, side * 2.82), ...[8.4, 9.8, 11.2].map((x) => stern.on(x, 0.55, 0.06, 6.2, 0.55, c.darkness, side * 2.52))]),
    part(new CylinderGeometry(0.85, 0.95, 3, 9), c.buoy, { at: [12.6, ...stern.tip([7.4, 0])] as V, rotate: [-0.09, 0, 0] }), part(new CylinderGeometry(0.9, 0.9, 0.5, 9), c.darkness, { at: [12.6, ...stern.tip([8.9, 0])] as V, rotate: [-0.09, 0, 0] }),
    ...drift([-17, -14, -10.6, -7, 6, 9.6, 13], 3.6, 1.1),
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
/** Płat poszycia oparty o skrzynię śrub. */
export const createPlating = (): BufferGeometry => merge([
  box(1.1, 0.05, 0.8, c.wreckSteel, [0, 0.36, 0], [0.75, 0, 0]), box(1, 0.05, 0.7, c.rust, [0.12, 0.1, 0.28], [0.1, 0.35, 0]), box(0.5, 0.3, 0.3, c.wreckSteelDark, [-0.1, 0.15, -0.28]),
  ...[-0.45, 0, 0.45].map((x) => box(0.07, 0.06, 0.07, c.iron, [x, 0.6, -0.2], [0.75, 0, 0])),
]);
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
/** Radio pokładowe z anteną. */
export const createWreckRadio = (): BufferGeometry => merge([
  box(0.62, 0.36, 0.3, c.army, [0, 0.18, 0]), box(0.26, 0.24, 0.03, c.iron, [-0.14, 0.18, 0.16]), box(0.2, 0.08, 0.03, c.sail, [0.17, 0.25, 0.16]), ...[0.1, 0.23].map((x) => box(0.05, 0.05, 0.05, c.gold, [x, 0.12, 0.17])),
  box(0.03, 0.75, 0.03, c.iron, [0.25, 0.7, -0.08], [0, 0, -0.35]),
]);
