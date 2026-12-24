import { describe, expect, it } from "vitest";
import { CLOCK } from "../src/game/data/balance";
import { CREW } from "../src/game/data/crew";
import type { ItemId } from "../src/game/data/items";
import { VILLAGE_ZONE } from "../src/game/data/tribe";
import { bedOf, bedsUnderRoof, foodIn, freeBeds, granaryOf, inStock, roofs } from "../src/game/crew";
import { moveClock } from "../src/game/day";
import type { TurnResult } from "../src/game/effects";
import { assign, assignBed, invite, sendAway } from "../src/game/hiring";
import { loadGame, SAVE_KEY, saveGame } from "../src/game/save";
import type { Building, GameState, Store, Worker } from "../src/game/state";
import { zoneCenter } from "../src/game/data/zones";
import { craft } from "../src/game/actions";
import { dismantleStore } from "../src/game/storage";
import { game, memoryStore, rejection } from "./helpers";

const home = zoneCenter(0), spot = (dx: number, dz = 0) => ({ zone: 0, x: home.x + dx, z: home.z + dz, turn: 0 });
const slots = (...list: [ItemId, number][]) => list.map(([id, quantity]) => ({ id, quantity }));
const store = (kind: Store["kind"], dx: number, ...list: [ItemId, number][]): Store => ({ kind, ...spot(dx), items: slots(...list) });
const building = (id: Building["id"], dx: number, more: Partial<Building> = {}): Building => ({ id, ...spot(dx, 4), ...more });
const cot = (dx: number, owner?: number): Store => ({ ...store("cot", dx), ...spot(dx, 2), ...(owner !== undefined && { owner }) });
const worker = (who: number, more: Partial<Worker> = {}): Worker => ({ who, job: null, from: 1, sulk: 0, made: [], ...more });
/** Baza z jedzeniem i jednym schronieniem na osobę. */
const base = (crew: Worker[], more: Partial<GameState> = {}, food: [ItemId, number][] = [["cannedFood", 8]]): GameState => game({
  zone: 0, position: { x: home.x, z: home.z }, minute: 7 * 60, crew, freed: crew.map(({ who }) => who), weather: "sunny",
  stores: [store("granary", 3, ...food), store("woodshed", -3), ...crew.map(({ who }, i) => cot(-6 + i * 2, who))], buildings: crew.map((_, i) => building("shelter", -6 + i * 2)), ...more,
});
const pass = (state: GameState, minutes: number): TurnResult => { const turn: TurnResult = { state: structuredClone(state), events: [] }; moveClock(turn, minutes); return turn; };
const DAY = 24 * 60, toDawn = (state: GameState) => (CLOCK.dawn - state.minute + DAY) % DAY;
const count = (state: GameState, id: ItemId) => inStock(state, id);

describe("wspólnota", () => {
  it("zaprosić można tylko do bazy ze spichlerzem, dachem i jedzeniem", () => {
    const ready = base([], { zone: VILLAGE_ZONE, freed: [0, 1], position: zoneCenter(VILLAGE_ZONE), tribe: { trust: 60, met: true, angry: false }, buildings: [building("shelter", 0)], stores: [store("granary", 3, ["cannedFood", 8]), cot(0)] });
    expect(rejection(invite({ ...ready, stores: [] }, 0, "wood"))).toBe("needsGranary");
    expect(rejection(invite({ ...ready, buildings: [] }, 0, "wood"))).toBe("needsRoof");
    expect(rejection(invite({ ...ready, stores: [store("granary", 3), cot(0)] }, 0, "wood"))).toBe("needsStock");
    expect(rejection(invite({ ...ready, stores: [store("granary", 3, ["cannedFood", 8])] }, 0, "wood"))).toBe("needsBed");
    expect(rejection(invite({ ...ready, freed: [] }, 0, "wood"))).toBe("notHere");
    const { state } = invite(ready, 0, "wood");
    expect(state.crew).toEqual([{ who: 0, job: "wood", sulk: 0, from: ready.day + 1, made: [] }]);
    expect(state.stores[1]!.owner).toBe(0);
    expect(rejection(invite(state, 0, "wood"))).toBe("notHere");
    expect(rejection(invite(state, 1, "wood"))).toBe("needsRoof");
  });
  it("o świcie każdy zjada swoją porcję, najpierw to, co się zepsuje", () => {
    const state = base([worker(0), worker(1)], {}, [["cannedFood", 2], ["banana", 5]]), { state: after, events } = pass(state, toDawn(state));
    expect(foodIn(granaryOf(after)!.items)).toBeLessThanOrEqual(2 * 50 + 5 * 12 - 2 * CREW.eats);
    expect(after.crew.map(({ sulk }) => sulk)).toEqual([0, 0]);
    expect(events.some(({ type }) => type === "crewSulks")).toBe(false);
  });
  it("głodny ostrzega, nie pracuje i w końcu odchodzi", () => {
    let state = base([worker(0, { job: "wood" })], {}, []);
    const seen: string[] = [];
    for (let day = 0; day < CREW.patience; day++) {
      const turn = pass({ ...state, health: 100, hunger: 100, thirst: 100 }, day ? DAY : toDawn(state));
      seen.push(...turn.events.flatMap((e) => (e.type === "crewSulks" ? [`${e.why}${e.left}`] : e.type === "crewLeft" ? ["odchodzi"] : [])));
      state = turn.state;
      if (day === 0) expect(count(pass(state, 10 * 60).state, "wood")).toBe(0);
    }
    expect(seen).toEqual(["food2", "food1", "odchodzi"]);
    expect(state.crew).toEqual([]);
    expect(state.freed).toEqual([0]);
  });
  it("bez dachu też się skarży, a potem wybacza", () => {
    const state = base([worker(0)], { buildings: [] }), one = pass(state, toDawn(state)).state;
    expect(one.crew[0]).toMatchObject({ sulk: 1, why: "roof" });
    const again = pass({ ...one, buildings: [building("shelter", -6)] }, DAY).state;
    expect(again.crew[0]!.sulk).toBe(0);
    expect(again.crew[0]!.why).toBeUndefined();
  });
  it("miejsca do spania to schronienia i pokoje pod dachem", () => {
    const place = spot(8), house = { place, plan: { rooms: [[12, 13], [], [], []] as never, edges: [{}, {}, {}, {}] as never, stairs: [null, null, null, null] as never }, built: ["floor0:12", "roof0:12", "floor0:13"] };
    expect(roofs(base([], { houses: [house as never], buildings: [building("shelter", 0), building("shelter", CREW.reach + 20)] }))).toHaveLength(2);
  });
});

