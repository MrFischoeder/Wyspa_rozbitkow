import type { Point } from "./hex";
import type { Slab } from "./ruins";

// Wraki na lądzie, do których się wchodzi: pokoje, grodzie, pokłady, schody i drabiny. Czysta geometria, bez Three.js.
// Układ wraku: x wzdłuż kadłuba (dziób po stronie ujemnej), z w poprzek, strona dodatnia statku jest od lądu.
// Z tych samych pokoi powstają ściany, które zatrzymują, i ściany, które widać, więc nigdy się nie rozjeżdżają.

export type Beached = "ship" | "freighter" | "plane";
export const isBeached = (kind: string): kind is Beached => kind === "ship" || kind === "freighter" || kind === "plane";

/** Przekroje kadłuba: miejsce wzdłuż i połowa szerokości. */
export type Rib = readonly [x: number, wide: number];
export const ribs = {
  ship: [[-11.6, 0.4], [-10.5, 1.6], [-9, 2.5], [-7.5, 2.9], [-4.5, 3.15], [6, 3], [9, 2.6]],
  bow: [[-18.6, 0.3], [-16, 1.6], [-14.5, 2.2], [-13, 2.7], [-11.5, 3.3], [-10, 3.5], [-1.9, 3.6]],
  stern: [[2.6, 3.5], [11, 3.7], [12.5, 3.4], [14, 2.7], [15, 1.6]],
  plane: [[-9, 0.7], [-7.5, 1.75], [-6, 2.1], [-4.5, 2.2], [3.2, 2.2]],
} as const satisfies Record<string, readonly Rib[]>;
/** Jak daleko od osi jest burta. */
export const sideAt = (hull: readonly Rib[], x: number) => {
  const i = Math.max(1, hull.findIndex(([end]) => x <= end)), [a, b] = hull[i - 1]!, [c, d] = hull[i]!;
  return b + ((d - b) * (Math.max(a, Math.min(x, c)) - a)) / (c - a);
};

/** Podłoga wnętrza: tyle nad modelem, żeby żadna wydma pod kadłubem przez nią nie wystawała. */
export const FLOOR = 1;
const DOOR_HIGH = 2.15;

/** Prostokątny otwór w ścianie: od `a0` do `a1` wzdłuż niej i od `b0` do `b1` w górę, a w suficie w poprzek. */
export interface Hole { wall: "left" | "right" | "bow" | "stern" | "up"; a0: number; a1: number; b0: number; b1: number }
export type Look = "hold" | "cabin" | "plane";
/** Pokój: prostopadłościan we wnętrzu. `level` to numer pokładu, na którym się w nim stoi. */
export interface Room { x0: number; x1: number; half: number; floor: number; high: number; level: 0 | 1; look: Look; holes: Hole[] }
/** Kawałek pokładu pod gołym niebem. */
export interface Deck { x0: number; x1: number; z0: number; z1: number; top: number }
/** Schody w kadłubie: od `x0` na wysokości podłogi do `x1` na pokładzie. */
export interface Flight { x0: number; x1: number; z0: number; z1: number; from: number; to: number }
/** Drabina, po której wchodzi się przyciskiem: miejsce na dole i na górze. */
export interface Rungs { x: number; z: number; turn: number; from: number; to: number; foot: Point; head: Point }
/** Drzwi w grodzi. Otwierają się same przed graczem, a za nim się zamykają. */
export interface Hatch { x: number; z: number; floor: number; level: 0 | 1 }
/** Maszt kutra. */
export const MAST = { x: -5.6, z: 0 };
export const HATCH_WIDE = 1.3;
/** Sprzęt, na który nie da się wejść. `at` to wysokość podłogi pod nim. */
export interface Fixture { thing: "seats" | "yokes" | "helm" | "engine" | "bunk" | "crates"; x: number; z: number; turn: number; w: number; d: number; high: number; at: number; level: 0 | 1 }
export interface Berth extends Point { y: number; turn: number }
interface Hold {
  rooms: Room[]; decks: Deck[]; flights: Flight[]; rungs: Rungs[]; hatches: Hatch[]; fixtures: Fixture[];
  /** Barierki: odcinki na pokładzie. */
  rails: Deck[];
  /** Pochylnie z piasku, po których wchodzi się do środka. */
  ramps: { x0: number; x1: number; z0: number; z1: number; gx: number; gz: number; top: number }[];
  slabs: Slab[]; bounds: { x: number; z: number; w: number; d: number }; /** Miejsca na ładunek w środku, od najdalszego. */ berths: Berth[];
}

