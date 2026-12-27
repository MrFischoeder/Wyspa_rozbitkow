import { endFishing } from "../src/game/fishing";
import { creatures } from "../src/game/data/creatures";
import { isTrap, preys, traps } from "../src/game/data/traps";
import { describe, expect, it } from "vitest";
import { consume, craft, gather } from "../src/game/actions";
import { AT_ONCE, inBulk, mostTimes, ownedNow, planCraft } from "../src/game/crafting";
import { countOwned } from "../src/game/effects";
import { START } from "../src/game/data/balance";
import { items, type ItemId } from "../src/game/data/items";
import { gatherNodes, type NodeKind } from "../src/game/data/nodes";
import { recipes, type RecipeId } from "../src/game/data/recipes";
import { buildRaft } from "../src/game/sailing";
import { loadGame, saveGame, SAVE_KEY } from "../src/game/save";
import { putAway, takeOut } from "../src/game/storage";
import type { GameState, InventorySlot } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { worldOf } from "./world";
import { eventsOf, game, raftOf, rejection, tools } from "./helpers";

const slot = (id: ItemId, quantity = 1, wear?: number): InventorySlot => ({ id, quantity, ...(wear !== undefined && { wear }) });
const ids = Object.keys(recipes) as RecipeId[];

describe("kolejność wytwarzania", () => {
  it("wszystko da się zrobić, zaczynając z pustymi rękami na pierwszej wyspie", () => {
    // Co leży na wyspach i we wnętrzach i co zostaje po pokonanych stworzeniach. Do tego dokładamy kolejne wyniki, aż nic nowego nie przybywa.
    const have = new Set<ItemId>([...START.items.map(({ id }) => id), ...Object.values(creatures).flatMap(({ threat }) => threat?.loot.map(({ id }) => id) ?? [])]), nodes = Object.keys(gatherNodes) as NodeKind[], done = new Set<RecipeId>(), stands = new Set<string>();
    for (let before = -1; before !== have.size + done.size;) {
      before = have.size + done.size;
      for (const kind of nodes) if (!gatherNodes[kind].needs || have.has(gatherNodes[kind].needs)) for (const id of [...gatherNodes[kind].gives, ...(gatherNodes[kind].extra ? [gatherNodes[kind].extra.id] : [])]) have.add(id);
      for (const id of ids) {
        const { requirements, or = [], tools: wanted = [], station, result } = recipes[id];
        if ((station && !stands.has(station)) || !wanted.every((tool) => have.has(tool)) || ![requirements, ...or].some((set) => Object.keys(set).every((one) => have.has(one as ItemId)))) continue;
        done.add(id);
        if (result.kind === "item") have.add(result.id);
        if (result.kind === "building") {
          stands.add(result.id);
          if (isTrap(result.id)) for (const prey of Object.values(traps[result.id].preys).flat()) for (const one of preys[prey].gives) have.add(one.id);
        }
        // Do naczynia nabiera się wody ze zbiornika.
        if (have.has("pot")) have.add("water");
      }
    }
    expect(ids.filter((id) => !done.has(id))).toEqual([]);
  });
  it.each([1, 7, 42, 999])("przy miejscu startu leży dość na nóż, siekierę i młotek (seed %i)", (seed) => {
    const { land, itemsOf } = worldOf(seed), near = itemsOf(0).filter((o) => Math.hypot(o.x - land.start.x, o.z - land.start.z) < 60);
    const count = (...kinds: string[]) => near.filter((o) => kinds.includes(o.kind)).length;
    // Trzy narzędzia to 21 włókien, 4 patyki i 6 kamieni.
    expect(count("fiberPlant") * gatherNodes.fiberPlant.min).toBeGreaterThanOrEqual(16);
    expect(count("stickPile")).toBeGreaterThanOrEqual(2);
    expect(count("stone")).toBeGreaterThanOrEqual(6);
  });
});

