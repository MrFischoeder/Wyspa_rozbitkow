import { HEART, pages } from "../game/data/story";
import type { HazardKind } from "../game/data/hazards";
import type { NodeKind } from "../game/data/nodes";
import type { LockId } from "../game/data/locks";
import { siteAt, type SiteKind } from "../game/data/sites";
import { rocksIn } from "./caveRocks";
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

/** Dolny poziom bunkra: ile skrzyżowań ma wszerz, o ile metrów jest niżej i co w nim jest. */
const LOWER = { nodes: 6, drop: 8, loops: 0.12, rooms: 3, hazards: 5 };
const lowerLoot: readonly NodeKind[] = ["cableDrum", "crate", "crate", "fuelCan", "fuelCan", "batteryBox", "toolbox", "airRack"];

/** Zalany tunel zaczyna się i kończy pochylnią tej długości w kratkach. W środku podłoga i sufit są pod wodą. */
export const RAMP = 3;
const DEEP = { floor: -3.4, ceiling: -0.6 };
/** Gdy sufit jest niżej nad wodą, nie ma jak wystawić głowy. */
const HEADROOM = 0.5;

/** Niższe poziomy jaskini: o tyle metrów schodzi pochylnia z tylu kratek, a w labiryncie za syfonem jest tyle pułapek i pętli. */
const DESCENT = { cells: 3, drop: 4.5, hazards: 5, loops: 0.12 };

export interface Tunnel {
  /** Początek pochylni od strony labiryntu. */
  mouth: Point;
  /** Środek suchej komory. */
  chamber: Point;
  /** Ile metrów nie da się wynurzyć. */
  length: number;
  path: readonly Cell[];
  /** Wysokość wody we własnym układzie wnętrza. */
  water: number;
}
/** Niższy poziom jaskini za syfonem. `drop` to różnica wysokości podłogi względem górnego labiryntu. */
export interface Level { drop: number; siphon: Tunnel; slope: readonly Cell[]; cells: readonly Cell[]; entry: Cell }

export interface Cell { i: number; j: number }

/** Krata w korytarzu lochów, na granicy dwóch kratek. */
export interface Gate extends Point {
  /** Którego klucza potrzebuje. Null to krata, której nie da się otworzyć. */
  lock: LockId | null;
  /** Kąt, pod którym krata przecina korytarz: jej szerokość biegnie wzdłuż osi x obróconej o ten kąt. */
  turn: number;
}
/** Połowa szerokości kraty i koła, które zatrzymują postać. */
const BARS = [-1.6, -0.8, 0, 0.8, 1.6];
export const barsOf = ({ x, z, turn }: Gate) => BARS.map((along) => ({ x: x + Math.cos(turn) * along, z: z - Math.sin(turn) * along, radius: 0.45, bars: true }));

/** Pionowy szyb między poziomami. Wchodzi się do niego z boku: na górze od labiryntu, a na dole od dolnego poziomu. */
export interface Shaft { cell: Cell; middle: Point; upper: Point; lower: Point }
export interface Basement {
  cells: readonly Cell[];
  lift: Shaft;
  /** Drabina z włazem, który da się odryglować tylko od dołu. */
  hatch: Shaft;
  generator: Point;
  /** O ile metrów niżej jest podłoga. */
  drop: number;
}

