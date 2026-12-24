import { describe, expect, it } from "vitest";
import { craft } from "../src/game/actions";
import type { ItemId } from "../src/game/data/items";
import { preys, trapIds, TRAPPING, traps, type TrapId } from "../src/game/data/traps";
import { biomes } from "../src/game/data/zones";
import { loadGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import type { Building, GameState, InventorySlot, TrapState } from "../src/game/state";
import { isSet, springTraps, trapChance } from "../src/game/trapping";
import { baitTrap, emptyTrap, mendTrap } from "../src/game/traps";
import { countItem } from "../src/game/turn";
import { wetSpot } from "../src/world/shore";
import { eventsOf, game, memoryStore, nearby, rejection, seeds, sleep, tools } from "./helpers";

const slot = (id: ItemId, quantity = 1): InventorySlot => ({ id, quantity });
const set = (id: TrapId, trap: Partial<TrapState> = {}, more: Partial<Building> = {}): Building => ({ ...nearby(id), trap: { left: traps[id].uses, ...trap }, ...more });
const night = (state: GameState, stormy = false) => { const turn = { state: structuredClone(state), events: [] }; springTraps(turn, stormy); return turn; };

describe("łapanie", () => {
  it("każda pułapka ma zdobycz na każdym terenie", () => {
    for (const id of trapIds) for (const biome of Object.keys(biomes) as (keyof typeof biomes)[]) expect(traps[id].preys[biome]?.length, `${id} ${biome}`).toBeGreaterThan(0);
    for (const { gives } of Object.values(preys)) for (const { min, max } of gives) expect(max).toBeGreaterThanOrEqual(min);
  });
  it("przynęta pomaga, a szanse zgadzają się z danymi", () => {
    const rate = (trap: Partial<TrapState>) => seeds(400).filter((rng) => night(game({ rng, buildings: [set("cage", trap)] })).state.buildings[0]!.trap!.prey).length / 4;
    expect(Math.abs(rate({}) - traps.cage.chance)).toBeLessThan(8);
    expect(Math.abs(rate({ bait: true }) - traps.cage.baited)).toBeLessThan(8);
  });
  it("druga taka sama na heksie łapie słabiej, a pełna i zepsuta wcale", () => {
    const odds = (...list: Building[]) => { const [first] = list; return isSet(first!) ? trapChance(game({ buildings: list }), first) : -1; };
    expect(odds(set("snare"), set("snare"))).toBeCloseTo(traps.snare.chance / (1 + TRAPPING.crowd));
    expect(odds(set("snare"), set("pit"), set("snare", {}, { zone: 1 }))).toBe(traps.snare.chance);
    expect([odds(set("snare", { left: 0 })), odds(set("snare", { prey: "capybara", since: 1 }))]).toEqual([0, 0]);
  });
  it("zdobycz zużywa pułapkę i przynętę, a po dwóch dniach przepada", () => {
    const caught = seeds(60).map((rng) => night(game({ rng, day: 3, buildings: [set("net", { bait: true })] }))).find(({ state }) => state.buildings[0]!.trap!.prey)!;
    expect(caught.state.buildings[0]!.trap).toEqual({ left: traps.net.uses - 1, prey: "shoal", since: 3 });
    expect(caught.events).toEqual([{ type: "trapSprung", trap: "net", prey: "shoal" }]);
    expect(night({ ...caught.state, day: 4 }).state.buildings[0]!.trap!.since).toBe(3);
    expect(night({ ...caught.state, day: 5 }).state.buildings[0]!.trap!.since ?? 5).toBe(5);
  });
  it("sztorm psuje pułapki w morzu, a lądowych nie", () => {
    const left = (id: TrapId) => night(game({ buildings: [set(id, { prey: "lobster", since: 1 })] }), true).state.buildings[0]!.trap!.left;
    expect([left("net"), left("snare")]).toEqual([traps.net.uses - 1, traps.snare.uses]);
  });
  it("sen przez noc wystarcza, żeby coś wpadło, a daleko od gracza nie ma o tym wiadomości", () => {
    const nights = seeds(30).map((rng) => sleep(game({ rng, minute: 1080, buildings: [set("net")] })));
    expect(nights.some(({ state }) => state.buildings[0]!.trap!.prey)).toBe(true);
    const far = seeds(40).map((rng) => night(game({ rng, position: { x: 200, z: 0 }, buildings: [set("net")] })));
    expect(far.some(({ state }) => state.buildings[0]!.trap!.prey)).toBe(true);
    expect(far.flatMap(({ events }) => events)).toEqual([]);
  });
});

describe("obsługa pułapek", () => {
  it("zdobycz trafia do plecaka", () => {
    const done = emptyTrap(game({ inventory: [], buildings: [set("pit", { left: 2, prey: "wildBoar", since: 1 })] }), 0);
    expect(countItem(done.state, "meat")).toBeGreaterThanOrEqual(2);
    expect(countItem(done.state, "rawHide")).toBeGreaterThanOrEqual(1);
    expect(done.state.buildings[0]!.trap).toEqual({ left: 2 });
    expect(rejection(emptyTrap(done.state, 0))).toBe("notHere");
    expect(rejection(emptyTrap(game({ position: { x: 90, z: 0 }, buildings: [set("pit", { prey: "wildBoar", since: 1 })] }), 0))).toBe("notHere");
  });
  it("gdy plecak jest pełny, zwierzę czeka", () => {
    const full = game({ inventory: Array.from({ length: 12 }, () => slot("engine")), buildings: [set("cage", { prey: "lobster", since: 1 })] });
    expect(rejection(emptyTrap(full, 0))).toBe("inventoryFull");
  });
  it("na przynętę idzie to, czego najmniej szkoda, i tylko właściwa rzecz", () => {
    const done = baitTrap(game({ inventory: [slot("corn"), slot("berries", 2)], buildings: [set("snare")] }), 0);
    expect([done.state.buildings[0]!.trap!.bait, countItem(done.state, "berries"), countItem(done.state, "corn")]).toEqual([true, 1, 1]);
    expect(eventsOf(done, "trapBaited")[0]).toMatchObject({ bait: "berries" });
    expect(rejection(baitTrap(done.state, 0))).toBe("missingItem");
    expect(rejection(baitTrap(game({ inventory: [slot("berries")], buildings: [set("cage")] }), 0))).toBe("missingItem");
  });
  it("naprawa kosztuje i przywraca pełną wytrzymałość", () => {
    const broken = (inventory: InventorySlot[]) => game({ inventory, buildings: [set("net", { left: 0 })] });
    expect(rejection(mendTrap(broken([slot("twine")]), 0))).toBe("missingMaterials");
    const done = mendTrap(broken([slot("twine", 3)]), 0).state;
    expect([done.buildings[0]!.trap, countItem(done, "twine")]).toEqual([{ left: traps.net.uses }, 1]);
    expect(rejection(mendTrap(done, 0))).toBe("notHere");
  });
  it("da się je zbudować, a zapis pilnuje ich stanu", () => {
    const needs: InventorySlot[] = [...tools, slot("shovel"), slot("stick", 20), slot("leaf", 10), slot("twine", 10), slot("bamboo", 6)];
    for (const id of trapIds) expect(craft(game({ inventory: needs }), id).state.buildings[0], id).toMatchObject({ id, trap: { left: traps[id].uses } });
    const load = (one: Building) => { const store = memoryStore(); store.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state: game({ buildings: [one] }) })); return loadGame(store); };
    expect(load(set("cage", { prey: "lobster", since: 2, left: 0 }))?.buildings[0]!.trap!.prey).toBe("lobster");
    for (const bad of [set("cage", { left: 99 }), set("cage", { since: 2 }), nearby("cage"), { ...nearby("loom"), trap: { left: 1 } }]) expect(load(bad)).toBeNull();
  });
});

it("klatka staje w płytkiej wodzie przed graczem, a w głębi lądu nie ma dla niej miejsca", () => {
  const field = { heightAt: (x: number) => 0.8 - x * 0.2 }, [shallow, deep] = TRAPPING.depth, spot = wetSpot(field, { x: 0, z: 0 }, { x: 1, z: 0 }, TRAPPING.depth, 0.4, [])!;
  expect(-field.heightAt(spot.x)).toBeGreaterThan(shallow - 0.01);
  expect(-field.heightAt(spot.x)).toBeLessThan(deep);
  expect(wetSpot(field, { x: -30, z: 0 }, { x: 1, z: 0 }, TRAPPING.depth, 0.4, [])).toBeNull();
  const second = wetSpot(field, { x: 0, z: 0 }, { x: 1, z: 0 }, TRAPPING.depth, 0.4, [{ ...spot, radius: 0.6 }])!;
  expect(Math.hypot(second.x - spot.x, second.z - spot.z)).toBeGreaterThan(1.2);
});
