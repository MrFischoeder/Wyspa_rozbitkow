import { describe, expect, it } from "vitest";
import { consume, craft, wait } from "../src/game/actions";
import { lightStove, onStick, rawOf, roast, roastFire, roastOf, roastProblem, roastSeconds, stoveOn, verdict } from "../src/game/cooking";
import { KETTLE } from "../src/game/data/balance";
import { dishOf, ingredients, potDishes, potMinutes, potProblem, potSize, tendPot, type PotJob } from "../src/game/kettle";
import { items, type ItemId } from "../src/game/data/items";
import { recipes } from "../src/game/data/recipes";
import { stores } from "../src/game/data/stores";
import { createRng } from "../src/game/rng";
import { loadGame, SAVE_KEY, SAVE_VERSION, saveGame } from "../src/game/save";
import type { Building, GameState, Kettle, Store } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { eventsOf, game, memoryStore, rejection } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const kitchen = [{ id: "kitchen" as const, zone: 0, x: 0, z: 0, turn: 0 }], fire = [{ ...kitchen[0]!, id: "fireRing" as const }], here = { x: 1, z: 0 };
const camp = (inventory: { id: ItemId; quantity: number; old?: number }[], buildings: typeof kitchen | typeof fire = kitchen) => game({ position: here, inventory, buildings });

/** Kilka minut przed świtem i zaraz po nim. */
const dawn = (state: GameState) => { const after = wait({ ...state, minute: 355 }, 10).state; expect(after.day).toBe(state.day + 1); return after; };

const pot = (inside: Kettle["inside"] = []) => ({ pot: { inside } }), at = (id: Building["id"], more: Partial<Building> = {}) => ({ ...kitchen[0]!, id, ...more });
/** Wykonuje kolejne czynności z garnkiem i sprawdza, że każda się udała. */
const tend = (state: GameState, ...jobs: PotJob[]) => jobs.reduce((now, job) => { const done = tendPot(now, 0, job); expect(rejection(done), JSON.stringify(job)).toBeUndefined(); return done.state; }, state);
const stand = (id: Building["id"], inventory: { id: ItemId; quantity: number }[], more: Partial<Building> = {}) => game({ position: here, inventory, buildings: [at(id, more)] });
const soup: PotJob[] = [{ do: "fill", item: "fish", count: 1 }, { do: "fill", item: "corn", count: 1 }, { do: "fill", item: "water", count: 1 }];

