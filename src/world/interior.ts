import type { HazardKind } from "../game/data/hazards";
import type { NodeKind } from "../game/data/nodes";
import { siteAt, type SiteKind } from "../game/data/sites";
import { createRng } from "../game/rng";
import type { Ground } from "./field";
import type { FieldItem, ItemKind } from "./fieldItems";
import type { Point } from "./hex";

// Wnętrze jaskini albo ruin: labirynt na kwadratowej siatce i schody, które prowadzą do niego z powierzchni. Czysta matematyka, bez Three.js.

/** Bok kratki w metrach. Korytarz ma szerokość jednej kratki. */
export const TILE = 4;
/** Wysokość podłogi labiryntu we własnym układzie wnętrza. Woda w zalanym tunelu ma tam wysokość zero. */
export const FLOOR = 1;

interface Plan {
  /** Liczba skrzyżowań wzdłuż boku. */
  nodes: number;
  /** Jaka część ścian między korytarzami znika, żeby powstały pętle. */
  loops: number;
  rooms: number;
  height: number;
  hazard: HazardKind;
  hazards: number;
  /** Rzecz w najdalszym miejscu labiryntu. */
  treasure: NodeKind;
  loot: readonly NodeKind[];
  decor: ItemKind;
  /** Jedna cenna rzecz głęboko w środku, oprócz skarbu. */
  extra?: NodeKind;
}

export const plans: Record<SiteKind, Plan> = {
  cave: { nodes: 8, loops: 0.1, rooms: 3, height: 3.9, hazard: "spider", hazards: 9, treasure: "chest", loot: ["tar", "tar", "tar", "stone", "stone"], decor: "stalagmite" },
  temple: { nodes: 9, loops: 0.05, rooms: 3, height: 4.2, hazard: "dartTrap", hazards: 10, treasure: "altar", loot: ["urn", "urn", "urn", "urn"], decor: "statue" },
  fort: { nodes: 8, loops: 0.14, rooms: 5, height: 3.8, hazard: "brokenFloor", hazards: 9, treasure: "strongbox", loot: ["sailRoll", "sailRoll", "barrel", "barrel", "barrel"], decor: "cannon" },
  bunker: { nodes: 7, loops: 0.12, rooms: 5, height: 3.3, hazard: "mine", hazards: 6, treasure: "locker", loot: ["crate", "crate", "crate", "crate"], decor: "pipes", extra: "motor" },
};

/** Droga z powierzchni do labiryntu: ile kratek ma korytarz, o ile metrów schodzi i jak wysoki jest otwór drzwi. */
export const descents: Record<SiteKind, { cells: number; drop: number; mouth: number }> = {
  cave: { cells: 3, drop: 6, mouth: 3.1 },
  // Drzwi świątyni są na szczycie piramidy, więc schody najpierw pokonują całą jej wysokość.
  temple: { cells: 8, drop: 21, mouth: 3.2 },
  fort: { cells: 4, drop: 7, mouth: 3.2 },
  bunker: { cells: 4, drop: 6.5, mouth: 3.1 },
};
/** Tyle metrów za drzwiami i na dole schodów podłoga jest równa. */
const LANDING = { top: 1.5, foot: 0.5 };
/** Otwór drzwi jest węższy niż korytarz: połowa szerokości i grubość ściany z drzwiami. */
export const DOORWAY = { half: 1.3, depth: 0.4 };

/** Zalany tunel zaczyna się i kończy pochylnią tej długości w kratkach. W środku podłoga i sufit są pod wodą. */
export const RAMP = 3;
const DEEP = { floor: -3.4, ceiling: -0.6 };
/** Gdy sufit jest niżej nad wodą, nie ma jak wystawić głowy. */
const HEADROOM = 0.5;

export interface Tunnel {
  /** Początek pochylni od strony labiryntu. */
  mouth: Point;
  /** Środek suchej komory. */
  chamber: Point;
  /** Ile metrów nie da się wynurzyć. */
  length: number;
  path: readonly Cell[];
}

export interface Cell { i: number; j: number }

