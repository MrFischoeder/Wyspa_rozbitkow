import { describe, expect, it } from "vitest";
import { craft } from "../src/game/actions";
import { GRID, hasPattern, isMastered, layoutOf, layoutsOf, needsOf, readGrid, type Cells } from "../src/game/bench";
import { isHearth } from "../src/game/effects";
import type { ItemId } from "../src/game/data/items";
import { recipes, type RecipeId } from "../src/game/data/recipes";
import { loadGame, saveGame, SAVE_KEY } from "../src/game/save";
import { game, memoryStore } from "./helpers";

const ids = Object.keys(recipes) as RecipeId[], toolsOf = (id: RecipeId) => recipes[id].tools ?? [];
const grid = (...at: [number, ItemId][]): Cells => Array.from({ length: GRID.cells }, (_, i) => at.find(([spot]) => spot === i)?.[1] ?? null);

describe("siatka craftingu", () => {
  it("układ ma każda receptura poza daniami, które wrzuca się do garnka", () => {
    for (const id of ids) expect(hasPattern(id), id).toBe(!(recipes[id].category === "food" && recipes[id].station !== undefined && isHearth(recipes[id].station!)));
  });
  it("na polach leży dokładnie tyle, ile prosi receptura, a narzędzia mieszczą się na dwóch polach", () => {
    for (const id of ids.filter(hasPattern)) {
      expect(toolsOf(id).length, id).toBeLessThanOrEqual(GRID.tools);
      for (const { cells, counts, set } of layoutsOf(id)) {
        const sum: Partial<Record<ItemId, number>> = {};
        cells.forEach((item, i) => { if (item) sum[item] = (sum[item] ?? 0) + counts[i]!; });
        expect(sum, `${id} ${set}`).toEqual(needsOf(id, set));
      }
    }
  });
  it("każdy układ daje jedną rzecz", () => {
    for (const id of ids.filter(hasPattern)) for (const layout of layoutsOf(id)) {
      const reading = readGrid(layout.cells, [...toolsOf(id)].reverse());
      expect(reading, `${id} ${layout.set}`).toMatchObject({ kind: "match", layout: { id, set: layout.set } });
    }
  });
  it("ostrze to dwa kamienie obok siebie, w dowolnym miejscu siatki", () => {
    for (const at of [0, 1, 4, 7]) expect(readGrid(grid([at, "stone"], [at + 1, "stone"]), [])).toMatchObject({ kind: "match", layout: { id: "blade" } });
    // Pole na końcu rzędu nie sąsiaduje z początkiem następnego.
    expect(readGrid(grid([2, "stone"], [3, "stone"]), []).kind).toBe("order");
    expect(readGrid(grid([0, "stone"], [3, "stone"]), []).kind).toBe("order");
  });
  it("podpowiada, co jest nie tak", () => {
    const { cells } = layoutOf("axe")!;
    expect(readGrid(grid(), []).kind).toBe("empty");
    expect(readGrid(cells, []).kind).toBe("tools");
    expect(readGrid(cells, ["knife"])).toMatchObject({ kind: "match", layout: { id: "axe" } });
    expect(readGrid(grid([0, "pearl"]), []).kind).toBe("nothing");
  });
  it("zużywa ten zestaw, który leży na siatce, i zapamiętuje, że gracz już to umie", () => {
    const state = game({ mastered: [], inventory: [{ id: "stick", quantity: 3 }, { id: "bamboo", quantity: 2 }, { id: "twine", quantity: 4 }, { id: "knife", quantity: 1 }] });
    expect(isMastered(state, "bow")).toBe(false);
    const { state: next } = craft(state, "bow", undefined, 1, 1);
    expect(next.inventory).toContainEqual({ id: "stick", quantity: 3 });
    expect(next.inventory.some(({ id }) => id === "bamboo")).toBe(false);
    expect(next.mastered).toEqual(["bow"]);
    expect(craft(next, "bow", undefined, 1, 0).state.mastered).toEqual(["bow"]);
  });
  it("umiejętności są w zapisie, a stary zapis zaczyna bez nich", () => {
    const store = memoryStore(), state = game({ mastered: ["blade"] });
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
    const { mastered: _, ...old } = JSON.parse(JSON.stringify(state)) as Record<string, unknown>;
    store.setItem(SAVE_KEY, JSON.stringify({ version: 50, state: old }));
    expect(loadGame(store)).toEqual({ ...state, mastered: [] });
    store.setItem(SAVE_KEY, JSON.stringify({ version: 51, state: { ...old, mastered: ["laser"] } }));
    expect(loadGame(store)).toBeNull();
  });
});