export interface Interior extends Ground {
  water: number;
  waterAt(x: number, z: number): number;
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
  /** Wszystkie zalane przejścia: tunel do komory albo syfony niższych poziomów. */
  siphons: readonly Tunnel[];
  /** Niższe poziomy jaskini, od najpłytszego. */
  levels: readonly Level[];
  /** Na którym poziomie jaskini jest punkt: 0 to górny labirynt razem ze schodami. */
  levelAt(p: Point): number;
  basement: Basement | null;
  /** Kraty i bramy w lochach fortu. */
  gates: readonly Gate[];
  /** Za którą bramą jest punkt. Null oznacza część otwartą od początku. */
  vaultAt(p: Point): LockId | null;
  /** Czy to dolny poziom bunkra. */
  isLow(p: Point): boolean;
  /** Kratki tunelu i komory oraz wnęka z generatorem. */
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

/** O ile metrów sklepienie jaskini schodzi ku ścianom. Dzięki temu nie ma tam prostych kątów. W niskich przejściach i pod wodą zanika. */
const VAULT = { drop: 1.15, wide: 2.4, bow: 1.6 };
export function vaultDrop(local: Interior, x: number, z: number, room: number): number {
  if (local.kind !== "cave") return 0;
  return VAULT.drop * Math.min(1, Math.max(0, (room - 3) / 0.9)) * Math.max(0, 1 - local.margin({ x, z }) / VAULT.wide) ** VAULT.bow;
}

const around = [{ i: 0, j: -1 }, { i: 1, j: 0 }, { i: 0, j: 1 }, { i: -1, j: 0 }] as const;

export function createInterior(seed: number, site: number): Interior {
  const { kind, tunnel: flooded, deeper = [] } = siteAt(site), plan = plans[kind], size = plan.nodes * 2 + 1, inner = seed + 50_021 + site * 7717;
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
  const annex = new Map<number, { cell: Cell; shape: "down" | "deep" | "up" | "dry" | "slope"; /** Wysokość wody na tym poziomie. */ base?: number; /** Gdzie zaczyna się pochylnia. */ from?: number; level?: number }>(), path: Cell[] = [];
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
    tunnel = { mouth: { x: start.x, z: start.z + TILE / 2 }, chamber: center(middle), length: flooded.cells * TILE + extra * 2, path, water: 0 };
  }
  // Niższe poziomy: sucha pochylnia, syfon i kolejny labirynt, każdy dalej od wejścia i głębiej od poprzedniego.
  const levels: Level[] = [];
  for (const [n, { cells: long, nodes }] of deeper.entries()) {
    const dice = createRng(inner + 1171 * (n + 1)), some = (count: number) => Math.floor(dice() * count), above = levels.at(-1), base = -DESCENT.drop * (n + 1), before = above?.cells ?? [], side = nodes * 2 + 1;
    const across = above ? [Math.min(...before.map(({ i }) => i)), Math.max(...before.map(({ i }) => i))] : [1, size - 2], columns = (across[1]! - across[0]!) / 2 + 1, column = across[0]! + 2 * (1 + some(columns - 2));
    const slope: Cell[] = [], route: Cell[] = [], cells: Cell[] = [], edge = (j: number) => (j + 1) * TILE - half;
    let i = column, j = above ? Math.min(...before.map((cell) => cell.j)) - 1 : 0, way = column < (across[0]! + across[1]!) / 2 ? 1 : -1, along = 0;
    const dig = (shape: "slope" | "down" | "deep" | "up", from: number) => { annex.set(key(i, j), { cell: { i, j }, shape, base, from, level: n + 1 }); (shape === "slope" ? slope : route).push({ i, j }); };
    for (const from = edge(j), end = j - DESCENT.cells; j > end; j--) dig("slope", from);
    for (const from = edge(j), end = j - RAMP; j > end; j--) dig("down", from);
    j++;
    for (let step = 0, up = 1; step < long; step++) {
      if (up > 0) { up--; j--; } else if (along < 5) { along++; i += way; } else { along = 0; way = -way; up = 1; j--; }
      dig("deep", 0);
    }
    j--;
    const end = i;
    for (const from = edge(j), stop = j - RAMP; j > stop; j--) dig("up", from);
    // Labirynt: wejście jest w dolnym rzędzie, a układ powstaje tak samo jak na górze.
    const left = end - 1 - 2 * some(nodes), low = j - side + 1, floor = new Set<number>(), entryCell: Cell = { i: end, j: j - 1 };
    const open = (a: number, b: number) => { if (floor.has(key(a, b))) return; floor.add(key(a, b)); cells.push({ i: a, j: b }); annex.set(key(a, b), { cell: { i: a, j: b }, shape: "dry", base, level: n + 1 }); };
    open(end, j);
    for (const line: Cell[] = [entryCell]; line.length > 0;) {
      const at = line.at(-1)!;
      open(at.i, at.j);
      const ways = around.filter((d) => at.i + d.i * 2 > left && at.i + d.i * 2 < left + side && at.j + d.j * 2 > low && at.j + d.j * 2 < j && !floor.has(key(at.i + d.i * 2, at.j + d.j * 2))), next = ways[some(ways.length)];
      if (!next) { line.pop(); continue; }
      open(at.i + next.i, at.j + next.j);
      line.push({ i: at.i + next.i * 2, j: at.j + next.j * 2 });
    }
    for (let a = left + 1; a < left + side - 1; a++) for (let b = low + 1; b < j; b++) if (Math.abs(a - left + b - low) % 2 === 1 && dice() < DESCENT.loops) open(a, b);
    // Jedna sala, żeby było gdzie odetchnąć i walczyć.
    { const a0 = left + 2 + some(side - 4), b0 = low + 2 + some(side - 5); for (let a = a0 - 1; a <= a0 + 1; a++) for (let b = b0 - 1; b <= b0 + 1; b++) open(a, b); }
    cells.shift();
    const start = center(route[0]!), arrive = center(entryCell), airless = FLOOR + plan.height - DEEP.ceiling, extra = (RAMP * TILE * (HEADROOM - DEEP.ceiling)) / airless;
    levels.push({ drop: DESCENT.drop * (n + 1), slope, cells, entry: entryCell, siphon: { mouth: { x: start.x, z: start.z + TILE / 2 }, chamber: arrive, length: long * TILE + extra * 2, path: route, water: base } });
  }
  // Dolny poziom bunkra leży obok labiryntu, po stronie małych numerów kratek, a oba łączą szyby w ścianie między nimi.
  const low = new Set<number>(), lowCells: Cell[] = [], shafts = new Set<number>();
  let basement: Basement | null = null;
  if (kind === "bunker") {
    const dice = createRng(inner + 3331), some = (count: number) => Math.floor(dice() * count), left = -2 * LOWER.nodes - 2;
    const dig = (i: number, j: number) => { if (!low.has(key(i, j))) { low.add(key(i, j)); lowCells.push({ i, j }); } };
    const lift = 3 + 2 * some(plan.nodes - 2), power = lift + (dice() < 0.5 ? 2 : -2), rows = Array.from({ length: plan.nodes }, (_, n) => n * 2 + 1).filter((j) => j !== power && Math.abs(j - lift) >= 4), ladder = rows[some(rows.length)]!;
    for (const path: Cell[] = [{ i: -3, j: lift }]; path.length > 0;) {
      const { i, j } = path.at(-1)!;
      dig(i, j);
      const ways = around.filter((d) => i + d.i * 2 > left && i + d.i * 2 < -2 && j + d.j * 2 > 0 && j + d.j * 2 < size && !low.has(key(i + d.i * 2, j + d.j * 2))), way = ways[some(ways.length)];
      if (!way) { path.pop(); continue; }
      dig(i + way.i, j + way.j);
      path.push({ i: i + way.i * 2, j: j + way.j * 2 });
    }
    for (let i = left + 1; i < -3; i++) for (let j = 1; j < size - 1; j++) if ((-i + j) % 2 === 1 && dice() < LOWER.loops) dig(i, j);
    for (let n = 0; n < LOWER.rooms; n++) { const ci = left + 2 + some(-left - 6), cj = 2 + some(size - 4); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) dig(ci + a, cj + b); }
    for (const j of [lift, ladder]) for (const i of [-1, -2]) dig(i, j);
    annex.set(key(0, power), { cell: { i: 0, j: power }, shape: "dry" });
    const shaft = (j: number): Shaft => { const middle = center({ i: 0, j }); shafts.add(key(0, j)); return { cell: { i: 0, j }, middle, upper: { x: middle.x + TILE / 2 + 0.3, z: middle.z }, lower: { x: middle.x - TILE / 2 - 0.3, z: middle.z } }; };
    const niche = center({ i: 0, j: power });
    basement = { cells: lowCells, lift: shaft(lift), hatch: shaft(ladder), generator: { x: niche.x - 0.7, z: niche.z }, drop: LOWER.drop };
  }
  // Schody zaczynają się za labiryntem i kończą drzwiami. Kratka za drzwiami to już powierzchnia.
  const { cells: flights, drop, mouth } = descents[kind], long = flights * TILE, doorZ = (size - 1 + flights) * TILE - half;
  const stairs: Cell[] = Array.from({ length: flights }, (_, n) => ({ i: entry.i, j: size - 1 + n }));
  const isOpen = (i: number, j: number) => isMaze(i, j) || annex.has(key(i, j)) || low.has(key(i, j)) || (i === entry.i && j >= size - 1 && j <= size - 1 + flights);
  const bounds = ({ i, j }: Cell, _x: number, z: number) => {
    if (j >= size - 1) {
      const down = Math.min(1, Math.max(0, (doorZ - z - LANDING.top) / (long - LANDING.top - LANDING.foot))), floor = FLOOR + drop * (1 - down);
      return { floor, ceiling: floor + mouth + (plan.height - mouth) * down };
    }
    const part = annex.get(key(i, j)), top = FLOOR + plan.height;
    if (basement && shafts.has(key(i, j))) return { floor: FLOOR - LOWER.drop, ceiling: top };
    if (basement && i < 0 && j > 0) return { floor: FLOOR - LOWER.drop, ceiling: top - LOWER.drop };
    if (part?.base !== undefined) {
      const { shape, base, from = 0 } = part, ramp = (long: number) => Math.min(1, Math.max(0, (from - z) / (long * TILE)));
      if (shape === "slope") { const lift = base + DESCENT.drop * (1 - ramp(DESCENT.cells)); return { floor: FLOOR + lift, ceiling: top + lift }; }
      const down = shape === "dry" ? 0 : shape === "deep" ? 1 : shape === "down" ? ramp(RAMP) : 1 - ramp(RAMP);
      return { floor: base + FLOOR + (DEEP.floor - FLOOR) * down, ceiling: base + top + (DEEP.ceiling - top) * down };
    }
    if (!part || part.shape === "dry") return { floor: FLOOR, ceiling: top };
    if (part.shape === "deep") return DEEP;
    // Obie pochylnie biegną wzdłuż osi z: pierwsza schodzi od krawędzi labiryntu, druga wznosi się do komory.
    const from = part.shape === "down" ? TILE - half : (path.at(-RAMP)!.j + 1) * TILE - half, gone = Math.min(1, Math.max(0, (from - z) / (RAMP * TILE))), down = part.shape === "down" ? gone : 1 - gone;
    return { floor: FLOOR + (DEEP.floor - FLOOR) * down, ceiling: top + (DEEP.ceiling - top) * down };
  };

  const steps = new Map([[key(entry.i, entry.j), 0]]), queue = [entry];
  const explore = () => { for (const { i, j } of queue) for (const d of around) {
    const next = { i: i + d.i, j: j + d.j };
    if (next.j >= size - 1 || !isOpen(next.i, next.j) || steps.has(key(next.i, next.j))) continue;
    steps.set(key(next.i, next.j), steps.get(key(i, j))! + 1);
    queue.push(next);
  } };
  explore();
  // Na dół prowadzą oba szyby.
  if (basement) {
    for (const { cell } of [basement.lift, basement.hatch].sort((a, b) => steps.get(key(1, a.cell.j))! - steps.get(key(1, b.cell.j))!)) {
      if (steps.has(key(-1, cell.j))) continue;
      steps.set(key(-1, cell.j), steps.get(key(1, cell.j))! + 4);
      queue.splice(0, queue.length, { i: -1, j: cell.j });
      explore();
    }
  }

  // Lochy fortu: dwie części labiryntu odcięte kratami. W dalszej leży skarb, a w bliższej klucz do dalszej.
  const vaults = new Map<number, LockId>(), gates: Gate[] = [];
  if (kind === "fort") {
    const maze: Cell[] = [];
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (isMaze(i, j)) maze.push({ i, j });
    const near = ({ i, j }: Cell) => around.map((d) => ({ i: i + d.i, j: j + d.j })).filter((o) => isMaze(o.i, o.j)), id = ({ i, j }: Cell) => key(i, j), far = (cell: Cell) => steps.get(id(cell))!;
    /** Kratki, do których da się dojść od podanej bez wchodzenia do zamkniętych, najwyżej na tyle kroków. */
    const spread = (from: Cell, shut: (cell: Cell) => boolean, most = Infinity) => {
      const found = new Map([[id(from), 0]]), line = [from];
      for (const at of line) if (found.get(id(at))! < most) for (const next of near(at)) if (!found.has(id(next)) && !shut(next)) { found.set(id(next), found.get(id(at))! + 1); line.push(next); }
      return found;
    };
    const { i: ti, j: tj } = shuffled(inner, size, isMaze, (cell) => far(cell) * TILE).deepest, treasury = { i: ti, j: tj };
    for (const lock of [1, 0] as const) {
      const free = maze.filter((cell) => !vaults.has(id(cell)));
      // Skarb jest w najdalszej kratce, a bliższa część zaczyna się w najdalszym wolnym zaułku.
      const seed = lock === 1 ? treasury : free.reduce((best, cell) => (far(cell) > far(best) ? cell : best));
      let best: { cells: Set<number>; edges: number } | null = null;
      for (let radius = 2; radius < 14; radius++) {
        const ball = spread(seed, (cell) => vaults.has(id(cell)), radius);
        // Wejście i jego okolica zostają otwarte.
        if (free.some((cell) => ball.has(id(cell)) && far(cell) < 7)) break;
        const open = spread(entry, (cell) => vaults.has(id(cell)) || ball.has(id(cell))), cells = new Set(free.map(id).filter((o) => !open.has(o)));
        const edges = free.filter((cell) => cells.has(id(cell))).reduce((sum, cell) => sum + near(cell).filter((o) => open.has(id(o))).length, 0);
        if (cells.size > maze.length * 0.32) break;
        if (cells.size >= 6 && (!best || edges < best.edges || (edges === best.edges && cells.size > best.cells.size))) best = { cells, edges };
      }
      if (best) for (const cell of best.cells) vaults.set(cell, lock);
    }
    // Krata stoi na każdej granicy, a na jednej z nich jest brama z zamkiem.
    const borders = maze.flatMap((cell) => near(cell).filter((o) => o.i > cell.i || o.j > cell.j).filter((o) => vaults.get(id(o)) !== vaults.get(id(cell))).map((other) => ({ cell, other })));
    const locked = ([1, 0] as const).map((lock) => borders.filter(({ cell, other }) => [cell, other].some((o) => vaults.get(id(o)) === lock)).sort((a, b) => Number(vaults.has(id(a.cell)) && vaults.has(id(a.other))) - Number(vaults.has(id(b.cell)) && vaults.has(id(b.other))) || Math.min(far(a.cell), far(a.other)) - Math.min(far(b.cell), far(b.other)))[0]);
    for (const border of borders) {
      const a = center(border.cell), b = center(border.other), lock = border === locked[0] ? 1 : border === locked[1] ? 0 : null;
      gates.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, turn: border.other.i > border.cell.i ? Math.PI / 2 : 0, lock });
    }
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
  const door = center(entry), isLow = ({ x, z }: Point) => { const { i, j } = cellAt(x, z); return low.has(key(i, j)); };
  const fromDoor = ({ x, z }: Point) => (cellAt(x, z).j >= size - 1 ? doorZ - z : Infinity);
  const depth = (p: Point) => { const { i, j } = cellAt(p.x, p.z); return (steps.get(key(i, j)) ?? 0) * TILE; };
  const partAt = (x: number, z: number) => { const { i, j } = cellAt(x, z); return annex.get(key(i, j)); };
  const interior: Interior = {
    place: "site", levels, siphons: [...(tunnel ? [tunnel] : []), ...levels.map(({ siphon }) => siphon)], levelAt: ({ x, z }) => partAt(x, z)?.level ?? 0, site, kind, size, seed: inner, height: plan.height, entry, isOpen, isMaze, center, tunnel, bounds, stairs, fromDoor, depth, basement, isLow, gates, vaultAt: ({ x, z }) => { const { i, j } = cellAt(x, z); return vaults.get(key(i, j)) ?? null; },
    local: undefined as unknown as Interior, spot: { x: 0, y: 0, z: 0, turn: 0 }, toWorld: (x, z) => ({ x, z }), door: { x: door.x, z: doorZ }, water: 0, waterAt: (x, z) => (basement !== null && x < -half + TILE && cellAt(x, z).j > 0 ? -Infinity : partAt(x, z)?.base ?? 0),
    annex: [...annex.values()].map(({ cell }) => cell),
    ceilingAt: (x, z) => (z > doorZ ? Infinity : bounds(cellAt(x, z), x, z).ceiling),
    isFlooded: ({ x, z }) => !(basement && x < -half + TILE && cellAt(x, z).j > 0) && bounds(cellAt(x, z), x, z).ceiling < (partAt(x, z)?.base ?? 0) + HEADROOM,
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
    solid: (x, y, z) => { if (z > doorZ) return false; const { i, j } = cellAt(x, z); const { floor, ceiling } = bounds({ i, j }, x, z); return (!isOpen(i, j) && !shafts.has(key(i, j))) || y > ceiling - 0.3 - vaultDrop(interior, x, z, ceiling - floor) || y < floor; },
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
  const swum = (one: Tunnel): Tunnel => ({ ...one, mouth: out(one.mouth), chamber: out(one.chamber), water: one.water + y0 });
  const raise = (shaft: Shaft): Shaft => ({ cell: shaft.cell, middle: out(shaft.middle), upper: out(shaft.upper), lower: out(shaft.lower) });
  const over = (cell: Cell, x: number, z: number) => { const p = inside(x, z), { floor, ceiling } = local.bounds(cell, p.x, p.z); return { floor: floor + y0, ceiling: ceiling + y0 }; };
  return {
    ...local, spot: { x: x0, y: y0, z: z0, turn: door.turn }, toWorld, door: { x: door.x, z: door.z }, start: out(local.start), water: y0,
    waterAt: (x, z) => { const p = inside(x, z); return local.waterAt(p.x, p.z) + y0; }, isLow: (p) => local.isLow(at(p)), vaultAt: (p) => local.vaultAt(at(p)),
    gates: local.gates.map((gate) => ({ ...gate, ...out(gate), turn: gate.turn + door.turn })),
    basement: local.basement && { ...local.basement, lift: raise(local.basement.lift), hatch: raise(local.basement.hatch), generator: out(local.basement.generator) },
    tunnel: local.tunnel && swum(local.tunnel), siphons: local.siphons.map(swum), levels: local.levels.map((level) => ({ ...level, siphon: swum(level.siphon) })), levelAt: (p) => local.levelAt(at(p)),
    center: (cell) => out(local.center(cell)), bounds: over,
    fromDoor: (p) => local.fromDoor(at(p)), depth: (p) => local.depth(at(p)), wayOut: (p) => local.wayOut(at(p)), isFlooded: (p) => local.isFlooded(at(p)), margin: (p) => local.margin(at(p)),
    ceilingAt: (x, z) => { const p = inside(x, z); return local.ceilingAt(p.x, p.z) + y0; },
    heightAt: (x, z) => { const p = inside(x, z); return local.heightAt(p.x, p.z) + y0; },
    keep: (p, body) => out(local.keep(at(p), body)),
    solid: (x, y, z) => { const p = inside(x, z); return local.solid(p.x, y - y0, p.z); },
  };
}