export interface Interior extends Ground {
  place: "site";
  /** To samo wnętrze we własnym układzie: labirynt prosto, podłoga na wysokości `FLOOR`. */
  local: Interior;
  /** Położenie układu wnętrza na mapie. */
  spot: { x: number; y: number; z: number; turn: number };
  toWorld(x: number, z: number): Point;
  /** Środek drzwi, przez które wychodzi się na powierzchnię. */
  door: Point;
  /** Kratki korytarza ze schodami. */
  stairs: readonly Cell[];
  /** Ile metrów za drzwiami jest punkt schodów. Na zewnątrz ujemne, a w labiryncie nieskończone. */
  fromDoor(p: Point): number;
  site: number;
  kind: SiteKind;
  /** Liczba kratek wzdłuż boku. */
  size: number;
  height: number;
  entry: Cell;
  isOpen(i: number, j: number): boolean;
  /** Kratki labiryntu, bez zalanego tunelu i komory za nim. */
  isMaze(i: number, j: number): boolean;
  tunnel: Tunnel | null;
  /** Kratki tunelu i komory. */
  annex: readonly Cell[];
  /** Podłoga i sufit w punkcie kratki, także na jej krawędzi. */
  bounds(cell: Cell, x: number, z: number): { floor: number; ceiling: number };
  ceilingAt(x: number, z: number): number;
  /** Czy w tym miejscu tunelu nie ma powietrza nad wodą. */
  isFlooded(p: Point): boolean;
  center(cell: Cell): Point;
  /** Długość drogi do schodów w metrach. */
  depth(p: Point): number;
  /** Długość drogi na powierzchnię w metrach. */
  wayOut(p: Point): number;
}

const around = [{ i: 0, j: -1 }, { i: 1, j: 0 }, { i: 0, j: 1 }, { i: -1, j: 0 }] as const;

