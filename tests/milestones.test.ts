import { expect, test, onTestFinished } from "vitest";
import { craft } from "../src/game/actions";
import { items, type ItemId } from "../src/game/data/items";
import { milestoneIds, milestones, TECH_TREE, type MilestoneId } from "../src/game/data/milestones";
import { recipes, type BuildingId, type RecipeId } from "../src/game/data/recipes";
import { knows, taughtBy } from "../src/game/milestones";
import { needsList } from "../src/game/parts";
import { loadGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import { newGame } from "../src/game/state";
import { wait } from "../src/game/actions";
import { eventsOf, game, memoryStore, nearby, rejection, tools } from "./helpers";

const all = Object.keys(recipes) as RecipeId[];
const slot = (id: ItemId, quantity = 1) => ({ id, quantity });

test("każda receptura należy najwyżej do jednego kroku", () => {
  const taught = milestoneIds.flatMap((id) => milestones[id].unlocks);
  expect(new Set(taught).size).toBe(taught.length);
  expect(all.filter((id) => !taughtBy(id)).sort()).toEqual(["bambooSpear", "blade", "campfire", "dugWell", "fiber", "knife", "rope", "ropeBelt", "shellBlade", "stick", "stickSpear", "torch", "twine", "waterHole"]);
});

test("przy wyłączonym drzewku wszystkie receptury zna się od początku", () => {
  const state = game({ milestones: [], inventory: [slot("knife"), slot("blade", 2), slot("stick", 9), slot("twine", 2), slot("rope", 2)] });
  expect(TECH_TREE.on).toBe(false);
  expect(all.filter((id) => !knows(state, id))).toEqual([]);
  expect(rejection(craft(state, "axe"))).toBeUndefined();
  // Kroki liczą się dalej, bo z nich są cele w dzienniku.
  expect(craft(state, "axe").state.milestones).toEqual(["axe"]);
});

test("nieznanej receptury nie da się użyć, a nóż odkrywa następne", () => {
  TECH_TREE.on = true;
  onTestFinished(() => { TECH_TREE.on = false; });
  const state = game({ milestones: [], inventory: [slot("blade", 2), slot("stick", 9), slot("twine", 2), slot("rope", 2)] });
  expect(rejection(craft(state, "axe"))).toBe("unknownRecipe");
  const made = craft(state, "knife");
  expect(eventsOf(made, "milestoneReached").map(({ id }) => id)).toEqual(["knife"]);
  expect(rejection(craft(made.state, "axe"))).toBeUndefined();
  // Krok zostaje, nawet gdy narzędzia już nie ma, i drugi raz się nie zdarza.
  const later = wait({ ...made.state, inventory: [] }, 1);
  expect(knows(later.state, "axe")).toBe(true);
  expect(eventsOf(wait(made.state, 1), "milestoneReached")).toEqual([]);
});

test("kroki dają budowle i zrobione narzędzia, ale nie znaleziska", () => {
  const reached = (changes: Parameters<typeof game>[0]) => wait(game({ milestones: [], inventory: [], ...changes }), 1).state.milestones;
  expect(reached({})).toEqual([]);
  expect(reached({ buildings: [nearby("campfire")] })).toEqual(["fire"]);
  expect(reached({ buildings: [nearby("forge"), nearby("tailor")] })).toEqual(["tailor", "forge"]);
  expect(reached({ site: 0, light: 60 })).toEqual([]);
  expect(reached({ inventory: [...tools, slot("scrap"), slot("hide"), slot("electronics"), slot("crude")] })).toEqual([]);
  expect(milestoneIds.filter((id) => { const { made, built, house } = milestones[id]; return !made && !built && !house; })).toEqual([]);
});

test("od nowej gry da się dojść do każdego kroku bez znalezionych narzędzi", () => {
  // Rzeczy bez receptury leżą w świecie. Włókno i patyki też.
  const makes = new Map<ItemId, RecipeId[]>();
  for (const id of all) { const { result } = recipes[id]; if (result.kind === "item") makes.set(result.id, [...(makes.get(result.id) ?? []), id]); }
  const has = new Set((Object.keys(items) as ItemId[]).filter((id) => !makes.has(id) || ["fiber", "stick"].includes(id))), stands = new Set<BuildingId>(), done = new Set<MilestoneId>();
  for (let round = 0; round < 40; round++) {
    for (const id of all) {
      const { requirements, or = [], tools: kit = [], station, result } = recipes[id], step = taughtBy(id);
      if ((step && !done.has(step)) || (station && !stands.has(station)) || !kit.every((tool) => has.has(tool))) continue;
      if (![requirements, ...or].some((set) => needsList(set).every(([item]) => has.has(item)))) continue;
      if (result.kind === "item") has.add(result.id);
      else if (result.kind === "building") stands.add(result.id);
    }
    for (const id of milestoneIds) if (milestones[id].made?.some((item) => has.has(item)) || milestones[id].built?.some((one) => stands.has(one))) done.add(id);
  }
  expect(milestoneIds.filter((id) => !done.has(id))).toEqual([]);
  expect((Object.keys(items) as ItemId[]).filter((id) => !has.has(id))).toEqual([]);
});

test("zapis z dawnymi krokami zachowuje poznane receptury", () => {
  TECH_TREE.on = true;
  onTestFinished(() => { TECH_TREE.on = false; });
  const store = memoryStore();
  store.setItem(SAVE_KEY, JSON.stringify({ version: 41, state: { ...newGame(3), milestones: ["knife", "axe", "explorer", "loom", "scrap", "oil"] } }));
  const state = loadGame(store)!;
  for (const id of ["spear", "snorkel", "map", "coat", "metal", "wire", "pliers", "forge", "refinery", "fuel"] as const) expect(knows(state, id), id).toBe(true);
  expect(knows(state, "solar")).toBe(false);
});

test("zapis sprzed kroków zna wszystkie receptury, a nowa gra żadnego kroku", () => {
  const { milestones: _, ...old } = { ...newGame(3), position: { x: 0, z: 0 } }, store = memoryStore();
  expect(newGame(3).milestones).toEqual([]);
  store.setItem(SAVE_KEY, JSON.stringify({ version: 27, state: old }));
  expect(loadGame(store)?.milestones).toEqual(milestoneIds);
  store.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state: { ...newGame(3), milestones: ["nic"] } }));
  expect(loadGame(store)).toBeNull();
});
