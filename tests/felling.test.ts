import { describe, expect, it } from "vitest";
import { craft, drop, gather, hold } from "../src/game/actions";
import { planCraft } from "../src/game/crafting";
import { HANDS } from "../src/game/data/balance";
import { gatherNodes, treeKinds, type NodeKind } from "../src/game/data/nodes";
import { recipes, type RecipeId } from "../src/game/data/recipes";
import { bagRoom, countOwned, roomInBox } from "../src/game/effects";
import { loadGame, SAVE_KEY, saveGame } from "../src/game/save";
import { knockNut, laidNear, pickUp, putDown } from "../src/game/shooting";
import type { Dropped, GameState } from "../src/game/state";
import { FINDS, nutFall, NUTS, nutState, nutTurn } from "../src/game/tides";
import { countItem } from "../src/game/turn";
import type { FieldItem } from "../src/world/fieldItems";
import { landingsOf } from "../src/world/felling";
import { eventsOf, game, rejection, seeds } from "./helpers";

const lies = (state: GameState, id: string) => state.dropped.filter(({ itemId }) => itemId === id).reduce((sum, { quantity = 0 }) => sum + quantity, 0);
const slot = (id: "axe" | "hammer" | "saw" | "sledge" | "pickaxe", wear?: number) => ({ id, quantity: 1, ...(wear !== undefined && { wear }) });
const trunk = (x = 1): Dropped => ({ itemId: "trunk", site: null, x, y: 0, z: 0, quantity: 1, turn: 1 });

describe("ścinanie i rozbijanie", () => {
  it("głaz rozpada się na wiele osobnych kamieni, a młot daje ich więcej niż kilof", () => {
    const stones = (tool: "pickaxe" | "sledge") => seeds(200).map((rng) => gather(game({ rng, inventory: [slot(tool)] }), { id: 4, kind: "boulder" }).state);
    for (const state of stones("pickaxe")) { expect(state.dropped.length).toBeGreaterThanOrEqual(8); expect(state.dropped.every(({ quantity }) => quantity === 1)).toBe(true); expect(countItem(state, "stone")).toBe(0); }
    const mean = (tool: "pickaxe" | "sledge") => stones(tool).reduce((sum, state) => sum + lies(state, "stone"), 0) / 200;
    expect(mean("sledge") - mean("pickaxe")).toBeGreaterThan(3);
    expect(rejection(gather(game(), { id: 4, kind: "boulder" }))).toBe("needsPickaxe");
  });
  it("drzewa i głazy nigdy nie odrastają", () => {
    for (const kind of [...treeKinds, "boulder"] as NodeKind[]) {
      const { state } = gather(game({ hand: "axe", inventory: [slot("axe"), slot("pickaxe")] }), { id: 4, kind });
      expect([gatherNodes[kind].regrowDays, state.regrowing, state.gathered[0]], kind).toEqual([undefined, [], [4]]);
    }
  });
  it("palma daje liście, jeden pień i swoje dojrzałe kokosy, a inne drzewa więcej pni", () => {
    const inventory = [slot("axe")], palm = gather(game({ hand: "axe", inventory }), { id: 4, kind: "palm", nuts: [FINDS.hung, FINDS.nuts + 3] }).state;
    expect([lies(palm, "trunk"), lies(palm, "coconut"), palm.gathered[0]]).toEqual([1, 2, [4, FINDS.hung, FINDS.nuts + 3]]);
    expect(lies(palm, "leaf")).toBeGreaterThanOrEqual(4);
    const tree = gather(game({ hand: "axe", inventory }), { id: 4, kind: "tree" }).state;
    expect(lies(tree, "trunk")).toBeGreaterThanOrEqual(2);
    expect(lies(tree, "coconut") + lies(tree, "leaf")).toBe(0);
  });
  it("wszystko ląduje na suchym lądzie, a gdy za drzewem jest morze, to przy graczu", () => {
    const item = { id: 9, kind: "palm", x: 0, y: 0, z: 0, turn: 0, scale: 1, radius: 0.4 } as FieldItem, around = { ground: () => 0, solid: () => false };
    for (const edge of [100, 1]) {
      const at = landingsOf(item, { x: 0, z: -2 }, around, ({ z }) => z < edge);
      for (const [id, count] of [["trunk", 1], ["leaf", 1], ["coconut", 4]] as const) for (let i = 0; i < count; i++) { expect(at(id, i).z).toBeLessThan(edge); expect(at(id, i)).toBe(at(id, i)); }
    }
  });
});