const DEEP = -2.5, THIN = 0.12;
const span = (x0: number, x1: number, z0: number, z1: number, top: number, more: Partial<Slab> = {}): Slab => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, top, base: DEEP, gx: 0, gz: 0, stuff: "metal", ...more });
/** Odcinek bez dziur, które go przecinają. */
const without = (from: number, to: number, gaps: readonly (readonly [number, number])[]) => gaps.reduce((list, [a, b]) => list.flatMap(([x, y]) => [[x, Math.min(y, a)], [Math.max(x, b), y]].filter(([p, q]) => q! - p! > 0.02) as [number, number][]), [[from, to]] as [number, number][]);
/** Przez otwór da się przejść, gdy sięga od podłogi. Okna tylko widać. */
export const isPassage = (room: Room, { wall, b0 }: Hole) => wall !== "up" && b0 <= room.floor + 0.01;

/** Ściany pokoju. Boczne są grube aż do burty, więc z zewnątrz też nikt nie wejdzie w kadłub. */
function walls(room: Room, outer: (x: number) => number, roof: number): Slab[] {
  const { x0, x1, half, floor, level, holes } = room, base = level ? floor - 0.1 : DEEP, how = { base, floor: level };
  const gaps = (wall: Hole["wall"]) => holes.filter((o) => o.wall === wall && isPassage(room, o)).map(({ a0, a1 }) => [a0, a1] as const);
  const list: Slab[] = [];
  for (const [wall, side] of [["left", -1], ["right", 1]] as const) for (const [a, b] of without(x0 - THIN, x1 + THIN, gaps(wall))) {
    const count = Math.max(1, Math.round((b - a) / 1.5));
    for (let i = 0; i < count; i++) { const p = a + ((b - a) * i) / count, q = a + ((b - a) * (i + 1)) / count, out = Math.max(half + 0.1, outer((p + q) / 2)); list.push(span(p, q, side > 0 ? half : -out, side > 0 ? out : -half, roof, how)); }
  }
  for (const [wall, x] of [["bow", x0], ["stern", x1]] as const) {
    if (holes.some((o) => o.wall === wall && o.a0 <= -half && o.a1 >= half)) continue;
    for (const [a, b] of without(-half - 0.1, half + 0.1, gaps(wall))) list.push(span(wall === "bow" ? x - THIN : x, wall === "bow" ? x : x + THIN, a, b, roof, how));
    // Nadproże zatrzymuje tylko kamerę.
    for (const [a, b] of gaps(wall)) list.push(span(x - THIN, x + THIN, a, b, roof, { ...how, base: floor + DOOR_HIGH, over: true }));
  }
  return list;
}