describe("łóżka", () => {
  const morning = (state: GameState) => pass(state, toDawn(state)).state;
  it("bez własnego łóżka pod dachem nikt nie pracuje, ale też nie odchodzi", () => {
    let state = base([worker(0, { job: "wood" })], { stores: [store("granary", 3, ["cannedFood", 40]), store("woodshed", -3)] });
    for (let day = 0; day < 5; day++) state = morning(state);
    expect(state.crew[0]).toMatchObject({ sulk: 1, why: "bed" });
    expect(count(state, "wood")).toBe(0);
    // Łóżko trzeba jeszcze przydzielić.
    const waiting = morning({ ...state, stores: [...state.stores, cot(-6)] });
    expect(waiting.crew[0]!.why).toBe("bed");
    const given = assignBed({ ...waiting, position: { x: home.x, z: home.z } }, 0).state;
    expect([given.crew[0]!.sulk, given.stores[2]!.owner]).toEqual([0, 0]);
    expect(morning(given).crew[0]!.sulk).toBe(0);
  });
  it("łóżko liczy się tylko pod dachem, a jedno schronienie osłania jedno", () => {
    const state = base([], { buildings: [building("shelter", 0)], stores: [store("granary", 3), cot(0), cot(1), cot(20)] });
    expect(bedsUnderRoof(state)).toEqual([state.stores[1]]);
  });
  it("można dać komuś inne łóżko, ale nie cudze, a po odejściu łóżko jest wolne", () => {
    const state = base([worker(0), worker(1)]), roomy = { ...state, buildings: [...state.buildings, building("shelter", 4)], stores: [...state.stores, cot(4)] };
    expect(rejection(assignBed(state, 0))).toBe("needsBed");
    const moved = assignBed(roomy, 0).state;
    expect([bedOf(moved, 0)!.x, bedOf(moved, 1)!.x]).toEqual([spot(4).x, spot(-4).x]);
    expect(freeBeds(moved)).toHaveLength(1);
    expect(freeBeds(sendAway(moved, 1).state)).toHaveLength(2);
  });
  it("właściciela ma w zapisie tylko łóżko", () => {
    const disk = memoryStore(), state = base([worker(0)]);
    saveGame(disk, state);
    expect(loadGame(disk)).toEqual(state);
    saveGame(disk, { ...state, stores: [{ ...store("granary", 3), owner: 0 }] });
    expect(loadGame(disk)).toBeNull();
  });
});

