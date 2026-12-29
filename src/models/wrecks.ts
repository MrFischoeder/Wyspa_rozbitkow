import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry } from "three";
import { createRng } from "../game/rng";
import { BREACH, FLOOR, HATCH_WIDE, holds, isPassage, type Beached, type Deck, type Fixture, type Hole, type Room } from "../world/beached";
import { palette as c } from "../world/palette";
import { carve, cutOut, type Cut } from "./clip";
import { merge, part } from "./mesh";
import { meshy, type MeshyId } from "./meshy";

// Wraki na lądzie. Z zewnątrz to modele z Meshy z wyciętymi przejściami, a wnętrza powstają z tych samych pokoi, które zatrzymują postać.

type V = [number, number, number];
const box = (w: number, h: number, d: number, color: number, at: V, rotate: V = [0, 0, 0]) => part(new BoxGeometry(w, h, d), color, { at, rotate });
const NOSE: V = [0, -Math.PI / 2, 0];

/** Zaspy piasku po obu stronach kadłuba. */
const drift = (xs: readonly number[], z: number, high: number): BufferGeometry[] => xs.flatMap((x, i) => [-1, 1].map((side) => part(new ConeGeometry(2.1, high + (i % 3) * 0.14, 6), i % 2 ? c.sand : c.wetSand, { at: [x, 0.35, side * z], rotate: [0, i * 1.1, 0], scale: [1.35, 1, 0.8] })));

export interface WreckModel {
  /** Kadłub z pokładem i wszystkim, co leży obok. */
  hull: BufferGeometry;
  /** Nadbudówka: znika, gdy gracz w niej stoi. */
  house: BufferGeometry | null;
  /** Kadłub razem z nadbudówką w jednej siatce: tak widać wrak z zewnątrz. */
  whole: BufferGeometry;
  /** Wnętrza, w tej samej kolejności co pokoje. Widać je tylko od środka. */
  rooms: BufferGeometry[];
}

type Parts = Omit<WreckModel, "whole">;

/** Wszystko, co jest na wierzchu pokładu: deski, barierki przy schodach i ściany luków. */
function deckwork({ decks, rails }: { decks: Deck[]; rails: Deck[] }, planks: number): BufferGeometry[] {
  return [
    ...decks.map(({ x0, x1, z0, z1, top }, i) => box(x1 - x0, 0.06, z1 - z0, i % 2 ? planks : c.plank, [(x0 + x1) / 2, top - 0.03, (z0 + z1) / 2])),
    // Tylko cienkie barierki. Grubsze to burty, które ma już model.
    ...rails.filter(({ x0, x1, z0, z1 }) => Math.min(x1 - x0, z1 - z0) < 0.17).flatMap(({ x0, x1, z0, z1, top }) => {
      const long = Math.max(x1 - x0, z1 - z0), alongX = x1 - x0 > z1 - z0, count = Math.max(1, Math.round(long / 1.3)), x = (x0 + x1) / 2, z = (z0 + z1) / 2;
      return [0.45, 0.88].map((y) => box(alongX ? long : 0.06, 0.06, alongX ? 0.06 : long, c.sail, [x, top + y, z])).concat(Array.from({ length: count + 1 }, (_, i) => { const t = (i / count - 0.5) * (long - 0.06); return box(0.07, 0.9, 0.07, c.iron, [alongX ? x + t : x, top + 0.45, alongX ? z : z + t]); }));
    }),
  ];
}

/** Drabina i schody należą do wnętrza, ale widać je też przez luk. */
const climbs = (kind: Beached, room: Room): BufferGeometry[] => [
  ...holds[kind].rungs.filter(({ x }) => within(room, x)).flatMap(({ x, z, turn, from, to }) => {
    const high = to - from + 0.7, sin = Math.sin(turn), cos = Math.cos(turn);
    return [...[-0.24, 0.24].map((side) => box(0.07, high, 0.07, c.gold, [x + cos * side, from + high / 2, z - sin * side])), ...Array.from({ length: Math.floor(high / 0.36) }, (_, i) => box(0.5, 0.06, 0.06, c.gold, [x, from + 0.3 + i * 0.36, z], [0, turn, 0]))];
  }),
  ...holds[kind].flights.filter(({ x0, x1 }) => within(room, (x0 + x1) / 2)).flatMap(({ x0, x1, z0, z1, from, to }) => {
    const count = Math.round((to - from) / 0.27), run = (x1 - x0) / count, z = (z0 + z1) / 2, wide = z1 - z0 - 0.06, slope = Math.atan2(to - from, x1 - x0), long = Math.hypot(x1 - x0, to - from);
    return [...Array.from({ length: count }, (_, i) => box(Math.abs(run) + 0.05, 0.08, wide, i % 2 ? c.plankLight : c.plank, [x0 + run * (i + 0.5), from + ((to - from) * (i + 1)) / count - 0.04, z])), ...[z0 + 0.02, z1 - 0.02].map((side) => box(long, 0.24, 0.06, c.iron, [(x0 + x1) / 2, (from + to) / 2 - 0.02, side], [0, 0, slope]))];
  }),
];

