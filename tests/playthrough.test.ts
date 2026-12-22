import { describe, expect, it } from "vitest";
import { consume, craft, drink, isRaftReady, launchRaft, move, rest, search, supplyRaft } from "../src/game/actions";
import { INVENTORY_SLOTS, RAFT } from "../src/game/data/balance";
import { items, type ItemId } from "../src/game/data/items";
import { recipes, type RecipeId } from "../src/game/data/recipes";
import { endDay } from "../src/game/night";
import { loadGame, saveGame } from "../src/game/save";
import { newGame, type GameState } from "../src/game/state";
import { countItem, type TurnResult } from "../src/game/turn";
import { createRng } from "../src/game/rng";
import { freeze, rejection, seeds } from "./helpers";

const HILL = 7;
const BAMBOO = 8;
const LAKE = 13;

function stepTowards(state: GameState, target: number): TurnResult {
  const rows = Math.floor(target / 5) - Math.floor(state.zone / 5);
  const columns = (target % 5) - (state.zone % 5);
  return move(state, state.zone + (columns !== 0 ? Math.sign(columns) : Math.sign(rows) * 5));
}

/** Prosty gracz: mieszka między wzgórzem, bambusami i jeziorem. Korzysta tylko z akcji dostępnych dla człowieka. */
function play(state: GameState): TurnResult {
  const has = (id: ItemId) => countItem(state, id);
  if (isRaftReady(state)) return launchRaft(state);
  if (state.hunger < 60) {
    const food = (["fish", "coconut", "berries"] as const).find((id) => has(id) > 0);
    if (food) return consume(state, food);
  }
  if (state.thirst < 50 && has("water")) return consume(state, "water");
  for (const tool of RAFT.tools) {
    if (has(tool)) continue;
    const result = craft(state, tool as RecipeId);
    if (!rejection(result)) return result;
  }
  if (RAFT.tools.every((id) => has(id) > 0)) {
    for (const id of ["wood", "rope"] as const) {
      if (has(id) && state.raft[id] < RAFT.materials[id]) return supplyRaft(state, id);
    }
  }
  if (state.energy === 0) return endDay(state);
  if (state.thirst < 50) return state.zone === LAKE ? drink(state) : stepTowards(state, LAKE);
  if (state.hunger < 60) return state.zone === LAKE ? search(state, "food") : stepTowards(state, LAKE);
  const stoneNeeded = (has("axe") ? 0 : 2) + (has("knife") ? 0 : 2);
  const target = has("stone") < stoneNeeded ? HILL : BAMBOO;
  return state.zone === target ? search(state, "materials") : stepTowards(state, target);
}

function playToEnd(seed: number): GameState {
  let state = freeze(newGame(seed));
  for (let turn = 0; turn < 2000 && state.status === "playing"; turn++) {
    const result = play(state);
    expect(rejection(result)).toBeUndefined();
    state = freeze(result.state);
  }
  return state;
}

describe("cała rozgrywka", () => {
  it("automatyczny gracz wygrywa zwykłymi akcjami", () => {
    const games = seeds(200).map(playToEnd);
    expect(games.every((g) => g.status !== "playing")).toBe(true);
    const won = games.filter((g) => g.status === "won");
    if (process.env.BALANCE) {
      const days = won.map((g) => g.day).sort((a, b) => a - b);
      console.log(`wygrane ${won.length}/200, dni: ${days[0]} - mediana ${days[days.length >> 1]} - ${days.at(-1)}`);
    }
    expect(won.length).toBeGreaterThan(150);
  });
  it("ten sam seed i te same ruchy dają ten sam wynik", () => {
    expect(playToEnd(11)).toEqual(playToEnd(11));
  });
  it("bierny gracz ginie", () => {
    let state = newGame(3);
    for (let day = 0; day < 60 && state.status === "playing"; day++) state = endDay(state).state;
    expect(state.status).toBe("lost");
  });
});

it("przypadkowe klikanie nigdy nie psuje stanu", () => {
  for (const seed of seeds(150)) {
    const random = createRng(seed * 7919);
    const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
    let state = freeze(newGame(seed));
    for (let turn = 0; turn < 300 && state.status === "playing"; turn++) {
      const result = pick([
        () => move(state, Math.floor(random() * 25)),
        () => move(state, state.zone + pick([1, -1, 5, -5])),
        () => search(state, pick(["food", "materials"])),
        () => drink(state),
        () => rest(state),
        () => consume(state, pick(Object.keys(items) as ItemId[])),
        () => craft(state, pick(Object.keys(recipes) as RecipeId[])),
        () => supplyRaft(state, pick(["wood", "rope"])),
        () => launchRaft(state),
        () => endDay(state),
      ])();
      if (rejection(result)) expect(result.state).toBe(state);
      state = freeze(result.state);
      expect(state.inventory.length).toBeLessThanOrEqual(INVENTORY_SLOTS);
      if (state.status === "playing") {
        // Walidacja zapisu sprawdza przy okazji zakresy wszystkich liczb.
        let saved = "";
        const store = { getItem: () => saved, setItem: (_: string, v: string) => { saved = v; }, removeItem: () => {} };
        saveGame(store, state);
        expect(loadGame(store)).toEqual(state);
      }
    }
  }
});
