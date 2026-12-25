import { describe, expect, it } from "vitest";
import { drop, gather, wait } from "../src/game/actions";
import { STORM } from "../src/game/data/balance";
import { SHOOTING } from "../src/game/data/ranged";
import { isCoastal, zones } from "../src/game/data/zones";
import { loadGame, saveGame, SAVE_KEY } from "../src/game/save";
import { laidNear, leaveShot, lyingNear, pickUp } from "../src/game/shooting";
import { newGame, type GameState } from "../src/game/state";
import { FINDS, NUTS, nutTurn } from "../src/game/tides";
import { createLand } from "../src/world/field";
import { worldId, scatterField } from "../src/world/fieldItems";
import { findsOn } from "../src/world/finds";
import { createOcean, galeAt, steer, type Voyage } from "../src/world/ocean";
import { createWalker, isNode } from "../src/world/walker";
import { eventsOf, game, rejection, seeds } from "./helpers";

const dawnOf = (state: GameState) => wait({ ...state, minute: 355, health: 100, hunger: 100, thirst: 100 }, 10);
const isles = createLand(7), fixed = [0, 1, 23].map((zone) => ({ zone, items: scatterField(isles, zone) }));

describe("burze", () => {
  it("przychodzą co kilka dni, a dzień wcześniej się chmurzy", () => {
    for (const seed of seeds(12)) {
      let state = newGame(seed);
      const storms: number[] = [];
      for (let i = 0; i < 40; i++) {
        const before = state, result = dawnOf(state);
        state = result.state;
        if (state.weather === "storm") {
          storms.push(state.day);
          expect(before.weather).toBe("cloudy");
          expect(before.stormDay).toBe(state.day);
        }
        expect(eventsOf(result, "stormBrewing").length).toBe(state.stormDay === state.day + 1 ? 1 : 0);
        expect(eventsOf(result, "stormPassed").length).toBe(before.weather === "storm" ? 1 : 0);
      }
      expect(storms[0]).toBeGreaterThanOrEqual(STORM.first);
      storms.slice(1).forEach((day, i) => { expect(day - storms[i]!).toBeGreaterThanOrEqual(STORM.every[0]); expect(day - storms[i]!).toBeLessThanOrEqual(STORM.every[1]); });
      expect(state.storms).toBe(storms.filter((day) => day < state.day).length);
    }
  });
  it("po burzy znikają tylko ślady po rzeczach z poprzedniej", () => {
    const taken = [4, FINDS.storm + 2, FINDS.nuts + 3], calm = dawnOf(game({ day: 1, weather: "sunny", stormDay: 9, gathered: { 0: taken } })).state;
    expect(calm.gathered[0]).toEqual(taken);
    const after = dawnOf(game({ day: 1, weather: "storm", stormDay: 9, gathered: { 0: taken } })).state;
    expect(after).toMatchObject({ storms: 1, gathered: { 0: [4, FINDS.nuts + 3] } });
  });
  it("znoszą tratwę i spowalniają ją", () => {
    const sea = createOcean(isles), traits = { speed: 8, turning: 1, radius: 2 }, start: Voyage = { x: 0, z: 0, heading: 0, speed: 0 };
    const open = { ...sea, items: [], shoreAt: () => -200 };
    const run = (storm: boolean) => { let boat = start; for (let t = 0; t < 20; t += 0.05) boat = steer(boat, { x: 0, z: 1 }, 0.05, traits, open, storm ? galeAt(t) : null).boat; return boat; };
    const calm = run(false), rough = run(true);
    expect(calm.x).toBeCloseTo(0);
    expect(Math.abs(rough.x)).toBeGreaterThan(2);
    expect(rough.speed).toBeLessThan(calm.speed * 0.75);
  });
});

