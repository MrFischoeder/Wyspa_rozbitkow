import { cellCenter, cellUnder, edgeEnds, edgeKind, edgeOf, fromPlan, neighbour, ROOM, STOREY, toPlan, wallsOf, type Level } from "../game/plan";
import type { House, HousePlan, Place, Position } from "../game/state";
import type { Ground } from "./field";
import type { Point } from "./hex";

// Kształt domu w świecie: na jakiej wysokości są podłogi i których ścian nie da się przejść. Bez Three.js.

/** Szerokość przejścia w drzwiach. */
export const DOORWAY = 1.5;
/** Tyle najwyżej może się różnić grunt pod domem. */
const MAX_SLOPE = 1.5;
const WALL = 0.1;
/** Z takiej różnicy poziomów da się wejść po stopniach na próg. */
export const THRESHOLD = 1.8;

type Spot = Omit<Place, "zone">;
type Segment = readonly [Point, Point];

export interface Home {
  house: House;
  /** Wysokość podłogi parteru. */
  base: number;
  lowest: number;
  /** Czy punkt jest wewnątrz bryły domu. Dla kamery na zewnątrz. */
  solid(x: number, y: number, z: number): boolean;
  /** Pole domu pod punktem albo -1, także niezbudowane. */
  cellAt(p: Point): number;
  /** Wysokość podłogi albo schodów pod punktem. Null, gdy nic tam jeszcze nie stoi. */
  floorAt(p: Position): number | null;
  /** Poziom, na którym jest gracz po dojściu do punktu. */
  levelAt(p: Position): Level;
  /** Wypycha postać ze ścian. */
  push(p: Position, body: number): Point;
  /** Odległość od najbliższego pola, 0 w środku. */
  distance(p: Point): number;
}

const corners = (cell: number) => { const o = cellCenter(cell); return [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => ({ x: o.x + (i * ROOM) / 2, z: o.z + (j * ROOM) / 2 }))); };
/** Podłoga leży tuż nad najwyższym punktem gruntu pod domem, więc trawa i piasek nie wchodzą do środka. */
export function levelGround(field: Ground, plan: HousePlan, place: Spot): { base: number; lowest: number } {
  const ground = plan.rooms[0].flatMap(corners).map((p) => { const at = fromPlan(place, p); return field.heightAt(at.x, at.z); });
  return { base: Math.max(...ground) + 0.14, lowest: Math.min(...ground) };
}
const distanceTo = (plan: HousePlan, place: Spot, p: Point) => {
  const local = toPlan(place, p);
  return Math.min(...plan.rooms[0].map((cell) => { const o = cellCenter(cell); return Math.hypot(Math.max(0, Math.abs(local.x - o.x) - ROOM / 2), Math.max(0, Math.abs(local.z - o.z) - ROOM / 2)); }));
};

export type SiteProblem = "steep" | "water" | "edge" | "tree" | "rock" | "building";
/** Czy dom zmieści się w tym miejscu. Małe rzeczy na ziemi nie przeszkadzają. */
export function siteProblem(field: Ground, plan: HousePlan, place: Spot, obstacles: readonly (Point & { radius: number; tree?: boolean; building?: boolean })[]): SiteProblem | null {
  const spots = plan.rooms[0].flatMap(corners).map((p) => fromPlan(place, p));
  if (spots.some((p) => field.margin(p) < field.inset + 1)) return "edge";
  const { base, lowest } = levelGround(field, plan, place);
  if (lowest < 0.25) return "water";
  const hit = obstacles.find((o) => o.radius > 0 && distanceTo(plan, place, o) < o.radius + 0.5);
  if (hit) return hit.building ? "building" : hit.tree ? "tree" : "rock";
  return base - lowest > MAX_SLOPE ? "steep" : null;
}

