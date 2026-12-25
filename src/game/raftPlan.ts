import { CANOE, SEA } from "./data/balance";
import type { ItemId } from "./data/items";
import { RAFT_CHEST } from "./data/stores";
import { needsList, total, type PartType } from "./parts";
import { fromPlan } from "./plan";
import type { InventorySlot, Position, Raft, RaftPlan } from "./state";

// Plan tratwy: pokład z pól, wzmocnienia i to, co na nim stoi. Stąd też biorą się osiągi. Bez zasad tury.

/** Pola planu. Rząd 0 to dziób. Nowa tratwa mieści się w pierwszych pięciu kolumnach, a szersza powstaje z połączenia dwóch. */
export const COLS = 10;
/** Tyle kolumn widać naraz w oknie planu. */
export const PAGE = 5;
export const ROWS = 6;
/** Bok pola w metrach. */
export const DECK = 1.6;

export type TopKind = "oar" | "sail" | "palmSail" | "rudder" | "cabin" | "engine" | "chest";
/** Z czego jest pole pokładu. */
export type DeckKind = "deck" | "bamboo" | "shell";
/** Trzy części dłubanki: wydrążony pień, pływak na kijach i wiosło. */
export type CanoePart = "dugout" | "float" | "paddle";
export type RaftPart = DeckKind | "strong" | TopKind | CanoePart;
export interface RaftPiece {
  /** Stała nazwa, np. `sail:12`. */
  id: string;
  kind: RaftPart;
  cell: number;
}

export const raftParts: Record<RaftPart, PartType & { icon: string }> = {
  deck: { name: "Pokład", icon: "🪵", work: 20, needs: { wood: 2, plank: 2, rope: 1 } },
  bamboo: { name: "Pokład z bambusa", icon: "🎋", work: 15, needs: { bamboo: 6, rope: 1 } },
  shell: { name: "Kadłub łodzi", icon: "🚤", work: 30, needs: { plank: 4, hardwood: 1, nails: 4, tar: 1 }, tool: "saw" },
  strong: { name: "Wzmocnienie", icon: "🟫", work: 25, needs: { hardwood: 2, tar: 1 } },
  oar: { name: "Wiosło", icon: "🚣", work: 10, needs: { stick: 2, plank: 2, twine: 1 } },
  sail: { name: "Żagiel", icon: "⛵", work: 30, needs: { wood: 2, rope: 1, sailcloth: 1 } },
  palmSail: { name: "Żagiel z plecionki", icon: "🍃", work: 25, needs: { wood: 1, weave: 4, rope: 1 } },
  rudder: { name: "Ster", icon: "☸️", work: 20, needs: { plank: 4, stick: 2, rope: 1 } },
  cabin: { name: "Kajuta", icon: "🏠", work: 40, needs: { stick: 6, leaf: 6, rope: 1 } },
  engine: { name: "Silnik", icon: "⚙️", work: 60, needs: { plank: 2, engine: 1 }, tool: "wrench" },
  chest: { name: "Skrzynia", icon: "📦", work: 30, needs: { plank: 6, rope: 1 } },
  dugout: { name: "Wydłubany pień", icon: "🛶", work: 60, needs: { trunk: 1 }, tool: "axe" },
  float: { name: "Pływak na kijach", icon: "🪾", work: 30, needs: { trunk: 1, stick: 4, rope: 1 }, tool: "axe" },
  paddle: { name: "Krótkie wiosło", icon: "🚣", work: 10, needs: { stick: 1, plank: 1 }, tool: "axe" },
};
export const canoeParts = ["dugout", "float", "paddle"] as const satisfies readonly CanoePart[];
export const topKinds = ["oar", "sail", "palmSail", "rudder", "cabin", "engine", "chest"] as const satisfies readonly TopKind[];
/** Rzeczy trudne do zdobycia. Przy rozbiórce wracają w całości. */
export const precious: readonly ItemId[] = ["sailcloth", "engine"];
/** W tej kolejności wracają materiały z rozbiórki, bo na ostatnie może zabraknąć miejsca. */
export const rarest: readonly ItemId[] = [...precious, "hardwood", "tar", "nails", "rope", "plank", "wood", "weave", "bamboo", "twine", "stick", "leaf"];