export function createInterior(seed: number, site: number): Interior {
  const { kind, tunnel: flooded } = siteAt(site), plan = plans[kind], size = plan.nodes * 2 + 1, inner = seed + 50_021 + site * 7717;
  const rng = createRng(inner), pick = (count: number) => Math.floor(rng() * count);
  const open = new Set<number>(), key = (i: number, j: number) => (j + 100) * 1000 + i + 100;
  const isMaze = (i: number, j: number) => i >= 0 && j >= 0 && i < size && j < size && open.has(key(i, j));

  // Labirynt: idziemy losowo w głąb, a ze ślepego zaułka cofamy się do ostatniego rozwidlenia.
  const entry: Cell = { i: 2 * Math.floor(plan.nodes / 2) + 1, j: size - 2 };
  // Pierwszy korytarz zawsze prowadzi prosto w głąb, żeby gracz nie zaczynał twarzą do ściany.
  const hall = { i: entry.i, j: entry.j - 4 };
  for (let j = hall.j; j <= entry.j; j++) open.add(key(entry.i, j));
  for (const path = [entry, { i: entry.i, j: entry.j - 2 }, hall]; path.length > 0;) {
    const { i, j } = path.at(-1)!;
    const ways = around.filter((d) => i + d.i * 2 > 0 && j + d.j * 2 > 0 && i + d.i * 2 < size && j + d.j * 2 < size && !isMaze(i + d.i * 2, j + d.j * 2));
    const way = ways[pick(ways.length)];
    if (!way) { path.pop(); continue; }
    open.add(key(i + way.i, j + way.j)).add(key(i + way.i * 2, j + way.j * 2));
    path.push({ i: i + way.i * 2, j: j + way.j * 2 });
  }
  for (let i = 1; i < size - 1; i++) for (let j = 1; j < size - 1; j++) if ((i + j) % 2 === 1 && rng() < plan.loops) open.add(key(i, j));
  for (let n = 0; n < plan.rooms; n++) {
    const ci = 2 + pick(size - 4), cj = 2 + pick(size - 7);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) open.add(key(i, j));
  }

  const half = (size * TILE) / 2;
  const center = ({ i, j }: Cell): Point => ({ x: (i + 0.5) * TILE - half, z: (j + 0.5) * TILE - half });

  // Zalany tunel odchodzi od ściany naprzeciw wejścia: pochylnia w dół, zakręty pod wodą, pochylnia w górę i sucha komora.
  const annex = new Map<number, { cell: Cell; shape: "down" | "deep" | "up" | "dry" }>(), path: Cell[] = [];
  let tunnel: Tunnel | null = null;
  if (flooded) {
    const dice = createRng(inner + 977), column = 1 + 2 * (1 + Math.floor(dice() * (plan.nodes - 2))), row = column < size / 2 ? 1 : -1, width = 5;
    const dig = (i: number, j: number, shape: "down" | "deep" | "up") => { annex.set(key(i, j), { cell: { i, j }, shape }); path.push({ i, j }); };
    let i = column, j = 0, way = row, along = 0;
    for (; j > -RAMP; j--) dig(i, j, "down");
    for (let n = 0, up = 0; n < flooded.cells; n++) {
      dig(i, j, "deep");
      if (n === flooded.cells - 1) break;
      if (up > 0) { up--; j--; }
      else if (along < width) { along++; i += way; }
      else { along = 0; way = -way; up = 1; j--; }
    }
    j--;
    for (const end = j - RAMP; j > end; j--) dig(i, j, "up");
    const middle = { i, j: j - 1 };
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) annex.set(key(middle.i + a, middle.j + b), { cell: { i: middle.i + a, j: middle.j + b }, shape: "dry" });
    const airless = (FLOOR + plan.height - DEEP.ceiling), extra = (RAMP * TILE * (HEADROOM - DEEP.ceiling)) / airless, start = center({ i: column, j: 0 });
    tunnel = { mouth: { x: start.x, z: start.z + TILE / 2 }, chamber: center(middle), length: flooded.cells * TILE + extra * 2, path };
  }
  // Schody zaczynają się za labiryntem i kończą drzwiami. Kratka za drzwiami to już powierzchnia.
  const { cells: flights, drop, mouth } = descents[kind], long = flights * TILE, doorZ = (size - 1 + flights) * TILE - half;
  const stairs: Cell[] = Array.from({ length: flights }, (_, n) => ({ i: entry.i, j: size - 1 + n }));
  const isOpen = (i: number, j: number) => isMaze(i, j) || annex.has(key(i, j)) || (i === entry.i && j >= size - 1 && j <= size - 1 + flights);
  const bounds = ({ i, j }: Cell, _x: number, z: number) => {
    if (j >= size - 1) {
      const down = Math.min(1, Math.max(0, (doorZ - z - LANDING.top) / (long - LANDING.top - LANDING.foot))), floor = FLOOR + drop * (1 - down);
      return { floor, ceiling: floor + mouth + (plan.height - mouth) * down };
    }
    const part = annex.get(key(i, j)), top = FLOOR + plan.height;
    if (!part || part.shape === "dry") return { floor: FLOOR, ceiling: top };
    if (part.shape === "deep") return DEEP;
    // Obie pochylnie biegną wzdłuż osi z: pierwsza schodzi od krawędzi labiryntu, druga wznosi się do komory.
    const from = part.shape === "down" ? TILE - half : (path.at(-RAMP)!.j + 1) * TILE - half, gone = Math.min(1, Math.max(0, (from - z) / (RAMP * TILE))), down = part.shape === "down" ? gone : 1 - gone;
    return { floor: FLOOR + (DEEP.floor - FLOOR) * down, ceiling: top + (DEEP.ceiling - top) * down };
  };

  const steps = new Map([[key(entry.i, entry.j), 0]]), queue = [entry];
  for (const { i, j } of queue) for (const d of around) {
    const next = { i: i + d.i, j: j + d.j };
    if (next.j >= size - 1 || !isOpen(next.i, next.j) || steps.has(key(next.i, next.j))) continue;
    steps.set(key(next.i, next.j), steps.get(key(i, j))! + 1);
    queue.push(next);
  }

  const cellAt = (x: number, z: number): Cell => ({ i: Math.floor((x + half) / TILE), j: Math.floor((z + half) / TILE) });
  /** Najbliższy punkt zamkniętej kratki w pobliżu. */
  const nearestWall = (x: number, z: number) => {
    const { i, j } = cellAt(x, z);
    let best = { x, z, distance: Infinity };
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      if (isOpen(a, b)) continue;
      const left = a * TILE - half, top = b * TILE - half;
      const p = { x: Math.min(left + TILE, Math.max(left, x)), z: Math.min(top + TILE, Math.max(top, z)) }, distance = Math.hypot(p.x - x, p.z - z);
      if (distance < best.distance) best = { ...p, distance };
    }
    // Mur po obu stronach drzwi jest węższy od korytarza.
    if (z > doorZ - 2) for (const side of [-1, 1]) {
      const p = { x: door.x + side * Math.max(DOORWAY.half, (x - door.x) * side), z: Math.min(doorZ, Math.max(doorZ - DOORWAY.depth, z)) }, distance = Math.hypot(p.x - x, p.z - z);
      if (distance < best.distance) best = { ...p, distance };
    }
    return best;
  };
  const door = center(entry);
  const fromDoor = ({ x, z }: Point) => (cellAt(x, z).j >= size - 1 ? doorZ - z : Infinity);
  const depth = (p: Point) => { const { i, j } = cellAt(p.x, p.z); return (steps.get(key(i, j)) ?? 0) * TILE; };
  const interior: Interior = {
    place: "site", site, kind, size, seed: inner, height: plan.height, entry, isOpen, isMaze, center, tunnel, bounds, stairs, fromDoor, depth,
    local: undefined as unknown as Interior, spot: { x: 0, y: 0, z: 0, turn: 0 }, toWorld: (x, z) => ({ x, z }), door: { x: door.x, z: doorZ }, water: 0,
    annex: [...annex.values()].map(({ cell }) => cell),
    ceilingAt: (x, z) => (z > doorZ ? Infinity : bounds(cellAt(x, z), x, z).ceiling),
    isFlooded: ({ x, z }) => bounds(cellAt(x, z), x, z).ceiling < HEADROOM,
    start: { x: door.x, z: door.z - TILE * 0.75 },
    inset: 0.7,
    heightAt: (x, z) => bounds(cellAt(x, z), x, z).floor,
    shoreAt: () => 999,
    margin: ({ x, z }) => nearestWall(x, z).distance,
    keep(p, body) {
      for (let n = 0; n < 3; n++) {
        const wall = nearestWall(p.x, p.z);
        if (wall.distance >= body || wall.distance === 0) break;
        const push = (body - wall.distance) / wall.distance;
        p = { x: p.x + (p.x - wall.x) * push, z: p.z + (p.z - wall.z) * push };
      }
      return p;
    },
    solid: (x, y, z) => { if (z > doorZ) return false; const { i, j } = cellAt(x, z); const { floor, ceiling } = bounds({ i, j }, x, z); return !isOpen(i, j) || y > ceiling - 0.3 || y < floor; },
    wayOut: (p) => (fromDoor(p) < Infinity ? Math.max(0, fromDoor(p)) : depth(p) + long),
  };
  interior.local = interior;
  return interior;
}