describe("półprodukty", () => {
  it("nóż powstaje od razu z kamieni, patyka i włókien", () => {
    const made = craft(game({ inventory: [slot("stone", 2), slot("stick", 3), slot("fiber", 4)] }), "knife");
    expect(made.state.inventory).toEqual([slot("stick", 2), slot("fiber", 1), slot("knife")]);
    const { steps, work } = planCraft(game({ inventory: [slot("stone", 2), slot("stick", 3), slot("fiber", 4)] }), "knife");
    expect(steps).toEqual([{ id: "blade", times: 1 }, { id: "twine", times: 1 }, { id: "knife", times: 1 }]);
    expect(work).toBe(recipes.blade.work + recipes.twine.work + recipes.knife.work);
  });
  it("mówi, co trzeba jeszcze nazbierać, a nie jak nazywa się półprodukt", () => {
    expect(planCraft(game({ inventory: [slot("twine", 1)] }), "axe")).toMatchObject({ missing: { stone: 2, stick: 2, fiber: 6 }, tools: ["knife"] });
    // Liana daje włókna, ale tylko nożem.
    expect(planCraft(game({ inventory: [slot("vine", 1)] }), "twine").missing).toEqual({ fiber: 3 });
    expect(planCraft(game({ inventory: [slot("vine", 1), slot("knife")] }), "twine").missing).toEqual({});
  });
  it("zamiennik działa, gdy nie ma podstawowych składników", () => {
    const made = craft(game({ inventory: [slot("vine", 4)] }), "rope").state;
    expect(made.inventory).toEqual([slot("vine", 1), slot("rope", 1)]);
  });
  it("nadmiar półproduktu wraca do gracza", () => {
    const made = craft(game({ inventory: [...tools, slot("branch", 1), slot("obsidian", 1), slot("twine", 1)] }), "spear").state;
    expect([countItem(made, "spear"), countItem(made, "stick"), countItem(made, "branch")]).toEqual([1, 1, 0]);
  });
  it("materiały robi się po kilka naraz, a resztę pojedynczo", () => {
    const state = game({ inventory: [...tools, slot("wood", 7)] });
    expect(mostTimes(state, "plank", AT_ONCE)).toBe(7);
    const made = craft(state, "plank", undefined, 7);
    expect(made.state.inventory.at(-1)).toEqual(slot("plank", 14));
    expect(eventsOf(made, "itemCrafted")).toEqual([{ type: "itemCrafted", itemId: "plank", quantity: 14 }]);
    for (const times of [0, -1, 1.5, 8, AT_ONCE + 1]) expect(rejection(craft(state, "plank", undefined, times))).toBe("missingMaterials");
    expect(inBulk("knife")).toBe(false);
    expect(rejection(craft(game({ inventory: [slot("stone", 9), slot("stick", 9), slot("fiber", 20)] }), "knife", undefined, 2))).toBe("missingMaterials");
  });
  it("nic nie zabiera, gdy brakuje narzędzia, i mówi o tym osobno", () => {
    const state = game({ inventory: [slot("wood", 3)] }), result = craft(state, "plank");
    expect([rejection(result), result.state]).toEqual(["missingTools", state]);
  });
});