/** Dłubanka ma jeden plan, zawsze taki sam: trzy pola w rzędzie, a pływak wystaje z boku. */
export const isCanoe = ({ plan }: Pick<Raft, "plan">) => plan.canoe === true;
/** Jak nazywa się ta łódź na ekranie. */
export const boatName = (raft: Pick<Raft, "plan">) => (isCanoe(raft) ? "Dłubanka" : "Tratwa");
/** Numery pól idą rzędami osobno w lewej i prawej połowie, więc dawne tratwy z pięciu kolumn mają te same numery co zawsze. */
const HALF = PAGE * ROWS;
export const deckAt = (c: number, r: number) => (c < 0 || r < 0 || c >= COLS || r >= ROWS ? -1 : Math.floor(c / PAGE) * HALF + r * PAGE + (c % PAGE));
export const column = (cell: number) => Math.floor(cell / HALF) * PAGE + (cell % PAGE);
export const rowOf = (cell: number) => Math.floor((cell % HALF) / PAGE);
const around = (cell: number) => [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([c, r]) => deckAt(column(cell) + c!, rowOf(cell) + r!));

/** Po których burtach pole wystaje na wodę: -1 lewa na planie, 1 prawa. */
export const openSides = (deck: readonly number[], cell: number) => ([-1, 1] as const).filter((side) => !deck.includes(deckAt(column(cell) + side, rowOf(cell))));
const openBehind = (deck: readonly number[], cell: number) => !deck.includes(deckAt(column(cell), rowOf(cell) + 1));
/** Wiosło sięga wody tylko z burty, a ster i silnik tylko z rufy. */
export const fits = (deck: readonly number[], cell: number, kind: TopKind) => deck.includes(cell) && (kind === "oar" ? openSides(deck, cell).length > 0 : kind === "rudder" || kind === "engine" ? openBehind(deck, cell) : true);

export const emptyRaft = (): RaftPlan => ({ deck: [], strong: [], tops: {} });
/** Usuwa z planu to, co straciło miejsce. */
export function tidyRaft({ deck, strong, tops, bamboo = [], shell = [], canoe }: RaftPlan): RaftPlan {
  if (canoe) return canoePlan;
  const sorted = (cells: readonly number[]) => [...new Set(cells)].sort((a, b) => a - b), next = sorted(deck), light = sorted(bamboo.filter((cell) => next.includes(cell))), boat = sorted(shell.filter((cell) => next.includes(cell) && !light.includes(cell)));
  // Wzmocnić da się tylko pokład z kłód. Kadłub łodzi jest mocny sam z siebie.
  return { deck: next, strong: sorted(strong.filter((cell) => next.includes(cell) && !light.includes(cell) && !boat.includes(cell))), tops: Object.fromEntries(Object.entries(tops).filter(([cell, kind]) => fits(next, Number(cell), kind))), ...(light.length && { bamboo: light }), ...(boat.length && { shell: boat }) };
}
const without = (cells: readonly number[] = [], cell: number) => cells.filter((one) => one !== cell);
/** Maluje pokład z wybranego materiału. */
export function setDeck(plan: RaftPlan, cell: number, on: boolean, kind: DeckKind = "deck"): RaftPlan {
  const list = (own: DeckKind, cells?: readonly number[]) => [...without(cells, cell), ...(on && kind === own ? [cell] : [])];
  return tidyRaft({ ...plan, bamboo: list("bamboo", plan.bamboo), shell: list("shell", plan.shell), deck: on ? [...plan.deck, cell] : plan.deck.filter((one) => one !== cell) });
}
export const setStrong = (plan: RaftPlan, cell: number, on: boolean): RaftPlan => tidyRaft({ ...plan, bamboo: on ? without(plan.bamboo, cell) : plan.bamboo, shell: on ? without(plan.shell, cell) : plan.shell, strong: on ? [...plan.strong, cell] : plan.strong.filter((one) => one !== cell) });
/** Stawia rzecz na polu. Drugie dotknięcie ją zdejmuje, a inna rzecz zastępuje poprzednią. */
export function toggleTop(plan: RaftPlan, cell: number, kind: TopKind): RaftPlan {
  const { [cell]: now, ...rest } = plan.tops;
  return tidyRaft({ ...plan, tops: now === kind ? rest : fits(plan.deck, cell, kind) ? { ...plan.tops, [cell]: kind } : plan.tops });
}

/** Pola połączone z pierwszym, w kolejności od niego. */
function connected(cells: readonly number[]): number[] {
  const found = cells.length ? [cells.at(-1)!] : [];
  for (const cell of found) for (const next of around(cell)) if (next >= 0 && cells.includes(next) && !found.includes(next)) found.push(next);
  return found;
}