const things: Record<Exclude<Fixture["thing"], "crates">, { id: MeshyId; scale: V; up: number }> = {
  seats: { id: "planeSeats", scale: [0.98, 1.28, 1.1], up: 0.56 },
  yokes: { id: "planeYokes", scale: [2.3, 2.3, 1.9], up: 0.47 },
  helm: { id: "shipHelm", scale: [1.35, 1.5, 1.35], up: 0.75 },
  engine: { id: "shipEngine", scale: [1, 0.8, 1], up: 0.36 },
  bunk: { id: "shipBunk", scale: [2.05, 1.95, 1.65], up: 0.85 },
};
const within = ({ x0, x1, level }: Room, x: number, on = 0) => level === on && x > x0 - 0.2 && x < x1 + 0.2;
const furniture = (kind: Beached, room: Room): BufferGeometry[] => holds[kind].fixtures.filter((o) => within(room, o.x, o.level)).flatMap((o) => {
  if (o.thing === "crates") return [];
  const { id, scale, up } = things[o.thing], size = o.thing === "engine" ? o.w : 1;
  return [meshy(id, { at: [o.x, o.at + up * size, o.z], rotate: [0, o.turn, 0], scale: scale.map((one) => one * size) as V })];
});

const looks: Record<Room["look"], { low: number; mid: number; top: number; floor: readonly [number, number]; roof: number }> = {
  hold: { low: c.rust, mid: c.wreckSteel, top: c.wreckSteel, floor: [c.plank, c.plankDark], roof: c.wreckSteelDark },
  cabin: { low: c.door, mid: c.sail, top: c.sail, floor: [c.plankLight, c.plank], roof: c.sail },
  plane: { low: c.concreteDark, mid: c.pond, top: c.sail, floor: [c.concrete, c.concreteDark], roof: c.sail },
};

