import { describe, expect, it } from "vitest";
import { consume, craft, wait } from "../src/game/actions";
import { canCook, cook, cookProblem, COOKING, dishOf, ingredients, lightStove, rawOf, roastFire, roastOf, roastSeconds, stoveOn, verdict } from "../src/game/cooking";
import { items, type ItemId } from "../src/game/data/items";
import { recipes } from "../src/game/data/recipes";
import { stores } from "../src/game/data/stores";
import { createRng } from "../src/game/rng";
import { loadGame, saveGame } from "../src/game/save";
import type { GameState, Store } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { eventsOf, game, memoryStore, rejection } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const kitchen = [{ id: "kitchen" as const, zone: 0, x: 0, z: 0, turn: 0 }], fire = [{ ...kitchen[0]!, id: "fireRing" as const }], here = { x: 1, z: 0 };
const camp = (inventory: { id: ItemId; quantity: number; old?: number }[], buildings: typeof kitchen | typeof fire = kitchen) => game({ position: here, inventory, buildings });

/** Kilka minut przed świtem i zaraz po nim. */
const dawn = (state: GameState) => { const after = wait({ ...state, minute: 355 }, 10).state; expect(after.day).toBe(state.day + 1); return after; };

describe("tryb gotowania", () => {
  it("rozpoznaje danie po składnikach, w dowolnej kolejności", () => {
    expect(dishOf(["fish"])?.id).toBe("cookedFish");
    expect(dishOf(["water", "corn", "fish"])?.id).toBe("fishSoup");
    expect(dishOf(["rawWater", "sweetPotato", "meat"])?.id).toBe("hunterStew");
    expect(dishOf(["berries", "berries", "berries"])?.id).toBe("jam");
    expect(dishOf(["fish", "fish"])).toBeNull();
    for (const id of ingredients) expect(items[id].category === "food" || ["sweetPotato", "corn", "salt"].includes(id)).toBe(true);
  });
  it("dobra chwila daje danie, najlepsza dodatkową porcję, a za późna resztki", () => {
    const state = camp([slot("knife"), slot("pot"), slot("fish"), slot("corn"), slot("water")]), pot = ["fish", "corn", "water"] as const;
    expect(countItem(cook(state, pot, "good").state, "fishSoup")).toBe(2);
    expect(countItem(cook(state, pot, "best").state, "fishSoup")).toBe(3);
    const burnt = cook(state, pot, "burnt").state;
    expect([countItem(burnt, "burntMeal"), countItem(burnt, "fishSoup"), countItem(burnt, "fish")]).toEqual([1, 0, 0]);
    expect(burnt.stats.itemsCrafted).toBe(1);
  });
  it("pojedyncza rzecz tylko czasem wychodzi podwójnie, a woda nigdy", () => {
    let lucky = 0;
    for (let rng = 0; rng < 200; rng++) lucky += countItem(cook({ ...camp([slot("sharpStick"), slot("fish")], fire), rng }, ["fish"], "best").state, "cookedFish") - 1;
    expect(lucky).toBeGreaterThan(30);
    expect(lucky).toBeLessThan(95);
    expect(countItem(cook(camp([slot("pot"), slot("rawWater")], fire), ["rawWater"], "best").state, "water")).toBe(1);
  });
  it("kuchnia, garnek i składniki są potrzebne, a zła mieszanka to breja", () => {
    const bag = [slot("knife"), slot("fish"), slot("corn"), slot("water")];
    expect(cookProblem(camp([...bag, slot("pot")], fire), ["fish", "corn", "water"])).toBe("needsTripod");
    // W kuchni i na trójnogu garnek już jest, a nóż trzeba mieć.
    expect(cookProblem(camp(bag), ["fish", "corn", "water"])).toBeNull();
    expect(cookProblem(camp(bag.slice(1)), ["fish", "corn", "water"])).toBe("missingTools");
    expect(cookProblem(camp([slot("rawWater")], fire), ["rawWater"])).toBe("missingTools");
    expect(cookProblem(camp([slot("pot"), slot("fish")]), ["fish", "fish"])).toBe("missingMaterials");
    expect(cookProblem(game({ inventory: [slot("fish")] }), ["fish"])).toBe("needsCampfire");
    expect(rejection(cook(camp([]), [], "good"))).toBe("missingMaterials");
    expect(countItem(cook(camp([slot("pot"), slot("fish", 2)]), ["fish", "fish"], "best").state, "mush")).toBe(1);
    expect(canCook(camp([slot("sharpStick"), slot("fish")], fire))).toBe(true);
    expect(canCook(camp([slot("water")], fire))).toBe(false);
  });
  it("na zwykłym ognisku piecze się wszystko, byle na patyku", () => {
    const fires = (id: "campfire" | "spit") => [{ ...kitchen[0]!, id }] as unknown as typeof fire;
    for (const raw of ["fish", "meat", "lobster", "sweetPotato", "corn"] as const) {
      const dish = roastOf(raw)!, bag = [slot("sharpStick"), slot(raw)], done = cook(camp(bag, fires("campfire")), [raw], "good").state;
      expect(countItem(done, recipes[dish].result.id as ItemId), raw).toBe(1);
      expect([countItem(done, "sharpStick"), rawOf(dish)]).toEqual([1, raw]);
      expect(cookProblem(camp([slot(raw)], fires("campfire")), [raw])).toBe("missingTools");
      expect(cookProblem(camp([slot(raw)], fires("spit")), [raw])).toBeNull();
    }
    expect([roastOf("rawWater"), roastOf("coconut"), rawOf("skewers")]).toEqual([null, null, null]);
    // Zwykły patyk ostrzy się przy okazji, a włócznia też się nadaje.
    const cut = cook(camp([slot("stick", 2), slot("shellBlade"), slot("fish")], fires("campfire")), ["fish"], "good").state;
    expect(cut.inventory).toEqual(expect.arrayContaining([slot("stick"), slot("sharpStick"), slot("cookedFish")]));
    expect(countItem(cut, "shellBlade")).toBe(0);
    expect(cookProblem(camp([slot("stickSpear"), slot("fish")], fires("campfire")), ["fish"])).toBeNull();
  });
  it("spalonego nie da się zjeść", () => {
    const burnt = cook(camp([slot("sharpStick"), slot("fish")], fire), ["fish"], "burnt").state;
    expect([countItem(burnt, "fish"), countItem(burnt, "cookedFish"), countItem(burnt, "burntMeal")]).toEqual([0, 0, 1]);
    expect(consume(burnt, "burntMeal").state.inventory).toEqual(burnt.inventory);
  });
  it("nad patykami piecze się około pół minuty, a im lepszy ogień, tym krócej", () => {
    const times = (["campfire", "fireRing", "spit", "kitchen"] as const).map((id) => {
      let sum = 0;
      for (let seed = 0; seed < 40; seed++) {
        const rng = createRng(seed);
        let stove = lightStove(rng, roastSeconds(id)), seconds = 0, best = 0, ready = 0;
        while (verdict(stove) !== "burnt") { stove = stoveOn(stove, 0.05, rng); seconds += 0.05; if (verdict(stove)) ready += 0.05; if (verdict(stove) === "best" && !best) best = seconds; }
        expect(ready).toBeGreaterThan(2);
        sum += best;
      }
      return sum / 40;
    });
    expect(times[0]).toBeGreaterThan(24);
    expect(times[0]).toBeLessThan(34);
    expect([...times].sort((a, b) => b - a)).toEqual(times);
  });
  it("kuca się tylko przy ogniu, który jest tuż obok i się pali", () => {
    const at = (x: number, extra = {}) => ({ position: here, buildings: [{ ...fire[0]!, x, ...extra }] });
    expect(roastFire(at(2.5))?.id).toBe("fireRing");
    expect([roastFire(at(9)), roastFire(at(2, { cold: true }))]).toEqual([null, null]);
  });
  it("ogień nierówno grzeje, ale na zdjęcie dania zawsze jest ponad sekunda", () => {
    for (let seed = 0; seed < 50; seed++) {
      const rng = createRng(seed);
      let stove = lightStove(rng), ready = 0, seconds = 0;
      while (verdict(stove) !== "burnt") { stove = stoveOn(stove, 0.05, rng); seconds += 0.05; if (verdict(stove)) ready += 0.05; }
      expect(ready).toBeGreaterThan(1.2);
      expect(seconds).toBeGreaterThan(3.5);
      expect(seconds).toBeLessThan(13);
    }
  });
});

