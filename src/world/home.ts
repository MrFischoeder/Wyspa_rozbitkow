import { aligned, beside, overlaps } from "../game/joining";
import { cellCenter, cellUnder, edgeEnds, edgeKind, edgeOf, edgeParts, fromPlan, LEVELS, madeOf, neighbour, riseId, ROOM, STOREY, toPlan, wallsOf, type HouseMaterial, type Level } from "../game/plan";
import type { House, HousePlan, Place, Position, Rise } from "../game/state";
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

/** Skrzydło drzwi albo bramy: gdzie ma zawias, w którą stronę biegnie, gdy jest zamknięte, i gdzie jest środek przejścia. */
export interface Leaf extends Point { kind: "house" | "gate" | "hatch"; y: number; turn: number; level: number; middle: Point; color: number }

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
  /** Gotowe drzwi. */
  leaves: (Omit<Leaf, "color"> & { made: HouseMaterial })[];
  /** Wypycha postać ze ścian. Obcych zatrzymują też zamknięte drzwi. */
  push(p: Position, body: number, stranger?: boolean): Point;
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

export type SiteProblem = "steep" | "water" | "edge" | "tree" | "rock" | "thing" | "building" | "indoors" | "doorway";
/** Czy dom zmieści się w tym miejscu. Małe rzeczy na ziemi nie przeszkadzają. */
export function siteProblem(field: Ground, plan: HousePlan, place: Spot, obstacles: readonly (Point & { radius: number; tree?: boolean; building?: boolean })[], neighbours: readonly House[] = []): SiteProblem | null {
  const spots = plan.rooms[0].flatMap(corners).map((p) => fromPlan(place, p));
  if (spots.some((p) => field.margin(p) < field.inset + 1)) return "edge";
  const { base, lowest } = levelGround(field, plan, place);
  if (lowest < 0.25) return "water";
  const near = neighbours.filter((one) => aligned(one.place, place));
  if (near.some((one) => overlaps(one, { place: { ...place, zone: 0 }, plan }))) return "building";
  const hit = obstacles.find((o) => o.radius > 0 && distanceTo(plan, place, o) < o.radius + 0.5);
  if (hit) return hit.building ? "building" : hit.tree ? "tree" : "rock";
  if (base - lowest > MAX_SLOPE) return "steep";
  // Połączone domy mają wspólną podłogę, więc grunt pod nimi też nie może się za bardzo różnić.
  const touching = near.filter((one) => plan.rooms[0].some((cell) => [0, 1, 2, 3].some((way) => beside([one], { place: { ...place, zone: 0 }, plan }, 0, cell, way))));
  return touching.some((one) => { const other = levelGround(field, one.plan, one.place); return Math.max(base, other.base) - Math.min(lowest, other.lowest) > MAX_SLOPE + 0.7; }) ? "steep" : null;
}

/** Wszystkie domy na mapie. Połączone mają podłogi na tej samej wysokości. */
export function createHomes(field: Ground, houses: readonly House[]): Home[] {
  const base = new Map(houses.map((house) => [house, levelGround(field, house.plan, house.place).base]));
  const next = (house: House) => (house.plan.joints ? houses.filter((one) => one !== house && one.plan.joints && LEVELS.some((level) => house.plan.rooms[level].some((cell) => [0, 1, 2, 3].some((way) => beside([one], house, level, cell, way))))) : []);
  const seen = new Set<House>();
  for (const house of houses) {
    if (seen.has(house)) continue;
    const group = [house];
    for (const one of group) for (const other of next(one)) if (!group.includes(other)) group.push(other);
    const top = Math.max(...group.map((one) => base.get(one)!));
    for (const one of group) { base.set(one, top); seen.add(one); }
  }
  return houses.map((house) => createHome(field, house, houses, base.get(house)));
}