describe("pień", () => {
  it("nie wchodzi do plecaka ani skrzyni, tylko w obie ręce", () => {
    const state = game({ dropped: [trunk()], hand: "axe", inventory: [slot("axe")] });
    expect([bagRoom(state, "trunk"), roomInBox({ items: [], slots: 9 }, "trunk")]).toEqual([0, 0]);
    expect(laidNear(state, 0)).toBe(0);
    const carried = pickUp(state, 0).state;
    expect(carried).toMatchObject({ carrying: "trunk", hand: null, dropped: [] });
    for (const refused of [gather(carried, { id: 1, kind: "stone" }), hold(carried, "axe"), pickUp({ ...carried, dropped: [trunk()] }, 0)]) expect(rejection(refused)).toBe("handsFull");
    const down = putDown(carried, { x: 2, y: 0, z: 1, turn: 0.5 }).state;
    expect([down.carrying, down.dropped]).toEqual([null, [{ itemId: "trunk", site: null, x: 2, y: 0, z: 1, turn: 0.5, quantity: 1 }]]);
  });
  it("siekiera robi z niego patyki, z młotkiem kłody, a piła deski", () => {
    const inventory = [slot("axe"), slot("hammer"), slot("saw")];
    for (const [id, made, count] of [["chopSticks", "stick", 8], ["splitLog", "wood", 2], ["trunkPlank", "plank", 6]] as const) for (const state of [game({ inventory, dropped: [trunk()] }), game({ inventory, carrying: "trunk" })]) {
      const next = craft(state, id).state;
      expect([countItem(next, made), next.dropped, next.carrying], id).toEqual([count, [], null]);
    }
    expect(rejection(craft(game({ inventory: [slot("axe")], dropped: [trunk()] }), "trunkPlank"))).toBe("missingTools");
  });
  it("liczy się tylko w zasięgu rąk i nie da się go zużyć dwa razy", () => {
    const state = game({ inventory: [slot("axe"), slot("hammer")], dropped: [trunk(1), trunk(HANDS.reach + 1), trunk(2)] });
    expect(countOwned(state, "trunk")).toBe(2);
    expect(craft(state, "splitLog", undefined, 2).state.dropped).toEqual([trunk(HANDS.reach + 1)]);
    expect(rejection(craft(state, "splitLog", undefined, 3))).toBe("missingMaterials");
  });
  it("każdy materiał z drzewa ma własne zastosowania", () => {
    const uses = (id: "trunk" | "wood" | "plank" | "stick") => (Object.keys(recipes) as RecipeId[]).filter((one) => [recipes[one].requirements, ...(recipes[one].or ?? [])].some((needs) => needs[id]));
    for (const id of ["trunk", "wood", "plank", "stick"] as const) expect(uses(id).length, id).toBeGreaterThanOrEqual(4);
  });
  it("deski z pnia powstają też od razu przy innej recepturze", () => expect(planCraft(game({ inventory: [slot("saw"), slot("axe")], dropped: [trunk()] }), "trunkPlank").missing).toEqual({}));
  it("przechodzi przez zapis, a w dawnym zapisie ręce są wolne", () => {
    const data = new Map<string, string>(), store = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), removeItem: (key: string) => void data.delete(key) };
    saveGame(store, game({ carrying: "trunk", dropped: [trunk()] }));
    expect(loadGame(store)).toMatchObject({ carrying: "trunk", dropped: [trunk()] });
    const old = JSON.parse(data.get(SAVE_KEY)!); old.version = 51; delete old.state.carrying;
    data.set(SAVE_KEY, JSON.stringify(old));
    expect(loadGame(store)?.carrying).toBeNull();
  });
});

describe("drobiazgi na ziemi", () => {
  it("jednym ruchem podnosi się wszystkie takie same rzeczy obok", () => {
    const one = (itemId: "stone" | "stick", x: number): Dropped => ({ itemId, site: null, x, y: 0, z: 0, quantity: 1 });
    const { state, events } = pickUp(game({ inventory: [], dropped: [one("stone", 0.5), one("stick", 0.6), one("stone", -0.8), one("stone", 9)] }), 0);
    expect(state.dropped).toEqual([one("stick", 0.6), one("stone", 9)]);
    expect(events).toEqual([{ type: "itemFound", itemId: "stone", quantity: 2 }]);
  });
  it("wyrzucone sztuki dalej tworzą jeden stos", () => {
    const state = game({ inventory: [{ id: "stone", quantity: 3 }], dropped: [{ itemId: "stone", site: null, x: 1, y: 0, z: 0, quantity: 2 }] });
    expect(drop(state, "stone", { x: 1.1, y: 0, z: 0 }).state.dropped).toHaveLength(1);
  });
});

describe("dojrzewanie kokosów", () => {
  it("nowy zawiązuje się co tydzień i spada po 5-8 dniach", () => {
    for (let place = 0; place < NUTS.most; place++) for (let turn = 1; turn < 12; turn++) {
      const starts = 1 + (turn - 1) * NUTS.days - (place % NUTS.days), age = nutFall(place, turn) - starts;
      expect(age).toBeGreaterThanOrEqual(5);
      expect(age).toBeLessThanOrEqual(8);
      expect(nutTurn(nutFall(place, turn), place)).toBe(turn);
      expect(nutState(nutFall(place, turn) - 1, place)).toBe("ripe");
      expect(nutState(nutFall(place, turn) - NUTS.ripe - 1, place)).toBe("green");
    }
  });
  it("strącony spada od razu i tylko raz", () => {
    const nut = { id: FINDS.hung + 2, zone: 0 }, hit = knockNut(game(), nut, { x: 1, y: 0, z: 1 });
    expect(eventsOf(hit, "nutKnocked")).toHaveLength(1);
    expect(lies(hit.state, "coconut")).toBe(1);
    expect(rejection(knockNut(hit.state, nut, { x: 1, y: 0, z: 1 }))).toBe("alreadyGathered");
  });
});