type Plan = Omit<Hold, "slabs"> & { /** Kadłuby: przekroje, od i do którego x oraz wysokość ścian. */ hulls: { hull: readonly Rib[]; x0: number; x1: number; roof: number }[]; extra?: Slab[]; upper?: { half: number; x0: number; x1: number; roof: number } };
function build({ hulls, extra = [], upper, ...plan }: Plan): Hold {
  const slabs: Slab[] = [...extra];
  for (const room of plan.rooms) {
    const hull = room.level ? null : hulls.find(({ x0, x1 }) => room.x0 >= x0 - 0.5 && room.x1 <= x1 + 0.5)!, roof = room.level ? upper!.roof : hull!.roof;
    slabs.push(...walls(room, hull ? (x) => sideAt(hull.hull, x) : () => upper!.half, roof));
    if (!room.level) slabs.push(span(room.x0 - THIN, room.x1 + THIN, -room.half, room.half, room.floor));
    // Sam dach: chroni przed deszczem i kamieniami z wulkanu.
    if (room.level || !plan.decks.length) slabs.push(span(room.x0, room.x1, -room.half, room.half, room.high + 0.15, { base: room.high, over: true, floor: 2 }));
  }
  // Koniec kadłuba za ostatnim pokojem.
  for (const { hull, x0, x1, roof } of hulls) for (const [from, to] of [[hull[0]![0], x0], [x1, hull.at(-1)![0]]] as const) {
    const count = Math.max(0, Math.ceil((to - from - 0.3) / 0.8));
    for (let i = 0; i < count; i++) { const p = from + ((to - from) * i) / count, q = from + ((to - from) * (i + 1)) / count, z = sideAt(hull, (p + q) / 2); slabs.push(span(p, q, -z, z, roof)); }
  }
  if (upper) { const last = Math.max(...plan.rooms.filter(({ level }) => level).map(({ x1 }) => x1)); slabs.push(span(last + THIN, upper.x1, -upper.half, upper.half, upper.roof, { base: plan.decks[0]!.top - 0.1, floor: 1 })); }
  for (const { x0, x1, z0, z1, top } of plan.decks) slabs.push(span(x0, x1, z0, z1, top, { base: top - 0.25, floor: 1 }));
  for (const { x0, x1, z0, z1, top } of plan.rails) slabs.push(span(x0, x1, z0, z1, top + 0.9, { base: top - 0.1, floor: 1 }));
  for (const { x0, x1, z0, z1, from, to } of plan.flights) slabs.push(span(Math.min(x0, x1), Math.max(x0, x1), z0, z1, (from + to) / 2, { gx: (to - from) / (x1 - x0), stuff: "steps" }));
  for (const { x0, x1, z0, z1, gx, gz, top } of plan.ramps) slabs.push(span(x0, x1, z0, z1, top, { gx, gz, stuff: "ash" }));
  for (const { x, z, w, d, high, at, level } of plan.fixtures) slabs.push(span(x - w / 2, x + w / 2, z - d / 2, z + d / 2, at + high, { base: at - 0.1, floor: level }));
  for (const { x, z, floor, level } of plan.hatches) slabs.push(span(x - 0.1, x + 0.1, z - HATCH_WIDE / 2, z + HATCH_WIDE / 2, floor + DOOR_HIGH, { base: floor - 0.1, floor: level, door: true }));
  return { ...plan, slabs };
}

const berth = (x: number, z: number, turn = 0, y = FLOOR): Berth => ({ x, z, y, turn });
const doorway = (wall: "bow" | "stern", z: number, floor = FLOOR): Hole => ({ wall, a0: z - HATCH_WIDE / 2, a1: z + HATCH_WIDE / 2, b0: floor, b1: floor + DOOR_HIGH });
/** Rząd bulajów po obu stronach. */
const lights = (xs: readonly number[], y: number, size = 0.5, sides: readonly ("left" | "right")[] = ["left", "right"]): Hole[] => xs.flatMap((x) => sides.map((wall): Hole => ({ wall, a0: x - size / 2, a1: x + size / 2, b0: y - size / 2, b1: y + size / 2 })));

