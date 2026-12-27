import { cellCenter, cellUnder, edgeKind, edgeOf, edgeParts, fromPlan, GRID, holeAt, isJoint, jointOf, LEVELS, madeOf, neighbour, onward, ROOM, tidy, toPlan, ways, wallsOf, type Level } from "./plan";
import type { House, HousePlan, Place, Position } from "./state";

// Łączenie domów: domy ustawione na wspólnej siatce stykają się ścianami. Wspólna ściana jest jedna i należy do tego domu, który ją zbudował, a w planie drugiego jest tam przejście.

type Spot = Omit<Place, "zone">;
type Standing = Pick<House, "place" | "plan">;
/** Tyle może się różnić ustawienie, żeby dalej liczyło się jako równe. */
const CLOSE = 0.05;
const QUARTER = Math.PI / 2;

/** Czy oba domy leżą na tej samej siatce pól. */
export function aligned(a: Spot, b: Spot): boolean {
  const turned = (a.turn - b.turn) / QUARTER, off = toPlan(a, b);
  return Math.hypot(off.x, off.z) < GRID * ROOM * 1.5 && Math.abs(turned - Math.round(turned)) < 0.01 && [off.x, off.z].every((v) => Math.abs(v / ROOM - Math.round(v / ROOM)) < CLOSE);
}
/** Czy domy zachodzą na siebie. */
export const overlaps = (a: Standing, b: Standing) => a.plan.rooms[0].some((cell) => b.plan.rooms[0].includes(cellUnder(b.place, fromPlan(a.place, cellCenter(cell)))));

export interface Beside<T extends Standing> { house: T; cell: number; way: number; edge: string }
/** Pokój sąsiedniego domu za daną ścianą. Null, gdy jest tam dwór. */
export function beside<T extends Standing>(houses: readonly T[], from: Standing, level: Level, cell: number, way: number): Beside<T> | null {
  const o = cellCenter(cell), step = ways[way]!, here = fromPlan(from.place, o), there = fromPlan(from.place, { x: o.x + step[0] * ROOM, z: o.z + step[1] * ROOM });
  for (const house of houses) {
    if (house === from || !aligned(from.place, house.place)) continue;
    const next = cellUnder(house.place, there);
    if (!house.plan.rooms[level].includes(next)) continue;
    const p = toPlan(house.place, here), q = cellCenter(next), back = ways.findIndex(([dx, dz]) => Math.hypot(q.x + dx * ROOM - p.x, q.z + dz * ROOM - p.z) < 0.5);
    if (back >= 0) return { house, cell: next, way: back, edge: edgeOf(next, back) };
  }
  return null;
}
export interface Touch<T extends Standing> { level: Level; cell: number; edge: string; other: Beside<T> }
/** Wszystkie ściany, którymi dom styka się z innymi. */
export function touches<T extends Standing>(houses: readonly T[], from: Standing): Touch<T>[] {
  if (!houses.some((one) => one !== from && aligned(from.place, one.place))) return [];
  return LEVELS.flatMap((level) => from.plan.rooms[level].flatMap((cell) => [0, 1, 2, 3].flatMap((way) => {
    const other = from.plan.rooms[level].includes(neighbour(cell, way)) ? null : beside(houses, from, level, cell, way);
    return other ? [{ level, cell, edge: edgeOf(cell, way), other }] : [];
  })));
}

/** Miejsce nowego domu przed graczem, który patrzy w stronę `way`: drzwiami do niego, a obok stojącego domu dosunięte do jego ściany. */
export function plotOf(plan: HousePlan): (houses: readonly House[], from: Position, way: Position, quarter: number) => Spot {
  const cells = plan.rooms[0].map(cellCenter), middle = { x: cells.reduce((sum, o) => sum + o.x, 0) / cells.length, z: cells.reduce((sum, o) => sum + o.z, 0) / cells.length };
  const reach = Math.max(...cells.map((o) => Math.hypot(o.x - middle.x, o.z - middle.z))) + 5.5;
  const door = wallsOf(plan, 0).find(({ edge, kind }) => kind === "door" && plan.rooms[0].includes(edgeParts(edge).before) !== plan.rooms[0].includes(edgeParts(edge).after));
  const across = !door || edgeParts(door.edge).across, inner = door && plan.rooms[0].includes(edgeParts(door.edge).before) ? 1 : -1, front = !door ? 0 : across ? Math.atan2(0, inner) : Math.atan2(inner, 0);
  return (houses, from, way, quarter) => {
    const turn = Math.atan2(-way.x, -way.z) - front + (quarter * Math.PI) / 2, off = fromPlan({ x: 0, z: 0, turn }, middle), free = { x: from.x + way.x * reach - off.x, z: from.z + way.z * reach - off.z, turn };
    return snap(houses, plan, free) ?? free;
  };
}

