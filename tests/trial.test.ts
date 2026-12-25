import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { drop, wait } from "../src/game/actions";
import { SLOTS, TRIAL } from "../src/game/data/balance";
import { items, type ItemId } from "../src/game/data/items";
import { bagRoom, bagSlots, bagUsed, pileSize, put } from "../src/game/effects";
import { loadGame, saveGame } from "../src/game/save";
import { countItem } from "../src/game/turn";
import { game, memoryStore } from "./helpers";

describe("tryb testowy: wielkie stosy i więcej miejsc", () => {
  const usual = { ...SLOTS }, stack = TRIAL.stack;
  beforeAll(() => { SLOTS.pockets = 24; TRIAL.stack = 20; });
  afterAll(() => { SLOTS.pockets = usual.pockets; TRIAL.stack = stack; });
  const ids = Object.keys(items) as ItemId[], loose = ids.filter((id) => !items[id].heavy && !items[id].carry);

  it("każda rzecz oprócz plecaków i ciężarów układa się co najmniej po 20", () => {
    for (const id of loose) expect(pileSize(id), id).toBeGreaterThanOrEqual(20);
    expect(bagSlots(game({ inventory: [] }))).toBe(24);
  });
  it("dwadzieścia noży zajmuje jedno miejsce, a każdy zachowuje swój stan", () => {
    const inventory = [{ id: "knife" as const, quantity: 1, wear: 40 }];
    put(inventory, "knife", 19);
    const state = game({ inventory });
    expect([bagUsed(state), bagRoom(state, "knife"), countItem(state, "knife")]).toEqual([1, 23 * 20, 20]);
    expect(state.inventory.filter(({ wear }) => wear === 40)).toHaveLength(1);
    const more = structuredClone(inventory);
    put(more, "knife", 1);
    expect(bagUsed(game({ inventory: more }))).toBe(2);
    expect(countItem(drop(state, "knife").state, "knife")).toBe(19);
  });
  it("plecak pełen narzędzi przechodzi przez zapis", () => {
    const inventory: { id: ItemId; quantity: number }[] = [];
    put(inventory, "needle", 90);
    put(inventory, "axe", 90);
    const store = memoryStore(), state = wait(game({ inventory }), 1).state;
    saveGame(store, state);
    expect(loadGame(store)?.inventory).toEqual(state.inventory);
  });
});