/** Z czego ma być pokład na tym polu i jak nazywa się ta część. */
export const floorKind = ({ bamboo, shell }: RaftPlan, cell: number): DeckKind => (bamboo?.includes(cell) ? "bamboo" : shell?.includes(cell) ? "shell" : "deck");
const isFloor = (kind: RaftPart): kind is DeckKind => kind === "deck" || kind === "bamboo" || kind === "shell";
export const floorId = (plan: RaftPlan, cell: number) => `${floorKind(plan, cell)}:${cell}`;
/** Wszystkie części w kolejności budowania: pokład, napęd, reszta, a na końcu wzmocnienia. */
export function raftPieces(plan: RaftPlan): RaftPiece[] {
  const make = (kind: RaftPart, cell: number): RaftPiece => ({ id: `${kind}:${cell}`, kind, cell });
  if (plan.canoe) return canoeParts.map((kind) => make(kind, plan.deck[1]!));
  return [...connected(plan.deck).map((cell) => make(floorKind(plan, cell), cell)), ...topKinds.flatMap((kind) => Object.entries(plan.tops).filter(([, one]) => one === kind).map(([cell]) => make(kind, Number(cell)))), ...plan.strong.map((cell) => make("strong", cell))];
}
/** Części z dawnymi kosztami podaje tylko wczytywanie starych zapisów. */
type Parts = Record<RaftPart, PartType>;
export const raftCost = (pieces: readonly RaftPiece[], parts: Parts = raftParts) => total(pieces.map(({ kind }) => parts[kind]));

/** Części, na które wystarczy materiałów, najwyżej `limit`. Na pokładzie coś stanie dopiero, gdy on sam jest gotowy. */
export function affordable(plan: RaftPlan, built: readonly string[], owned: (id: ItemId) => number, limit: number, parts: Parts = raftParts): RaftPiece[] {
  const spent = new Map<ItemId, number>(), chosen: RaftPiece[] = [], done = new Set(built);
  for (const piece of raftPieces(plan)) {
    if (chosen.length >= limit) break;
    const { needs: wanted, tool } = parts[piece.kind], needs = needsList(wanted);
    if (tool && owned(tool) === 0) continue;
    if (done.has(piece.id) || (!plan.canoe && !isFloor(piece.kind) && !done.has(floorId(plan, piece.cell))) || needs.some(([id, count]) => owned(id) - (spent.get(id) ?? 0) < count)) continue;
    for (const [id, count] of needs) spent.set(id, (spent.get(id) ?? 0) + count);
    chosen.push(piece);
    done.add(piece.id);
  }
  return chosen;
}

/** Najmniejsza tratwa, która utrzyma człowieka. */
export const MIN_DECK = 4;
export type RaftProblem = "tooSmall" | "apart" | "noDrive" | "noHelm";
const blocks = (kind: TopKind | undefined) => kind === "cabin" || kind === "sail" || kind === "palmSail" || kind === "engine" || kind === "chest";
export function raftProblem({ deck, tops, canoe }: RaftPlan): RaftProblem | null {
  if (canoe) return deck.length === canoePlan.deck.length ? null : "tooSmall";
  if (deck.length < MIN_DECK) return "tooSmall";
  if (connected(deck).length < deck.length) return "apart";
  if (!Object.values(tops).some((kind) => kind === "oar" || kind === "sail" || kind === "palmSail" || kind === "engine")) return "noDrive";
  return deck.every((cell) => blocks(tops[cell])) ? "noHelm" : null;
}

/** To, co już stoi, jako osobny plan. */
export function builtPlan({ plan, built }: Pick<Raft, "plan" | "built">): RaftPlan {
  // Dłubanka pływa dopiero w całości.
  if (plan.canoe) return built.length === canoeParts.length ? plan : { ...plan, deck: [] };
  const has = (kind: RaftPart, cell: number) => built.includes(`${kind}:${cell}`);
  const deck = plan.deck.filter((cell) => built.includes(floorId(plan, cell))), of = (cells: readonly number[] = []) => cells.filter((cell) => deck.includes(cell)), bamboo = of(plan.bamboo), shell = of(plan.shell);
  return { deck, ...(bamboo.length && { bamboo }), ...(shell.length && { shell }), strong: plan.strong.filter((cell) => has("strong", cell)), tops: Object.fromEntries(Object.entries(plan.tops).filter(([cell, kind]) => has(kind, Number(cell)))) };
}
/** Tratwa w budowie też pływa, gdy ma dość pokładu i napęd. */
export const seaworthy = (raft: Pick<Raft, "plan" | "built">) => raftProblem(builtPlan(raft)) === null;