describe("znaleziska", () => {
  it("po każdej burzy leżą gdzie indziej, na lądzie, i mają własne numery", () => {
    for (const { zone, items } of fixed) {
      const litter = (...[where, list, when]: [number, typeof items, { storms: number; day: number }]) => findsOn(isles, where, list, when).filter(({ kind }) => kind !== "coconut" && kind !== "fallenFrond");
      const own = new Set(items.map(({ id }) => id));
      expect(items.length).toBeLessThan(FINDS.storm);
      expect(litter(zone, items, { storms: 0, day: 1 })).toEqual([]);
      const [first, second] = [1, 2].map((storms) => litter(zone, items, { storms, day: 1 }));
      expect(first).toEqual(litter(zone, items, { storms: 1, day: 1 }));
      for (const list of [first!, second!]) {
        expect(list.filter(({ kind }) => kind === "stickPile").length).toBeGreaterThan(8);
        expect(list.filter(({ kind }) => kind === "stone").length).toBeGreaterThan(8);
        expect(list.some(({ kind }) => kind === "driftwood")).toBe(isCoastal(zone));
        for (const one of list) { expect(isNode(one)).toBe(true); expect(own.has(one.id)).toBe(false); expect(isles.heightAt(one.x, one.z)).toBeGreaterThan(0.3); }
        expect(new Set(list.map(({ id }) => id)).size).toBe(list.length);
      }
      for (const one of first!) expect([...items, ...second!].some((o) => o.kind === one.kind && Math.hypot(o.x - one.x, o.z - one.z) < 0.4)).toBe(false);
    }
  });
  it("kokosy spadają pod palmy, co kilka dni pod inne, a spod ściętej palmy nie", () => {
    const { zone, items } = fixed[0]!, palms = items.filter(({ kind }) => kind === "palm"), on = (day: number) => findsOn(isles, zone, items, { storms: 0, day }).filter(({ kind }) => kind !== "fallenFrond");
    const nuts = on(9);
    expect(nuts.length).toBeGreaterThan(4);
    for (const nut of nuts) {
      expect(nut.kind).toBe("coconut");
      expect(palms.some((palm) => Math.hypot(palm.x - nut.x, palm.z - nut.z) < palm.radius + 3)).toBe(true);
      const later = on(9 + NUTS.days).find(({ id }) => id === nut.id);
      expect(later && Math.hypot(later.x - nut.x, later.z - nut.z) < 0.5).toBeFalsy();
    }
    expect(findsOn(isles, zone, items, { storms: 0, day: 9 }, new Set(palms.map(({ id }) => id)))).toEqual([]);
  });
  it("zebrany kokos wraca dopiero jako nowy, spod innej palmy", () => {
    let state = game({ day: 8, weather: "sunny", stormDay: 99, gathered: { 0: [FINDS.nuts] } });
    const first = nutTurn(8, 0);
    while (nutTurn(state.day, 0) === first) { expect(state.gathered[0]).toContain(FINDS.nuts); state = dawnOf(state).state; }
    expect(state.day).toBe(8 + NUTS.days);
    expect(state.gathered[0]).toEqual([]);
  });
  it("patyki, kamienie, muszle i kokosy z mapy nie odrastają w tym samym miejscu", () => {
    for (const kind of ["stickPile", "stone", "shell", "coconut", "driftwood", "washedCan"] as const) expect(gather(game({ inventory: [] }), { id: 5, kind }).state.regrowing, kind).toEqual([]);
  });
  it("podmiana na mapie nie gubi rzeczy o tym samym numerze", () => {
    const { zone, items } = fixed[0]!, walker = createWalker(isles, items), [one, two] = [1, 2].map((storms) => findsOn(isles, zone, items, { storms, day: 1 }));
    walker.swap([], one!);
    walker.remove(one![0]!.id);
    walker.swap(one!, two!);
    for (const o of two!) expect(walker.nearest({ x: o.x, z: o.z })?.id).toBeDefined();
    expect(two!.some((o) => o.id === one![0]!.id && walker.nearest(o)?.id === o.id)).toBe(true);
    expect(worldId(zones.length - 1, FINDS.nuts + NUTS.most)).toBeLessThan(worldId(zones.length, 0));
  });
});