describe("garnek na ogniu", () => {
  it("rozpoznaje danie po składnikach, w dowolnej kolejności", () => {
    expect(dishOf([slot("water"), slot("corn"), slot("fish")])?.id).toBe("fishSoup");
    expect(dishOf([slot("water"), slot("sweetPotato"), slot("meat")])?.id).toBe("hunterStew");
    expect([dishOf([slot("fish")]), dishOf([slot("fish", 2)])]).toEqual([null, null]);
    expect(potDishes).not.toContain("cookedFish");
    expect(ingredients).not.toContain("jar");
    // Każde danie da się zmieścić w garnku, a jego składniki je dają.
    for (const id of potDishes) for (const needs of [recipes[id].requirements, ...(recipes[id].or ?? [])]) {
      const inside = Object.entries(needs).filter(([item]) => item !== "jar").map(([item, quantity]) => slot(item as ItemId, quantity));
      expect(potSize({ inside }), id).toBeLessThanOrEqual(KETTLE.holds);
      expect(dishOf(inside)?.id, id).toBeDefined();
    }
  });
  it("garnek przenosi się z plecaka na ogień, a zupa sama dochodzi i czeka", () => {
    const start = stand("tripod", [slot("knife"), slot("pot"), slot("bottle"), slot("fish"), slot("corn"), slot("water")], { fuel: 300 });
    expect(rejection(tendPot(start, 0, soup[0]!))).toBe("noKettle");
    const hung = tend(start, { do: "hang" });
    expect([countItem(hung, "pot"), hung.buildings[0]!.pot]).toEqual([0, { inside: [] }]);
    const cooking = tend(hung, ...soup, { do: "start" }), one = cooking.buildings[0]!;
    expect(one.pot).toMatchObject({ inside: [], dish: { id: "fishSoup" } });
    expect(rejection(tendPot(cooking, 0, { do: "serve" }))).toBe("potBusy");
    expect(rejection(tendPot(cooking, 0, { do: "take" }))).toBe("potBusy");
    const done = wait(cooking, one.pot!.left! + 1, true);
    expect(eventsOf(done, "potReady")).toMatchObject([{ itemId: "fishSoup", near: true }]);
    // Gotowe danie się nie przypala, a po zdjęciu garnek zostaje na ogniu.
    const later = wait(done.state, 60, true), eaten = tend(later.state, { do: "serve" });
    expect(eventsOf(later, "potReady")).toHaveLength(0);
    expect([countItem(eaten, "fishSoup"), eaten.buildings[0]!.pot]).toEqual([recipes.fishSoup.count, { inside: [] }]);
    expect(countItem(tend(eaten, { do: "take" }), "pot")).toBe(1);
  });
  it("gotuje się tylko nad ogniem, a bez drewna staje w połowie", () => {
    const cold = tend(stand("tripod", [slot("knife"), slot("bottle"), slot("fish"), slot("corn"), slot("water")], { fuel: 5, cold: true, ...pot() }), ...soup, { do: "start" }), left = cold.buildings[0]!.pot!.left!;
    expect(wait(cold, 60, true).state.buildings[0]!.pot!.left).toBe(left);
    const { cold: _, ...lit } = cold.buildings[0]!, after = wait({ ...cold, buildings: [lit] }, 200, true).state.buildings[0]!;
    expect(after.cold).toBe(true);
    expect(after.pot!.left).toBeGreaterThan(0);
    expect(after.pot!.left).toBeLessThan(left);
  });
  it("w kuchni gotuje się szybciej, a każde danie wymaga swojego ognia i noża", () => {
    expect(potMinutes("fishSoup", "kitchen")).toBeLessThan(potMinutes("fishSoup", "tripod"));
    const full = [slot("fish"), slot("corn"), slot("water")], bag = [slot("knife")];
    expect(potProblem(stand("fireRing", bag), at("fireRing", pot(full)))).toBe("needsTripod");
    expect(potProblem(stand("tripod", bag), at("tripod", pot(full)))).toBeNull();
    expect(potProblem(stand("tripod", []), at("tripod", pot(full)))).toBe("missingTools");
    expect(potProblem(stand("tripod", []), at("tripod", pot([slot("fish")])))).toBe("missingMaterials");
    expect(rejection(tendPot(stand("campfire", [slot("pot")]), 0, { do: "hang" }))).toBe("notHere");
  });
  it("z przypadkowej mieszanki wychodzi breja, a garnek ma swoją pojemność", () => {
    const state = stand("tripod", [slot("fish", 12)], { fuel: 400, ...pot() });
    expect(rejection(tendPot(state, 0, { do: "fill", item: "fish", count: KETTLE.holds + 1 }))).toBe("potFull");
    expect(rejection(tendPot(state, 0, { do: "fill", item: "stone", count: 1 }))).toBe("missingMaterials");
    const boiled = wait(tend(state, { do: "fill", item: "fish", count: 2 }, { do: "start" }), KETTLE.mush + 1, true).state;
    expect(countItem(tend(boiled, { do: "serve" }), "mush")).toBe(1);
  });
  it("składniki da się wyjąć, a zdjęty garnek oddaje wszystko", () => {
    const state = stand("tripod", [slot("fish", 2)], { ...pot() }), full = tend(state, { do: "fill", item: "fish", count: 2 });
    expect(countItem(full, "fish")).toBe(0);
    expect(countItem(tend(full, { do: "empty", item: "fish" }), "fish")).toBe(2);
    const off = tend(full, { do: "take" });
    expect([countItem(off, "fish"), countItem(off, "pot"), off.buildings[0]!.pot]).toEqual([2, 1, undefined]);
  });
  it("garnek i drewno w ogniu przetrwają zapis, a dawne trójnogi dostają swój garnek", () => {
    const disk = memoryStore(), state = tend(stand("tripod", [slot("fish", 2), slot("stick", 3)], { fuel: 60, ...pot() }), { do: "fill", item: "fish", count: 2 }, { do: "start" });
    saveGame(disk, state);
    expect(loadGame(disk)?.buildings).toEqual(state.buildings);
    disk.setItem(SAVE_KEY, JSON.stringify({ version: 71, state: stand("tripod", []) }));
    expect(loadGame(disk)?.buildings[0]!.pot).toEqual({ inside: [] });
    disk.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state: stand("tripod", [], { pot: { inside: [slot("fish", -1)] } }) }));
    expect(loadGame(disk)).toBeNull();
  });
});

