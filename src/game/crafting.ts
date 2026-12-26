import { makeOf, makes } from "./data/upkeep";
import { gatherNodes } from "./data/nodes";
import { items, type ItemId } from "./data/items";
import { recipes, type BuildingId, type RecipeId } from "./data/recipes";
import { needsList, type Needs } from "./parts";
import type { GameState } from "./state";
import { atStation, containersNearby, countOwned, hasTool, isHearth } from "./effects";

// Wytwarzanie razem z półproduktami: kto chce siekierę, a ma same włókna, ten nie musi osobno zlecać sznurka i liny.

/** Receptury, z których powstaje materiał, od podstawowej. */
const makers = new Map<ItemId, RecipeId[]>();
for (const id of Object.keys(recipes) as RecipeId[]) {
  const { category, result } = recipes[id];
  if (category === "materials" && result.kind === "item") makers.set(result.id, [...(makers.get(result.id) ?? []), id]);
}
/** To, co można też po prostu znaleźć. Gdy tego brakuje, gracz ma iść zbierać. */
const found: ReadonlySet<ItemId> = new Set<ItemId>([...gatherNodes.stickPile.gives, ...gatherNodes.fiberPlant.gives]);

export interface CraftPlan {
  /** Kolejne receptury, na końcu ta zlecona. */
  steps: { id: RecipeId; times: number }[];
  /** Ile materiałów zniknie z ekwipunku i pojemników obok. */
  spent: Needs;
  /** Co zostanie z półproduktów robionych po kilka sztuk. */
  spare: Needs;
  /** Czego brakuje, sprowadzone do rzeczy, które się zbiera. */
  missing: Needs;
  /** Brakujące narzędzia. */
  tools: ItemId[];
  work: number;
}

/** Co gracz ma pod ręką: rzeczy i stanowiska. */
interface Around { owned(id: ItemId): number; tool(id: ItemId): boolean; near(id: BuildingId): boolean }
interface Draft { stock: Map<ItemId, number>; made: Map<ItemId, number>; steps: Map<RecipeId, number>; missing: Needs }
const copy = (d: Draft): Draft => ({ stock: new Map(d.stock), made: new Map(d.made), steps: new Map(d.steps), missing: { ...d.missing } });
const short = (needs: Needs) => needsList(needs).reduce((sum, [, count]) => sum + count, 0);

/** Zabiera materiał z tego, co już zrobione, potem z zapasów, a resztę dorabia. */
function take(draft: Draft, id: ItemId, wanted: number, around: Around): Draft {
  let left = wanted, next = draft;
  const use = (from: Map<ItemId, number>, have: number) => { const part = Math.min(left, have); from.set(id, have - part); left -= part; }, { owned, near } = around;
  use(next.made, next.made.get(id) ?? 0);
  use(next.stock, next.stock.get(id) ?? owned(id));
  if (left === 0) return next;
  // Bez noża włókien z liany nie będzie, ale można je zebrać z trawy.
  // Półprodukt ze stanowiska powstanie po drodze tylko wtedy, gdy ono stoi obok. Z kilku sposobów wygrywa najoszczędniejszy, na który są narzędzia.
  const options = (makers.get(id) ?? []).filter((one) => !recipes[one].station || near(recipes[one].station)), ready = options.filter((one) => (recipes[one].tools ?? []).every(around.tool));
  const thrifty = ready.sort((a, b) => (recipes[b].count ?? 1) - (recipes[a].count ?? 1));
  const maker = thrifty.find((one) => short(make(copy(next), one, Math.ceil(left / (recipes[one].count ?? 1)), around).missing) === short(next.missing)) ?? (options[0] && ready.includes(options[0]) ? options[0] : thrifty[0]) ?? options[0];
  if (maker && !(found.has(id) && ready.length === 0)) {
    const { count = 1 } = recipes[maker], times = Math.ceil(left / count), tried = make(copy(next), maker, times, around);
    if (short(tried.missing) === short(next.missing) || !found.has(id)) {
      next = tried;
      next.made.set(id, (next.made.get(id) ?? 0) + times * count - left);
      return next;
    }
  }
  next.missing[id] = (next.missing[id] ?? 0) + left;
  return next;
}
/** Jedna receptura. Z zamienników wybiera pierwszy, na który wystarczy. */
function make(draft: Draft, id: RecipeId, times: number, around: Around, set?: number): Draft {
  const { requirements, or = [] } = recipes[id], sets = [requirements, ...or];
  const tried = (set === undefined ? sets : [sets[set] ?? requirements]).map((needs) => needsList(needs).reduce((next, [item, count]) => take(next, item, count * times, around), copy(draft)));
  const best = tried.find((one) => short(one.missing) === short(draft.missing)) ?? tried[0]!;
  // Zlecenie trafia na koniec, bo najpierw powstają składniki.
  const before = best.steps.get(id) ?? 0;
  best.steps.delete(id);
  best.steps.set(id, before + times);
  return best;
}