describe("praca", () => {
  const workday = (state: GameState) => pass(state, 10 * 60).state;
  it("drwal znosi drewno do składziku, a mistrz dwa razy więcej", () => {
    const usual = workday(base([worker(1, { job: "wood" })])), skilled = workday(base([worker(0, { job: "wood" })]));
    expect(count(usual, "wood")).toBe(CREW.hours.length);
    expect(count(skilled, "wood")).toBe(CREW.hours.length * 2);
    expect(usual.crew[0]!.made).toContainEqual({ id: "wood", quantity: CREW.hours.length });
    expect(workday(base([worker(0, { job: "wood" })], { stores: [store("granary", 3)] })).crew[0]!.idle).toBe("noWoodshed");
  });
  it("sen gracza przez całą noc nie daje pracy, a podzielony dzień daje tyle samo co cały", () => {
    const state = base([worker(0, { job: "wood" })], { minute: 20 * 60 });
    expect(count(pass(state, 10 * 60).state, "wood")).toBe(0);
    let parts = base([worker(0, { job: "wood" })]);
    for (let i = 0; i < 60; i++) parts = pass(parts, 10).state;
    expect(count(parts, "wood")).toBe(CREW.hours.length * 2);
  });
  it("ogrodnik zbiera, sadzi od nowa i podlewa", () => {
    const beds = [building("bed", 0, { crop: { kind: "corn", grown: 4, watered: false } }), building("bed", 3, { crop: { kind: "corn", grown: 1, watered: false } }), building("bed", 6)];
    const after = workday(base([worker(1, { job: "garden" })], { buildings: [building("shelter", -6), ...beds] })), crops = after.buildings.filter(({ id }) => id === "bed").map(({ crop }) => crop);
    // Trzy sztuki ze zbioru, a jedna z nich trafia do pustej grządki.
    expect(count(after, "corn")).toBe(2);
    expect(crops).toEqual([{ kind: "corn", grown: 0, watered: true }, { kind: "corn", grown: 1, watered: true }, { kind: "corn", grown: 0, watered: true }]);
    expect(workday(base([worker(1, { job: "garden" })])).crew[0]!.idle).toBe("noBeds");
  });
  it("pułapki opróżnia, naprawia i zanęca", () => {
    const full = building("snare", 0, { trap: { left: 0, prey: "capybara", since: 1 } });
    const state = base([worker(2, { job: "traps" })], { buildings: [building("shelter", -6), full], stores: [store("granary", 3, ["banana", 2]), store("woodshed", -3, ["twine", 1], ["stick", 1])] }), after = workday(state);
    expect(count(after, "meat")).toBeGreaterThan(0);
    expect(after.buildings[1]!.trap).toMatchObject({ left: 3, bait: true });
    expect(count(after, "banana")).toBe(1);
  });
  it("kucharz gotuje świeże rzeczy, ale zostawia sadzonki", () => {
    const state = base([worker(3, { job: "cook" })], { buildings: [building("shelter", -6), building("campfire", 0)] }, [["fish", 3], ["sweetPotato", 5]]), after = workday(state);
    expect([count(after, "fish"), count(after, "cookedFish"), count(after, "sweetPotato"), count(after, "bakedPotato")]).toEqual([0, 3, CREW.seeds, 5 - CREW.seeds]);
    expect(after.crew[0]!.idle).toBe("nothingToCook");
  });
  it("warsztat robi to, co mu zlecono, z rzeczy ze składziku", () => {
    const state = base([worker(4, { job: "craft" })], { stores: [store("granary", 3), store("woodshed", -3, ["wood", 4])] });
    expect(workday(state).crew[0]!.idle).toBe("noOrder");
    const ordered = assign(state, 4, "craft", "plank").state, after = workday(ordered);
    expect([count(after, "wood"), count(after, "plank")]).toEqual([0, 8]);
    expect(workday(assign(state, 4, "craft", "canvas").state).crew[0]!.idle).toBe("noStation");
  });
  it("skrzyń gracza nikt nie rusza", () => {
    const chest = store("chest", 0, ["wood", 5], ["cannedFood", 3]), after = workday(assign(base([worker(4, { job: "craft" })], { stores: [store("granary", 3), chest] }), 4, "craft", "plank").state);
    expect(after.stores[1]!.items).toEqual(chest.items);
  });
  it("pracę rozdziela się tylko w bazie", () => {
    const state = base([worker(0)]), far = { ...state, position: { x: home.x + 200, z: home.z } };
    expect(rejection(assign(far, 0, "wood"))).toBe("notHere");
    expect(sendAway(state, 0).state.crew).toEqual([]);
  });
  it("spichlerz jest jeden, a ludzie zostają w zapisie", () => {
    const state = base([worker(0, { job: "craft", order: "plank", idle: "noMaterials", made: slots(["plank", 2]) })], { inventory: slots(["plank", 10], ["stick", 6], ["rope", 3], ["leaf", 8], ["axe", 1], ["hammer", 1]) }), memory = memoryStore();
    expect(rejection(craft(state, "granary"))).toBe("oneGranary");
    saveGame(memory, state);
    expect(loadGame(memory)?.crew).toEqual(state.crew);
    const { crew: _, ...old } = state;
    memory.setItem(SAVE_KEY, JSON.stringify({ version: 47, state: old }));
    expect(loadGame(memory)?.crew).toEqual([]);
    memory.setItem(SAVE_KEY, JSON.stringify({ version: 48, state: { ...state, freed: [] } }));
    expect(loadGame(memory)).toBeNull();
    expect(rejection(dismantleStore({ ...state, stores: [store("granary", 1)] }, 0))).toBeUndefined();
  });
});