describe("pieczenie na patyku", () => {
  const holding = (raw: ItemId, id: Building["id"] = "campfire") => ({ ...stand(id, [slot(raw)]), hand: raw });
  it("najpierw nabija się jedzenie, a piecze tylko to, co jest w ręce", () => {
    for (const [raw, food] of Object.entries(onStick) as [ItemId, ItemId][]) {
      if (raw === "rawSkewer") continue;
      const made = craft(game({ inventory: [slot("sharpStick"), slot(food)] }), raw as "fishOnStick").state;
      expect([countItem(made, raw), countItem(made, "sharpStick"), countItem(made, food)], raw).toEqual([1, 0, 0]);
      expect(roastProblem({ ...stand("campfire", made.inventory) }, raw)).toBe("needsSkewer");
      const dish = roastOf(raw)!, done = roast(holding(raw), raw, "good").state;
      expect([countItem(done, recipes[dish].result.id as ItemId), countItem(done, "sharpStick"), countItem(done, raw)], raw).toEqual([1, 1, 0]);
      expect(rawOf(dish)).toBe(raw);
    }
    expect([roastOf("fish"), roastOf("water"), rawOf("fishSoup")]).toEqual([null, null, null]);
    expect(rejection(roast(game({ inventory: [slot("fishOnStick")], hand: "fishOnStick" }), "fishOnStick", "good"))).toBe("needsCampfire");
  });
  it("szaszłyki wymagają rusztu i dają dwie sztuki", () => {
    expect(roastProblem(holding("rawSkewer"), "rawSkewer")).toBe("needsSpit");
    expect(countItem(roast(holding("rawSkewer", "spit"), "rawSkewer", "good").state, "skewers")).toBe(2);
    expect(countItem(roast(holding("rawSkewer", "spit"), "rawSkewer", "best").state, "skewers")).toBe(3);
  });
  it("pojedyncza rzecz tylko czasem wychodzi podwójnie", () => {
    let lucky = 0;
    for (let rng = 0; rng < 200; rng++) lucky += countItem(roast({ ...holding("fishOnStick"), rng }, "fishOnStick", "best").state, "cookedFish") - 1;
    expect(lucky).toBeGreaterThan(30);
    expect(lucky).toBeLessThan(95);
  });
  it("spalonego nie da się zjeść, a patyk zostaje", () => {
    const burnt = roast(holding("fishOnStick"), "fishOnStick", "burnt").state;
    expect([countItem(burnt, "fishOnStick"), countItem(burnt, "cookedFish"), countItem(burnt, "burntMeal"), countItem(burnt, "sharpStick")]).toEqual([0, 0, 1, 1]);
    expect(consume(burnt, "burntMeal").state.inventory).toEqual(burnt.inventory);
  });
  it("zepsute jedzenie spada z patyka, a patyk zostaje", () => {
    const after = dawn(game({ inventory: [{ ...slot("fishOnStick"), old: 1 }] }));
    expect([countItem(after, "fishOnStick"), countItem(after, "sharpStick")]).toEqual([0, 1]);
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
      let stove = lightStove(rng, 8), ready = 0, seconds = 0;
      while (verdict(stove) !== "burnt") { stove = stoveOn(stove, 0.05, rng); seconds += 0.05; if (verdict(stove)) ready += 0.05; }
      expect(ready).toBeGreaterThan(1.2);
      expect(seconds).toBeGreaterThan(3.5);
      expect(seconds).toBeLessThan(18);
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
  });
});