/** Stawia wnętrze pod mapą tak, żeby jego drzwi wypadły w podanym miejscu, na podanej wysokości i w tę samą stronę. */
export function placeInterior(local: Interior, door: Point & { y: number; turn: number }): Interior {
  const sin = Math.sin(door.turn), cos = Math.cos(door.turn), { drop } = descents[local.kind];
  const x0 = door.x - local.door.x * cos - local.door.z * sin, z0 = door.z + local.door.x * sin - local.door.z * cos, y0 = door.y - FLOOR - drop;
  const toWorld = (x: number, z: number): Point => ({ x: x0 + x * cos + z * sin, z: z0 - x * sin + z * cos });
  const inside = (x: number, z: number): Point => ({ x: (x - x0) * cos - (z - z0) * sin, z: (x - x0) * sin + (z - z0) * cos });
  const out = ({ x, z }: Point) => toWorld(x, z), at = (p: Point) => inside(p.x, p.z);
  const over = (cell: Cell, x: number, z: number) => { const p = inside(x, z), { floor, ceiling } = local.bounds(cell, p.x, p.z); return { floor: floor + y0, ceiling: ceiling + y0 }; };
  return {
    ...local, spot: { x: x0, y: y0, z: z0, turn: door.turn }, toWorld, door: { x: door.x, z: door.z }, start: out(local.start), water: y0,
    tunnel: local.tunnel && { ...local.tunnel, mouth: out(local.tunnel.mouth), chamber: out(local.tunnel.chamber) },
    center: (cell) => out(local.center(cell)), bounds: over,
    fromDoor: (p) => local.fromDoor(at(p)), depth: (p) => local.depth(at(p)), wayOut: (p) => local.wayOut(at(p)), isFlooded: (p) => local.isFlooded(at(p)), margin: (p) => local.margin(at(p)),
    ceilingAt: (x, z) => { const p = inside(x, z); return local.ceilingAt(p.x, p.z) + y0; },
    heightAt: (x, z) => { const p = inside(x, z); return local.heightAt(p.x, p.z) + y0; },
    keep: (p, body) => out(local.keep(at(p), body)),
    solid: (x, y, z) => { const p = inside(x, z); return local.solid(p.x, y - y0, p.z); },
  };
}

