import type { GameState } from "../src/game/state";
import { hoursToDrink, portionsIn, seep } from "../src/game/wells";
import { craftSeconds } from "../src/game/turn";
import { describe, expect, it } from "vitest";
import { craft, wait } from "../src/game/actions";
import { CLOCK, PER_HOUR } from "../src/game/data/balance";
import { crops, GROWTH, sown, WELLS, type CropId } from "../src/game/data/crops";
import { items, type ItemId } from "../src/game/data/items";
import { buildings, recipes } from "../src/game/data/recipes";
import { zones } from "../src/game/data/zones";
import { canInHand, drinkFromWell, emptyBed, harvest, plant, waterBeds } from "../src/game/garden";
import { daysLeft, growGarden, isRipe, stageOf } from "../src/game/growth";
import { loadGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import type { Building, Crop } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { worldOf } from "./world";
import { eventsOf, game, memoryStore, nearby, rejection, seeds, tools } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const bed = (crop?: Partial<Crop>): Building => ({ ...nearby("bed"), ...(crop && { crop: { kind: "corn", grown: 0, watered: false, ...crop } as Crop }) });
const kinds = sown;

describe("grządki", () => {
  it("w obozie mieszczą się cztery, a piąta już nie", () => {
    let state = game({ inventory: [...tools, slot("shovel"), slot("plank", 20), slot("leaf", 20)] });
    for (let i = 0; i < buildings.bed.many!; i++) state = craft(state, "bed").state;
    expect(state.buildings).toHaveLength(4);
    expect(rejection(craft(state, "bed"))).toBe("alreadyBuilt");
    expect(craft({ ...state, position: { x: 80, z: 0 } }, "bed").state.buildings).toHaveLength(5);
  });
  it("od sadzenia do zbiorów: podlewana roślina dojrzewa w podanym czasie", () => {
    for (const kind of kinds) {
      let state = plant(game({ buildings: [bed()], inventory: [slot(kind)] }), 0, kind).state;
      expect(countItem(state, kind)).toBe(0);
      expect(rejection(plant({ ...state, inventory: [slot(kind)] }, 0, kind))).toBe("notHere");
      const promised = daysLeft(state.buildings[0]!.crop!);
      expect(promised).toBe(crops[kind].days);
      for (let day = 0; day < promised; day++) {
        expect(rejection(harvest(state, 0))).toBe("notHere");
        const [one] = state.buildings;
        one!.crop!.watered = true;
        growGarden(state.buildings, false);
      }
      expect(isRipe(state.buildings[0]!.crop!)).toBe(true);
      state = harvest(state, 0).state;
      expect([countItem(state, kind), state.buildings[0]!.crop, emptyBed(state)]).toEqual([crops[kind].yields, undefined, 0]);
    }
  });
  it("sucha rośnie wolniej, kompost przyspiesza, a deszcz podlewa sam", () => {
    const grown = (crop: Partial<Crop>, rainy = false) => { const list = [bed(crop)]; growGarden(list, rainy); return list[0]!.crop!; };
    expect(grown({}).grown).toBe(GROWTH.dry);
    expect(grown({ watered: true }).grown).toBe(GROWTH.wet);
    expect(grown({ watered: true, compost: true }).grown).toBe(GROWTH.wet + GROWTH.compost);
    expect([grown({ watered: true }).watered, grown({}, true).watered]).toEqual([false, true]);
    expect([0, 2, 4].map((days) => stageOf({ kind: "corn", grown: days, watered: false }))).toEqual([0, 1, 2]);
    const { state } = plant(game({ buildings: [bed()], inventory: [slot("corn"), slot("compost", 2)] }), 0, "corn");
    expect([state.buildings[0]!.crop!.compost, countItem(state, "compost")]).toEqual([true, 1]);
  });
  it("podlewa tylko naczynie z wodą w ręce: jedna porcja na wszystkie grządki obok", () => {
    const beds = [bed({}), bed({}), { ...bed({}), x: 90 }], bag = [slot("bucket"), slot("water", 3)];
    for (const hands of [{ hand: "bucket" as const }, { offhand: "bucket" as const }]) {
      const watered = waterBeds(game({ buildings: beds, inventory: bag, ...hands }));
      expect(watered.state.buildings.map(({ crop }) => crop!.watered)).toEqual([true, true, false]);
      expect(countItem(watered.state, "water")).toBe(2);
      expect(rejection(waterBeds(watered.state))).toBe("notHere");
    }
    // Woda w plecaku, puste wiadro w ręce i studnia obok nie wystarczą.
    expect([canInHand(game({ inventory: bag })), canInHand(game({ inventory: [slot("bucket")], hand: "bucket" })), canInHand(game({ inventory: bag, hand: "bucket" }))]).toEqual([null, null, "bucket"]);
    expect(rejection(waterBeds(game({ buildings: beds, inventory: bag })))).toBe("needsWater");
    expect(rejection(waterBeds(game({ buildings: [...beds, { ...nearby("dugWell"), water: 2 }], inventory: [slot("bucket")], hand: "bucket" })))).toBe("needsWater");
  });
  it("deszcz podlewa sam, także świeżo posadzone", () => {
    const sowIn = (weather: "rain" | "storm" | "sunny") => plant(game({ weather, buildings: [bed()], inventory: [slot("corn")] }), 0, "corn").state.buildings[0]!.crop!.watered;
    expect([sowIn("rain"), sowIn("storm"), sowIn("sunny")]).toEqual([true, true, false]);
  });
  it("rosną same o świcie, a pełny obóz nie zdejmuje z gracza całego szukania jedzenia", () => {
    const { state } = wait(game({ minute: 355, buildings: [bed({ watered: true })] }), 10);
    expect(state.buildings[0]!.crop!.grown).toBe(GROWTH.wet);
    const daily = (PER_HOUR.light.hunger * (CLOCK.dusk - CLOCK.dawn) + PER_HOUR.sleep.hunger * (24 * 60 - CLOCK.dusk + CLOCK.dawn)) / 60;
    for (const [kind, meal] of [["sweetPotato", "bakedPotato"], ["corn", "roastedCorn"], ["pineapple", "pineapple"]] as const) {
      const { days, yields } = crops[kind];
      expect((buildings.bed.many! * (yields - 1) * items[meal].restores!.hunger!) / days, kind).toBeLessThan(daily * 1.05);
    }
  });
});

describe("studnia", () => {
  it("poi, napełnia naczynia i opróżnia się", () => {
    const well = (water: number) => ({ ...nearby("dugWell"), water }), { state } = drinkFromWell(game({ thirst: 20, buildings: [well(4)], inventory: [slot("pot")] }), 0);
    expect([state.thirst > 50, countItem(state, "water"), state.buildings[0]!.water]).toEqual([true, 2, 1]);
    const last = drinkFromWell(game({ thirst: 20, buildings: [well(1)], inventory: [slot("pot")] }), 0).state;
    expect([countItem(last, "water"), last.buildings[0]!.water]).toEqual([0, 0]);
    expect(rejection(drinkFromWell(last, 0))).toBe("wellEmpty");
  });
  it("dołek pogłębia się w studzienkę, a potem w studnię, i za każdym razem robi się głodno", () => {
    const bag = (id: "waterHole" | "dugWell" | "well") => [...tools, slot("shovel"), ...Object.entries(recipes[id].requirements).map(([one, count]) => slot(one as ItemId, count))], dig = (from: GameState, id: "waterHole" | "dugWell" | "well") => craft({ ...from, inventory: bag(id), stamina: 100, hunger: 80 }, id);
    const hole = dig(game({}), "waterHole").state, dug = dig(hole, "dugWell").state, deep = dig(dug, "well").state;
    expect(hole.buildings).toMatchObject([{ id: "waterHole", water: WELLS.waterHole.start }]);
    expect(dug.buildings).toMatchObject([{ id: "dugWell", water: WELLS.dugWell.start }]);
    expect(deep.buildings.map(({ id, water }) => [id, water])).toEqual([["well", undefined]]);
    expect(80 - hole.hunger).toBeGreaterThan(8);
    expect(hole.hunger).toBeGreaterThan(dug.hunger);
    expect(dug.hunger).toBeGreaterThan(deep.hunger);
    expect(craftSeconds("waterHole", recipes.waterHole.work)).toBeGreaterThan(12);
    // Bez poprzedniego dołu nie ma czego pogłębiać.
    expect(rejection(dig(game({}), "dugWell"))).toBe("needsWaterHole");
    expect(rejection(dig(hole, "well"))).toBe("needsDugWell");
  });
  it("dołek napełnia się godzinami, w deszcz szybciej, a studnia z wiadrem nie wysycha", () => {
    for (const id of ["waterHole", "dugWell"] as const) {
      const { holds, fills } = WELLS[id], list: Building[] = [{ ...nearby(id), water: 0 }], wet: Building[] = [{ ...nearby(id), water: 0 }];
      expect(fills / 60).toBeGreaterThanOrEqual(6);
      for (let i = 0; i < fills / 20; i++) { seep(list, 10, false); seep(wet, 10, true); }
      expect([list[0]!.water! / holds, portionsIn(wet[0]!)]).toEqual([expect.closeTo(0.5, 5), holds]);
      expect(hoursToDrink({ ...nearby(id), water: 0 })).toBeCloseTo(fills / holds / 60);
    }
    let state = game({ thirst: 20, buildings: [nearby("well")], inventory: [slot("pot")] });
    for (let i = 0; i < 9; i++) state = drinkFromWell({ ...state, thirst: 20, inventory: [slot("pot")] }, 0).state;
    expect([countItem(state, "water") > 0, state.thirst > 50, state.buildings[0]!.water]).toEqual([true, true, undefined]);
    // Zegar sam napełnia dołek.
    expect(wait(game({ buildings: [{ ...nearby("waterHole"), water: 0 }] }), 60).state.buildings[0]!.water).toBeGreaterThan(0.2);
  });
});

describe("świat i zapis", () => {
  it.each([1, 7, 42])("sadzonki są na każdym heksie (seed %i)", (seed) => {
    const { itemsOf } = worldOf(seed);
    for (const zone of zones.keys()) for (const kind of ["wildPotato", "wildCorn"]) expect(itemsOf(zone).filter((o) => o.kind === kind).length, `${kind} ${zone}`).toBeGreaterThanOrEqual(2);
  }, 60_000);
  it("zapis pamięta uprawy i odrzuca zepsute", () => {
    const load = (one: unknown) => { const store = memoryStore(); store.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state: game({ buildings: [one as Building] }) })); return loadGame(store); };
    const good = bed({ kind: "pineapple", grown: 2.4, watered: true, compost: true });
    expect(load(good)?.buildings).toEqual([good]);
    expect(load({ ...nearby("dugWell"), water: 3.7 })).not.toBeNull();
    for (const bad of [bed({ kind: "wheat" as CropId }), bed({ grown: 99 }), bed({ grown: -1 }), bed({ watered: 1 as unknown as boolean }), { ...bed({}), id: "well" }, { ...nearby("waterHole"), water: 2.5 }]) expect(load(bad)).toBeNull();
  });
  it("podlewanie i sadzenie niczego nie psują w podanym stanie", () => {
    for (const rng of seeds(3)) {
      const state = game({ rng, buildings: [bed({})], hand: "bucket", inventory: [slot("bucket"), slot("water")] }), before = structuredClone(state);
      expect(eventsOf(waterBeds(state), "bedsWatered")).toEqual([{ type: "bedsWatered", count: 1 }]);
      expect(state).toEqual(before);
    }
  });
});
