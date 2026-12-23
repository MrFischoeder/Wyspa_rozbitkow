import { total, type PartType } from "./parts";
import type { House, HousePlan, OtherMaterial, Position } from "./state";

// Plan domu: siatka pól, ściany na ich krawędziach i części, z których powstaje dom. Czysta geometria, bez zasad tury.

/** Tyle pól ma bok planu. */
export const GRID = 5;
/** Bok pola i wysokość piętra w metrach. */
export const ROOM = 3;
export const STOREY = 2.7;

export type Level = 0 | 1;
export type EdgeKind = "wall" | "door" | "window" | "open" | "rail";
export type PieceKind = "floor" | "wall" | "door" | "window" | "stairs" | "rail" | "roof";
/** Kierunki na planie: w górę, w prawo, w dół, w lewo. */
export const ways = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

export interface Piece {
  /** Stała nazwa. Zmiana rodzaju ściany daje inną część. */
  id: string;
  kind: PieceKind;
  level: Level;
  /** Pole, a przy ścianach nazwa krawędzi w `edge`. */
  cell: number;
  edge?: string;
}

export const pieceTypes: Record<PieceKind, PartType> = {
  floor: { name: "Podłoga", work: 10, needs: { plank: 2 } },
  wall: { name: "Ściana", work: 10, needs: { plank: 4 } },
  door: { name: "Drzwi", work: 15, needs: { plank: 4 } },
  window: { name: "Okno", work: 15, needs: { plank: 4 } },
  stairs: { name: "Schody", work: 30, needs: { plank: 6, wood: 1 } },
  rail: { name: "Balustrada", work: 5, needs: { stick: 4 } },
  roof: { name: "Dach", work: 10, needs: { stick: 3, leaf: 3 } },
};

/** Z czego buduje się dom, od najsłabszego. */
export type HouseMaterial = OtherMaterial | "wood";
export const houseMaterials: Record<HouseMaterial, { name: string; icon: string; about: string }> = {
  palm: { name: "Liście", icon: "🌿", about: "Najtańsze. Zwierzę czasem się przedrze." },
  bamboo: { name: "Bambus", icon: "🎋", about: "Mocne i bez rąbania drzew." },
  wood: { name: "Deski", icon: "📏", about: "Mocne, ale trzeba dużo kłód." },
  brick: { name: "Cegły", icon: "🧱", about: "Najlepsze. Sen przywraca siły o ćwierć szybciej." },
};
export const materialIds = ["palm", "bamboo", "wood", "brick"] as const satisfies readonly HouseMaterial[];
/** Części, które mogą być z czegoś innego niż deski. Reszta kosztuje zawsze tyle samo. */
const otherTypes: Record<OtherMaterial, Partial<Record<PieceKind, PartType>>> = {
  palm: {
    floor: { name: "Podłoga", work: 10, needs: { stick: 4, leaf: 2 } },
    wall: { name: "Ściana z liści", work: 10, needs: { stick: 4, leaf: 4, twine: 1 } },
    door: { name: "Drzwi z liści", work: 12, needs: { stick: 3, leaf: 4, twine: 2 } },
    window: { name: "Okno", work: 12, needs: { stick: 4, leaf: 3, twine: 1 } },
  },
  bamboo: {
    floor: { name: "Podłoga z bambusa", work: 10, needs: { bamboo: 4, twine: 1 } },
    wall: { name: "Ściana z bambusa", work: 10, needs: { bamboo: 5, twine: 1 } },
    door: { name: "Drzwi z bambusa", work: 15, needs: { bamboo: 4, leaf: 2, twine: 2 } },
    window: { name: "Okno", work: 15, needs: { bamboo: 4, twine: 1 } },
  },
  brick: {
    floor: { name: "Podłoga z cegły", work: 20, needs: { brick: 3, clay: 1 } },
    wall: { name: "Ściana z cegły", work: 25, needs: { brick: 5, clay: 1 } },
    door: { name: "Drzwi w murze", work: 25, needs: { brick: 3, plank: 2, clay: 1 } },
    window: { name: "Okno w murze", work: 25, needs: { brick: 4, stick: 2, clay: 1 } },
  },
};
export const pieceType = (kind: PieceKind, material: HouseMaterial = "wood"): PartType => (material === "wood" ? undefined : otherTypes[material][kind]) ?? pieceTypes[kind];
export const materialOf = (plan: HousePlan): HouseMaterial => plan.material ?? "wood";
export const withMaterial = ({ material: _, ...plan }: HousePlan, material: HouseMaterial): HousePlan => (material === "wood" ? plan : { ...plan, material });
/** Z czego jest gotowa część. */
export const madeOf = (house: Pick<House, "made">, id: string): HouseMaterial => house.made?.[id] ?? "wood";
/** Gotowa część ze słabszego materiału, niż chce plan. Stoi dalej, dopóki gracz jej nie wymieni. */
export const isWeaker = (house: Pick<House, "plan" | "made">, { id, kind }: Piece) => {
  const now = madeOf(house, id), next = materialOf(house.plan);
  return pieceType(kind, now) !== pieceType(kind, next) && materialIds.indexOf(now) < materialIds.indexOf(next);
};

