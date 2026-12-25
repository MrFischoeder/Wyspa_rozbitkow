import { describe, expect, it } from "vitest";
import { craft, drawWater, drink, wait } from "../src/game/actions";
import { COLLECTOR } from "../src/game/data/balance";
import { items, type ItemId } from "../src/game/data/items";
import { recipes, type BuildingId, type RecipeId } from "../src/game/data/recipes";
import { biomes, zones } from "../src/game/data/zones";
import { loadGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import { countItem } from "../src/game/turn";
import { worldOf } from "./world";
import { game, memoryStore, nearby, rejection, seeds, tools } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const at = (id: BuildingId) => [nearby(id)];

describe("woda", () => {
  it("zbieracz napełnia się o świcie, najszybciej w deszczu, i nigdy ponad miarę", () => {
    const got = new Set<string>();
    for (const rng of seeds(60)) {
      const { state } = wait(game({ rng, minute: 355, buildings: [{ ...nearby("collector"), water: 1 }] }), 10), wet = state.weather === "rain" || state.weather === "storm";
      expect(state.buildings[0]!.water).toBe(1 + (wet ? COLLECTOR.rain : COLLECTOR.dew));
      got.add(wet ? "deszcz" : "rosa");
      expect(wait(game({ rng, minute: 355, buildings: [{ ...nearby("collector"), water: COLLECTOR.holds }] }), 10).state.buildings[0]!.water).toBe(COLLECTOR.holds);
    }
    expect(got.size).toBe(2);
  });
  it("wodę nabiera się tylko z bliska i tyle, ile się zmieści", () => {
    const barrel = { ...nearby("collector"), water: 3 }, { state } = drawWater(game({ inventory: [slot("bucket")], buildings: [barrel] }), 0);
    expect([countItem(state, "water"), state.buildings[0]!.water]).toEqual([3, 0]);
    expect(rejection(drawWater(state, 0))).toBe("collectorEmpty");
    expect(rejection(drawWater(game({ buildings: [barrel], position: { x: 50, z: 0 } }), 0))).toBe("notHere");
    expect(rejection(drawWater(game({ buildings: at("campfire") }), 0))).toBe("notHere");
    const full = game({ buildings: [barrel], inventory: [slot("bucket"), ...Array.from({ length: 12 }, () => slot("engine"))] });
    // Woda idzie do wiadra, więc pełny plecak nie przeszkadza.
    expect(countItem(drawWater(full, 0).state, "water")).toBe(3);
  });
  it("surową wodę się gotuje, a filtr daje od razu czystą i powoli się zużywa", () => {
    const pots = [slot("pot", 2)], raw = drink(game({ zone: 1, inventory: pots })).state, clean = drink(game({ zone: 1, inventory: [...pots, slot("waterFilter")] })).state;
    expect([countItem(raw, "rawWater"), countItem(raw, "water")]).toEqual([4, 0]);
    expect([countItem(clean, "rawWater"), countItem(clean, "water")]).toEqual([0, 4]);
    expect(clean.inventory.find(({ id }) => id === "waterFilter")!.wear).toBe(items.waterFilter.wear!.craft);
    expect(countItem(craft({ ...raw, buildings: at("fireRing") }, "boiledWater", undefined, 4).state, "water")).toBe(4);
  });
  it("zapis pamięta wodę w zbieraczu, a zepsutej liczby nie przyjmuje", () => {
    const load = (water: unknown) => { const store = memoryStore(); store.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state: game({ buildings: [{ ...nearby("collector"), water: water as number }] }) })); return loadGame(store); };
    expect(load(4)?.buildings[0]!.water).toBe(4);
    for (const bad of [-1, 1.5, COLLECTOR.holds + 1, "2"]) expect(load(bad)).toBeNull();
  });
});