describe("zużywanie się narzędzi", () => {
  it("siekiera zużywa się przy rąbaniu i deskach, ostrzega, a na końcu pęka", () => {
    let state: GameState = game({ inventory: [slot("axe")] }), worn = 0, broke = 0, trees = 0;
    while (broke === 0) {
      const result = gather({ ...state, stamina: 100, hunger: 100, thirst: 100, hand: "axe", inventory: state.inventory.filter(({ id }) => id === "axe") }, { id: trees++, kind: "tree" });
      worn += eventsOf(result, "toolWorn").length;
      broke += eventsOf(result, "toolBroke").length;
      expect(result.state.dropped.some(({ itemId }) => itemId === "trunk")).toBe(true);
      state = result.state;
    }
    expect([worn, trees, countItem(state, "axe")]).toEqual([1, 100 / items.axe.wear!.gather!, 0]);
  });
  it("najpierw zużywa się to bardziej zniszczone", () => {
    const { inventory } = craft(game({ inventory: [slot("axe"), slot("axe", 1, 50), slot("wood", 1)] }), "plank").state;
    expect(inventory.slice(0, 2)).toEqual([slot("axe"), slot("axe", 1, 50 + items.axe.wear!.craft!)]);
  });
  it("zaczętą robotę da się skończyć ostatnim uderzeniem, a pęknięta broń znika z ręki", () => {
    const made = craft(game({ hand: "axe", inventory: [slot("axe", 1, 99), slot("wood", 1)] }), "plank");
    expect([countItem(made.state, "plank"), made.state.hand, eventsOf(made, "toolBroke")]).toEqual([2, null, [{ type: "toolBroke", itemId: "axe" }]]);
  });
  it("nóż i wędka zużywają się tylko wtedy, gdy pomagają", () => {
    const state = game({ inventory: [slot("knife"), slot("fishingRod")] }), wear = (kind: NodeKind) => gather(state, { id: 1, kind }).state.inventory.slice(0, 2).map((one) => one.wear);
    expect(wear("stone")).toEqual([undefined, undefined]);
    expect(wear("leafPlant")).toEqual([2, undefined]);
    expect(endFishing(state, 300, "fishingRod", "caught").state.inventory.slice(0, 2).map((one) => one.wear)).toEqual([undefined, 4]);
    expect(consume(state, "fish").state.inventory).toEqual(state.inventory);
  });
  it("skrzynia i zapis pamiętają zużycie", () => {
    const store = { kind: "chest" as const, items: [], zone: 0, x: 2, z: 0, turn: 0 }, state = game({ inventory: [slot("axe", 1, 40)], stores: [store] }), ref = { kind: "store" as const, index: 0 };
    const put = putAway(state, ref, "axe", 1).state;
    expect(put.stores[0]!.items).toEqual([slot("axe", 1, 40)]);
    expect(takeOut(put, ref, "axe", 1).state.inventory).toEqual([slot("axe", 1, 40)]);
    const saved: Record<string, string> = {}, disk = { getItem: (key: string) => saved[key] ?? null, setItem: (key: string, value: string) => { saved[key] = value; }, removeItem: () => {} };
    saveGame(disk, state);
    expect(loadGame(disk)).toEqual(state);
    for (const wear of [100, -201, "dużo"]) {
      saved[SAVE_KEY] = JSON.stringify({ ...JSON.parse(saved[SAVE_KEY]!), state: { ...state, inventory: [{ id: "axe", quantity: 1, wear }] } });
      expect(loadGame(disk)).toBeNull();
    }
  });
  it("młotek z pojemnika obok też wystarcza do budowania", () => {
    const materials = [slot("wood", 9), slot("plank", 9), slot("rope", 9)], raft = { boats: [raftOf("small", { built: [], hull: 0 })] };
    expect(rejection(buildRaft(game({ inventory: materials, ...raft })))).toBe("needsHammer");
    const { state } = buildRaft(game({ inventory: materials, ...raft, stores: [{ kind: "chest", items: [slot("hammer")], zone: 0, x: 2, z: 0, turn: 0 }] }));
    expect(state.stores[0]!.items).toEqual([slot("hammer", 1, 4 * items.hammer.wear!.craft!)]);
  });
});

it("setki pełnych skrzyń obok liczą się raz, a zapas zgadza się po każdej zmianie", () => {
  const at = { x: 0, z: 0 }, state = game({ position: at, stores: Array.from({ length: 300 }, () => ({ kind: "chest" as const, zone: 0, ...at, turn: 0, items: [{ id: "fiber" as const, quantity: 1 }] })) });
  let reads = 0;
  const watched = { ...state, get stores() { reads++; return state.stores; } };
  for (const id of ["twine", "rope", "knife", "axe"] as const) planCraft(watched, id);
  const once = reads;
  for (let i = 0; i < 50; i++) planCraft(watched, "twine");
  expect(reads - once).toBeLessThanOrEqual(50 * 2);
  expect(planCraft(state, "twine", 100).missing).toEqual({});
  expect(planCraft(state, "twine", 101).missing).toEqual({ fiber: 3 });
  for (const id of ["fiber", "stone"] as const) expect(ownedNow(state, id)).toBe(countOwned(state, id));
  expect(planCraft({ ...state, stores: [] }, "twine").missing).toEqual({ fiber: 3 });
});