export const cellAt = (c: number, r: number) => (c < 0 || r < 0 || c >= GRID || r >= GRID ? -1 : r * GRID + c);
const column = (cell: number) => cell % GRID, row = (cell: number) => Math.floor(cell / GRID);
export const neighbour = (cell: number, way: number) => cellAt(column(cell) + ways[way]![0], row(cell) + ways[way]![1]);
/** Krawędź pola po danej stronie: `h` leży nad polem, `v` po jego lewej. Ta sama ściana ma jedną nazwę z obu stron. */
export function edgeOf(cell: number, way: number): string {
  const c = column(cell), r = row(cell);
  return way === 0 ? `h${c},${r}` : way === 2 ? `h${c},${r + 1}` : way === 3 ? `v${c},${r}` : `v${c + 1},${r}`;
}
/** Nazwy krawędzi rozkładamy raz, bo plan czyta je bardzo często. */
const parts = new Map<string, { across: boolean; c: number; r: number; before: number; after: number }>([..."hv"].flatMap((side) => Array.from({ length: (GRID + 1) ** 2 }, (_, i) => {
  const c = i % (GRID + 1), r = Math.floor(i / (GRID + 1)), across = side === "h";
  return [`${side}${c},${r}`, { across, c, r, before: across ? cellAt(c, r - 1) : cellAt(c - 1, r), after: cellAt(c, r) }] as const;
})));
export const edgeParts = (edge: string) => parts.get(edge)!;
/** Środek pola względem środka planu, w metrach. */
export const cellCenter = (cell: number): Position => ({ x: (column(cell) - (GRID - 1) / 2) * ROOM, z: (row(cell) - (GRID - 1) / 2) * ROOM });
/** Końce ściany względem środka planu. */
export function edgeEnds(edge: string): [Position, Position] {
  const { across, c, r } = edgeParts(edge), half = GRID / 2, a = { x: (c - half) * ROOM, z: (r - half) * ROOM };
  return [a, across ? { x: a.x + ROOM, z: a.z } : { x: a.x, z: a.z + ROOM }];
}

export const emptyPlan = (): HousePlan => ({ rooms: [[], []], edges: [{}, {}], stairs: null });
const inside = (plan: HousePlan, level: Level, cell: number) => cell >= 0 && plan.rooms[level].includes(cell);
export const allEdges: readonly string[] = [...new Set(Array.from({ length: GRID * GRID }, (_, cell) => [0, 1, 2, 3].map((way) => edgeOf(cell, way))).flat())];

/** Co stoi na krawędzi, gdy gracz niczego nie wybrał: na zewnątrz ściana, między pokojami przejście, wokół klatki schodowej balustrada. */
function defaultEdge(plan: HousePlan, level: Level, edge: string): EdgeKind | null {
  const { before, after } = edgeParts(edge), a = inside(plan, level, before), b = inside(plan, level, after);
  if (!a && !b) return null;
  if (!a || !b) return "wall";
  const { stairs } = plan;
  if (level === 1 && stairs && (before === stairs.cell || after === stairs.cell)) return edge === edgeOf(stairs.cell, stairs.way) ? "open" : "rail";
  return "open";
}
export function edgeKind(plan: HousePlan, level: Level, edge: string): EdgeKind | null {
  const usual = defaultEdge(plan, level, edge);
  return usual === null ? null : plan.edges[level][edge] ?? usual;
}
const isOuter = (plan: HousePlan, level: Level, edge: string) => { const { before, after } = edgeParts(edge); return inside(plan, level, before) !== inside(plan, level, after); };