describe("zapasy", () => {
  it("sól powstaje tylko nad morzem", () => {
    const state = camp([slot("pot"), slot("stick", 2)], fire), inland = game({ ...state, zone: 1, buildings: [{ ...fire[0]!, zone: 1 }] });
    expect(countItem(craft(state, "salt").state, "salt")).toBe(3);
    expect(rejection(craft(inland, "salt"))).toBe("needsSeaWater");
  });
  it("solone, słoiki i dżem przetrwają noc, a wczorajsza zupa nie", () => {
    for (const id of ["saltedFish", "saltedMeat", "jam", "pickles", "pottedMeal"] as const) expect(items[id].spoils, id).toBeUndefined();
    const state = camp([{ ...slot("soup"), old: 1 }, slot("jam"), slot("saltedFish")]), after = dawn(state);
    expect([countItem(after, "soup"), countItem(after, "jam"), countItem(after, "saltedFish")]).toEqual([0, 1, 1]);
  });
  it("w piwniczce psuje się tylko część jedzenia", () => {
    const box = (kind: Store["kind"], x: number): Store => ({ kind, zone: 0, x, z: 3, turn: 0, items: Array.from({ length: 10 }, () => ({ ...slot("fish", 6), old: 6 })) });
    const after = dawn(game({ stores: [box("cellar", 0), box("strongChest", 2)] })), left = after.stores.map((one) => countItem({ ...after, inventory: one.items }, "fish"));
    expect(left[1]).toBe(0);
    expect(left[0]).toBeGreaterThan(30);
    expect(left[0]).toBeLessThan(58);
    expect(stores.cellar.slots).toBeLessThan(stores.chest.slots);
  });
  it("przetwory nie dają więcej sytości, niż zjedzone od razu składniki, o ponad cztery piąte", () => {
    const fed = (id: ItemId) => items[id].restores?.hunger ?? 0;
    for (const id of ["jam", "saltedMeat", "driedFruit"] as const) {
      const { requirements, or = [], count = 1, result } = recipes[id];
      for (const needs of [requirements, ...or]) expect(fed(result.id as ItemId) * count).toBeLessThanOrEqual(1.8 * Object.entries(needs).reduce((sum, [item, quantity]) => sum + fed(item as ItemId) * quantity, 0));
    }
  });
  it("po ciepłym posiłku stamina wraca szybciej, aż minie jego czas", () => {
    const eaten = consume(game({ inventory: [slot("hunterStew")], hunger: 40, stamina: 10 }), "hunterStew").state;
    expect(eaten.hearty).toBe(items.hunterStew.hearty);
    const { hearty: _, ...plain } = eaten, warm = wait(eaten, 10).state;
    expect(warm.stamina - 10).toBeGreaterThan((wait(plain, 10).state.stamina - 10) * 1.2);
    expect(warm.hearty).toBe(items.hunterStew.hearty! - 10);
    expect(wait({ ...eaten, hearty: 5 }, 10).state.hearty).toBeUndefined();
    const disk = memoryStore();
    saveGame(disk, warm);
    expect(loadGame(disk)?.hearty).toBe(warm.hearty);
    expect(eventsOf(cook(camp([slot("sharpStick"), slot("fish")], fire), ["fish"], "good"), "cooked")).toHaveLength(1);
    expect(COOKING.pot).toBe(4);
  });
});
