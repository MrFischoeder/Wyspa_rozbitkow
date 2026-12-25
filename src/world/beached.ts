import type { Point } from "./hex";
import type { Slab } from "./ruins";

// Statki wyrzucone na brzeg, do których się wchodzi: podłogi, grodzie, pochylnie i dach. Czysta geometria, bez Three.js.
// Układ wraku: x wzdłuż kadłuba (dziób po stronie ujemnej), z w poprzek, strona dodatnia jest od lądu.

export type Beached = "ship" | "freighter";
export const isBeached = (kind: string): kind is Beached => kind === "ship" || kind === "freighter";

/** Przekroje kadłuba: miejsce wzdłuż, połowa szerokości i wysokość burty. Z nich powstaje i model, i ściany. */
export type Rib = readonly [x: number, wide: number, high: number];
export const ribs = {
  ship: [[-11.6, 0.12, 5.2], [-9, 1.56, 4.6], [-5.5, 2.64, 4], [0, 3, 3.9], [5.5, 2.88, 3.9], [9, 2.4, 4.1]],
  bow: [[-18.6, 0.15, 7.4], [-15, 2.1, 6.4], [-10.5, 3.4, 5.6], [-1.9, 3.56, 5.4]],
  stern: [[2.6, 3.56, 5.4], [9, 3.56, 5.5], [14.6, 2.9, 5.9]],
} as const satisfies Record<string, readonly Rib[]>;
/** Najszersza jest burta od tej części swojej wysokości, a niżej kadłub trochę się zwęża. */
export const BELLY = 0.3, SIDE = 0.94;
/** Jak daleko od osi jest burta na wysokości pasa. */
export const sideAt = (hull: readonly Rib[], x: number) => {
  const i = Math.max(1, hull.findIndex(([end]) => x <= end)), [a, b] = hull[i - 1]!, [c, d] = hull[i]!;
  return (b + ((d - b) * (Math.min(x, c) - a)) / (c - a)) * SIDE;
};

const FLOOR = 1, WALL = 0.3;
const span = (x0: number, x1: number, z0: number, z1: number, top: number, more: Partial<Slab> = {}): Slab => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, top, base: 0, gx: 0, gz: 0, stuff: "stone", ...more });
/** Burta między dwoma miejscami, po jednej stronie albo po obu. */
const sides = (hull: readonly Rib[], knots: readonly number[], high: number, which: readonly (1 | -1)[] = [1, -1]): Slab[] => knots.slice(1).flatMap((to, i) => { const from = knots[i]!, z = sideAt(hull, (from + to) / 2) - WALL / 2; return which.map((side) => span(from, to, side * z - WALL / 2, side * z + WALL / 2, high, { bare: true })); });
/** Kawałki podłogi albo dachu na całą szerokość kadłuba. */
const decks = (hull: readonly Rib[], knots: readonly number[], top: number, more: Partial<Slab>): Slab[] => knots.slice(1).map((to, i) => { const from = knots[i]!, z = Math.min(sideAt(hull, from), sideAt(hull, to)) - 0.05; return span(from, to, -z, z, top, more); });
/** Gródź w poprzek statku z drzwiami od `a` do `b`. */
const bulkhead = (hull: readonly Rib[], x: number, a: number, b: number, floor: number, high: number): Slab[] => {
  const z = sideAt(hull, x) - 0.05, how = { stuff: "metal" as const };
  return [span(x - 0.12, x + 0.12, -z, a, high, how), span(x - 0.12, x + 0.12, b, z, high, how), span(x - 0.12, x + 0.12, a, b, high, { ...how, base: floor + 2.05, over: true })];
};
const wood = { stuff: "steps" as const }, roof = { stuff: "steps" as const, over: true };

export interface Berth extends Point { y: number; turn: number }
interface Hold { slabs: Slab[]; bounds: { x: number; z: number; w: number; d: number }; /** Miejsca na ładunek w środku, od najdalszego. */ berths: Berth[] }
const berth = (x: number, z: number, turn = 0, y = FLOOR): Berth => ({ x, z, y, turn });