/** Wnętrze pokoju: płyty zwrócone do środka, z otworami. Z tyłu ich nie widać, więc kamera za ścianą nic nie traci. */
function lining(room: Room, seed: number): BufferGeometry {
  const { x0, x1, half, floor, high, holes, look } = room, tone = looks[look], rng = createRng(seed), positions: number[] = [], colors: number[] = [], color = new Color();
  const slant = look === "plane" ? 0.5 : 0, eaves = high - slant
  const quad = (corners: readonly V[], inward: V, paint: number) => {
    const [a, b, d, e] = corners as [V, V, V, V], u = b.map((v, i) => v - a[i]!) as V, w = d.map((v, i) => v - a[i]!) as V;
    const facing = (u[1] * w[2] - u[2] * w[1]) * inward[0] + (u[2] * w[0] - u[0] * w[2]) * inward[1] + (u[0] * w[1] - u[1] * w[0]) * inward[2];
    color.set(paint).multiplyScalar(0.86 + rng() * 0.2);
    for (const p of facing > 0 ? [a, b, d, a, d, e] : [a, d, b, a, e, d]) { positions.push(...p); colors.push(color.r, color.g, color.b); }
  };
  /** Płaszczyzna pocięta na płyty: krawędzie otworów są zawsze krawędziami płyt. */
  const sheet = (u0: number, u1: number, v0: number, v1: number, step: number, gaps: readonly Hole[], at: (u: number, v: number) => V, inward: V, paint: (v: number, i: number) => number) => {
    const lines = (from: number, to: number, own: number[], size: number) => { const list = [from, to, ...own.filter((p) => p > from + 0.01 && p < to - 0.01)].sort((p, q) => p - q); return list.slice(1).flatMap((q, i) => { const p = list[i]!, count = Math.max(1, Math.round((q - p) / size)); return Array.from({ length: count }, (_, k) => [p + ((q - p) * k) / count, p + ((q - p) * (k + 1)) / count] as const); }); };
    for (const [i, [a, b]] of lines(u0, u1, gaps.flatMap((o) => [o.a0, o.a1]), step).entries()) for (const [p, q] of lines(v0, v1, [...gaps.flatMap((o) => [o.b0, o.b1]), floor + 0.95], 1.6)) {
      const u = (a + b) / 2, v = (p + q) / 2;
      if (gaps.some((o) => u > o.a0 && u < o.a1 && v > o.b0 && v < o.b1)) continue;
      quad([at(a, p), at(b, p), at(b, q), at(a, q)], inward, paint(v, i));
    }
  };
  const side = (v: number) => (v < floor + 0.95 ? tone.low : v < floor + 1.9 ? tone.mid : tone.top), own = (wall: Hole["wall"]) => holes.filter((o) => o.wall === wall);
  sheet(x0, x1, floor, eaves, 1.2, own("left"), (u, v) => [u, v, -half], [0, 0, 1], side);
  sheet(x0, x1, floor, eaves, 1.2, own("right"), (u, v) => [u, v, half], [0, 0, -1], side);
  sheet(-half, half, floor, high, 1.2, own("bow"), (u, v) => [x0, v, u], [1, 0, 0], side);
  sheet(-half, half, floor, high, 1.2, own("stern"), (u, v) => [x1, v, u], [-1, 0, 0], side);
  sheet(x0, x1, -half, half, 0.6, [], (u, v) => [u, floor, v], [0, 1, 0], (_, i) => tone.floor[i % 2]!);
  sheet(x0, x1, -half + slant, half - slant, 1.2, own("up"), (u, v) => [u, high, v], [0, -1, 0], () => tone.roof);
  if (slant) for (const z of [-1, 1]) sheet(x0, x1, 0, 1, 1.2, [], (u, v) => [u, eaves + slant * v, z * (half - slant * v)], [0, -1, -z], () => tone.top);
  // Wręgi, ramy okien i framugi.
  if (look !== "cabin") for (let x = x0 + 0.7; x < x1 - 0.3; x += 1.3) for (const z of [-1, 1]) if (!holes.some((o) => o.wall === (z < 0 ? "left" : "right") && x > o.a0 - 0.1 && x < o.a1 + 0.1)) quad([[x - 0.05, floor, z * (half - 0.05)], [x + 0.05, floor, z * (half - 0.05)], [x + 0.05, eaves, z * (half - 0.05)], [x - 0.05, eaves, z * (half - 0.05)]], [0, 0, -z], look === "plane" ? c.concrete : c.wreckSteelDark);
  for (const o of holes) {
    if (o.wall === "up" || (isPassage(room, o) && o.a1 - o.a0 > 1.5)) continue;
    const door = isPassage(room, o), thin = door ? 0.1 : 0.07, wide = o.a1 - o.a0, tall = o.b1 - o.b0, across = o.wall === "bow" || o.wall === "stern", edge = o.wall === "left" ? -half : o.wall === "right" ? half : o.wall === "bow" ? x0 : x1, frame = door ? c.iron : look === "plane" ? c.concrete : c.wreckSteelDark;
    // Rama leży tuż przed ścianą i też jest zwrócona do środka, żeby nie zasłaniała gracza kamerze stojącej za grodzią.
    const near = edge + (o.wall === "left" || o.wall === "bow" ? 0.03 : -0.03), inward: V = across ? [o.wall === "bow" ? 1 : -1, 0, 0] : [0, 0, o.wall === "left" ? 1 : -1];
    const bar = (a: number, b: number, w: number, h: number) => quad(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([p, q]): V => { const u = a + (p * w) / 2, v = b + (q * h) / 2; return across ? [near, v, u] : [u, v, near]; }), inward, frame);
    const mid = (o.a0 + o.a1) / 2;
    bar(o.a0 - thin / 2, (o.b0 + o.b1) / 2, thin, tall + thin * 2);
    bar(o.a1 + thin / 2, (o.b0 + o.b1) / 2, thin, tall + thin * 2);
    bar(mid, o.b1 + thin / 2, wide, thin);
    if (!door) bar(mid, o.b0 - thin / 2, wide, thin);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  shape.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  shape.computeVertexNormals();
  return shape;
}
/** Progi pod drzwiami. */
const sills = (kind: Beached, room: Room): BufferGeometry[] => holds[kind].hatches.filter(({ x, level }) => within(room, x, level)).map(({ x, z, floor }) => box(0.3, 0.05, HATCH_WIDE, c.iron, [x, floor - 0.02, z]));
/** Ściany luków, widoczne z pokładu. */
const shafts = (kind: Beached): BufferGeometry[] => holds[kind].rooms.flatMap((room) => room.holes.filter(({ wall }) => wall === "up").flatMap(({ a0, a1, b0, b1 }) => {
    const top = Math.min(...holds[kind].decks.filter((o) => o.x1 >= a0 - 0.01 && o.x0 <= a1 + 0.01).map((o) => o.top)), y = (room.high + top) / 2, tall = top - room.high;
    return [box(a1 - a0, tall, 0.08, c.rust, [(a0 + a1) / 2, y, b0 - 0.04]), box(a1 - a0, tall, 0.08, c.rust, [(a0 + a1) / 2, y, b1 + 0.04]), box(0.08, tall, b1 - b0, c.rust, [a0 - 0.04, y, (b0 + b1) / 2]), box(0.08, tall, b1 - b0, c.rust, [a1 + 0.04, y, (b0 + b1) / 2])];
  }));