/** Dziura w burcie kutra, przez którą się wchodzi. */
export const BREACH = { x0: -2.6, x1: -0.4, high: 3.1 };
/** Kuter: przez dziurę w burcie do ładowni, stamtąd drzwi do kubryku i maszynowni, a schody na pokład. Z kubryku na dziób prowadzi drabina. */
function cutter(): Hold {
  const top = 3.75, fore = 4.25, high = 3.45, hatch = { a0: -0.6, a1: 2.6, b0: -2.5, b1: -1.15 };
  return build({
    hulls: [{ hull: ribs.ship, x0: -8.4, x1: 8, roof: 3.6 }],
    upper: { half: 1.75, x0: 3.1, x1: 8.6, roof: top + 2.6 },
    bounds: { x: -1.2, z: 1.2, w: 21.4, d: 9.6 },
    rooms: [
      { x0: -3.3, x1: 3.3, half: 2.5, floor: FLOOR, high, level: 0, look: "hold", holes: [{ wall: "right", a0: BREACH.x0, a1: BREACH.x1, b0: FLOOR, b1: BREACH.high }, doorway("bow", 0.6), doorway("stern", 1.1), { wall: "up", ...hatch }, ...lights([1.2], 2.6, 0.5, ["right"]), ...lights([-2.2], 2.6, 0.5, ["left"])] },
      { x0: -8.2, x1: -3.5, half: 2.1, floor: FLOOR, high, level: 0, look: "cabin", holes: [doorway("stern", 0.6), { wall: "up", a0: -7.9, a1: -6.9, b0: -0.5, b1: 0.5 }, ...lights([-6.6, -4.8], 2.6)] },
      { x0: 3.5, x1: 7.9, half: 2.2, floor: FLOOR, high, level: 0, look: "hold", holes: [doorway("bow", 1.1), ...lights([5.6], 2.6)] },
      { x0: 3.4, x1: 6.4, half: 1.55, floor: top, high: top + 2.4, level: 1, look: "cabin", holes: [doorway("bow", 0, top), { wall: "bow", a0: -1.4, a1: -0.8, b0: top + 1.1, b1: top + 1.9 }, { wall: "bow", a0: 0.8, a1: 1.4, b0: top + 1.1, b1: top + 1.9 }, ...lights([4.2, 5.5], top + 1.5, 0.8)] },
    ],
    decks: [
      { x0: -5.4, x1: hatch.a0, z0: -2.7, z1: 2.7, top }, { x0: hatch.a0, x1: hatch.a1, z0: hatch.b1, z1: 2.7, top }, { x0: hatch.a1, x1: 6.5, z0: -2.7, z1: 2.7, top },
      { x0: -9, x1: -7.9, z0: -2, z1: 2, top: fore }, { x0: -6.9, x1: -5.4, z0: -2.4, z1: 2.4, top: fore }, { x0: -7.9, x1: -6.9, z0: 0.5, z1: 2.3, top: fore }, { x0: -7.9, x1: -6.9, z0: -2.3, z1: -0.5, top: fore },
    ],
    rails: [
      { x0: -5.4, x1: 3.3, z0: -2.85, z1: -2.65, top }, { x0: -5.4, x1: 3.3, z0: 2.65, z1: 2.85, top }, { x0: -9, x1: -5.4, z0: -2.5, z1: -2.1, top: fore }, { x0: -9, x1: -5.4, z0: 2.1, z1: 2.5, top: fore }, { x0: -9.2, x1: -8.7, z0: -2.1, z1: 2.1, top: fore },
      { x0: 3.1, x1: 3.3, z0: -2.7, z1: -1.7, top }, { x0: 3.1, x1: 3.3, z0: 1.7, z1: 2.7, top }, { x0: 0.2, x1: hatch.a1 + 0.1, z0: hatch.b1, z1: hatch.b1 + 0.1, top }, { x0: hatch.a1, x1: hatch.a1 + 0.1, z0: -2.7, z1: hatch.b1, top }, { x0: hatch.a1, x1: 3.2, z0: hatch.b1, z1: hatch.b1 + 0.1, top },
    ],
    flights: [{ x0: 2.9, x1: -0.55, z0: -2.5, z1: -1.4, from: FLOOR, to: top }],
    rungs: [{ x: -7.8, z: 0, turn: Math.PI / 2, from: FLOOR, to: fore, foot: { x: -7.2, z: 0 }, head: { x: -7.3, z: 1.3 } }],
    hatches: [{ x: -3.4, z: 0.6, floor: FLOOR, level: 0 }, { x: 3.4, z: 1.1, floor: FLOOR, level: 0 }, { x: 3.3, z: 0, floor: top, level: 1 }],
    fixtures: [
      { thing: "bunk", x: -5.6, z: -1.6, turn: 0, w: 2.1, d: 0.9, high: 1.7, at: FLOOR, level: 0 },
      { thing: "engine", x: 5.85, z: -0.95, turn: 0, w: 2.1, d: 1.3, high: 1.7, at: FLOOR, level: 0 },
      { thing: "helm", x: 3.95, z: -1.1, turn: Math.PI / 2, w: 1.1, d: 0.95, high: 1.5, at: top, level: 1 },
    ],
    extra: [span(MAST.x - 0.25, MAST.x + 0.25, MAST.z - 0.25, MAST.z + 0.25, 8, { base: top - 0.1, floor: 1 })],
    ramps: [{ x0: BREACH.x0, x1: BREACH.x1, z0: 2.5, z1: 5.6, gx: 0, gz: -0.4, top: 0.42 }],
    berths: [berth(-7.6, 1.5, Math.PI / 2), berth(7.3, 1.5, -2.2), berth(-4.3, -1.5, 0.3), berth(4.3, -1.5, Math.PI), berth(5.8, 0.9, -0.1, top), berth(2.5, 2, Math.PI), berth(-2.7, -1.9), berth(5.6, 1.7, Math.PI), berth(-4.6, 1.6)],
  });
}

