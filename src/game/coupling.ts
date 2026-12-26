import { COUPLE, VOYAGE, SEA } from "./data/balance";
import { craftWear } from "./crafting";
import { cellUnderDeck, COLS, column, DECK, deckAt, deckCenter, builtPlan, extent, raftPieces, raftProblem, rowOf, ROWS, tidyRaft, traitsOf, type TopKind } from "./raftPlan";
import { fromPlan, toPlan } from "./plan";
import { boatNearby, salvage } from "./sailing";
import { isCanoe } from "./raftPlan";
import type { GameState, Position, Raft, RaftPlan } from "./state";
import { towLimit } from "./towing";
import { spend, takeTurn, useTool, type TurnResult } from "./turn";

// Łączenie dwóch tratw w jedną większą: druga dosuwa się burtą do pierwszej i obie mają odtąd jeden plan.

const mid = (values: readonly number[]) => (Math.min(...values) + Math.max(...values)) / 2;
interface Coupled { raft: Raft; lost: string[] }

/** Druga tratwa, którą da się dołączyć do tej obok gracza, albo -1. */
export function partnerOf(state: GameState, index: number): number {
  const raft = state.boats[index];
  if (!raft) return -1;
  const near = state.boats.map((one, i) => ({ i, away: Math.hypot(one.x - raft.x, one.z - raft.z) - traitsOf(one.plan).radius - traitsOf(raft.plan).radius })).filter(({ i, away }) => i !== index && away <= COUPLE.reach);
  return near.sort((a, b) => a.away - b.away)[0]?.i ?? -1;
}

/** Jedna tratwa z dwóch. Pokład drugiej staje przy tej burcie pierwszej, przy której leżała. Null, gdy razem byłyby za duże. */
export function couple(first: Raft, second: Raft): Coupled | null {
  const cols = (raft: Raft) => raft.plan.deck.map(column), rows = (raft: Raft) => raft.plan.deck.map(rowOf), local = toPlan(first, second);
  const wish = Math.round(mid(rows(first)) - local.z / DECK - mid(rows(second))), side = local.x > 0 ? -1 : 1;
  for (const way of [side, -side]) for (const dr of Array.from({ length: ROWS * 2 - 1 }, (_, i) => i - ROWS + 1).sort((a, b) => Math.abs(a - wish) - Math.abs(b - wish))) {
    // W każdym wspólnym rzędzie liczy się, jak daleko trzeba odsunąć drugi pokład, żeby nie wszedł na pierwszy.
    const gaps = first.plan.deck.flatMap((a) => second.plan.deck.filter((b) => rowOf(b) + dr === rowOf(a)).map((b) => column(a) - column(b) + way));
    if (gaps.length === 0) continue;
    const dc = way > 0 ? Math.max(...gaps) : Math.min(...gaps), allC = [...cols(first), ...cols(second).map((c) => c + dc)], allR = [...rows(first), ...rows(second).map((r) => r + dr)];
    if (Math.max(...allC) - Math.min(...allC) >= COLS || Math.max(...allR) - Math.min(...allR) >= ROWS) continue;
    // Całość przesuwa się w siatce tylko wtedy, gdy wystaje poza nią.
    const fit = (all: number[], size: number) => (Math.min(...all) < 0 ? -Math.min(...all) : Math.max(...all) >= size ? size - 1 - Math.max(...all) : 0), sc = fit(allC, COLS), sr = fit(allR, ROWS);
    const moveFirst = (cell: number) => deckAt(column(cell) + sc, rowOf(cell) + sr), moveSecond = (cell: number) => deckAt(column(cell) + dc + sc, rowOf(cell) + dr + sr);
    const list = (pick: (plan: RaftPlan) => readonly number[] | undefined) => [...(pick(first.plan) ?? []).map(moveFirst), ...(pick(second.plan) ?? []).map(moveSecond)];
    const moved = (plan: RaftPlan, move: (cell: number) => number) => Object.fromEntries(Object.entries(plan.tops).map(([cell, kind]) => [move(Number(cell)), kind])) as Record<number, TopKind>;
    const renamed = (raft: Raft, move: (cell: number) => number) => raft.built.map((id) => { const [kind, cell] = id.split(":"); return `${kind}:${move(Number(cell))}`; });
    const plan = tidyRaft({ deck: list(({ deck }) => deck), strong: list(({ strong }) => strong), bamboo: list(({ bamboo }) => bamboo), shell: list(({ shell }) => shell), tops: { ...moved(first.plan, moveFirst), ...moved(second.plan, moveSecond) } });
    const ids = new Set(raftPieces(plan).map(({ id }) => id)), all = [...renamed(first, moveFirst), ...renamed(second, moveSecond)], built = all.filter((id) => ids.has(id));
    // Pierwsza tratwa nie rusza się z miejsca.
    const cell = first.plan.deck[0]!, was = deckCenter(first.plan, cell), now = deckCenter(plan, moveFirst(cell)), spot = fromPlan(first, { x: was.x - now.x, z: was.z - now.z });
    const { fuel: _, tow: _tow, ...rest } = first, fuel = first.fuel === undefined && second.fuel === undefined ? undefined : Math.min(SEA.tank, (first.fuel ?? 0) + (second.fuel ?? 0)), tow = (first.tow ?? 0) + (second.tow ?? 0);
    const raft: Raft = { ...rest, ...spot, plan, built, hull: first.hull + second.hull, food: Math.min(VOYAGE.food, first.food + second.food), cargo: [...first.cargo, ...second.cargo], ...((first.packs || second.packs) && { packs: [...(first.packs ?? []), ...(second.packs ?? [])] }), ...(fuel !== undefined && { fuel }), ...(tow && { tow }) };
    return raftProblem(plan) ? null : { raft, lost: all.filter((id) => !ids.has(id)) };
  }
  return null;
}

