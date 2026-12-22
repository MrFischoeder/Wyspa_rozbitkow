import { describe, expect, it } from "vitest";
import { craft, drink, enterSite, gather, enterZone } from "../src/game/actions";
import { SEA, VOYAGE } from "../src/game/data/balance";
import { boatTypes, type BoatId } from "../src/game/data/boats";
import type { ItemId } from "../src/game/data/items";
import { hasFreshWater, isCoastal, islands, neighborOf, sides, zones } from "../src/game/data/zones";
import { nightRisk, sleep } from "../src/game/night";
import { boatNearby, dismantleBoat, embark, hitRock, land, packFood, provisionsNeeded, repairBoat, sail, sailHome, startBoat, supplyBoat } from "../src/game/sailing";
import type { Boat, GameState } from "../src/game/state";
import { eventsOf, game, nearby, rejection } from "./helpers";

const tools = [{ id: "axe" as const, quantity: 1 }, { id: "knife" as const, quantity: 1 }];
const boat = (id: BoatId, changes: Partial<Boat> = {}): Boat => ({ id, hull: boatTypes[id].hull, food: 0, zone: 0, x: 3, z: 0, turn: 0, ...changes });
const atSea = (id: BoatId, changes: Partial<GameState> = {}, hull = boatTypes[id].hull) => game({ sailing: 0, boats: [boat(id, { hull })], position: { x: 300, z: 100 }, ...changes });

describe("archipelag", () => {
  it("na każdej wyspie jest brzeg i słodka woda", () => {
    islands.forEach((_, island) => {
      const mine = zones.flatMap((zone, id) => (zone.island === island ? [id] : []));
      expect(mine.some(isCoastal) && mine.some(hasFreshWater)).toBe(true);
    });
    expect(rejection(drink(game({ zone: 16, thirst: 20 })))).toBeUndefined();
  });
  it("każda wyspa jest jednym lądem, a wyspy się nie stykają", () => {
    islands.forEach((_, island) => {
      const mine = zones.flatMap((zone, id) => (zone.island === island ? [id] : [])), seen = new Set([mine[0]!]);
      for (const id of seen) sides.forEach((_, side) => { const next = neighborOf(id, side); if (next !== null) seen.add(next); });
      expect([...seen].sort((a, b) => a - b)).toEqual(mine);
    });
  });
});

describe("budowa łodzi", () => {
  it.each(Object.keys(boatTypes) as BoatId[])("%s: potrzebuje narzędzi, a ostatni materiał ją kończy", (id) => {
    const { materials, hull } = boatTypes[id], list = Object.entries(materials) as [ItemId, number][];
    expect(rejection(startBoat(game(), id))).toBe("missingTools");
    let state = startBoat(game({ inventory: [...tools, ...list.map(([item, quantity]) => ({ id: item, quantity: quantity + 1 }))] }), id, { x: 4, z: 1, turn: 1 }).state;
    expect(state.yards).toEqual([{ boat: id, place: { zone: 0, x: 4, z: 1, turn: 1 }, stored: {} }]);
    list.forEach(([item], i) => {
      const result = supplyBoat(state, item);
      expect(eventsOf(result, "boatBuilt")).toHaveLength(i === list.length - 1 ? 1 : 0);
      state = result.state;
      // Nadmiar zostaje w ekwipunku.
      expect(state.inventory.find((slot) => slot.id === item)?.quantity).toBe(1);
    });
    expect(state).toMatchObject({ yards: [], boats: [{ id, hull, zone: 0, x: 4, z: 1 }] });
  });
  it("tylko nad morzem, jedna naraz i tylko z bliska", () => {
    expect(rejection(startBoat(game({ zone: 1, inventory: tools }), "raft"))).toBe("notOnBeach");
    const state = startBoat(game({ inventory: [...tools, { id: "wood", quantity: 5 }] }), "raft").state;
    expect(rejection(startBoat(state, "canoe"))).toBe("yardBusy");
    expect(rejection(supplyBoat({ ...state, position: { x: 100, z: 0 } }, "wood"))).toBe("farFromBoat");
    expect(rejection(supplyBoat(state, "tar"))).toBe("boatHasEnough");
    expect(rejection(supplyBoat(state, "rope"))).toBe("missingItem");
    expect(rejection(supplyBoat(game(), "wood"))).toBe("noYard");
    // Rozbitek na innej wyspie może zacząć nową, choć tamta czeka niedokończona.
    const castaway = startBoat({ ...state, zone: 16 }, "raft").state;
    expect(castaway.yards).toHaveLength(2);
    expect(supplyBoat(castaway, "wood").state.yards.map((yard) => yard.stored)).toEqual([{}, { wood: 5 }]);
  });
  it("rozebranie oddaje materiały", () => {
    const state = supplyBoat(startBoat(game({ inventory: [...tools, { id: "wood", quantity: 5 }] }), "raft").state, "wood").state;
    expect(state.inventory).toEqual(tools);
    expect(dismantleBoat(state).state).toMatchObject({ yards: [], inventory: [...tools, { id: "wood", quantity: 5 }] });
  });
  it("naprawa zużywa drewno i nie przekracza pełnego kadłuba", () => {
    const state = game({ boats: [boat("raft", { hull: 40 })], inventory: [{ id: "wood", quantity: 3 }] });
    const once = repairBoat(state).state, twice = repairBoat(once).state;
    expect([once.boats[0]!.hull, twice.boats[0]!.hull]).toEqual([40 + SEA.repairPerWood, 60]);
    expect(rejection(repairBoat(twice))).toBe("boatHasEnough");
    expect(rejection(repairBoat({ ...state, inventory: [] }))).toBe("missingItem");
  });
  it("twarde drewno daje tylko topór", () => {
    expect(rejection(gather(game({ zone: 7 }), { id: 1, kind: "mahogany" }))).toBe("needsAxe");
    expect(gather(game({ zone: 7, inventory: tools }), { id: 1, kind: "mahogany" }).state.inventory.find((slot) => slot.id === "hardwood")!.quantity).toBeGreaterThanOrEqual(2);
  });
});