describe("rzeczy wyrzucone z plecaka", () => {
  const spot = { x: 1, y: 2, z: 0 }, holding = (changes: Partial<GameState> = {}) => game({ inventory: [{ id: "stick", quantity: 7 }, { id: "axe", quantity: 1, wear: 40 }], ...changes });
  it("leżą obok, razem ze zużyciem, i da się je podnieść", () => {
    let state = drop(drop(holding(), "stick", spot).state, "axe", { ...spot, x: 1.4 }).state;
    expect(state.inventory).toEqual([]);
    expect(state.dropped).toEqual([{ itemId: "stick", site: null, ...spot, quantity: 7 }, { itemId: "axe", site: null, ...spot, x: 1.4, quantity: 1, wear: 40 }]);
    // Nie wskakują same z powrotem do plecaka.
    expect(lyingNear(state, 2)).toBe(-1);
    expect(laidNear(state, 2)).toBe(0);
    state = pickUp(state, 0).state;
    state = pickUp(state, laidNear(state, 2)).state;
    expect(state).toMatchObject({ dropped: [], hand: null, inventory: [{ id: "stick", quantity: 7 }, { id: "axe", wear: 40 }] });
  });
  it("takie same układają się na jednym stosie, a nadmiar zostaje na ziemi", () => {
    const pile = drop({ ...drop(holding(), "stick", spot).state, inventory: [{ id: "stick", quantity: 3 }] }, "stick", { ...spot, z: 0.5 }).state;
    expect(pile.dropped).toMatchObject([{ itemId: "stick", quantity: 10 }]);
    const full = game({ inventory: Array.from({ length: 12 }, () => ({ id: "axe" as const, quantity: 1 })), dropped: pile.dropped });
    expect(rejection(pickUp(full, 0))).toBe("inventoryFull");
  });
  it("nie przepadają, gdy obok leży dużo strzał, i nie są za to nieskończone", () => {
    const state = structuredClone(drop(holding(), "stick", spot).state);
    for (let i = 0; i < SHOOTING.lying + 20; i++) leaveShot(state, { itemId: "arrow", site: null, x: 50, y: 0, z: i });
    expect(state.dropped).toHaveLength(SHOOTING.lying + 1);
    expect(state.dropped[0]).toMatchObject({ itemId: "stick", quantity: 7 });
    const crowded = holding({ dropped: Array.from({ length: SHOOTING.laid }, (_, i) => ({ itemId: "axe", site: null, x: 99, y: 0, z: i, quantity: 1 })) });
    expect(rejection(drop(crowded, "stick", spot))).toBe("tooMuchLying");
  });
  it("w wodzie przepadają, a wczorajsze jedzenie psuje się na ziemi", () => {
    expect(eventsOf(drop(holding({ swimming: true }), "stick"), "itemDropped")[0]).toMatchObject({ lost: true });
    const fish = game({ inventory: [{ id: "fish", quantity: 2, old: 2 }, { id: "stick", quantity: 1 }] }), laid = drop(drop(fish, "fish", spot).state, "stick", { ...spot, x: 3 }).state;
    expect(dawnOf(laid).state.dropped.map(({ itemId }) => itemId)).toEqual(["stick"]);
  });
  it("przechodzą przez zapis, a stary zapis dostaje dzień burzy", () => {
    const memory = new Map<string, string>(), store = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => void memory.set(key, value), removeItem: (key: string) => void memory.delete(key) };
    const state = drop(holding(), "stick", spot).state;
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
    const { storms: _storms, stormDay: _day, ...old } = game({ day: 12 });
    memory.set(SAVE_KEY, JSON.stringify({ version: 49, state: old }));
    expect(loadGame(store)).toMatchObject({ storms: 0, stormDay: 15 });
  });
});
