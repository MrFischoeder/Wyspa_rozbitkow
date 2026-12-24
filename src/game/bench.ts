import type { ItemId } from "./data/items";
import { patterns } from "./data/patterns";
import { recipes, type RecipeId } from "./data/recipes";
import { needsList, type Needs } from "./parts";
import type { GameState } from "./state";

// Siatka craftingu: dwa miejsca na narzędzia i dziewięć na przedmioty. Na polu leży rodzaj rzeczy, a ile sztuk zużyje, mówi receptura.

export const GRID = { side: 3, cells: 9, tools: 2 };
export type Cells = readonly (ItemId | null)[];
export interface Layout { id: RecipeId; /** Numer zestawu składników: 0 to podstawowy. */ set: number; needs: Needs; cells: (ItemId | null)[]; /** Ile sztuk schodzi z każdego pola. */ counts: number[] }

export const needsOf = (id: RecipeId, set: number): Needs => [recipes[id].requirements, ...(recipes[id].or ?? [])][set]!;
export const hasPattern = (id: RecipeId): boolean => patterns[id] !== undefined;

/** Przesuwa układ do lewego górnego rogu, bo liczy się tylko to, jak rzeczy leżą względem siebie. */
export function settle(cells: Cells): (ItemId | null)[] {
  const by = settledAt(cells);
  const moved: (ItemId | null)[] = Array.from({ length: GRID.cells }, () => null);
  cells.forEach((one, i) => { if (one) moved[i - by] = one; });
  return moved;
}

/** O ile pól układ gracza jest odsunięty od lewego górnego rogu. */
export function settledAt(cells: Cells): number {
  const used = cells.flatMap((one, i) => (one ? [i] : [])), { side } = GRID;
  return Math.min(...used.map((i) => i % side)) + Math.min(...used.map((i) => Math.floor(i / side))) * side;
}

/** Wzór receptury dla wybranego zestawu składników. */
export function layoutOf(id: RecipeId, set = 0): Layout | null {
  const written = patterns[id];
  if (written === undefined) return null;
  const text = typeof written === "string" ? written : (written[set] ?? written[0]!), needs = needsOf(id, set), kinds = needsList(needs);
  const cells: (ItemId | null)[] = Array.from({ length: GRID.cells }, () => null), counts = cells.map(() => 0);
  kinds.forEach(([item, wanted], kind) => {
    const letter = String.fromCharCode(97 + kind), all: number[] = [];
    text.split("/").forEach((row, y) => [...row].forEach((one, x) => { if (one === letter) all.push(x + y * GRID.side); }));
    // Oszczędniejszy zamiennik może zająć mniej pól.
    const spots = all.slice(0, wanted);
    spots.forEach((at, i) => { cells[at] = item; counts[at] = Math.floor(wanted / spots.length) + (i < wanted % spots.length ? 1 : 0); });
  });
  return { id, set, needs, cells, counts };
}
export const layoutsOf = (id: RecipeId): Layout[] => [recipes[id].requirements, ...(recipes[id].or ?? [])].flatMap((_, set) => layoutOf(id, set) ?? []);

const drawn = (cells: Cells) => settle(cells).map((one) => one ?? ".").join(" "), handy = (tools: readonly ItemId[]) => [...tools].sort().join(" ");
const heap = (cells: Cells) => cells.filter(Boolean).sort().join(" ");
const all = (Object.keys(patterns) as RecipeId[]).flatMap(layoutsOf).map((layout) => ({ layout, look: drawn(layout.cells), heap: heap(layout.cells), tools: handy(recipes[layout.id].tools ?? []) }));

export type Reading =
  | { kind: "empty" | "nothing" | "order" }
  | { kind: "tools" }
  | { kind: "match"; layout: Layout };
/** Co wyjdzie z tego, co leży na siatce: rzecz albo podpowiedź, co jest nie tak. */
export function readGrid(cells: Cells, tools: readonly ItemId[]): Reading {
  if (!cells.some(Boolean)) return { kind: "empty" };
  const look = drawn(cells), pile = heap(cells), held = handy(tools), same = all.filter((one) => one.look === look), match = same.find((one) => one.tools === held);
  if (match) return { kind: "match", layout: match.layout };
  if (same.length) return { kind: "tools" };
  return { kind: all.some((one) => one.heap === pile) ? "order" : "nothing" };
}

/** Pierwszy raz trzeba rzecz ułożyć na siatce. Potem robi się ją prosto z księgi. */
export const isMastered = (state: GameState, id: RecipeId): boolean => !hasPattern(id) || state.mastered.includes(id);