describe("żegluga", () => {
  it("wypływa się bliższą łodzią, a przybija na wybranym heksie razem z nią", () => {
    const state = game({ boats: [boat("raft", { x: 9 }), boat("canoe", { x: -2 })] });
    expect(boatNearby(state)?.index).toBe(1);
    const out = embark(state, { x: 50, z: 60 }).state;
    expect(out).toMatchObject({ sailing: 1, position: { x: 50, z: 60 }, minute: 365 });
    const arrived = land(out, 8, { x: 100, z: 20, turn: 2 });
    expect(arrived.state).toMatchObject({ sailing: null, zone: 8, boats: [{ zone: 0 }, { id: "canoe", zone: 8, x: 100, z: 20 }] });
    expect(arrived.state.discovered[8]).toBe(true);
    expect(eventsOf(arrived, "landed")).toEqual([{ type: "landed", zone: 8, newIsland: true }]);
    expect(rejection(land(out, 1, { x: 0, z: 0, turn: 0 }))).toBe("notOnBeach");
    expect(rejection(land(state, 8, { x: 0, z: 0, turn: 0 }))).toBe("notAtSea");
    expect(rejection(embark(game(), { x: 0, z: 0 }))).toBe("farFromBoat");
  });
  it("na wodzie nie da się robić tego co na lądzie", () => {
    const state = atSea("raft", { zone: 1, inventory: [{ id: "wood", quantity: 20 }, { id: "stone", quantity: 9 }, ...tools], buildings: [nearby("campfire", 1)] });
    expect(rejection(enterZone(state, 0))).toBe("atSea");
    expect(rejection(drink(state))).toBe("noFreshWater");
    expect(rejection(enterSite(state, 2))).toBeDefined();
    expect(rejection(craft(state, "campfire"))).toBe("atSea");
    expect(rejection(gather(state, { id: 1, kind: "tree" }))).toBe("atSea");
    expect(rejection(startBoat(state, "raft"))).toBe("atSea");
  });
  it("mocniejsze uderzenie bardziej niszczy, a kuter wytrzymuje najwięcej uderzeń", () => {
    const loss = (speed: number) => 160 - hitRock(atSea("cutter"), speed, 0).state.boats[0]!.hull;
    expect([loss(0), loss(SEA.hitSpeed), loss(99)]).toEqual([SEA.minHit, SEA.maxHit, SEA.maxHit]);
    expect(loss(6)).toBeLessThan(loss(9));
    const hits = (id: BoatId) => { let state = atSea(id), count = 0; while (state.sailing !== null) { state = hitRock(state, boatTypes[id].speed, 0).state; count++; } return count; };
    for (const id of ["raft", "canoe", "proa"] as const) expect(hits("cutter")).toBeGreaterThan(hits(id));
    for (const id of ["raft", "canoe", "proa"] as const) expect(hits(id)).toBeGreaterThanOrEqual(3);
  });
  it("zatonięcie wyrzuca gracza na brzeg z ranami, ale z ekwipunkiem", () => {
    const state = atSea("canoe", { inventory: [{ id: "tar", quantity: 4 }] }, 5), result = hitRock(state, 13, 8);
    expect(result.state).toMatchObject({ boats: [], sailing: null, zone: 8, position: null, health: 100 - SEA.wreckDamage, inventory: [{ id: "tar", quantity: 4 }] });
    expect(eventsOf(result, "boatSunk")).toHaveLength(1);
    expect(hitRock({ ...state, health: 10 }, 13, 8).state.status).toBe("lost");
  });
  it("burza niszczy płynącą łódź, a na kotwicy jej nie zatapia", () => {
    expect(sail(atSea("raft"), 60, 0).state.boats[0]!.hull).toBe(60);
    expect(sail(atSea("raft", { weather: "storm" }), 60, 0).state.boats[0]!.hull).toBeCloseTo(60 - 60 * SEA.stormPerMinute);
    expect(sail(atSea("raft", { weather: "storm" }, 5), 60, 3).state).toMatchObject({ zone: 3, sailing: null, boats: [] });
    expect(sleep(atSea("raft", { weather: "storm", minute: 1200 }, 5)).state.boats[0]!.hull).toBe(1);
  });
  it("na morzu nie ma nocnych ataków, a schronienie na brzegu nie działa", () => {
    const state = atSea("raft", { position: { x: 0, z: 0 }, buildings: [nearby("shelter")] });
    expect(nightRisk(state)).toMatchObject({ chance: 0, atSea: true, shelter: false });
    for (let rng = 1; rng < 60; rng++) expect(eventsOf(sleep({ ...state, rng, minute: 1200 }), "attacked")).toEqual([]);
  });
});

