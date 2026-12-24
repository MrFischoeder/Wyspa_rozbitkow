import { describe, expect, it } from "vitest";
import { craft, wait } from "../src/game/actions";
import { carcassIds, carcasses, HIDES } from "../src/game/data/carcasses";
import { items, type ItemId } from "../src/game/data/items";
import { recipes } from "../src/game/data/recipes";
import { hitCreature } from "../src/game/fight";
import { plant } from "../src/game/garden";
import { dress, hangHides, takeHides } from "../src/game/hides";
import { loadGame, saveGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import { pickUp, putDown } from "../src/game/shooting";
import type { GameState } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { eventsOf, game, memoryStore, rejection } from "./helpers";

const at = { x: 0, z: 0 }, slot = (id: ItemId, quantity = 1) => ({ id, quantity }), knife = slot("knife");
const dawn = (state: GameState, weather: GameState["weather"] = "sunny") => wait({ ...state, minute: 355, health: 100, hunger: 100, thirst: 100, stamina: 100, forecast: weather, buildings: [...state.buildings] }, 10).state;
const lying = (itemId: ItemId): GameState => game({ position: at, inventory: [knife], dropped: [{ itemId, site: null, x: 1, y: 0, z: 0, quantity: 1 }] });
const rack = (count = 0, dried = 0) => ({ id: "rack" as const, zone: 0, x: 1, z: 0, turn: 0, ...(count && { hides: { count, dried } }) });

describe("tusze", () => {
  it("duże zwierzę pada na ziemię tam, gdzie stało, a w morzu nie zostawia nic", () => {
    const beast = { id: 3, kind: "jaguar" as const, zone: 0, at: { x: 4, y: 1.5, z: -2 } }, hurt = { hunted: { 0: [{ id: 3, hurt: 84, day: 1 }] } };
    const result = hitCreature(game({ position: at, ...hurt }), beast);
    expect(eventsOf(result, "carcassLeft")).toHaveLength(1);
    expect(result.state.dropped).toMatchObject([{ itemId: "jaguarCarcass", x: 4, y: 1.5, z: -2, quantity: 1 }]);
    expect(countItem(result.state, "meat")).toBe(0);
  });
  it("tuszę niesie się w obu rękach albo oprawia nożem na miejscu", () => {
    for (const id of carcassIds) {
      const state = lying(id), carried = pickUp(state, 0).state;
      expect(carried.carrying).toBe(id);
      expect(putDown(carried, { x: 2, y: 0, z: 2 }).state.dropped).toMatchObject([{ itemId: id, x: 2 }]);
      expect(rejection(dress({ ...state, inventory: [] }, 0))).toBe("needsKnife");
      const done = dress(state, 0);
      for (const { id: part, count } of carcasses[id].gives) expect(countItem(done.state, part), `${id} ${part}`).toBe(count);
      expect(done.state.dropped).toEqual([]);
      expect(done.state.inventory.find((one) => one.id === "knife")!.wear).toBe(HIDES.wear);
      expect(rejection(dress(done.state, 0))).toBe("missingItem");
    }
  });
  it("co się nie mieści w plecaku, zostaje na ziemi", () => {
    const full = { ...lying("boarCarcass"), inventory: [knife, ...Array.from({ length: 40 }, () => slot("axe"))] }, { state } = dress(full, 0);
    expect(state.dropped.map(({ itemId, quantity }) => [itemId, quantity])).toEqual(carcasses.boarCarcass.gives.map(({ id, count }) => [id, count]));
  });
  it("do rana tusza gnije i zostają kości, także z niesionej", () => {
    expect(dawn(lying("boarCarcass")).dropped).toMatchObject([{ itemId: "bone", quantity: 2 }]);
    const carried = dawn(game({ carrying: "crocodileCarcass" }));
    expect([carried.carrying, countItem(carried, "bone")]).toEqual([null, 3]);
  });
});

describe("skóry", () => {
  it("surowa skóra gnije po dwóch świtach wszędzie, a oczyszczona i wyprawiona nie", () => {
    const pack = [slot("rawHide", 2), slot("scrapedHide"), slot("hide")], box = { kind: "chest" as const, zone: 0, ...at, turn: 0 };
    let state = dawn(game({ inventory: pack.map((one) => ({ ...one })), stores: [{ ...box, items: [slot("rawHide")] }], dropped: [{ itemId: "rawHide", site: null, x: 9, y: 0, z: 9, quantity: 1 }] }));
    expect([countItem(state, "rawHide"), countItem(state, "oldHide")]).toEqual([0, 2]);
    expect([state.stores[0]!.items, state.dropped[0]!.itemId]).toEqual([[slot("oldHide")], "oldHide"]);
    state = dawn(state);
    expect([state.stores[0]!.items, state.dropped]).toEqual([[], []]);
    expect((["oldHide", "scrapedHide", "hide"] as const).map((id) => countItem(state, id))).toEqual([0, 1, 1]);
  });
  it("skóra, która zaczyna gnić, da się jeszcze oczyścić", () => {
    for (const id of ["rawHide", "oldHide"] as const) expect(countItem(craft(game({ inventory: [knife, slot(id)] }), "scrapedHide").state, "scrapedHide")).toBe(1);
  });
  it("na stojaku schną dwa suche dni, deszcz ich nie liczy, a dołożona zaczyna od nowa", () => {
    let state = game({ position: at, buildings: [rack()], inventory: [slot("scrapedHide", 6)] });
    state = hangHides(state, 0).state;
    expect([state.buildings[0]!.hides, countItem(state, "scrapedHide")]).toEqual([{ count: 4, dried: 0 }, 2]);
    expect(rejection(hangHides(state, 0))).toBe("missingItem");
    expect(rejection(takeHides(state, 0))).toBe("notHere");
    expect(dawn(state, "rain").buildings[0]!.hides!.dried).toBe(0);
    state = dawn(dawn(state));
    const taken = takeHides(state, 0).state;
    expect([countItem(taken, "hide"), taken.buildings[0]!.hides]).toEqual([4, undefined]);
    expect(hangHides(game({ position: at, buildings: [rack(1, 1)], inventory: [slot("scrapedHide")] }), 0).state.buildings[0]!.hides).toEqual({ count: 2, dried: 0 });
  });
  it("stojak jest w zapisie, a zepsuty wpis go odrzuca", () => {
    const store = memoryStore(), state = game({ position: at, buildings: [rack(3, 1)], carrying: "boarCarcass" });
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
    for (const hides of [{ count: 9, dried: 0 }, { count: 1, dried: 7 }]) {
      store.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state: { ...state, buildings: [{ ...rack(), hides }] } }));
      expect(loadGame(store)).toBeNull();
    }
  });
});