/** Kratki labiryntu w kolejności losowania rzeczy i najdalsza z nich, w której leży skarb. */
function shuffled(seed: number, size: number, isOpen: Interior["isMaze"], depthOf: (cell: Cell) => number) {
  const rng = createRng(seed * 31 + 7), cells: (Cell & { depth: number; exits: number })[] = [];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    if (isOpen(i, j)) cells.push({ i, j, depth: depthOf({ i, j }), exits: around.filter((d) => isOpen(i + d.i, j + d.j)).length });
  }
  for (let n = cells.length - 1; n > 0; n--) {
    const m = Math.floor(rng() * (n + 1));
    [cells[n], cells[m]] = [cells[m]!, cells[n]!];
  }
  return { rng, cells, deepest: cells.reduce((best, cell) => (cell.depth > best.depth ? cell : best)) };
}

/** Ile kęp świecących grzybów rośnie w jaskini na górze i na każdym niższym poziomie. */
const MOONCAPS = { top: 4, below: 3 };
/** Wyjście, łupy, pułapki i ozdoby. Najcenniejsza rzecz leży najdalej od wejścia. */
export function furnish(interior: Interior): FieldItem[] {
  const { spot, toWorld } = interior;
  return arrange(interior.local).map((item) => ({ ...item, ...toWorld(item.x, item.z), y: item.y + spot.y, turn: item.turn + spot.turn }));
}
function arrange(interior: Interior): FieldItem[] {
  const { size, isMaze: isOpen, center, depth, kind, tunnel, site } = interior, plan = plans[kind];
  const items: FieldItem[] = [], { rng, cells, deepest } = shuffled(interior.seed, size, isOpen, (cell) => depth(center(cell)));
  const add = (itemKind: ItemKind, p: Point, radius = 0, turn = rng() * Math.PI * 2, scale = 1) => {
    items.push({ id: items.length, kind: itemKind, x: p.x, z: p.z, y: FLOOR, scale, turn, tint: rng(), radius });
  };
  const used = new Set<Cell>();
  const apart = (cell: Cell, distance: number, from: Iterable<Cell> = used) => [...from].every((o) => Math.abs(o.i - cell.i) + Math.abs(o.j - cell.j) >= distance);

  // Numer zostaje po dawnych drzwiach, żeby reszta rzeczy pasowała do zapisów gry.
  add("exit", interior.door, 0, Math.PI);

  // Łupy leżą głównie w ślepych zaułkach, każdy w innej części labiryntu.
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
  // Klucze: pierwszy w otwartej części lochów, a drugi za pierwszą bramą.
  if (interior.gates.length) {
    const dice = createRng(interior.seed * 19 + 41);
    for (const [kind, vault] of [["ironKey", null], ["captainKey", 0]] as const) {
      const spots = cells.filter((cell) => !used.has(cell) && cell.depth >= 5 * TILE && interior.vaultAt(center(cell)) === vault).sort((a, b) => Number(b.exits === 1) - Number(a.exits === 1) || b.depth - a.depth), cell = spots[0]!;
      used.add(cell);
      const p = center(cell);
      items.push({ id: items.length, kind, x: p.x, z: p.z, y: FLOOR, scale: 1, turn: dice() * Math.PI * 2, tint: dice(), radius: 0.35 });
    }
  }
  // Dolny poziom: kanister leży na górze przy generatorze, więc windę zawsze da się uruchomić, a reszta czeka na dole.
  if (interior.basement) {
    const { cells: below, generator, drop, lift, hatch } = interior.basement, dice = createRng(interior.seed * 13 + 71), isLow = (i: number, j: number) => interior.isLow(center({ i, j }));
    const put = (itemKind: ItemKind, p: Point, radius: number, y = FLOOR - drop) => { items.push({ id: items.length, kind: itemKind, x: p.x, z: p.z, y, scale: 1, turn: dice() * Math.PI * 2, tint: dice(), radius }); };
    put("fuelCan", { x: generator.x + 1.5, z: generator.z + 1.35 }, 0.25, FLOOR);
    const ends = below.filter((cell) => cell.i < -2).map((cell) => ({ ...cell, depth: depth(center(cell)), exits: around.filter((d) => isLow(cell.i + d.i, cell.j + d.j)).length, roll: dice() })).sort((a, b) => a.roll - b.roll), taken: Cell[] = [lift.cell, hatch.cell];
    const far = [...ends].sort((a, b) => b.depth - a.depth), quietest = [...ends].sort((a, b) => Number(b.exits === 1) - Number(a.exits === 1));
    lowerLoot.forEach((loot, n) => {
      const cell = n === 0 ? far[0]! : [4, 3, 2, 1].flatMap((gap) => quietest.find((o) => apart(o, gap, taken)) ?? [])[0];
      if (!cell) return;
      taken.push(cell);
      put(loot, center(cell), 0.5);
    });
    const beside = ({ i, j }: Cell, distance: number): Point | null => {
      const walls = around.filter((d) => !isLow(i + d.i, j + d.j)), way = walls[Math.floor(dice() * walls.length)], p = center({ i, j });
      return way ? { x: p.x + way.i * distance, z: p.z + way.j * distance } : null;
    };
    const mined: Cell[] = [];
    for (const cell of ends) {
      if (taken.includes(cell) || cell.i > -4) continue;
      const trap = mined.length < LOWER.hazards && apart(cell, 3, mined), p = beside(cell, trap ? 1.15 : 1.5);
      if (!p || (!trap && dice() > 0.35)) continue;
      if (trap) mined.push(cell);
      put(trap ? plan.hazard : dice() < 0.3 ? "bones" : plan.decor, p, trap ? 0 : 0.4);
    }
  }
  // Gniazdo dzikich zwierząt ze wskazówką. W forcie jego miejsce zajmuje gniazdo z kluczem.
  if (kind !== "fort") {
    const dice = createRng(interior.seed * 23 + 59), roomy = (cell: Cell) => { const p = center(cell); return !used.has(cell as never) && items.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > 2); };
    const cell = cells.filter((one) => one.depth >= 6 * TILE && roomy(one)).sort((a, b) => Number(b.exits === 1) - Number(a.exits === 1) || Math.abs(a.depth - deepest.depth / 2) - Math.abs(b.depth - deepest.depth / 2))[0];
    if (cell) items.push({ id: items.length, kind: "nest", ...center(cell), y: FLOOR, scale: 1, turn: dice() * Math.PI * 2, tint: dice(), radius: 0.35 });
  }
  // Dwie beczki paliwa na dolnym poziomie bunkra, w wolnych kratkach.
  if (interior.basement) {
    const { cells: below, drop } = interior.basement, dice = createRng(interior.seed * 29 + 83), empty = below.filter((cell) => cell.i < -3 && items.every((o) => { const p = center(cell); return Math.hypot(o.x - p.x, o.z - p.z) > 2.4; }));
    for (let n = 0; n < 2 && empty.length; n++) {
      const [cell] = empty.splice(Math.floor(dice() * empty.length), 1), wall = around.find((d) => !interior.isLow(center({ i: cell!.i + d.i, j: cell!.j + d.j }))), p = center(cell!);
      items.push({ id: items.length, kind: "fuelDrum", x: p.x + (wall?.i ?? 0) * 1.2, z: p.z + (wall?.j ?? 0) * 1.2, y: FLOOR - drop, scale: 1, turn: dice() * Math.PI * 2, tint: dice(), radius: 0.45 });
    }
  }
  // Fabuła, zawsze na końcu: tablice, listy, meldunki i sejf z Sercem Góry, każde w wolnej kratce.
  const tale = createRng(interior.seed * 31 + 97), told = [...Object.values(pages).filter((page) => page.site === site), ...(site === HEART.site ? [{ kind: "heartSafe", low: true, behind: undefined } as const] : [])];
  for (const { kind: thing, low, behind } of told) {
    const free = (cell: { i: number; j: number }, gap: number) => { const p = center(cell); return items.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > gap); };
    const possible: { i: number; j: number; exits: number }[] = low ? interior.basement!.cells.filter(({ i }) => i < -3).map((cell) => ({ ...cell, exits: around.filter((d) => interior.isLow(center({ i: cell.i + d.i, j: cell.j + d.j }))).length })) : cells.filter((cell) => cell.depth >= 4 * TILE && interior.vaultAt(center(cell)) === (behind ?? null));
    const rolled = possible.map((cell) => ({ cell, roll: tale() })).sort((a, b) => Number(b.cell.exits === 1) - Number(a.cell.exits === 1) || a.roll - b.roll), place = [2.4, 1.9, 1.4].flatMap((gap) => rolled.find(({ cell }) => free(cell, gap)) ?? [])[0];
    if (place) items.push({ id: items.length, kind: thing, ...center(place.cell), y: low ? FLOOR - interior.basement!.drop : FLOOR, scale: 1, turn: tale() * Math.PI * 2, tint: tale(), radius: 0.4 });
  }
  // Pancerze: kamizelka kuloodporna na dolnym poziomie bunkra, a zbroja konkwistadora w głębi fortu.
  const relic: NodeKind | null = kind === "bunker" ? "vestCase" : kind === "fort" ? "armourStand" : null;
  if (relic) {
    const low = interior.basement, dice = createRng(interior.seed * 37 + 11), empty = (gap: number) => (cell: Cell) => { const p = center(cell); return items.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > gap); };
    const possible: readonly Cell[] = low ? low.cells.filter(({ i }) => i < -3) : cells.filter((cell) => cell.depth >= 4 * TILE), free = [2.4, 1.9, 1.4].map((gap) => possible.filter(empty(gap))).find((list) => list.length) ?? [];
    const cell = free[Math.floor(dice() * free.length)];
    if (cell) items.push({ id: items.length, kind: relic, ...center(cell), y: low ? FLOOR - low.drop : FLOOR, scale: 1, turn: dice() * Math.PI * 2, tint: dice(), radius: 0.45 });
  }
  // Skrzynki z lekami w bunkrze: jedna na górze, druga na dole.
  if (kind === "bunker") {
    const dice = createRng(interior.seed * 41 + 23), low = interior.basement;
    for (const down of low ? [false, true] : [false]) {
      const possible: readonly Cell[] = down ? low!.cells.filter(({ i }) => i < -3) : cells.filter((cell) => cell.depth >= 3 * TILE), free = [2.4, 1.9, 1.4].map((gap) => possible.filter((cell) => { const p = center(cell); return items.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > gap); })).find((list) => list.length) ?? [];
      const cell = free[Math.floor(dice() * free.length)];
      if (cell) items.push({ id: items.length, kind: "firstAidBox", ...center(cell), y: down ? FLOOR - low!.drop : FLOOR, scale: 1, turn: dice() * Math.PI * 2, tint: dice(), radius: 0.3 });
    }
  }
  // Niższe poziomy jaskini, na samym końcu. Skarb leży najdalej od syfonu, a reszta w ślepych zaułkach.
  for (const [n, { cells: below, drop, entry }] of interior.levels.entries()) {
    const dice = createRng(interior.seed * 43 + 17 + n * 101), y = FLOOR - drop, inHere = new Set(below.map(({ i, j }) => `${i},${j}`)), exits = ({ i, j }: Cell) => around.filter((d) => inHere.has(`${i + d.i},${j + d.j}`)).length;
    const put = (itemKind: ItemKind, p: Point, radius: number) => { items.push({ id: items.length, kind: itemKind, x: p.x, z: p.z, y, scale: 1, turn: dice() * Math.PI * 2, tint: dice(), radius }); };
    const spots = below.map((cell) => ({ ...cell, depth: depth(center(cell)), exits: exits(cell), roll: dice() })).sort((a, b) => a.roll - b.roll), taken: Cell[] = [entry], far = [...spots].sort((a, b) => b.depth - a.depth), quietest = [...spots].sort((a, b) => Number(b.exits === 1) - Number(a.exits === 1));
    siteAt(site).deeper![n]!.loot.forEach((loot, nth) => {
      const cell = nth === 0 ? far[0] : [4, 3, 2, 1].flatMap((gap) => quietest.find((o) => apart(o, gap, taken)) ?? [])[0];
      if (!cell) return;
      taken.push(cell);
      put(loot, center(cell), loot === "tar" ? 0 : 0.5);
    });
    const webs: Cell[] = [];
    for (const cell of spots) {
      if (taken.includes(cell) || Math.abs(cell.i - entry.i) + Math.abs(cell.j - entry.j) < 3) continue;
      const trap = webs.length < DESCENT.hazards && apart(cell, 3, webs), walls = around.filter((d) => !inHere.has(`${cell.i + d.i},${cell.j + d.j}`)), way = walls[Math.floor(dice() * walls.length)], p = center(cell), away = trap ? 1.15 : 1.5;
      if (!way || (!trap && dice() > 0.35)) continue;
      if (trap) webs.push(cell);
      put(trap ? plan.hazard : dice() < 0.3 ? "bones" : plan.decor, { x: p.x + way.i * away, z: p.z + way.j * away }, trap ? 0 : 0.4);
    }
  }
  // Świecące grzyby na leki, tylko w jaskiniach: kilka na górze i po jednej kępie więcej na każdym niższym poziomie.
  if (kind === "cave") {
    const dice = createRng(interior.seed * 47 + 31), floors = [{ cells: cells.filter((cell) => cell.depth >= 3 * TILE) as readonly Cell[], drop: 0, count: MOONCAPS.top }, ...interior.levels.map((level) => ({ cells: level.cells as readonly Cell[], drop: level.drop, count: MOONCAPS.below }))];
    for (const { cells: floor, drop, count } of floors) {
      const spots = floor.map((cell) => ({ cell, roll: dice() })).sort((one, other) => one.roll - other.roll).map(({ cell }) => center(cell)), grown: Point[] = [];
      for (const gap of [2, 1.5]) for (const p of spots) {
        if (grown.length >= count || grown.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 3 * TILE) || items.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < gap)) continue;
        const angle = dice() * Math.PI * 2;
        grown.push(p);
        items.push({ id: items.length, kind: "mooncapRing", x: p.x + Math.sin(angle) * 0.7, z: p.z + Math.cos(angle) * 0.7, y: FLOOR - drop, scale: 1.1, turn: angle, tint: dice(), radius: 0 });
      }
    }
  }
  // Skały zawsze na samym końcu: nie zbiera się ich, więc ich numerów nie ma w zapisach.
  if (kind === "cave") items.push(...rocksIn(interior, items));
  return items;
}

/** Gniazdo w tych podziemiach. */
export const nestOf = (items: readonly FieldItem[]) => items.find((o) => o.kind === "nest" || o.kind === "ironKey");
/** Skarby, od najważniejszego: do pierwszego niezabranego prowadzi wskazówka. */
export const treasuresOf = (interior: Interior, items: readonly FieldItem[]) => [plans[interior.kind].treasure, "cableDrum"].flatMap((kind) => items.filter((o) => o.kind === kind));