export function createHome(field: Ground, house: House): Home {
  const { place, plan } = house, built = new Set(house.built), { base, lowest } = levelGround(field, plan, place);
  const stairs = plan.stairs && built.has(`stairs${plan.stairs.way}:${plan.stairs.cell}`) ? plan.stairs : null;
  const cellOf = (p: Point) => { const cell = cellUnder(place, p); return plan.rooms[0].includes(cell) ? cell : -1; };
  const floored = (level: Level, cell: number) => built.has(`floor${level}:${cell}`);
  /** Jak wysoko na schodach jest punkt: 0 na dole, 1 na górze. */
  const climb = (p: Point) => {
    const local = toPlan(place, p), o = cellCenter(stairs!.cell), along = [o.z - local.z, local.x - o.x, local.z - o.z, o.x - local.x][stairs!.way]!;
    return Math.min(1, Math.max(0, along / ROOM + 0.5));
  };

  const segments: [Segment[], Segment[]] = [[], []];
  const block = (level: Level, edge: string) => { segments[level].push(edgeEnds(edge)); };
  for (const level of [0, 1] as const) for (const { edge, kind } of wallsOf(plan, level)) {
    if (!built.has(`${kind}${level}:${edge}`)) continue;
    if (kind !== "door") { block(level, edge); continue; }
    const [a, b] = edgeEnds(edge), share = (1 - DOORWAY / ROOM) / 2, at = (t: number) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    segments[level].push([a, at(share)], [at(1 - share), b]);
  }
  // Z piętra nie da się spaść: krawędź bez podłogi po drugiej stronie zatrzymuje, nawet zanim stanie tam ściana.
  for (const cell of plan.rooms[1]) if (floored(1, cell)) for (let way = 0; way < 4; way++) {
    const next = neighbour(cell, way), top = stairs && next === stairs.cell && way === (stairs.way + 2) % 4;
    if (!top && !(plan.rooms[1].includes(next) && floored(1, next))) block(1, edgeOf(cell, way));
  }
  if (stairs) for (let way = 0; way < 4; way++) {
    const next = neighbour(stairs.cell, way);
    if (way !== (stairs.way + 2) % 4) block(0, edgeOf(stairs.cell, way));
    if (way !== stairs.way || !floored(1, next) || edgeKind(plan, 1, edgeOf(stairs.cell, way)) !== "open") block(1, edgeOf(stairs.cell, way));
  }

  const levelAt = (p: Position): Level => {
    const cell = cellOf(p);
    if (cell < 0) return 0;
    if (stairs?.cell === cell) return climb(p) > 0.5 ? 1 : 0;
    return p.level === 1 && floored(1, cell) ? 1 : 0;
  };
  return {
    house,
    base,
    lowest,
    solid(x, y, z) {
      const cell = cellOf({ x, z });
      if (cell < 0) return false;
      const top = [1, 0].find((level) => built.has(`roof${level}:${cell}`)) ?? (floored(0, cell) ? -1 : -2);
      return y < base + (top + 1) * STOREY + (top >= 0 ? 0.9 : 0.2) && top > -2;
    },
    cellAt: cellOf,
    levelAt,
    floorAt(p) {
      const cell = cellOf(p);
      if (cell < 0) return null;
      if (stairs?.cell === cell) return base + climb(p) * STOREY;
      if (levelAt(p) === 1) return base + STOREY;
      return floored(0, cell) ? base : null;
    },
    push(p, body) {
      const local = toPlan(place, p), gap = body + WALL;
      // Drugi przebieg domyka narożniki, w których jedna ściana wpycha w drugą.
      for (let pass = 0; pass < 2; pass++) for (const [a, b] of segments[levelAt(p)]) {
        const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((local.x - a.x) * dx + (local.z - a.z) * dz) / (dx * dx + dz * dz)));
        const nx = local.x - a.x - dx * t, nz = local.z - a.z - dz * t, d = Math.hypot(nx, nz);
        if (d >= gap || d === 0) continue;
        local.x += (nx / d) * (gap - d);
        local.z += (nz / d) * (gap - d);
      }
      return fromPlan(place, local);
    },
    distance: (p) => distanceTo(plan, place, p),
  };
}