/** Wyjście, łupy, pułapki i ozdoby. Najcenniejsza rzecz leży najdalej od wejścia. */
export function furnish(interior: Interior): FieldItem[] {
  const { spot, toWorld } = interior;
  return arrange(interior.local).map((item) => ({ ...item, ...toWorld(item.x, item.z), y: item.y + spot.y, turn: item.turn + spot.turn }));
}
function arrange(interior: Interior): FieldItem[] {
  const { size, isMaze: isOpen, center, depth, kind, tunnel, site } = interior, plan = plans[kind];
  const rng = createRng(interior.seed * 31 + 7), items: FieldItem[] = [];
  const add = (itemKind: ItemKind, p: Point, radius = 0, turn = rng() * Math.PI * 2, scale = 1) => {
    items.push({ id: items.length, kind: itemKind, x: p.x, z: p.z, y: FLOOR, scale, turn, tint: rng(), radius });
  };
  const cells: (Cell & { depth: number; exits: number })[] = [];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    if (isOpen(i, j)) cells.push({ i, j, depth: depth(center({ i, j })), exits: around.filter((d) => isOpen(i + d.i, j + d.j)).length });
  }
  for (let n = cells.length - 1; n > 0; n--) {
    const m = Math.floor(rng() * (n + 1));
    [cells[n], cells[m]] = [cells[m]!, cells[n]!];
  }
  const used = new Set<Cell>();
  const apart = (cell: Cell, distance: number, from: Iterable<Cell> = used) => [...from].every((o) => Math.abs(o.i - cell.i) + Math.abs(o.j - cell.j) >= distance);

  // Numer zostaje po dawnych drzwiach, żeby reszta rzeczy pasowała do zapisów gry.
  add("exit", interior.door, 0, Math.PI);

  // Łupy leżą głównie w ślepych zaułkach, każdy w innej części labiryntu.
  const deepest = cells.reduce((best, cell) => (cell.depth > best.depth ? cell : best));
  used.add(deepest);
  add(plan.treasure, center(deepest), 0.7);
  const quiet = [...cells].sort((a, b) => Number(b.exits === 1) - Number(a.exits === 1));
  for (const loot of plan.loot) {
    const cell = [5, 3, 1].flatMap((gap) => quiet.find((o) => o.depth >= 5 * TILE && apart(o, gap)) ?? [])[0];
    if (!cell) continue;
    used.add(cell);
    add(loot, center(cell), loot === "tar" || loot === "stone" || loot === "sailRoll" ? 0 : 0.5);
  }

  /** Punkt bliżej jednej ze ścian. Druga połowa korytarza zostaje wolna. */
  const aside = (cell: Cell, distance: number): Point => {
    const walls = around.filter((d) => !isOpen(cell.i + d.i, cell.j + d.j)), way = (walls.length > 0 ? walls : around)[Math.floor(rng() * (walls.length || 4))]!, p = center(cell);
    return { x: p.x + way.i * distance, z: p.z + way.j * distance };
  };
  const trapped: Cell[] = [];
  for (const cell of cells) {
    if (trapped.length >= plan.hazards) break;
    if (cell.depth < 4 * TILE || used.has(cell) || !apart(cell, 3, trapped)) continue;
    trapped.push(cell);
    used.add(cell);
    add(plan.hazard, aside(cell, 1.15));
  }
  for (const cell of cells) {
    if (used.has(cell) || cell.depth < 2 * TILE || cell.exits === 4 || rng() > 0.3) continue;
    add(rng() < 0.3 ? "bones" : plan.decor, aside(cell, 1.5), 0.4);
    used.add(cell);
  }
  // Na końcu, żeby wcześniejsze rzeczy zachowały swoje numery z zapisów gry.
  if (plan.extra) add(plan.extra, center([...quiet].sort((a, b) => b.depth - a.depth).find((cell) => !used.has(cell) && cell.exits < 3) ?? deepest), 0.6);
  // Łupy w komorze za tunelem leżą wzdłuż ścian.
  if (tunnel) siteAt(site).tunnel!.loot.forEach((loot, n) => {
    const angle = (-0.75 + (n / Math.max(1, siteAt(site).tunnel!.loot.length - 1)) * 1.5) * (Math.PI / 1.5);
    add(loot, { x: tunnel.chamber.x + Math.sin(angle) * 3.9, z: tunnel.chamber.z - Math.cos(angle) * 3.9 }, loot === "tar" ? 0 : 0.5, -angle);
  });
  return items;
}