describe("szycie", () => {
  it("igła jest z agawy, kości albo ości, a nić z włókna agawy albo ze ścięgna", () => {
    for (const id of ["agave", "bone", "fish"] as const) expect(countItem(craft(game({ inventory: [knife, slot(id)] }), "needle").state, "needle")).toBe(1);
    for (const id of ["agaveFiber", "sinew"] as const) expect(countItem(craft(game({ inventory: [knife, slot(id)] }), "thread").state, "thread")).toBe(2);
    for (const id of ["hideCap", "hideArmor", "coat"] as const) expect(recipes[id].requirements.thread, items[recipes[id].result.id as ItemId].name).toBeGreaterThan(0);
  });
  it("nóż wyskrobuje z agawy mało włókna, a skrobak na korbę trzy razy więcej", () => {
    const per = (id: "agaveFiber" | "crankedFiber") => recipes[id].count! / recipes[id].requirements.agave!;
    expect([per("agaveFiber"), per("crankedFiber")]).toEqual([1, 3]);
    const leaves = slot("agave", 6), device = { id: "decorticator" as const, zone: 0, x: at.x + 1, z: at.z, turn: 0 };
    expect(countItem(craft(game({ position: at, inventory: [leaves], buildings: [device] }), "crankedFiber").state, "agaveFiber")).toBe(9);
    expect(rejection(craft(game({ position: at, inventory: [leaves, knife] }), "crankedFiber"))).toBe("needsDecorticator");
    expect(rejection(craft(game({ position: at, inventory: [leaves] }), "agaveFiber"))).not.toBeNull();
  });
  it("pierwszy strój da się uszyć z samej agawy, bez kości i ścięgien", () => {
    let state = game({ position: at, inventory: [knife, slot("agave", 5), slot("hide")] });
    for (const id of ["needle", "agaveFiber", "thread", "hideCap"] as const) state = craft(state, id).state;
    expect(countItem(state, "hideCap")).toBe(1);
  });
  it("agawę sadzi się w grządce", () => {
    const state = game({ position: at, inventory: [slot("agave")], buildings: [{ id: "bed", zone: 0, x: 1, z: 0, turn: 0 }] });
    expect(plant(state, 0, "agave").state.buildings[0]!.crop!.kind).toBe("agave");
  });
});

it("kapibara, małpa i żółw zostawiają tuszę, a bije się je nawet gołą ręką", () => {
  for (const [kind, itemId] of [["capybara", "capybaraCarcass"], ["monkey", "monkeyCarcass"], ["turtle", "turtleCarcass"]] as const) {
    let state = game({ inventory: [knife], stamina: 100 });
    for (let i = 0; i < 12 && !state.dropped.length; i++) state = { ...hitCreature(state, { id: 3, kind, at: { x: 1, y: 0, z: 0 } }).state, stamina: 100 };
    expect(state.dropped.map((one) => one.itemId), kind).toEqual([itemId]);
    expect(dress(state, 0).state.inventory).toEqual(expect.arrayContaining([expect.objectContaining({ id: "meat" })]));
  }
});