/** Frachtowiec pękł na pół i do obu części wchodzi się przez przełom. W każdej są schody na pokład, a z maszynowni na mostek prowadzi drabina. */
function freighter(): Hold {
  const top = 4.4, high = 3.8, left = { a0: -6.9, a1: -3.1, b0: -2.6, b1: -1.2 }, right = { a0: 4.4, a1: 8, b0: -2.6, b1: -1.2 };
  return build({
    hulls: [{ hull: ribs.bow, x0: -14.4, x1: -1.9, roof: 4.1 }, { hull: ribs.stern, x0: 2.6, x1: 13, roof: 4.1 }],
    upper: { half: 1.9, x0: 9.1, x1: 14, roof: top + 2.6 },
    bounds: { x: -1.8, z: 0, w: 34, d: 9 },
    rooms: [
      { x0: -8.4, x1: -1.6, half: 2.6, floor: FLOOR, high, level: 0, look: "hold", holes: [{ wall: "stern", a0: -3, a1: 3, b0: FLOOR, b1: high }, doorway("bow", 0.9), { wall: "up", ...left }, ...lights([-6.4, -4], 2.7)] },
      { x0: -14.2, x1: -8.6, half: 1.9, floor: FLOOR, high, level: 0, look: "hold", holes: [doorway("stern", 0.9), ...lights([-12, -10.2], 2.7)] },
      { x0: 2.3, x1: 8.8, half: 2.6, floor: FLOOR, high, level: 0, look: "hold", holes: [{ wall: "bow", a0: -3, a1: 3, b0: FLOOR, b1: high }, doorway("stern", 0.9), { wall: "up", ...right }, ...lights([4.6, 7], 2.7)] },
      { x0: 9, x1: 12.9, half: 2.4, floor: FLOOR, high, level: 0, look: "hold", holes: [doorway("bow", 0.9), { wall: "up", a0: 12, a1: 12.8, b0: 0.7, b1: 1.5 }, ...lights([10.8], 2.7)] },
      { x0: 9.4, x1: 13.1, half: 1.6, floor: top, high: top + 2.4, level: 1, look: "cabin", holes: [doorway("bow", 0, top), { wall: "bow", a0: -1.45, a1: -0.8, b0: top + 1.1, b1: top + 1.9 }, { wall: "bow", a0: 0.8, a1: 1.45, b0: top + 1.1, b1: top + 1.9 }, ...lights([10.2, 11.4], top + 1.5, 0.8)] },
    ],
    decks: [
      { x0: -7, x1: left.a0, z0: -2.8, z1: 2.8, top }, { x0: left.a0, x1: left.a1, z0: left.b1, z1: 2.8, top }, { x0: left.a1, x1: -2, z0: -2.8, z1: 2.8, top },
      { x0: 3, x1: right.a0, z0: -2.8, z1: 2.8, top }, { x0: right.a0, x1: right.a1, z0: right.b1, z1: 2.8, top }, { x0: right.a1, x1: 12, z0: -2.8, z1: 2.8, top }, { x0: 12, x1: 12.8, z0: -2.8, z1: 0.7, top }, { x0: 12, x1: 12.8, z0: 1.5, z1: 2.8, top }, { x0: 12.8, x1: 13.2, z0: -1.7, z1: 1.7, top },
    ],
    rails: [
      ...[[-7, -2.1], [3.2, 9.3]].flatMap(([x0, x1]) => [{ x0: x0!, x1: x1!, z0: -2.95, z1: -2.75, top }, { x0: x0!, x1: x1!, z0: 2.75, z1: 2.95, top }]),
      { x0: -2.2, x1: -2.05, z0: -2.8, z1: 2.8, top }, { x0: 3.1, x1: 3.25, z0: -2.8, z1: 2.8, top }, { x0: 9.1, x1: 9.3, z0: -2.8, z1: -1.8, top }, { x0: 9.1, x1: 9.3, z0: 1.8, z1: 2.8, top },
      { x0: left.a0 - 0.1, x1: -3.9, z0: left.b1, z1: left.b1 + 0.1, top }, { x0: left.a0 - 0.1, x1: left.a0, z0: -2.8, z1: left.b1, top }, { x0: right.a0 - 0.1, x1: 7.2, z0: right.b1, z1: right.b1 + 0.1, top }, { x0: right.a0 - 0.1, x1: right.a0, z0: -2.8, z1: right.b1, top },
      { x0: 11.9, x1: 12, z0: 0.6, z1: 1.6, top }, { x0: 12, x1: 12.9, z0: 0.6, z1: 0.7, top },
    ],
    flights: [{ x0: -7.3, x1: -3.15, z0: -2.6, z1: -1.4, from: FLOOR, to: top }, { x0: 3.8, x1: 7.95, z0: -2.6, z1: -1.4, from: FLOOR, to: top }],
    rungs: [{ x: 12.75, z: 1.1, turn: -Math.PI / 2, from: FLOOR, to: top, foot: { x: 12.1, z: 1.1 }, head: { x: 11.4, z: 1 } }],
    hatches: [{ x: -8.5, z: 0.9, floor: FLOOR, level: 0 }, { x: 8.9, z: 0.9, floor: FLOOR, level: 0 }, { x: 9.3, z: 0, floor: top, level: 1 }],
    fixtures: [
      { thing: "engine", x: 10.75, z: -1.05, turn: 0, w: 2.3, d: 1.5, high: 2, at: FLOOR, level: 0 },
      { thing: "helm", x: 9.95, z: -1.1, turn: Math.PI / 2, w: 1.1, d: 1.05, high: 1.5, at: top, level: 1 },
      { thing: "bunk", x: -12.8, z: -1.35, turn: 0, w: 2.1, d: 0.9, high: 1.7, at: FLOOR, level: 0 },
      // Kontenery na pokładzie dziobu.
      { thing: "crates", x: -8.4, z: 0, turn: 0, w: 2.8, d: 5.6, high: 2.2, at: top, level: 1 },
    ],
    ramps: [{ x0: -1.62, x1: 0.35, z0: -2.6, z1: 2.6, gx: -0.5, gz: 0, top: 0.5 }, { x0: 0.35, x1: 2.32, z0: -2.6, z1: 2.6, gx: 0.5, gz: 0, top: 0.5 }],
    berths: [berth(-13.6, 1.1, Math.PI / 2), berth(9.6, 1.9, -Math.PI / 2), berth(-10.4, -1.3), berth(12.3, -0.9, 0, top), berth(-7.7, 2, Math.PI), berth(7.9, 2, -1), berth(-2.7, 2.1, 0, top), berth(4.8, 2.1, Math.PI), berth(-4.4, 2.1), berth(8.3, 2.2, 0, top)],
  });
}

