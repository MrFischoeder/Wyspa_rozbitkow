import { describe, expect, it } from "vitest";
import { craft, gather } from "../src/game/actions";
import { PROTECTION, animals } from "../src/game/data/animals";
import { items, type ItemId } from "../src/game/data/items";
import { biomes, zones } from "../src/game/data/zones";
import { buildHouse, changePlan, demolishHouse, missingPieces } from "../src/game/house";
import { nightRisk } from "../src/game/night";
import { costOf, madeOf, piecesOf, templates, withMaterial, type HouseMaterial } from "../src/game/plan";
import { deckAt, finished, homeNeeds, oceanGoing, raftCost, raftPieces, raftProblem, raftTemplates, setDeck, setStrong, tidyRaft, toggleTop, traitsOf } from "../src/game/raftPlan";
import { buildRaft, changeRaft, missingRaftPieces } from "../src/game/sailing";
import { loadGame, saveGame, SAVE_KEY } from "../src/game/save";
import type { GameState, House, HousePlan } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { worldOf } from "./world";
import { eventsOf, game, raftOf, rejection, tools } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity }), hut = templates[0]!.plan;
const plenty = [...tools, ...(["plank", "stick", "leaf", "bamboo", "twine", "rope", "wood", "weave"] as const).map((id) => slot(id, 90))];
const stand = (plan: HousePlan): GameState => game({ inventory: plenty, houses: [{ place: { zone: 0, x: 0, z: 0, turn: 0 }, plan, built: [] }] });
const finish = (state: GameState): GameState => { while (missingPieces(state.houses[0]!).length) state = { ...buildHouse(state, 0).state, inventory: plenty }; return state; };
const houseOf = (material: HouseMaterial): House => finish(stand(withMaterial(hut, material))).houses[0]!;

describe("bambus, trzcina, kora i żywica", () => {
  it("bez noża nie da się ich zebrać", () => {
    for (const [kind, id] of [["bambooClump", "bamboo"], ["reedBed", "reed"], ["fallenLog", "bark"], ["resinStump", "resin"]] as const) {
      expect(rejection(gather(game(), { id: 1, kind }))).toBe("needsKnife");
      const { state } = gather(game({ inventory: tools }), { id: 1, kind });
      expect(countItem(state, id)).toBeGreaterThan(0);
      expect(state.inventory.find((one) => one.id === "knife")!.wear).toBe(items.knife.wear!.gather);
    }
  });
  it("zastępują zwykłe składniki", () => {
    const made = (id: Parameters<typeof craft>[1], ...inventory: ReturnType<typeof slot>[]) => craft(game({ inventory: [...tools, ...inventory] }), id).state;
    expect(countItem(made("weave", slot("reed", 4)), "weave")).toBe(1);
    expect(countItem(made("fiber", slot("bark")), "fiber")).toBe(3);
    expect(countItem(made("snorkel", slot("bamboo"), slot("shell", 2), slot("resin")), "snorkel")).toBe(1);
    expect(countItem(made("resinTorch", slot("stick", 3), slot("fiber", 2), slot("resin")), "torch")).toBe(3);
    expect(made("campfire", slot("stick", 4), slot("stone", 6), slot("bark")).buildings).toHaveLength(1);
    expect(made("shelter", slot("bamboo", 5), slot("leaf", 8), slot("rope", 2)).buildings).toHaveLength(1);
  });
  it.each([1, 7, 42])("rosną na każdej wyspie, na suchym lądzie i w zasięgu ręki (seed %i)", (seed) => {
    const { land, itemsOf } = worldOf(seed);
    for (const [zone, { biome }] of zones.entries()) {
      const all = itemsOf(zone), count = (kind: string) => all.filter((o) => o.kind === kind).length;
      expect(count("bambooClump"), `bambus ${zone}`).toBeGreaterThanOrEqual(biomes[biome].lush ? 9 : 3);
      expect(count("reedBed"), `trzcina ${zone}`).toBeGreaterThanOrEqual(3);
      expect(count("fallenLog"), `kora ${zone}`).toBeGreaterThanOrEqual(3);
      expect(count("resinStump"), `żywica ${zone}`).toBeGreaterThanOrEqual(1);
      for (const o of all) if (["bambooClump", "reedBed", "fallenLog", "resinStump"].includes(o.kind)) expect(land.heightAt(o.x, o.z)).toBeGreaterThan(0);
    }
  }, 60_000);
});