export interface RaftTraits {
  /** Ile uszkodzeń wytrzyma kadłub. */
  hull: number;
  /** Metry na sekundę pełną mocą. */
  speed: number;
  /** Radiany na sekundę. */
  turning: number;
  /** Mniej więcej tyle metrów od środka jest do burty. */
  radius: number;
}
export const HULL = { deck: 15, bamboo: 10, shell: 30, strong: 20 };
/** Bambusowe pole waży tyle co ta część pola z kłód. */
const BAMBOO_WEIGHT = 0.6, SHELL_WEIGHT = 0.5;
const POWER: Partial<Record<TopKind, number>> = { oar: 3, sail: 12, palmSail: 7, engine: 26 }, WEIGHT: Partial<Record<TopKind, number>> = { sail: 0.4, palmSail: 0.4, cabin: 0.6, engine: 0.5, chest: 0.4 };
export const MAX_SPEED = 13;
const count = (plan: RaftPlan, kind: TopKind) => Object.values(plan.tops).filter((one) => one === kind).length;

/** Osiągi: napęd rozpędza, a każde pole i ładunek spowalniają i utrudniają skręt. Silnik bez paliwa jest tylko ciężarem. */
export function traitsOf(plan: RaftPlan, fueled = true): RaftTraits {
  if (plan.canoe) return { ...CANOE.traits, hull: plan.deck.length ? CANOE.traits.hull : 0 };
  const kinds = Object.values(plan.tops), light = plan.bamboo?.length ?? 0, smooth = plan.shell?.length ?? 0, weight = Math.max(1, plan.deck.length - light * (1 - BAMBOO_WEIGHT) - smooth * (1 - SHELL_WEIGHT) + plan.strong.length * 0.3 + kinds.reduce((sum, kind) => sum + (WEIGHT[kind] ?? 0), 0));
  const power = kinds.reduce((sum, kind) => sum + (kind === "engine" && !fueled ? 0 : POWER[kind] ?? 0), 0), { width, length } = extent(plan);
  return {
    hull: (plan.deck.length - light - smooth) * HULL.deck + light * HULL.bamboo + smooth * HULL.shell + plan.strong.length * HULL.strong,
    speed: Math.min(MAX_SPEED, 1.5 + 2.2 * Math.sqrt(power / weight ** 0.6)),
    turning: (0.8 + 0.12 * Math.min(4, count(plan, "oar")) + (count(plan, "rudder") ? 0.7 : 0)) * (MIN_DECK / Math.max(MIN_DECK, weight)) ** 0.35,
    radius: (width + length) / 4 + 0.1,
  };
}
export const builtTraits = (raft: Pick<Raft, "plan" | "built" | "fuel">) => traitsOf(builtPlan(raft), (raft.fuel ?? 0) > 0);
export const hasEngine = (raft: Pick<Raft, "built">) => raft.built.some((id) => id.startsWith("engine:"));
export const hasCabin = (raft: Pick<Raft, "built">) => raft.built.some((id) => id.startsWith("cabin:"));

/** Ile miejsc na rzeczy mają razem gotowe skrzynie na pokładzie. */
export const cargoSlots = (raft: Pick<Raft, "built">) => raft.built.filter((id) => id.startsWith("chest:")).length * RAFT_CHEST;

/** Tyle wzmocnionych pól wytrzyma ocean. Liczy się też kadłub łodzi. */
export const OCEAN_DECK = 6;
/** Czego potrzebuje tratwa, żeby wrócić nią do domu. */
export function homeNeeds(raft: Pick<Raft, "plan" | "built">): { kind: RaftPart; have: number; wanted: number }[] {
  const plan = builtPlan(raft);
  return [{ kind: "strong", have: plan.strong.length + (plan.shell?.length ?? 0), wanted: OCEAN_DECK }, ...(["sail", "rudder", "cabin"] as const).map((kind) => ({ kind, have: count(plan, kind), wanted: 1 }))];
}
export const oceanGoing = (raft: Pick<Raft, "plan" | "built">) => seaworthy(raft) && homeNeeds(raft).every(({ have, wanted }) => have >= wanted);