/** Wnętrza osobno, bo pokój, w którym stanęła kamera, znika i nie zasłania gracza. */
const interior = (kind: Beached): BufferGeometry[] => holds[kind].rooms.map((room, i) => merge([lining(room, i * 7 + kind.length), ...furniture(kind, room), ...climbs(kind, room), ...sills(kind, room)]));
/** Miejsce na luki w pokładzie modelu. */
const wells = (kind: Beached): Cut[] => holds[kind].rooms.flatMap((room) => room.holes.filter(({ wall }) => wall === "up").map(({ a0, a1, b0, b1 }): Cut => [a0, a1, room.high - 0.4, room.high + 2.4, b0, b1]));

/** Postrzępione blachy wokół przejścia. */
const jags = (spots: readonly (readonly [number, number, number, number])[]) => spots.map(([x, y, z, turn], i) => box(0.42, 0.6, 0.06, i % 2 ? c.rust : c.wreckSteel, [x, y, z], [0.2, turn, 0.3]));

function cutter(): Parts {
  const { decks, rails } = holds.ship, deck = 3.75, shell = meshy("wreckCutter", { rotate: NOSE, scale: [17, 16.1, 21], at: [-1.2, 4.75, 0] });
  const { inside: house, outside: hull } = carve(shell, [2.6, 9.2, deck - 0.02, 20, -2.4, 2.4]);
  return {
    hull: merge([
      cutOut(hull, [[BREACH.x0, BREACH.x1, FLOOR - 0.3, BREACH.high, 2, 4], ...wells("ship")]), ...shafts("ship"), ...deckwork({ decks, rails }, c.plankDark),
      ...jags([[-2.65, 1.5, 3.05, 0.3], [-2.6, 2.6, 3.1, -0.2], [-0.35, 1.8, 3.1, -0.35], [-0.4, 2.8, 3.1, 0.2], [-1.5, 3.15, 3.12, 0.1]]),
      ...drift([-11, -8.5, -5.5, 3, 6, 9.4], 2.9, 0.9), part(new BoxGeometry(2.3, 0.5, 3.4), c.sand, { at: [-1.5, 0.35, 4.1], rotate: [0.38, 0, 0] }),
      box(0.12, 1.3, 0.12, c.iron, [-12.6, 0.75, 1.6], [0.5, 0, 0.3]), box(0.12, 0.12, 0.95, c.iron, [-12.4, 0.45, 1.9], [0.5, 0, 0]),
    ]),
    house: cutOut(house, [[2.5, 4, deck, deck + 2.15, -HATCH_WIDE / 2, HATCH_WIDE / 2]]), rooms: interior("ship"),
  };
}

