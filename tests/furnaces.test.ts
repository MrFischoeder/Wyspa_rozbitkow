import { describe, expect, it } from "vitest";
import { craft, wait } from "../src/game/actions";
import { atWindow, madeAt } from "../src/game/crafting";
import { HEARTH } from "../src/game/data/balance";
import type { ItemId } from "../src/game/data/items";
import { recipes, type BuildingId, type RecipeId } from "../src/game/data/recipes";
import { feedHearth, isCold, lightHearth } from "../src/game/fire";
import { loadGame, saveGame } from "../src/game/save";
import { countItem } from "../src/game/turn";
import { eventsOf, game, memoryStore, nearby, rejection, tools } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const furnaces = ["kiln", "oven", "forge", "refinery"] as const;

describe("piece trzeba rozpalić", () => {
  it.each(furnaces)("%s stoi zimny i pusty, dopóki gracz nie włoży drewna i nie podłoży ognia", (id) => {
    const recipe = recipes[id], needs = Object.entries(recipe.requirements).map(([item, count]) => slot(item as ItemId, count));
    const built = craft(game({ inventory: [...tools, slot("shovel"), slot("wrench"), ...needs] }), id).state;
    expect(built.buildings[0]).toMatchObject({ id, cold: true, fuel: 0 });
    expect(isCold(built.buildings[0]!)).toBe(true);
    let state = { ...built, inventory: [...tools, slot("stick", 4), slot("leaf", 1)] };
    expect(rejection(lightHearth(state, 0))).toBe("needsFuel");
    state = feedHearth(state, 0, "stick").state;
    state = lightHearth(state, 0).state;
    expect([state.buildings[0]!.cold, state.buildings[0]!.fuel]).toEqual([undefined, HEARTH.logs.stick]);
    const store = memoryStore();
    saveGame(store, state);
    expect(loadGame(store)?.buildings).toEqual(state.buildings);
    // Po wypaleniu drewna znowu jest zimny.
    const later = wait(state, HEARTH.logs.stick + 1);
    expect([later.state.buildings[0]!.cold, eventsOf(later, "fireOut").length]).toEqual([true, 1]);
  });
  it("w zimnym piecu nic się nie wypali, a w rozpalonym tak", () => {
    const inventory = [...tools, slot("clay", 4), slot("stick", 2)], cold = { ...nearby("kiln"), cold: true as const, fuel: 60 };
    expect(rejection(craft(game({ inventory, buildings: [cold] }), "brick"))).toBe("furnaceCold");
    expect(rejection(craft(game({ inventory }), "brick"))).toBe("needsKiln");
    expect(countItem(craft(game({ inventory, buildings: [nearby("kiln")] }), "brick").state, "brick")).toBeGreaterThan(0);
  });
});

it("w oknie stanowiska jest wszystko, co się przy nim robi, a gotowanie zostaje przy ogniu", () => {
  const stations = [...new Set((Object.keys(recipes) as RecipeId[]).filter(atWindow).map((id) => recipes[id].station!))] as BuildingId[];
  for (const id of [...furnaces, "workshop", "loom", "tailor", "dryer"] as const) expect(stations).toContain(id);
  for (const id of ["campfire", "fireRing", "spit", "tripod", "kitchen"] as const) expect(madeAt(id)).toEqual([]);
  expect(madeAt("kiln")).toEqual(expect.arrayContaining(["brick", "pot", "jar", "metal"]));
});