describe("dom z różnych materiałów", () => {
  it("każdy materiał ma własny koszt, a dach zawsze jest z liści", () => {
    const cost = (material: HouseMaterial) => costOf(piecesOf(hut), material).needs;
    expect(cost("wood")).toEqual({ plank: 18, stick: 3, leaf: 3 });
    expect(cost("bamboo")).toEqual({ bamboo: 4 + 2 * 5 + 4 + 4, twine: 1 + 2 + 2 + 1, leaf: 2 + 3, stick: 3 });
    expect(cost("palm")).toEqual({ stick: 4 + 2 * 4 + 3 + 4 + 3, leaf: 2 + 2 * 4 + 4 + 3 + 3, twine: 2 + 2 + 1 });
  });
  it("bambus chroni jak deski, a przez liście coś czasem się przedrze", () => {
    const risk = (material: HouseMaterial, changes: Partial<GameState> = {}) => nightRisk(game({ minute: 1300, houses: [houseOf(material)], ...changes }));
    for (const material of ["wood", "bamboo"] as const) expect(risk(material)).toMatchObject({ chance: 0, indoors: true, frail: false, shelter: true });
    const palm = risk("palm");
    expect(palm).toMatchObject({ indoors: false, frail: true, shelter: true, chance: Math.round(animals[palm.animal].chance * PROTECTION.palmHouseChance) });
    expect(palm.chance).toBeGreaterThan(0);
    expect(risk("palm", { buildings: [{ id: "campfire", zone: 0, x: 4, z: 0, turn: 0 }] }).chance).toBe(0);
  });
  it("wymiana na mocniejsze idzie po kolei: dom cały czas stoi, a połowa starych materiałów wraca", () => {
    const palm = finish(stand(withMaterial(hut, "palm")));
    expect(Object.keys(palm.houses[0]!.made!)).toHaveLength(5);
    const planned = changePlan({ ...palm, inventory: [...tools, slot("bamboo", 14), slot("twine", 3)] }, 0, withMaterial(palm.houses[0]!.plan, "bamboo")).state;
    expect(planned.houses[0]!.built).toEqual(palm.houses[0]!.built);
    expect(missingPieces(planned.houses[0]!)).toHaveLength(5);
    const { state, events } = buildHouse(planned, 0);
    expect(events).toContainEqual({ type: "housePiecesBuilt", count: 3, left: 2 });
    expect(state.houses[0]!.built).toEqual(palm.houses[0]!.built);
    expect(countItem(state, "bamboo")).toBe(0);
    expect(countItem(state, "stick")).toBe(6);
    expect(nightRisk({ ...state, minute: 1300 }).frail).toBe(true);
    expect(nightRisk({ ...finish({ ...state, inventory: plenty }), minute: 1300 }).indoors).toBe(true);
  });
  it("słabszy materiał w planie nie każe psuć mocnych ścian, a rozbiórka oddaje to, z czego są", () => {
    const state = finish(stand(hut)), weaker = changePlan(state, 0, withMaterial(hut, "palm")).state;
    expect(missingPieces(weaker.houses[0]!)).toEqual([]);
    const bamboo = finish(stand(withMaterial(hut, "bamboo"))), back = demolishHouse({ ...bamboo, inventory: [] }, 0).state;
    expect([countItem(back, "bamboo"), countItem(back, "plank")]).toEqual([11, 0]);
    expect(madeOf(houseOf("wood"), "floor0:12")).toBe("wood");
  });
});

