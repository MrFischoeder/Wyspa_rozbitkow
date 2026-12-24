import { isMedicine, items, type ItemId } from "./data/items";
import { recipes, type BuildingId, type RecipeId } from "./data/recipes";
import { needsList, type Needs } from "./parts";
import { handOver, type Feet } from "./shooting";
import type { GameState } from "./state";
import { addItem, atStation, bagRoom, chance, countOwned, hasTool, spend, spills, takeTurn, useTool, type Rejection, type TurnResult } from "./turn";

// Tryb gotowania: gracz sam dobiera składniki, a potem zdejmuje garnek z ognia w dobrej chwili. Ruch ognia to czyste liczenie, bez rysowania.

export const COOKING = {
  /** Najwięcej składników naraz. */
  pot: 4,
  /** Tyle dania przybywa na sekundę przy równym ogniu, a podmuchy zmieniają tempo. */
  pace: 0.15, gust: [0.55, 1.75], change: [0.5, 1.2],
  /** Od kiedy danie jest gotowe, kiedy wychodzi najlepiej i kiedy się przypala. */
  ready: 0.6, best: [0.74, 0.85], burnt: 0.97,
  /** Szansa na drugą sztukę, gdy na ogniu jest jedna i wyszła najlepiej. */
  luck: 30, mush: 25,
};
export type Quality = "good" | "best" | "burnt";

const isFood = (id: ItemId) => (items[id].category === "food" && !isMedicine(id)) || id === "sweetPotato" || id === "corn" || id === "salt";
/** Przy tych stanowiskach gotuje się samemu. Kamienny piec pracuje bez pilnowania, więc robi z receptur. */
const hearths: ReadonlySet<BuildingId | undefined> = new Set(["campfire", "fireRing", "spit", "tripod", "kitchen"]);
const cooked = (Object.keys(recipes) as RecipeId[]).filter((id) => recipes[id].category === "food" && hearths.has(recipes[id].station));
const sets = cooked.flatMap((id) => [recipes[id].requirements, ...(recipes[id].or ?? [])].map((needs) => ({ id, needs, food: needsList(needs).filter(([item]) => isFood(item)) })));
/** Co w ogóle można włożyć do garnka. */
export const ingredients: readonly ItemId[] = [...new Set(sets.flatMap(({ food }) => food.map(([id]) => id)))];

const tally = (pot: readonly ItemId[]) => pot.reduce<Needs>((sum, id) => ({ ...sum, [id]: (sum[id] ?? 0) + 1 }), {});
/** Które danie wychodzi z tych składników. Null, gdy żadne. */
export function dishOf(pot: readonly ItemId[]): { id: RecipeId; needs: Needs } | null {
  const have = tally(pot);
  return sets.find(({ food }) => food.length === Object.keys(have).length && food.every(([id, count]) => have[id] === count)) ?? null;
}

/** Czego brakuje, żeby postawić to na ogniu. */
export function cookProblem(state: GameState, pot: readonly ItemId[]): Rejection | null {
  const dish = dishOf(pot), { station = "tripod", tools = [] } = dish ? { station: recipes[dish.id].station, tools: recipes[dish.id].tools ?? [] } : {};
  if (pot.length === 0 || pot.length > COOKING.pot || (!dish && pot.length < 2)) return "missingMaterials";
  if (state.sailing !== null || state.site !== null) return "notHere";
  if (!atStation(state, station)) return station === "kitchen" ? "needsKitchen" : station === "tripod" ? "needsTripod" : station === "spit" ? "needsSpit" : station === "fireRing" ? "needsRing" : "needsCampfire";
  if (tools.some((id) => !hasTool(state, id))) return "missingTools";
  return needsList(dish?.needs ?? tally(pot)).some(([id, count]) => countOwned(state, id) < count) ? "missingMaterials" : null;
}

/** Danie zdjęte z ognia. Nieznana mieszanka daje breję, a przypalone jedzenie ledwo da się zjeść. */
export function cook(state: GameState, pot: readonly ItemId[], quality: Quality, feet?: Feet): TurnResult {
  const dish = dishOf(pot), recipe = dish && recipes[dish.id];
  return takeTurn(state, { work: recipe?.work ?? COOKING.mush }, (turn) => {
    const problem = cookProblem(state, pot);
    if (problem) return problem;
    for (const [id, count] of needsList(dish?.needs ?? tally(pot))) if (!spend(turn, id, count)) return "missingMaterials";
    for (const tool of recipe?.tools ?? []) if (countOwned(turn.state, tool) > 0) useTool(turn, tool, items[tool].wear?.craft ?? 0);
    const made = quality === "burnt" ? "burntMeal" : recipe?.result.kind === "item" ? recipe.result.id : "mush", count = quality === "burnt" ? 1 : recipe?.count ?? 1;
    if (!handOver(turn, made, count, feet)) return "inventoryFull";
    if (made === "water" && spills(state, turn.state)) return "needsVessel";
    // Woda i breja nie wychodzą lepiej, choćby stały na ogniu idealnie długo.
    const extra = quality === "best" && dish && made !== "water" && (count > 1 || chance(turn, COOKING.luck)) && bagRoom(turn.state, made) > 0 && addItem(turn, made, 1);
    turn.state.stats.itemsCrafted++;
    turn.events.push({ type: "cooked", itemId: made, quantity: count + (extra ? 1 : 0), quality });
  });
}
/** Składniki, które gracz ma przy sobie i w pojemnikach obok. */
export const pantry = (state: GameState): [ItemId, number][] => ingredients.map((id): [ItemId, number] => [id, countOwned(state, id)]).filter(([, count]) => count > 0);
/** Czy przy ogniu jest co robić. */
export const canCook = (state: GameState) => state.sailing === null && state.site === null && atStation(state, "campfire") && pantry(state).some(([id]) => cookProblem(state, [id]) === null || (id !== "water" && id !== "rawWater" && atStation(state, "tripod")));

type Rng = () => number;
export interface Stove { done: number; gust: number; left: number }
const between = (rng: Rng, [from, to]: readonly number[]) => from! + rng() * (to! - from!);
export const lightStove = (rng: Rng): Stove => ({ done: 0, gust: between(rng, COOKING.gust), left: between(rng, COOKING.change) });
export function stoveOn(from: Stove, dt: number, rng: Rng): Stove {
  const now = { ...from, done: from.done + dt * COOKING.pace * from.gust, left: from.left - dt };
  return now.left > 0 ? now : { ...now, gust: between(rng, COOKING.gust), left: between(rng, COOKING.change) };
}
/** Co wyjdzie, gdy zdjąć danie teraz. Null, gdy jest jeszcze surowe. */
export const verdict = ({ done }: Stove): Quality | null => (done < COOKING.ready ? null : done >= COOKING.burnt ? "burnt" : done >= COOKING.best[0]! && done <= COOKING.best[1]! ? "best" : "good");
