import type { SaveStore } from "../src/game/save";
import { ERUPTION } from "../src/game/data/balance";
import { milestoneIds } from "../src/game/data/milestones";
import { recipes, type BuildingId, type RecipeId } from "../src/game/data/recipes";
import { doze, wakesUp } from "../src/game/night";
import { finished, raftTemplates, type RaftTemplate } from "../src/game/raftPlan";
import { newGame, type Building, type GameState, type Raft } from "../src/game/state";
import type { GameEvent, TurnResult } from "../src/game/turn";

/** Zamrożony stan: każda próba zmiany zamiast kopiowania kończy się błędem. */
export function freeze<T>(value: T): T {
  if (typeof value === "object" && value !== null) Object.values(value).forEach(freeze);
  return Object.freeze(value);
}

/** Wulkan stoi tak, jak po wczytaniu dawnego zapisu. */
export function game(changes: Partial<GameState> = {}): GameState {
  // Zasady liczymy w dawnym świecie. Podział surowców na wyspy ma własny test.
  const { split: _split, deep: _deep, ...old } = newGame(1);
  return freeze({ ...old, sprouts: [], weather: "cloudy" as const, position: { x: 0, z: 0 }, milestones: [...milestoneIds], mastered: Object.keys(recipes) as RecipeId[], stormDay: (changes.day ?? 1) + 3, volcano: ERUPTION.migrated * 24 * 60, ...changes });
}

/** Nowe narzędzia, których wymaga większość robót. */
export const tools = (["axe", "knife", "hammer"] as const).map((id) => ({ id, quantity: 1 }));

/** Budowla kilka kroków od gracza z `game()`. */
export const nearby = (id: BuildingId, zone = 0): Building => ({ id, zone, x: 3, z: 0, turn: 0 });

/** Gotowa tratwa według jednego z planów. */
export const raftOf = (name: RaftTemplate = "small", changes: Partial<Raft> = {}): Raft => ({ ...finished(raftTemplates[name].plan), zone: 0, x: 0, z: 0, turn: 0, ...changes });

export function eventsOf<T extends GameEvent["type"]>(result: TurnResult, type: T) {
  return result.events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
}

export function rejection(result: TurnResult): string | undefined {
  return eventsOf(result, "actionRejected")[0]?.reason;
}

export const seeds = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

/** Cały sen, aż postać sama się obudzi. Zdarzenia ze wszystkich kawałków są razem. */
export function sleep(state: GameState, step?: number): TurnResult {
  const events: GameEvent[] = [];
  for (;;) {
    const result = doze(state, step);
    events.push(...result.events);
    state = result.state;
    if (wakesUp(result)) return { state, events };
  }
}

/** Pamięć zapisu zamiast tej z przeglądarki. */
export function memoryStore(): SaveStore {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}