describe("bambusowa tratwa i żagiel z plecionki", () => {
  const { plan } = raftTemplates.small, light = plan.deck.reduce((made, cell) => setDeck(made, cell, true, "bamboo"), plan);
  it("bambusowy pokład jest lżejszy, szybszy i słabszy", () => {
    const [log, bamboo] = [traitsOf(plan), traitsOf(light)];
    expect(light.bamboo).toEqual(plan.deck);
    expect([log.hull, bamboo.hull]).toEqual([60, 40]);
    expect(bamboo.speed).toBeGreaterThan(log.speed);
    expect(raftProblem(light)).toBeNull();
    expect(raftCost(raftPieces(light)).needs).toEqual({ bamboo: 24, rope: 4, stick: 4, plank: 4, twine: 2 });
  });
  it("wzmocnić da się tylko kłody, a plan zawsze jest spójny", () => {
    const cell = plan.deck[0]!, strong = setStrong(light, cell, true);
    expect([strong.strong, strong.bamboo!.includes(cell)]).toEqual([[cell], false]);
    expect(setDeck(strong, cell, true, "bamboo").strong).toEqual([]);
    expect(setDeck(light, cell, true).bamboo).not.toContain(cell);
    expect(setDeck(light, cell, false).deck).not.toContain(cell);
    for (const one of [light, strong]) expect(tidyRaft(one)).toEqual(one);
  });
  it("żagiel z plecionki napędza, ale nie wystarczy na ocean", () => {
    const { plan: home } = raftTemplates.home, mast = deckAt(2, 2), woven = toggleTop(home, mast, "palmSail");
    expect(woven.tops[mast]).toBe("palmSail");
    expect(traitsOf(woven).speed).toBeLessThan(traitsOf(home).speed);
    expect(traitsOf(woven).speed).toBeGreaterThan(traitsOf(toggleTop(woven, mast, "palmSail")).speed);
    expect(oceanGoing(finished(home))).toBe(true);
    expect(oceanGoing(finished(woven))).toBe(false);
    expect(homeNeeds(finished(woven)).find(({ kind }) => kind === "sail")).toMatchObject({ have: 0, wanted: 1 });
  });
  it("buduje się po częściach, a zmiana pokładu zdejmuje też to, co na nim stoi", () => {
    let state = game({ inventory: plenty, boats: [raftOf("small", { plan: light, built: [], hull: 0 })] });
    while (missingRaftPieces(state.boats[0]!).length) state = { ...buildRaft(state).state, inventory: plenty };
    expect(state.boats[0]!.hull).toBe(40);
    const cell = plan.deck[0]!, changed = changeRaft(state, setDeck(light, cell, true));
    expect(eventsOf(changed, "raftPiecesTaken")[0]!.count).toBe(2);
    expect(changed.state.boats[0]!.built).toHaveLength(4);
    expect(changed.state.boats[0]!.hull).toBe(30);
  });
  it("zapis pamięta materiały i odrzuca zepsute", () => {
    const state = game({ inventory: [], houses: [houseOf("palm")], boats: [raftOf("small", { plan: light, built: raftPieces(light).map(({ id }) => id), hull: 40 })] });
    const saved: Record<string, string> = {}, disk = { getItem: (key: string) => saved[key] ?? null, setItem: (key: string, value: string) => { saved[key] = value; }, removeItem: () => {} };
    saveGame(disk, state);
    expect(loadGame(disk)).toEqual(state);
    const [house] = state.houses, [boat] = state.boats, whole = JSON.parse(saved[SAVE_KEY]!) as object;
    for (const broken of [{ houses: [{ ...house, made: { "floor0:12": "złoto" } }] }, { houses: [{ ...house, made: { "floor0:1": "palm" } }] }, { houses: [{ ...house, plan: { ...house!.plan, material: "wood" } }] }, { boats: [{ ...boat, plan: { ...boat!.plan, bamboo: [0] } }] }, { boats: [{ ...boat, plan: { ...boat!.plan, bamboo: "tak" } }] }]) {
      saved[SAVE_KEY] = JSON.stringify({ ...whole, state: { ...state, ...broken } });
      expect(loadGame(disk), JSON.stringify(broken)).toBeNull();
    }
  });
});