/** Czy schody się tu zmieszczą: przed nimi i za nimi musi być pokój. */
const stairsFit = (plan: HousePlan, cell: number, way: number) => [cell, neighbour(cell, way), neighbour(cell, (way + 2) % 4)].every((one) => inside(plan, 0, one));

/** Usuwa z planu to, co straciło sens po zmianie: piętro bez parteru, ściany w powietrzu, schody donikąd. */
export function tidy(plan: HousePlan): HousePlan {
  const sorted = (cells: readonly number[]) => [...new Set(cells)].sort((a, b) => a - b);
  const ground = sorted(plan.rooms[0]), stairs = plan.stairs && stairsFit(plan, plan.stairs.cell, plan.stairs.way) ? { cell: plan.stairs.cell, way: plan.stairs.way } : null;
  const upper = sorted([...plan.rooms[1].filter((cell) => ground.includes(cell)), ...(stairs ? [stairs.cell, neighbour(stairs.cell, stairs.way)] : [])]);
  const next: HousePlan = { rooms: [ground, upper], edges: [{}, {}], stairs, ...(plan.material && { material: plan.material }) };
  for (const level of [0, 1] as const) for (const edge of allEdges) {
    const kind = plan.edges[level][edge], usual = defaultEdge(next, level, edge);
    if (kind === undefined || usual === null || kind === usual) continue;
    // Przy schodach zostaje tylko wyjście na piętro, a w powietrze nie prowadzą żadne drzwi.
    if (level === 1 && stairs && edge === edgeOf(stairs.cell, stairs.way)) continue;
    if (level === 1 && (usual === "wall" || usual === "rail") && (kind === "door" || kind === "open")) continue;
    if (kind === "rail" && !(level === 1 && usual === "wall")) continue;
    next.edges[level][edge] = kind;
  }
  return next;
}

/** Dodaje albo usuwa pokój. Piętro może stać tylko nad parterem. */
export function setRoom(plan: HousePlan, level: Level, cell: number, on: boolean): HousePlan {
  const rooms: HousePlan["rooms"] = [[...plan.rooms[0]], [...plan.rooms[1]]], { stairs } = plan;
  rooms[level] = on ? [...rooms[level], cell] : rooms[level].filter((one) => one !== cell);
  // Usunięcie pokoju przy schodach na piętrze zabiera też schody.
  const lost = !on && stairs && (cell === stairs.cell || (level === 1 && cell === neighbour(stairs.cell, stairs.way)));
  // Okno, za którym powstał pokój, staje się przejściem. Drzwi zostają.
  const edges = plan.edges.map((kinds, i) => Object.fromEntries(Object.entries(kinds).filter(([edge, kind]) => !(on && i === level && kind === "window" && [0, 1, 2, 3].some((way) => edgeOf(cell, way) === edge && inside(plan, level, neighbour(cell, way)) && !inside(plan, level, cell)))))) as HousePlan["edges"];
  return tidy({ ...plan, rooms, edges, stairs: lost ? null : stairs });
}

/** Stawia ścianę, drzwi albo okno, a drugie dotknięcie to cofa. Na skraju piętra zamiast ściany może być balustrada. */
export function toggleEdge(plan: HousePlan, level: Level, edge: string, tool: "wall" | "door" | "window"): HousePlan {
  const now = edgeKind(plan, level, edge);
  if (now === null) return plan;
  const outer = isOuter(plan, level, edge), blank = outer ? (level === 1 ? "rail" : "open") : "open";
  const next = now !== tool ? tool : tool === "wall" ? blank : outer ? "wall" : "open";
  return tidy({ ...plan, edges: plan.edges.map((edges, i) => (i === level ? { ...edges, [edge]: next } : edges)) as HousePlan["edges"] });
}