/** Kuter: wchodzi się po piasku przez dziurę w burcie, a z ładowni drzwi prowadzą do kubryku w dziobie i do maszynowni. */
function cutter(): Hold {
  const hull = ribs.ship, high = 3.7;
  return {
    bounds: { x: -1, z: 0.9, w: 21.5, d: 9 },
    slabs: [
      ...decks(hull, [-8.6, -7, -5, 5.5, 8.9], FLOOR, wood),
      // Dach ma luk nad ładownią, przez który wpada światło.
      ...decks(hull, [-8.6, -7, -5, -2.4], high + 0.14, { ...roof, base: high }), ...decks(hull, [0.2, 5.5, 8.9], high + 0.14, { ...roof, base: high }),
      ...[-1, 1].map((side) => span(-2.4, 0.2, side > 0 ? 1.2 : -2.7, side > 0 ? 2.7 : -1.2, high + 0.14, { ...roof, base: high })),
      ...sides(hull, [-8.8, -7, -5, -2.7, -0.3, 2.5, 5.5, 9], 4, [-1]), ...sides(hull, [-8.8, -7, -5, -2.7], 4, [1]), ...sides(hull, [-0.3, 2.5, 5.5, 9], 4, [1]),
      span(-8.9, -8.5, -1.5, 1.5, 4, { bare: true }), span(8.8, 9.1, -2.3, 2.3, 4, { bare: true }),
      ...bulkhead(hull, -3.4, -0.8, 0.8, FLOOR, high), ...bulkhead(hull, 3.4, -1.7, -0.1, FLOOR, high),
      // Zaspa, po której wchodzi się do środka.
      span(-2.7, -0.3, 2.7, 5.4, FLOOR / 2, { gz: -FLOOR / 2.7, stuff: "ash" }),
      span(5.4, 7.4, -0.7, 0.7, 2.2, { stuff: "metal" }), span(5.7, 7.1, -0.4, 0.4, 2.7, { stuff: "stoneDark" }),
    ],
    berths: [berth(-7.6, 0, Math.PI / 2), berth(8.1, 1.4, -2.2), berth(-4.7, -1.5, 0.3), berth(4.8, 2, Math.PI), berth(7.9, -1.5, -0.8), berth(0.6, -2.2, 0), berth(2.5, 2.1, Math.PI), berth(-5.2, 1.6, Math.PI), berth(4.4, -2.2)],
  };
}

/** Frachtowiec pękł na pół i do obu części wchodzi się przez przełom. W dziobie pochylnia prowadzi na wyższy poziom, a w rufie za drzwiami jest maszynownia. */
function freighter(): Hold {
  const { bow, stern } = ribs, high = 5.2, up = 2.4;
  return {
    bounds: { x: -1, z: 0, w: 32, d: 8.4 },
    slabs: [
      ...decks(bow, [-10.6, -6, -1.9], FLOOR, wood), ...decks(bow, [-14.6, -12.5, -10.6], up, wood),
      span(-10.6, -7.6, -1, 1, (up + FLOOR) / 2, { gx: -(up - FLOOR) / 3, ...wood }),
      ...decks(bow, [-14.6, -12.5, -10.5, -1.9], high + 0.14, { ...roof, base: high }), ...sides(bow, [-14.8, -12.5, -10.5, -6, -1.9], 5.4),
      span(-14.9, -14.5, -2, 2, 5.4, { bare: true }), ...bulkhead(bow, -5, 0.4, 2, FLOOR, high),
      ...decks(stern, [2.6, 9, 14.4], FLOOR, wood), ...decks(stern, [2.6, 9, 14.4], high + 0.14, { ...roof, base: high }), ...sides(stern, [2.6, 6, 9, 12, 14.6], 5.4),
      span(14.4, 14.8, -2.8, 2.8, 5.4, { bare: true }), ...bulkhead(stern, 7, -2, -0.4, FLOOR, high),
      // Osypiska w przełomie i to, co z niego wypadło.
      span(-1.9, 0.1, -3, 3, FLOOR / 2, { gx: -FLOOR / 2, stuff: "ash" }), span(0.6, 2.6, -3, 3, FLOOR / 2, { gx: FLOOR / 2, stuff: "ash" }),
      span(9.6, 12.4, -0.9, 0.9, 2.5, { stuff: "metal" }), span(10.1, 11.9, -0.5, 0.5, 3.1, { stuff: "stoneDark" }),
    ],
    berths: [berth(-13.6, 0, Math.PI / 2, up), berth(13.4, 1.6, -Math.PI / 2), berth(-11.7, -2.2, 0, up), berth(8.2, 2.6, Math.PI), berth(-6.3, -2.4), berth(13.3, -1.7, -1), berth(4.4, 2.6, Math.PI), berth(-3.6, -2.5), berth(-11.6, 2.2, Math.PI, up), berth(8.4, -2.6)],
  };
}
export const holds: Record<Beached, Hold> = { ship: cutter(), freighter: freighter() };
