import type { SiteKind } from "../game/data/sites";
import { createRng } from "../game/rng";
import { TILE, vaultDrop, type Cell, type Interior, type Shaft } from "./interior";

// Gdzie na ścianach podziemi są malowidła, płaskorzeźby i napisy. Same rysunki są w `src/models/murals.ts`.

/** Obrazek na wspólnej kartce 8 na 8 metrów. Wszystkie miary są w metrach, a ściana ma `TILE` metrów szerokości. */
export interface Motif {
  id: string;
  u: number; v: number;
  width: number; height: number;
  /** Na którym metrze nad podłogą się zaczyna. */
  up: number;
  /** Tylko w jednym miejscu, przy urządzeniu. */
  at?: "lift" | "hatch" | "generator";
  /** Pas ciągnący się przez całą ścianę: w labiryncie albo na schodach. */
  band?: "maze" | "stairs";
}
export const SHEET = 8;
const wide = (id: string, u: number, v: number, up = 1): Motif => ({ id, u, v, width: 4, height: 1, up });
const big = (id: string, u: number, v: number): Motif => ({ id, u, v, width: 4, height: 2, up: 1 });
const square = (id: string, u: number, v: number): Motif => ({ id, u, v, width: 2, height: 2, up: 1 });

export const motifs: Record<SiteKind, readonly Motif[]> = {
  cave: [big("hunt", 0, 0), big("canoes", 4, 0), big("herd", 0, 2), big("hands", 4, 2), square("sun", 0, 4), square("spiral", 2, 4), square("volcano", 4, 4), square("fish", 6, 4)],
  temple: [
    { ...wide("fret", 0, 0, 3), band: "maze" }, { ...wide("koru", 4, 0, 3), band: "stairs" }, big("serpent", 0, 1), big("spirals", 4, 1),
    square("sunstone", 0, 3), square("jaguar", 2, 3), square("glyphs", 4, 3), square("mask", 6, 3), square("heart", 0, 5), square("king", 2, 5),
  ],
  fort: [big("galleon", 0, 0), square("cross", 4, 0), square("shield", 6, 0), wide("walk", 0, 2), wide("forgive", 4, 2), wide("stone", 0, 3), wide("door", 4, 3), { ...wide("year", 0, 4), width: 2 }, { ...wide("days", 2, 4), width: 2 }, wide("maria", 4, 4)],
  bunker: [
    { ...wide("lift", 0, 0), at: "lift" }, { ...wide("ladder", 4, 0), at: "hatch" }, { ...wide("generator", 0, 1), at: "generator" }, wide("sector", 4, 1), wide("entry", 0, 2), wide("store", 4, 2), wide("order", 0, 3), wide("shift", 4, 3),
    wide("light", 0, 4), wide("knock", 4, 4), wide("rise", 0, 5), wide("ship", 4, 5), square("danger", 0, 6), { ...wide("tally", 2, 6), width: 2 }, { ...wide("stamp", 2, 7), width: 2 }, wide("listen", 4, 6),
  ],
};
/** Na ilu ścianach ze stu coś jest. Pasy w świątyni idą przez wszystkie. */
const often: Record<SiteKind, number> = { cave: 0.2, temple: 0.42, fort: 0.24, bunker: 0.3 };

export const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
export type Side = (typeof sides)[number];
const shaftsOf = ({ basement }: Interior): readonly Shaft[] => (basement ? [basement.lift, basement.hatch] : []);
/** Czy z tej strony kratki stoi ściana. Szyby mają własne. */
export const hasWall = (local: Interior, { i, j }: Cell, [di, dj]: Side) => !local.isOpen(i + di, j + dj) && !(dj !== 0 ? false : shaftsOf(local).some(({ cell }) => cell.i === i + di && cell.j === j));
/** Punkt na ścianie: `along` w metrach od jej środka, a `up` od 0 przy podłodze do 1 przy suficie. */
export function wallPoint(local: Interior, cell: Cell, [di, dj]: Side, along: number, up: number): [number, number, number] {
  const { x, z } = local.center(cell), u = x + (di * TILE) / 2 - dj * along, v = z + (dj * TILE) / 2 + di * along, { floor, ceiling } = local.bounds(cell, u, v);
  return [u, floor + (ceiling - vaultDrop(local, u, v, ceiling - floor) - floor) * up, v];
}

export interface Mural { cell: Cell; side: Side; /** Lewy brzeg w metrach od środka ściany. */ from: number; motif: Motif }

/** Zawsze to samo w tym samym świecie. Najpierw schody, bo z powierzchni widać tylko je. */
export function placeMurals({ local }: Interior): { all: Mural[]; stairs: number } {
  const { kind, size, height } = local, rng = createRng(local.seed + 9090), list = motifs[kind], free = list.filter(({ at, band }) => !at && !band), bag: Motif[] = [], all: Mural[] = [];
  const draw = () => { if (bag.length === 0) bag.push(...free); return bag.splice(Math.floor(rng() * bag.length), 1)[0]!; };
  const paint = (cell: Cell, side: Side, motif: Motif) => all.push({ cell, side, motif, from: motif.width === TILE ? -TILE / 2 : -TILE / 2 + Math.floor(rng() * (TILE - motif.width + 1)) });
  const walls = (cells: readonly Cell[]) => cells.flatMap((cell) => sides.filter((side) => hasWall(local, cell, side)).map((side) => ({ cell, side })));
  const cover = (cells: readonly Cell[], part: "maze" | "stairs", chance: number, taken: ReadonlySet<string> = new Set()) => {
    for (const { cell, side } of walls(cells)) {
      const band = list.find((one) => one.band === part);
      if (band) paint(cell, side, band);
      if (rng() < chance && !taken.has(`${cell.i},${cell.j},${side}`)) paint(cell, side, draw());
    }
  };
  if (kind === "temple") cover(local.stairs, "stairs", 0.5);
  const stairs = all.length, cells: Cell[] = [];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (local.isMaze(i, j)) cells.push({ i, j });
  // W zalanym tunelu sufit jest za nisko, a farba dawno by tam spłynęła.
  cells.push(...local.annex.filter((cell) => { const { x, z } = local.center(cell), { floor, ceiling } = local.bounds(cell, x, z); return ceiling - floor > height - 0.1 && floor > 0; }), ...(local.basement?.cells ?? []));
  // Nazwa urządzenia wisi na najbliższej ścianie, na każdym poziomie, z którego się do niego wchodzi.
  const taken = new Set<string>(), dry = walls(cells), { basement } = local;
  if (basement) for (const [at, spots] of [["lift", [basement.lift.upper, basement.lift.lower]], ["hatch", [basement.hatch.upper, basement.hatch.lower]], ["generator", [{ x: basement.generator.x + TILE / 2 + 0.8, z: basement.generator.z }]]] as const) for (const spot of spots) {
    const low = local.isLow(spot), far = (one: { cell: Cell; side: Side }) => { const [x, , z] = wallPoint(local, one.cell, one.side, 0, 0); return Math.hypot(x - spot.x, z - spot.z); };
    const best = dry.filter(({ cell, side }) => local.isLow(local.center(cell)) === low && cell.i !== 0 && !taken.has(`${cell.i},${cell.j},${side}`)).reduce((a, b) => (far(b) < far(a) ? b : a));
    taken.add(`${best.cell.i},${best.cell.j},${best.side}`);
    paint(best.cell, best.side, list.find((one) => one.at === at)!);
  }
  cover(cells, "maze", often[kind], taken);
  return { all, stairs };
}