export function createHome(field: Ground, house: House, houses: readonly House[] = [], floor?: number): Home {
  const { place, plan } = house, built = new Set(house.built), ground = levelGround(field, plan, place), { lowest } = ground, base = floor ?? ground.base;
  /** Gotowe schody z danego poziomu w górę. Drabina nie zmienia podłogi, wchodzi się po niej przyciskiem. */
  const stairs = LEVELS.map((level) => { const rise = plan.stairs[level]; return rise && !rise.ladder && built.has(riseId(level, rise)) ? rise : null; });
  const cellOf = (p: Point) => { const cell = cellUnder(place, p); return plan.rooms[0].includes(cell) ? cell : -1; };
  const floored = (level: Level, cell: number) => built.has(`floor${level}:${cell}`);
  /** Jak wysoko na schodach jest punkt: 0 na dole, 1 na górze. */
  const climb = (rise: Rise, p: Point) => {
    const local = toPlan(place, p), o = cellCenter(rise.cell), along = [o.z - local.z, local.x - o.x, local.z - o.z, o.x - local.x][rise.way]!;
    return Math.min(1, Math.max(0, along / ROOM + 0.5));
  };

  /** Drzwi zamykają się za domownikami, więc obcy trafiają tu na ścianę. */
  const segments: Segment[][] = LEVELS.map(() => []), shut: Segment[][] = LEVELS.map(() => []);
  const block = (level: Level, edge: string) => { segments[level]!.push(edgeEnds(edge)); };
  for (const level of LEVELS) for (const { edge, kind } of wallsOf(plan, level)) {
    if (!built.has(`${kind}${level}:${edge}`)) continue;
    if (kind !== "door") { block(level, edge); continue; }
    const [a, b] = edgeEnds(edge), share = (1 - DOORWAY / ROOM) / 2, at = (t: number) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    segments[level]!.push([a, at(share)], [at(1 - share), b]);
    shut[level]!.push([at(share), at(1 - share)]);
  }
  // Z piętra nie da się spaść: krawędź bez podłogi po drugiej stronie zatrzymuje, nawet zanim stanie tam ściana.
  for (const level of LEVELS) if (level > 0) for (const cell of plan.rooms[level]) if (floored(level, cell)) for (let way = 0; way < 4; way++) {
    const next = neighbour(cell, way), hole = stairs[level - 1], top = hole && next === hole.cell && way === (hole.way + 2) % 4;
    if (top || (plan.rooms[level].includes(next) && floored(level, next))) continue;
    const other = plan.joints && !plan.rooms[level].includes(next) ? beside(houses, house, level, cell, way) : null;
    if (!other?.house.built.includes(`floor${level}:${other.cell}`)) block(level, edgeOf(cell, way));
  }
  stairs.forEach((rise, i) => {
    if (!rise) return;
    const level = i as Level, upper = (i + 1) as Level;
    for (let way = 0; way < 4; way++) {
      const next = neighbour(rise.cell, way);
      if (way !== (rise.way + 2) % 4) block(level, edgeOf(rise.cell, way));
      if (way !== rise.way || !floored(upper, next) || edgeKind(plan, upper, edgeOf(rise.cell, way)) !== "open") block(upper, edgeOf(rise.cell, way));
    }
  });
  /** Schody pod nogami kogoś, kto jest na danym poziomie: te w górę albo te, którymi wszedł. */
  const stepsAt = (level: Level, cell: number): { from: Level; rise: Rise } | null => {
    for (const from of [level, level - 1]) { const rise = stairs[from]; if (rise?.cell === cell) return { from: from as Level, rise }; }
    return null;
  };

  const levelAt = (p: Position): Level => {
    const cell = cellOf(p);
    if (cell < 0) return 0;
    const level = (p.level ?? 0) as Level, steps = stepsAt(level, cell);
    if (steps) return (climb(steps.rise, p) > 0.5 ? steps.from + 1 : steps.from) as Level;
    return LEVELS.filter((one) => one <= level && one > 0 && floored(one, cell)).at(-1) ?? 0;
  };
  return {
    house,
    base,
    lowest,
    solid(x, y, z) {
      const cell = cellOf({ x, z });
      if (cell < 0) return false;
      const top = [3, 2, 1, 0].find((level) => built.has(`roof${level}:${cell}`)) ?? (floored(0, cell) ? -1 : -2);
      return y < base + (top + 1) * STOREY + (top >= 0 ? 0.9 : 0.2) && top > -2;
    },
    cellAt: cellOf,
    levelAt,
    floorAt(p) {
      const cell = cellOf(p);
      if (cell < 0) return null;
      const steps = stepsAt((p.level ?? 0) as Level, cell);
      if (steps) return base + (steps.from + climb(steps.rise, p)) * STOREY;
      const level = levelAt(p);
      return level > 0 || floored(0, cell) ? base + level * STOREY : null;
    },
    leaves: LEVELS.flatMap((level) => wallsOf(plan, level).flatMap(({ edge, kind }) => {
    if (kind !== "door" || !built.has(`door${level}:${edge}`)) return [];
    const [a, b] = edgeEnds(edge), { across } = edgeParts(edge), middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, back = DOORWAY / 2 - 0.05;
    return [{ kind: "house" as const, made: madeOf(house, `door${level}:${edge}`), level, y: base + level * STOREY, middle: fromPlan(place, middle), turn: place.turn - (across ? 0 : Math.PI / 2), ...fromPlan(place, across ? { x: middle.x - back, z: middle.z } : { x: middle.x, z: middle.z - back }) }];
  })),
    push(p, body, stranger = false) {
      // Obok domu liczy się poziom, na którym postać stoi w sąsiednim.
      const local = toPlan(place, p), gap = body + WALL, level = cellOf(p) < 0 ? p.level ?? 0 : levelAt(p);
      // Drugi przebieg domyka narożniki, w których jedna ściana wpycha w drugą.
      for (let pass = 0; pass < 2; pass++) for (const [a, b] of stranger ? [...segments[level]!, ...shut[level]!] : segments[level]!) {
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