/** Stawia schody, przy kolejnych dotknięciach obraca je, a na końcu usuwa. */
export function toggleStairs(plan: HousePlan, cell: number): HousePlan {
  const from = plan.stairs?.cell === cell ? plan.stairs.way + 1 : 0;
  const way = [0, 1, 2, 3].find((one) => one >= from && stairsFit(plan, cell, one));
  return tidy({ ...plan, stairs: way === undefined ? null : { cell, way } });
}

export const wallsOf = (plan: HousePlan, level: Level) => allEdges.flatMap((edge) => { const kind = edgeKind(plan, level, edge); return kind && kind !== "open" ? [{ edge, kind }] : []; });
/** Pola przykryte dachem na danym poziomie. */
export const roofCells = (plan: HousePlan, level: Level) => plan.rooms[level].filter((cell) => level === 1 || !plan.rooms[1].includes(cell));

/** Wszystkie części domu w kolejności budowania. */
export function piecesOf(plan: HousePlan): Piece[] {
  const pieces: Piece[] = [];
  const add = (kind: PieceKind, level: Level, cell: number, edge?: string) => pieces.push({ id: `${kind}${level}:${edge ?? cell}`, kind, level, cell, ...(edge !== undefined && { edge }) });
  for (const level of [0, 1] as const) {
    // Nad schodami nie ma podłogi.
    for (const cell of plan.rooms[level]) if (level === 0 || cell !== plan.stairs?.cell) add("floor", level, cell);
    for (const { edge, kind } of wallsOf(plan, level)) add(kind as PieceKind, level, Math.max(edgeParts(edge).before, edgeParts(edge).after), edge);
    if (level === 0 && plan.stairs) pieces.push({ id: `stairs${plan.stairs.way}:${plan.stairs.cell}`, kind: "stairs", level, cell: plan.stairs.cell });
  }
  for (const level of [0, 1] as const) for (const cell of roofCells(plan, level)) add("roof", level, cell);
  return pieces;
}

export const costOf = (pieces: readonly Piece[], material?: HouseMaterial) => total(pieces.map(({ kind }) => pieceType(kind, material)));

type Spot = { level: Level; cell: number };
/** Pola, na które można przejść z danego, gdy `open` przepuszcza przez krawędź. Schody łączą oba poziomy. */
function onward(plan: HousePlan, { level, cell }: Spot, open: (level: Level, edge: string) => boolean): Spot[] {
  const { stairs } = plan, found: Spot[] = [];
  if (stairs?.cell === cell) found.push({ level: level === 0 ? 1 : 0, cell });
  for (let way = 0; way < 4; way++) {
    const next = neighbour(cell, way);
    if (!inside(plan, level, next) || !open(level, edgeOf(cell, way))) continue;
    // Na schody wchodzi się tylko od dołu, a schodzi na piętro tylko u góry.
    const along = stairs && (level === 0 ? (stairs.way + 2) % 4 : stairs.way);
    if (stairs && ((cell === stairs.cell && way !== along) || (next === stairs.cell && way !== (along! + 2) % 4))) continue;
    found.push({ level, cell: next });
  }
  return found;
}
function flood(plan: HousePlan, starts: readonly Spot[], open: (level: Level, edge: string) => boolean): Spot[] {
  const seen = [...starts];
  for (const spot of seen) for (const next of onward(plan, spot, open)) if (!seen.some((one) => one.level === next.level && one.cell === next.cell)) seen.push(next);
  return seen;
}

export type PlanProblem = "noRooms" | "noDoor" | "noStairs";
/** Co uniemożliwia korzystanie z domu: brak wejścia do pokoju albo schodów na piętro. */
export function planProblem(plan: HousePlan): PlanProblem | null {
  if (plan.rooms[0].length === 0) return "noRooms";
  const passable = (level: Level, edge: string) => { const kind = edgeKind(plan, level, edge); return kind === "open" || kind === "door"; };
  const starts = plan.rooms[0].filter((cell) => [0, 1, 2, 3].some((way) => !inside(plan, 0, neighbour(cell, way)) && passable(0, edgeOf(cell, way)) && (cell !== plan.stairs?.cell || way === (plan.stairs.way + 2) % 4)));
  const reached = flood(plan, starts.map((cell) => ({ level: 0 as const, cell })), passable);
  if (plan.rooms[0].some((cell) => !reached.some((one) => one.level === 0 && one.cell === cell))) return "noDoor";
  return plan.rooms[1].some((cell) => !reached.some((one) => one.level === 1 && one.cell === cell)) ? "noStairs" : null;
}