/** Samolot: przez urwany ogon do kabiny z fotelami, a dalej drzwi do kokpitu. */
function plane(): Hold {
  const high = 3.3;
  return build({
    hulls: [{ hull: ribs.plane, x0: -7.5, x1: 3.2, roof: 4 }],
    bounds: { x: -1.4, z: 1.2, w: 17, d: 11 },
    rooms: [
      { x0: -5.2, x1: 3.3, half: 1.7, floor: FLOOR, high, level: 0, look: "plane", holes: [{ wall: "stern", a0: -3, a1: 3, b0: FLOOR, b1: high }, doorway("bow", 0), ...lights([-3.9, -2.6, -1.3, 0, 1.3], 2.45, 0.46)] },
      { x0: -7.3, x1: -5.4, half: 1.35, floor: FLOOR, high: 3.15, level: 0, look: "plane", holes: [doorway("stern", 0), { wall: "bow", a0: -1.1, a1: -0.08, b0: 2.2, b1: 2.85 }, { wall: "bow", a0: 0.08, a1: 1.1, b0: 2.2, b1: 2.85 }, ...lights([-6.7], 2.5, 0.6)] },
    ],
    decks: [], rails: [], flights: [], rungs: [],
    hatches: [{ x: -5.3, z: 0, floor: FLOOR, level: 0 }],
    fixtures: [
      ...([[-3.4, -1], [-1.9, -1], [-0.4, -1], [-1.9, 1], [-0.4, 1]] as const).map(([x, side]): Fixture => ({ thing: "seats", x, z: side * 1.22, turn: -Math.PI / 2, w: 0.75, d: 0.96, high: 1.15, at: FLOOR, level: 0 })),
      { thing: "yokes", x: -7, z: 0, turn: Math.PI / 2, w: 0.65, d: 2.3, high: 0.95, at: FLOOR, level: 0 },
    ],
    // Skrzydło z silnikiem po prawej stronie.
    extra: [span(-2.3, -0.1, 2.1, 6.4, 2, { base: DEEP })],
    ramps: [{ x0: 3.25, x1: 7.05, z0: -1.5, z1: 1.1, gx: -0.45, gz: 0, top: 0.145 }],
    berths: [berth(-6.2, 0.95, Math.PI), berth(-4.5, 1.2, -0.4), berth(2.6, -1.15, 0.2), berth(1.1, 1.2, 2.9), berth(-4.65, -1.2, 0.5), berth(1.2, -1.15, -0.3), berth(2.6, 1.15, 0.4), berth(-3.3, 1.2)],
  });
}
export const holds: Record<Beached, Hold> = { ship: cutter(), freighter: freighter(), plane: plane() };

/** Numer pokoju, w którym ktoś jest, albo -1. */
export const roomAt = (kind: Beached, { x, z }: Point, level: number) => holds[kind].rooms.findIndex((o) => o.level === Math.min(1, level) && x > o.x0 - 0.15 && x < o.x1 + 0.15 && Math.abs(z) < o.half);
/** Czy pokój stoi między kamerą a pokojem gracza, więc by go zasłaniał. */
export const between = (own: Room, other: Room, eye: number) => own !== other && own.level === other.level && ((eye > own.x1 && other.x0 >= own.x1) || (eye < own.x0 && other.x1 <= own.x0));
