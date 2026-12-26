import { milestoneIds, milestones, TECH_TREE, type MilestoneId } from "./data/milestones";
import type { RecipeId } from "./data/recipes";
import { isFurnace, type TurnResult } from "./effects";
import type { GameState } from "./state";

const teacher = new Map<RecipeId, MilestoneId>(milestoneIds.flatMap((id) => milestones[id].unlocks.map((recipe) => [recipe, id] as const)));

/** Krok, który odkrywa recepturę. Bez kroku gracz zna ją od początku. */
export const taughtBy = (id: RecipeId): MilestoneId | undefined => teacher.get(id);
export const knows = (state: GameState, id: RecipeId): boolean => { const step = TECH_TREE.on ? teacher.get(id) : undefined; return !step || state.milestones.includes(step); };

const isReached = ({ state, events }: TurnResult, id: MilestoneId): boolean => {
  const { made = [], built = [], house } = milestones[id];
  return events.some((event) => event.type === "itemCrafted" && made.includes(event.itemId)) || state.buildings.some((one) => (!one.cold || isFurnace(one.id)) && built.includes(one.id)) || (house === true && state.houses.some((one) => one.built.length > 0));
};

/** Dopisuje kroki, które gracz właśnie zrobił. Raz zrobiony zostaje na zawsze, nawet gdy narzędzie się zużyje. */
export function reachMilestones(turn: TurnResult): void {
  for (const id of milestoneIds) {
    if (turn.state.milestones.includes(id) || !isReached(turn, id)) continue;
    turn.state.milestones.push(id);
    turn.events.push({ type: "milestoneReached", id });
  }
}