describe("kuchnia i zapasy", () => {
  it("potrawy powstają przy swoim stanowisku, a kuchnia zastępuje ognisko", () => {
    const list: [RecipeId, BuildingId, string, ItemId[]][] = [["smokedFish", "oven", "needsOven", ["fish", "stick"]], ["driedFruit", "dryer", "needsDryer", ["mango", "mango"]], ["fruitSalad", "kitchen", "needsKitchen", ["banana", "mango", "pineapple"]], ["stew", "tripod", "needsTripod", ["fish", "coconut", "rawWater"]], ["compote", "tripod", "needsTripod", ["pineapple", "pineapple", "water"]]];
    for (const [id, station, reason, needs] of list) {
      const inventory = [...tools, slot("pot"), ...[...new Set(needs)].map((item) => slot(item, needs.filter((one) => one === item).length))];
      expect(rejection(craft(game({ inventory, buildings: at("campfire") }), id)), id).toBe(reason);
      expect(countItem(craft(game({ inventory, buildings: at(station) }), id).state, recipes[id].result.id as ItemId), id).toBe(recipes[id].count ?? 1);
    }
    // Lepsze stanowisko robi wszystko, co prostsze, i ma własny garnek. Kamienny piec to nie ognisko.
    const soup = [...tools, slot("fish"), slot("coconut"), slot("rawWater")];
    expect(countItem(craft(game({ inventory: soup, buildings: at("kitchen") }), "stew").state, "stew")).toBe(2);
    for (const station of ["tripod", "kitchen"] as const) expect(countItem(craft(game({ inventory: [slot("rawWater")], buildings: at(station) }), "boiledWater").state, "water"), station).toBe(1);
    expect(rejection(craft(game({ inventory: [slot("rawWater")], buildings: at("fireRing") }), "boiledWater"))).toBe("missingTools");
    expect(rejection(craft(game({ inventory: [slot("fish")], buildings: at("oven") }), "cookedFish"))).toBe("needsCampfire");
    // Garnek wisi na trójnogu, więc do budowy trzeba go oddać.
    const built = craft(game({ inventory: [...tools, slot("pot"), slot("stick", 5), slot("stone", 6), slot("rope")] }), "tripod").state;
    expect([built.buildings.map(({ id }) => id), countItem(built, "pot")]).toEqual([["tripod"], 0]);
    expect(countItem(craft(game({ inventory: [slot("fish", 3)], buildings: at("kitchen") }), "cookedFish", undefined, 3).state, "cookedFish")).toBe(3);
  });
  it("kamienny piec robi zapasy, które się nie psują, i dużą pieczeń", () => {
    const run = (id: RecipeId, ...inventory: { id: ItemId; quantity: number }[]) => craft(game({ inventory: [...tools, ...inventory], buildings: at("oven") }), id).state;
    expect(countItem(run("smokedMeat", slot("meat", 2), slot("stick", 2)), "smokedMeat")).toBe(2);
    expect(countItem(run("cornBread", slot("corn", 2), slot("rawWater")), "cornBread")).toBe(3);
    expect(countItem(run("roast", slot("meat", 2), slot("sweetPotato", 2)), "roast")).toBe(4);
    for (const id of ["smokedMeat", "cornBread"] as const) expect(items[id].spoils, id).toBeUndefined();
    expect(items.roast.hearty).toBeGreaterThan(0);
  });
  it("dawny zapis: wędzarnia staje się piecem, a znane receptury zostają", () => {
    const store = memoryStore();
    store.setItem(SAVE_KEY, JSON.stringify({ version: 43, state: { ...game({ milestones: ["workshop", "kiln"] }), buildings: [{ ...nearby("campfire"), id: "smokehouse" }] } }));
    const back = loadGame(store)!;
    expect([back.buildings[0]!.id, back.milestones]).toEqual(["oven", ["workshop", "kiln", "tripod", "oven"]]);
  });
  it("gotowanie się opłaca, a zapasy doczekają rana", () => {
    const food = (id: ItemId) => items[id].restores!.hunger ?? 0;
    expect(food("smokedFish")).toBeGreaterThan(food("cookedFish"));
    expect(food("stew") * 2).toBeGreaterThan(food("cookedFish") + food("coconut"));
    expect(food("fruitSalad") * 2).toBeGreaterThan(food("banana") + food("mango") + food("pineapple"));
    const { state } = wait(game({ minute: 355, inventory: [{ ...slot("banana"), old: 1 }, { ...slot("stew"), old: 1 }, slot("driedFruit"), slot("smokedFish"), slot("compote")] }), 10);
    expect(state.inventory.map(({ id }) => id)).toEqual(["driedFruit", "smokedFish", "compote"]);
  });
  it.each([1, 7])("banany i mango rosną tam, gdzie jest bujnie, a ananasy wszędzie (seed %i)", (seed) => {
    const { itemsOf } = worldOf(seed);
    for (const [zone, { biome }] of zones.entries()) {
      const count = (kind: string) => itemsOf(zone).filter((o) => o.kind === kind).length;
      expect([count("bananaPlant"), count("mangoTree")], `heks ${zone}`).toEqual(biomes[biome].lush ? [3, 3] : [0, 0]);
      expect(count("pineapplePlant"), `heks ${zone}`).toBeGreaterThanOrEqual(2);
    }
  }, 60_000);
});