/** Łączy tratwę obok gracza z najbliższą drugą. Wiosła, które znalazły się w środku, nie sięgają już wody i wracają jako materiały. */
export function joinRafts(state: GameState): TurnResult {
  return takeTurn(state, { work: COUPLE.work }, (turn) => {
    const near = boatNearby(state), other = near ? partnerOf(state, near.index) : -1;
    if (state.sailing !== null) return "atSea";
    if (!near || other < 0) return "farFromBoat";
    const second = state.boats[other]!;
    if (isCanoe(near.boat) || isCanoe(second)) return "canoeAlone";
    if (!near.boat.built.length || !second.built.length) return "raftUnfinished";
    const made = couple(near.boat, second);
    if (!made) return "raftTooWide";
    if (made.raft.tow && made.raft.tow > towLimit(made.raft)) return "towFull";
    if (!spend(turn, "rope", COUPLE.rope)) return "needsRope";
    if (!useTool(turn, "hammer", craftWear("hammer", 2))) return "needsHammer";
    turn.state.boats[near.index] = structuredClone(made.raft);
    turn.state.boats.splice(other, 1);
    if (!salvage(turn, made.lost.map((id) => { const [kind, cell] = id.split(":"); return { id, kind: kind as TopKind, cell: Number(cell) }; }))) return "inventoryFull";
    turn.events.push({ type: "raftsJoined", deck: made.raft.plan.deck.length });
  });
}

// Chodzenie po pokładzie na morzu. Położenie jest w metrach względem środka tratwy, więc nie zależy od fal i kursu.

/** Tak blisko krawędzi można stanąć i tyle miejsca zajmują rzeczy na pokładzie razem z postacią. */
const EDGE = 0.3, ROOMY: Partial<Record<TopKind, number>> = { sail: 0.5, palmSail: 0.5, cabin: 1.02, engine: 0.85, chest: 0.8 };
/** Czy gotowy pokład jest na tyle duży, że jest po czym chodzić. */
export function walkable(raft: Pick<Raft, "plan" | "built">): boolean {
  const deck = builtPlan(raft), { width, length } = extent(deck);
  return deck.deck.length >= COUPLE.walk && Math.min(width, length) > DECK * 1.5;
}
const stands = (raft: Pick<Raft, "plan" | "built">, deck: readonly number[], { x, z }: Position) => [-EDGE, EDGE].every((dx) => [-EDGE, EDGE].every((dz) => deck.includes(cellUnderDeck(raft.plan, { x: x + dx, z: z + dz }))));
/** Krok po pokładzie. Za burtę wejść się nie da, a maszt i kajutę się obchodzi. */
export function walkDeck(raft: Pick<Raft, "plan" | "built">, from: Position, dx: number, dz: number): Position {
  const { deck, tops } = builtPlan(raft), fits = (p: Position) => stands(raft, deck, p);
  const around = (p: Position): Position => {
    for (const [cell, kind] of Object.entries(tops)) {
      const radius = ROOMY[kind], o = deckCenter(raft.plan, Number(cell)), away = Math.hypot(p.x - o.x, p.z - o.z);
      if (!radius || away >= radius || away === 0) continue;
      const side = (p.x - o.x) * dz - (p.z - o.z) * dx >= 0 ? -1 : 1, nx = (p.x - o.x) / away, nz = (p.z - o.z) / away, push = 0.5 * Math.hypot(dx, dz);
      p = { x: o.x + nx * radius + nz * side * push, z: o.z + nz * radius - nx * side * push };
    }
    return p;
  };
  return [{ x: from.x + dx, z: from.z + dz }, { x: from.x + dx, z: from.z }, { x: from.x, z: from.z + dz }].map(around).find(fits) ?? from;
}