describe("powrót do domu", () => {
  const cans = { id: "cannedFood" as const, quantity: 9 };
  it("tylko kutrem, z zapasem i sprawnym kadłubem", () => {
    expect(rejection(sailHome(game()))).toBe("farFromBoat");
    for (const id of ["raft", "canoe", "proa"] as const) expect(rejection(sailHome(game({ boats: [boat(id)] })))).toBe("notOceanGoing");
    expect(rejection(sailHome(game({ boats: [boat("cutter", { food: VOYAGE.food - 1 })] })))).toBe("needsProvisions");
    expect(rejection(sailHome(game({ boats: [boat("cutter", { food: VOYAGE.food, hull: 79 })] })))).toBe("boatDamaged");
    const won = sailHome(game({ boats: [boat("cutter", { food: VOYAGE.food, hull: 80 })] }));
    expect(won.state.status).toBe("won");
    expect(won.events).toEqual([{ type: "gameWon" }]);
  });
  it("na zapas nadaje się tylko trwałe jedzenie, a z kompasem wystarczy go mniej", () => {
    const state = game({ boats: [boat("cutter")], inventory: [cans, { id: "fish", quantity: 1 }, { id: "water", quantity: 1 }] });
    expect(packFood(state, "cannedFood").state).toMatchObject({ boats: [{ food: 50 }], inventory: [{ id: "cannedFood", quantity: 8 }, {}, {}] });
    expect(rejection(packFood(state, "fish"))).toBe("foodWouldSpoil");
    expect(rejection(packFood(state, "water"))).toBe("notFood");
    expect(rejection(packFood({ ...state, boats: [boat("raft")] }, "cannedFood"))).toBe("notOceanGoing");
    // Tratwa stojąca bliżej nie przeszkadza.
    expect(packFood({ ...state, boats: [boat("raft", { x: 1 }), boat("cutter")] }, "cannedFood").state.boats.map((one) => one.food)).toEqual([0, 50]);
    const compass = { ...state, boats: [boat("cutter", { food: VOYAGE.foodWithCompass })], inventory: [cans, { id: "compass" as const, quantity: 1 }] };
    expect([provisionsNeeded(state), provisionsNeeded(compass)]).toEqual([VOYAGE.food, VOYAGE.foodWithCompass]);
    expect(rejection(packFood(compass, "cannedFood"))).toBe("boatHasEnough");
    expect(sailHome(compass).state.status).toBe("won");
  });
});