/** Zapasy obok gracza policzone raz na stan gry, bo księga pyta o nie tysiące razy, a skrzyń mogą być setki. Stan nigdy się nie zmienia, tylko powstaje nowy. */
const counted = new WeakMap<GameState, Map<ItemId, number>>();
function stockOf(state: GameState): Map<ItemId, number> {
  let stock = counted.get(state);
  if (!stock) {
    stock = new Map();
    for (const list of [state.inventory, ...containersNearby(state).map((box) => box.items)]) for (const { id, quantity } of list) stock.set(id, (stock.get(id) ?? 0) + quantity);
    counted.set(state, stock);
  }
  return stock;
}
/** To samo co `countOwned`, ale z pamięcią. Tylko dla gotowego stanu, nigdy dla tego, który akcja właśnie zmienia. */
/** Ile gracz ma wyników tej receptury: metalowy nóż nie liczy się jako kamienny. */
export function ownedOf(state: GameState, id: RecipeId): number {
  const { result, wear } = recipes[id];
  if (result.kind !== "item") return 0;
  const make = makeOf(result.id, wear);
  return !makes[result.id] ? ownedNow(state, result.id) : [state.inventory, ...containersNearby(state).map((box) => box.items)].flat().filter((one) => one.id === result.id && one.make === make).length;
}
export const ownedNow = (state: GameState, id: ItemId): number => (items[id].heavy ? countOwned(state, id) : stockOf(state).get(id) ?? 0);
const aroundPlayer = (state: GameState): Around => {
  const owned = (id: ItemId) => ownedNow(state, id);
  return { owned, tool: (id) => owned(id) > 0 || hasTool({ ...state, stores: [], boats: [] }, id), near: (id) => atStation(state, id) };
};
const planFrom = (draft: Draft, { owned, tool }: Around): CraftPlan => {
  const positive = (list: Iterable<readonly [ItemId, number]>): Needs => Object.fromEntries([...list].filter(([, count]) => count > 0));
  const steps = [...draft.steps].map(([id, times]) => ({ id, times }));
  return {
    steps, missing: draft.missing, spare: positive(draft.made), spent: positive([...draft.stock].map(([id, left]) => [id, owned(id) - left] as const)),
    tools: [...new Set(steps.flatMap(({ id }) => recipes[id].tools ?? []))].filter((id) => !tool(id)),
    work: steps.reduce((sum, { id, times }) => sum + recipes[id].work * times, 0),
  };
};
const empty = (): Draft => ({ stock: new Map(), made: new Map(), steps: new Map(), missing: {} });

/** Jak zrobić tę rzecz z tego, co gracz ma teraz. `set` wybiera zestaw składników, gdy gracz sam je ułożył. */
export function planCraft(state: GameState, id: RecipeId, times = 1, set?: number): CraftPlan {
  const around = aroundPlayer(state);
  return planFrom(make(empty(), id, times, around, set), around);
}
/** Jak zebrać podane materiały, na przykład na części tratwy. */
export function planNeeds(state: GameState, needs: Needs): CraftPlan {
  const around = aroundPlayer(state);
  return planFrom(needsList(needs).reduce((draft, [id, count]) => take(draft, id, count, around), empty()), around);
}
/** Ile razy naraz da się to zrobić, najwyżej `limit`. */
export function mostTimes(state: GameState, id: RecipeId, limit: number): number {
  let times = 0;
  while (times < limit && short(planCraft(state, id, times + 1).missing) === 0) times++;
  return times;
}
/** Materiały i jedzenie można robić po kilka naraz, resztę po jednej. */
export const AT_ONCE = 10;
export const inBulk = (id: RecipeId) => ["materials", "food"].includes(recipes[id].category);
/** Ile zużywa się narzędzie, którym robi się tę recepturę podaną liczbę razy. */
export const craftWear = (tool: ItemId, times: number) => (items[tool].wear?.craft ?? 0) * times;
/** Stanowisko, przy którym powstaje materiał, jeśli jakieś jest potrzebne. */
/** Czy tę rzecz robi się w oknie stanowiska, a nie z księgi: przy piecu, warsztacie, krośnie. Przy ogniskach jest gotowanie. */
export const atWindow = (id: RecipeId): boolean => { const { station } = recipes[id]; return station !== undefined && !isHearth(station); };
/** Receptura z siatki, z której powstaje półprodukt, albo null. */
export const benchFor = (id: ItemId): RecipeId | null => (makers.get(id) ?? []).find((one) => !atWindow(one) && !(recipes[one].category === "food" && recipes[one].station)) ?? null;
/** Co robi się przy tym stanowisku. */
export const madeAt = (id: BuildingId): RecipeId[] => (Object.keys(recipes) as RecipeId[]).filter((one) => atWindow(one) && recipes[one].station === id);
export const stationOf = (id: ItemId): BuildingId | undefined => { const maker = makers.get(id)?.[0]; return maker && recipes[maker].station; };