/** Przysuwa nowy dom do stojącego obok, gdy brakuje mu do niego niewiele. Null, gdy nie ma do czego. */
export function snap(houses: readonly House[], plan: HousePlan, place: Spot): Spot | null {
  let best: Spot | null = null, least = ROOM * 0.8;
  for (const { place: at, plan: other } of houses) {
    const o = toPlan(at, place);
    if (Math.hypot(o.x, o.z) > GRID * ROOM * 1.5) continue;
    const turn = at.turn + Math.round((place.turn - at.turn) / QUARTER) * QUARTER;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const spot = { ...fromPlan(at, { x: (Math.round(o.x / ROOM) + i) * ROOM, z: (Math.round(o.z / ROOM) + j) * ROOM }), turn }, away = Math.hypot(spot.x - place.x, spot.z - place.z);
      if (away >= least) continue;
      const mine = { place: { ...spot, zone: 0 }, plan }, their = { place: at, plan: other };
      if (overlaps(mine, their) || !plan.rooms[0].some((cell) => [0, 1, 2, 3].some((way) => beside([their], mine, 0, cell, way)))) continue;
      best = spot;
      least = away;
    }
  }
  return best;
}

/** Zapisuje w planach, które ściany są wspólne. Gdy sąsiad zniknął, w pustym przejściu znów ma stanąć ściana. */
export function refreshJoints(houses: House[]): void {
  for (const house of houses) {
    const now = [...new Set(touches(houses, house).map(({ level, edge }) => jointOf(level, edge)))].sort(), before = house.plan.joints ?? [];
    if (JSON.stringify(now) === JSON.stringify(before)) continue;
    const { joints: _, ...plan } = house.plan, lost = before.filter((one) => !now.includes(one));
    const edges = plan.edges.map((kinds, level) => Object.fromEntries(Object.entries(kinds).filter(([edge, kind]) => !(kind === "open" && lost.includes(`${level}:${edge}`))))) as HousePlan["edges"];
    house.plan = tidy({ ...plan, edges, ...(now.length && { joints: now }) });
  }
}
/** Łączy postawiony albo przebudowany dom z sąsiadami: tam, gdzie sąsiad ma ścianę, druga nie jest potrzebna, a w jednej ze wspólnych ścian są drzwi. */
export function join(houses: House[], index: number): void {
  const house = houses[index]!, old = new Set(house.plan.joints ?? []);
  refreshJoints(houses);
  const all = touches(houses, house), edges = house.plan.edges.map((kinds) => ({ ...kinds })) as HousePlan["edges"], theirs = ({ level, other }: Touch<House>) => edgeKind(other.house.plan, level, other.edge);
  for (const touch of all) if (!old.has(jointOf(touch.level, touch.edge)) && !edges[touch.level][touch.edge] && theirs(touch) !== "open") edges[touch.level][touch.edge] = "open";
  house.plan = tidy({ ...house.plan, edges });
  const passable = (kind: string | null) => kind === "open" || kind === "door";
  for (const next of new Set(all.map(({ other }) => other.house))) {
    const shared = all.filter((one) => one.level === 0 && one.other.house === next);
    if (shared.length === 0 || shared.every((one) => old.has(jointOf(0, one.edge))) || shared.some((one) => passable(theirs(one)) && passable(edgeKind(house.plan, 0, one.edge)))) continue;
    const middle = shared[Math.floor(shared.length / 2)]!;
    house.plan = tidy({ ...house.plan, edges: house.plan.edges.map((kinds, level) => (level === 0 ? { ...kinds, [middle.edge]: "door" as const } : kinds)) as HousePlan["edges"] });
  }
}