function freighter(): Parts {
  const { decks, rails } = holds.freighter, deck = 4.4;
  const bow = cutOut(meshy("wreckBow", { scale: [16.7, 14, 18], at: [-10.25, 4.015, 0] }), [[-8.4, 0, FLOOR - 0.02, 3.8, -2.6, 2.6], [-6.9, 0, deck - 0.01, 7, -2.75, 2.75], ...wells("freighter").slice(0, 1)]);
  const { inside, outside } = carve(meshy("wreckStern", { rotate: NOSE, scale: [17, 15, 12.4], at: [8.8, 3.9, 0] }), [8.95, 16, deck, 20, -2.86, 2.86]);
  const stern = cutOut(outside, [[1, 8.8, FLOOR - 0.02, 3.8, -2.6, 2.6], [1, 8.95, deck - 0.01, 7, -2.75, 2.75], ...wells("freighter").slice(1)]);
  const house = cutOut(inside.translate(-9.05, -deck, 0).scale(1.22, 1.22, 1).translate(9.05, deck, 0), [[8.4, 10, deck, deck + 2.15, -HATCH_WIDE / 2, HATCH_WIDE / 2]]);
  return {
    hull: merge([
      bow, stern, ...shafts("freighter"), ...deckwork({ decks, rails }, c.plankDark),
      ...[-1, 1].flatMap((side) => [part(new BoxGeometry(2.2, 0.4, 5.2), side < 0 ? c.sand : c.wetSand, { at: [side < 0 ? -0.65 : 1.35, 0.32, 0], rotate: [0, 0, side * 0.46] })]),
      box(1.6, 0.9, 1.1, c.wreckSteelDark, [0.3, 0.4, -4.4], [0.2, 0.4, 0.3]), box(0.16, 0.16, 3.4, c.iron, [0.4, 0.5, 4.6], [0.1, 0.9, 0]), ...drift([-17, -14, -10.6, -7, 6, 9.6, 13], 3.7, 1.1),
    ]),
    house, rooms: interior("freighter"),
  };
}

function plane(): Parts {
  const shell = cutOut(meshy("wreckPlane", { rotate: NOSE, scale: [13, 13, 12.2], at: [-2.9, 2.17, 0] }), [[-5.2, 5, FLOOR - 0.02, 3.3, -1.7, 1.7]]);
  return {
    hull: merge([
      shell, box(5.4, 1.3, 3.9, c.concreteDark, [-0.6, 0.3, 0]),
      meshy("wreckWing", { rotate: [0.12, -Math.PI / 2, 0, ], scale: 4.7, at: [-1.2, 1.2, 4.3] }), meshy("wreckTail", { rotate: [0.12, -Math.PI / 2 + 0.22, 0], scale: 5, at: [9, 1.35, 3.8] }),
      part(new BoxGeometry(4.2, 0.5, 2.6), c.soil, { at: [5.05, -0.02, -0.2], rotate: [0, 0, -0.42] }),
      // Bruzda wyorana przy lądowaniu: wały ziemi po bokach i złamane pnie.
      ...Array.from({ length: 16 }, (_, i) => { const side = i % 2 ? 1 : -1, x = 11.5 + i * 0.95; return box(1.7, 0.75 - i * 0.02, 0.95, i % 3 ? c.soil : c.soilDark, [x, 0.02, 2.1 + side * (1.7 + (i % 4) * 0.12)], [side * 0.5, i * 0.7, 0.2]); }),
      ...[[-9.6, 1.4], [-10, -0.7], [-8.8, -2]].map(([x, z], i) => box(1.9, 1, 1.5, i % 2 ? c.soilDark : c.soil, [x!, 0.05, z!], [0.3, i, 0.3])),
      ...[-6.5, -4, -1.5, 1].flatMap((x, i) => [-1, 1].map((side) => part(new ConeGeometry(1.4, 0.9, 6), i % 2 ? c.soil : c.soilDark, { at: [x, 0, side * 1.9], rotate: [0, i, 0], scale: [1.5, 1, 0.7] }))),
      ...[[13.5, -0.9], [18, 5], [22, -0.4]].flatMap(([x, z], i) => [part(new CylinderGeometry(0.26, 0.34, 1.1, 7), c.trunk, { at: [x!, 0.4, z!] }), part(new CylinderGeometry(0.2, 0.26, 3.6, 7), c.trunk, { at: [x! + 0.6, 0.25, z! + (i % 2 ? 1.9 : -1.9)], rotate: [Math.PI / 2 - 0.05, 0.2 + i * 0.3, 0] })]),
    ]),
    house: null, rooms: interior("plane"),
  };
}
const made: Partial<Record<Beached, WreckModel>> = {}, makers = { ship: cutter, freighter, plane };
/** Model wraku. Powstaje raz i służy wszystkim wrakom tego rodzaju. */
export const wreckModel = (kind: Beached): WreckModel => {
  const known = made[kind];
  if (known) return known;
  const parts = makers[kind]();
  return (made[kind] = { ...parts, whole: parts.house ? merge([parts.hull, parts.house]) : parts.hull });
};
/** Skrzydło drzwi w grodzi: zaczyna się przy zawiasie i biegnie wzdłuż osi x. */
export const createHatchDoor = (): BufferGeometry => meshy("hatchDoor", { rotate: [0, 0, Math.PI], scale: [(HATCH_WIDE - 0.04) / 0.575, 2.1, 1], at: [HATCH_WIDE / 2, 1.07, 0] });