/** Środek pokładu na siatce, w polach. Wokół niego tratwa się obraca. */
function middle(deck: readonly number[]): { c: number; r: number } {
  if (deck.length === 0) return { c: (PAGE - 1) / 2, r: (ROWS - 1) / 2 };
  const cs = deck.map(column), rs = deck.map(rowOf);
  return { c: (Math.min(...cs) + Math.max(...cs)) / 2, r: (Math.min(...rs) + Math.max(...rs)) / 2 };
}
/** Szerokość i długość pokładu w metrach. */
export function extent({ deck }: RaftPlan): { width: number; length: number } {
  const cs = deck.map(column), rs = deck.map(rowOf), span = (all: number[]) => (all.length ? Math.max(...all) - Math.min(...all) + 1 : 0) * DECK;
  return { width: span(cs), length: span(rs) };
}
/** Środek pola względem środka tratwy. Dziób patrzy w stronę rosnącego z, a prawa strona planu to malejące x. */
export function deckCenter(plan: RaftPlan, cell: number): Position {
  const { c, r } = middle(plan.deck);
  return { x: (c - column(cell)) * DECK, z: (r - rowOf(cell)) * DECK };
}
/** Pole pod punktem względem środka tratwy albo -1. */
export function cellUnderDeck(plan: RaftPlan, { x, z }: Position): number {
  const { c, r } = middle(plan.deck);
  return deckAt(Math.round(c - x / DECK), Math.round(r - z / DECK));
}
type Spot = Position & { turn: number };
/** Środki pól na mapie świata. */
export const deckSpots = (plan: RaftPlan, place: Spot) => plan.deck.map((cell) => fromPlan(place, deckCenter(plan, cell)));
/** Po zmianie planu środek się przesuwa, ale stare pola zostają na swoim miejscu. */
export function movedPlace(from: RaftPlan, to: RaftPlan, place: Spot): Position {
  const a = middle(from.deck), b = middle(to.deck);
  return fromPlan(place, { x: (a.c - b.c) * DECK, z: (a.r - b.r) * DECK });
}
/** Pole, na którym stoi sternik: przy sterze, a bez niego możliwie z tyłu i pośrodku. */
export function helmCell(plan: RaftPlan): number {
  const free = plan.deck.filter((cell) => !blocks(plan.tops[cell])), { c } = middle(plan.deck);
  const score = (cell: number) => (plan.tops[cell] === "rudder" ? 100 : 0) + rowOf(cell) * 10 - Math.abs(column(cell) - c) - (plan.tops[cell] === "oar" ? 5 : 0);
  return (free.length ? free : plan.deck).reduce((best, cell) => (score(cell) > score(best) ? cell : best));
}

/** Jedyny plan dłubanki. */
export const canoePlan: RaftPlan = { deck: [2, 3, 4].map((row) => deckAt(2, row)), strong: [], tops: {}, canoe: true };
const block = (left: number, top: number, width: number, height: number) => Array.from({ length: width * height }, (_, i) => deckAt(left + (i % width), top + Math.floor(i / width)));
const tops = (list: readonly (readonly [number, number, TopKind])[]) => Object.fromEntries(list.map(([c, r, kind]) => [deckAt(c, r), kind]));
/** Gotowe plany, od najtańszego. */
export const raftTemplates = {
  small: { name: "Mała", plan: tidyRaft({ deck: block(1, 3, 2, 2), strong: [], tops: tops([[1, 3, "oar"], [2, 3, "oar"]]) }) },
  home: { name: "Do domu", plan: tidyRaft({ deck: block(1, 2, 3, 3), strong: [...block(1, 2, 1, 3), ...block(3, 2, 1, 3)], tops: tops([[2, 2, "sail"], [1, 3, "oar"], [2, 3, "cabin"], [3, 3, "oar"], [2, 4, "rudder"]]) }) },
  big: { name: "Wielka", plan: tidyRaft({ deck: block(1, 0, 3, 6), strong: [...block(1, 0, 1, 6), ...block(3, 0, 1, 6)], tops: tops([[2, 0, "sail"], [1, 1, "cabin"], [2, 1, "cabin"], [3, 1, "cabin"], [2, 3, "sail"], [1, 3, "oar"], [3, 3, "oar"], [1, 4, "chest"], [3, 4, "chest"], [1, 5, "engine"], [2, 5, "rudder"]]) }) },
} as const;
export type RaftTemplate = keyof typeof raftTemplates;
/** Gotowa, sprawna tratwa według planu. */
export const finished = (plan: RaftPlan) => ({ plan, built: raftPieces(plan).map(({ id }) => id), hull: traitsOf(plan).hull, food: 0, cargo: [] as InventorySlot[], ...(Object.values(plan.tops).includes("engine") && { fuel: SEA.tank }) });