/** Jak dobrze dom osłania miejsce: `closed` to pokój z dachem, do którego zwierzę nie wejdzie, `frail` to taki sam ze ścianą z liści, a `roofed` to sam dach nad głową. */
export type Cover = "closed" | "frail" | "roofed";
interface Room { house: House; level: Level; cell: number }
export function coverAt(from: House, level: Level, cell: number, houses: readonly House[] = [from]): Cover | null {
  const sets = new Map<House, Set<string>>(), has = (house: House, id: string) => { let set = sets.get(house); if (!set) sets.set(house, (set = new Set(house.built))); return set.has(id); };
  const roofed = ({ house, level, cell }: Room) => LEVELS.some((one) => (one >= level && has(house, `roof${one}:${cell}`)) || (one > level && has(house, `floor${one}:${cell}`)));
  const start = { house: from, level, cell };
  if (!from.plan.rooms[level].includes(cell) || !roofed(start)) return null;
  /** Gotowa ściana albo drzwi na krawędzi. */
  const barrier = (house: House, level: Level, edge: string) => { const kind = edgeKind(house.plan, level, edge); return kind !== null && kind !== "open" && has(house, `${kind}${level}:${edge}`); };
  const next = ({ house, level, cell }: Room, way: number) => (house.plan.joints && isJoint(house.plan, level, edgeOf(cell, way)) ? beside(houses, house, level, cell, way) : null);
  const rooms: Room[] = [start], add = (room: Room) => { if (!rooms.some((one) => one.house === room.house && one.level === room.level && one.cell === room.cell)) rooms.push(room); };
  for (const room of rooms) {
    const { house, level } = room;
    for (const spot of onward(house.plan, room, (level, edge) => !barrier(house, level, edge))) add({ house, ...spot });
    for (let way = 0; way < 4; way++) {
      const other = next(room, way);
      if (other && !barrier(house, level, edgeOf(room.cell, way)) && !barrier(other.house, level, other.edge)) add({ house: other.house, level, cell: other.cell });
    }
  }
  /** Ściany parteru, za którymi jest dwór. Na piętro i tak nic nie wskoczy. */
  const outside = (room: Room) => (room.level > 0 ? [] : [0, 1, 2, 3].filter((way) => !room.house.plan.rooms[0].includes(neighbour(room.cell, way)) && !next(room, way)).map((way) => edgeOf(room.cell, way)));
  if (!rooms.every((room) => roofed(room) && outside(room).every((edge) => barrier(room.house, 0, edge)))) return "roofed";
  return rooms.some((room) => outside(room).some((edge) => madeOf(room.house, `${edgeKind(room.house.plan, 0, edge)}0:${edge}`) === "palm")) ? "frail" : "closed";
}

/** Gotowa ściana, okno albo drzwi, przy których stoi gracz. */
export function wallBeside(house: House, p: Position): { level: Level; edge: string; kind: "wall" | "door" | "window" } | null {
  const level = (p.level ?? 0) as Level, local = toPlan(house.place, p);
  let found: ReturnType<typeof wallBeside> = null, least = 1.7;
  for (const { edge, kind } of wallsOf(house.plan, level)) {
    if ((kind !== "wall" && kind !== "door" && kind !== "window") || !house.built.includes(`${kind}${level}:${edge}`)) continue;
    const { across, c, r } = edgeParts(edge), x = (c - GRID / 2) * ROOM, z = (r - GRID / 2) * ROOM, over = (v: number, from: number) => Math.max(0, from - v, v - from - ROOM);
    const away = across ? Math.hypot(over(local.x, x), local.z - z) : Math.hypot(local.x - x, over(local.z, z));
    if (away < least) { least = away; found = { level, edge, kind }; }
  }
  return found;
}

/** Drabina w zasięgu ręki i poziom, na który prowadzi. Szczebli i podłogi nad nimi musi już nie brakować. */
export function ladderAt(house: House, p: Position): { level: Level; up: boolean; away: number } | null {
  const level = (p.level ?? 0) as Level, local = toPlan(house.place, p);
  const options = [level, level - 1].flatMap((from) => {
    const rise = from >= 0 ? house.plan.stairs[from as Level] : null, top = (from + 1) as Level;
    if (!rise?.ladder || !house.built.includes(`ladder${rise.way}:${rise.cell}${from ? `@${from}` : ""}`) || !house.built.includes(`floor${top}:${rise.cell}`) || holeAt(house.plan, top)?.cell === rise.cell) return [];
    const o = cellCenter(rise.cell), [dx, dz] = ways[rise.way]!, away = Math.hypot(o.x + dx * 0.95 - local.x, o.z + dz * 0.95 - local.z);
    return away < 1.15 && cellUnder(house.place, p) === rise.cell ? [{ level: (from === level ? top : from) as Level, up: from === level, away }] : [];
  });
  return options.sort((a, b) => a.away - b.away)[0] ?? null;
}