/** Punkt mapy we współrzędnych planu i z powrotem. */
export function toPlan({ x, z, turn }: Position & { turn: number }, p: Position): Position {
  const dx = p.x - x, dz = p.z - z, sin = Math.sin(turn), cos = Math.cos(turn);
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
}
export function fromPlan({ x, z, turn }: Position & { turn: number }, p: Position): Position {
  const sin = Math.sin(turn), cos = Math.cos(turn);
  return { x: x + p.x * cos + p.z * sin, z: z - p.x * sin + p.z * cos };
}
/** Pole siatki pod punktem mapy albo -1. */
export function cellUnder(place: Position & { turn: number }, p: Position): number {
  const local = toPlan(place, p);
  return cellAt(Math.floor(local.x / ROOM + GRID / 2), Math.floor(local.z / ROOM + GRID / 2));
}

/** Jak dobrze dom osłania miejsce: `closed` to pokój z dachem, do którego zwierzę nie wejdzie, `frail` to taki sam ze ścianą z liści, a `roofed` to sam dach nad głową. */
export type Cover = "closed" | "frail" | "roofed";
export function coverAt(house: House, level: Level, cell: number): Cover | null {
  const { plan } = house, built = new Set(house.built), has = (id: string) => built.has(id);
  const roofed = ({ level, cell }: Spot) => has(`roof1:${cell}`) || (level === 0 && (has(`roof0:${cell}`) || has(`floor1:${cell}`)));
  if (!inside(plan, level, cell) || !roofed({ level, cell })) return null;
  const barrier = (level: Level, edge: string) => { const kind = edgeKind(plan, level, edge); return kind !== null && kind !== "open" && has(`${kind}${level}:${edge}`); };
  const rooms = flood(plan, [{ level, cell }], (level, edge) => !barrier(level, edge));
  // Na piętro bez schodów i tak nic nie wskoczy, więc na zewnątrz liczą się tylko ściany parteru.
  const sealed = rooms.every((room) => roofed(room) && (room.level === 1 || [0, 1, 2, 3].every((way) => inside(plan, 0, neighbour(room.cell, way)) || barrier(0, edgeOf(room.cell, way)))));
  if (!sealed) return "roofed";
  // Liczą się tylko ściany, za którymi jest dwór.
  const weak = rooms.some((room) => room.level === 0 && [0, 1, 2, 3].some((way) => { const edge = edgeOf(room.cell, way); return !inside(plan, 0, neighbour(room.cell, way)) && madeOf(house, `${edgeKind(plan, 0, edge)}0:${edge}`) === "palm"; }));
  return weak ? "frail" : "closed";
}

const cells = (left: number, top: number, width: number, height: number) => Array.from({ length: width * height }, (_, i) => cellAt(left + (i % width), top + Math.floor(i / width)));
/** Gotowe plany, od których można zacząć. */
export const templates: readonly { name: string; plan: HousePlan }[] = [
  { name: "Chatka", plan: tidy({ rooms: [cells(2, 2, 1, 1), []], edges: [{ "h2,3": "door", "v3,2": "window" }, {}], stairs: null }) },
  { name: "Dom", plan: tidy({ rooms: [cells(1, 1, 2, 2), []], edges: [{ "h1,3": "door", "h2,3": "window", "v1,1": "window", "h2,1": "window" }, {}], stairs: null }) },
  { name: "Z piętrem", plan: tidy({ rooms: [cells(1, 1, 3, 2), cells(1, 1, 3, 2)], edges: [{ "h2,3": "door", "h1,3": "window", "h3,3": "window", "v4,2": "window" }, { "h1,3": "window", "h2,3": "rail", "h3,3": "window", "v1,2": "window" }], stairs: { cell: cellAt(2, 1), way: 1 } }) },
];
