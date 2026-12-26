import { describe, expect, it } from "vitest";
import { craft, drink, enterSite, gather, enterZone } from "../src/game/actions";
import { SLOTS, SEA, VOYAGE } from "../src/game/data/balance";
import type { ItemId } from "../src/game/data/items";
import { hasFreshWater, isCoastal, islands, neighborOf, sides, zones } from "../src/game/data/zones";
import { nightRisk, sleepQuality } from "../src/game/night";
import { deckAt, deckSpots, emptyRaft, finished, helmCell, MAX_SPEED, oceanGoing, raftProblem, raftTemplates, setDeck, setStrong, tidyRaft, toggleTop, traitsOf } from "../src/game/raftPlan";
import { boatNearby, buildRaft, changeRaft, dismantleRaft, embark, hitRock, land, missingRaftPieces, nextRaftPieces, packFood, placeRaft, provisionsNeeded, repairBoat, sail, sailHome } from "../src/game/sailing";
import type { GameState } from "../src/game/state";
import { isSheltered, type TurnResult } from "../src/game/turn";
import { eventsOf, game, nearby, raftOf, rejection, sleep, tools } from "./helpers";

const atSea = (name: "small" | "home" | "big" = "small", changes: Partial<GameState> = {}, hull = finished(raftTemplates[name].plan).hull) => game({ sailing: 0, boats: [raftOf(name, { hull })], position: { x: 300, z: 100 }, ...changes });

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

const stock = (quantity = 60) => (["wood", "plank", "stick", "twine", "rope", "leaf", "hardwood", "tar", "sailcloth", "engine"] as const).map((id) => ({ id, quantity }));
const count = (state: GameState, id: ItemId) => state.inventory.find((slot) => slot.id === id)?.quantity ?? 0;
/** Buduje do końca i zwraca wszystkie wyniki po kolei. */
const finish = (state: GameState) => { const all: TurnResult[] = []; while (missingRaftPieces(state.boats[0]!).length && all.length < 40) { const result = buildRaft({ ...state, stamina: 100, minute: 600, hunger: 100, thirst: 100 }); all.push(result); state = result.state; } return all; };

describe("plan tratwy", () => {
  it("gotowe plany są poprawne, a tylko dwa większe nadają się na ocean", () => {
    for (const { plan } of Object.values(raftTemplates)) {
      expect(raftProblem(plan)).toBeNull();
      expect(tidyRaft(plan)).toEqual(plan);
    }
    expect(Object.values(raftTemplates).map(({ plan }) => oceanGoing(finished(plan)))).toEqual([false, true, true]);
  });
  it("plan musi być jednym kawałkiem z napędem i miejscem dla sternika", () => {
    const deck = [0, 1, 5, 6].reduce((plan, cell) => setDeck(plan, cell, true), emptyRaft());
    expect(raftProblem(emptyRaft())).toBe("tooSmall");
    expect(raftProblem(deck)).toBe("noDrive");
    expect(raftProblem(setDeck(toggleTop(deck, 0, "sail"), 24, true))).toBe("apart");
    expect(raftProblem([0, 1, 5, 6].reduce((plan, cell) => toggleTop(plan, cell, cell ? "cabin" : "sail"), deck))).toBe("noHelm");
    expect(raftProblem(toggleTop(deck, 0, "oar"))).toBeNull();
  });
  it("wiosła są przy burtach, a ster i silnik na rufie", () => {
    let plan = Array.from({ length: 9 }, (_, i) => deckAt(1 + (i % 3), Math.floor(i / 3))).reduce((one, cell) => setDeck(one, cell, true), emptyRaft());
    const middle = deckAt(2, 1);
    for (const kind of ["oar", "rudder", "engine"] as const) expect(toggleTop(plan, middle, kind)).toEqual(plan);
    plan = toggleTop(toggleTop(plan, deckAt(2, 2), "rudder"), deckAt(1, 1), "oar");
    expect(plan.tops).toEqual({ [deckAt(2, 2)]: "rudder", [deckAt(1, 1)]: "oar" });
    // Dobudowany pokład zabiera im miejsce.
    expect(setDeck(plan, deckAt(2, 3), true).tops).toEqual({ [deckAt(1, 1)]: "oar" });
    expect(setDeck(plan, deckAt(0, 1), true).tops).toEqual({ [deckAt(2, 2)]: "rudder" });
    expect(toggleTop(plan, deckAt(1, 1), "oar").tops).toEqual({ [deckAt(2, 2)]: "rudder" });
  });
  it("żagiel i silnik rozpędzają, pokład spowalnia i wzmacnia, a ster pomaga skręcać", () => {
    const { small: { plan: small }, big: { plan: big } } = raftTemplates, base = traitsOf(small), free = deckAt(1, 4);
    expect(base.hull).toBe(60);
    expect(base.speed).toBeGreaterThan(4.5);
    const sail = traitsOf(toggleTop(small, free, "sail")), engine = traitsOf(toggleTop(small, free, "engine")), rudder = traitsOf(toggleTop(small, free, "rudder")), wide = traitsOf(setDeck(small, deckAt(1, 2), true)), strong = traitsOf(setStrong(small, free, true));
    expect(sail.speed).toBeGreaterThan(base.speed + 1.5);
    expect(engine.speed).toBeGreaterThan(sail.speed);
    expect(rudder.turning).toBeGreaterThan(base.turning * 1.4);
    expect(wide.speed).toBeLessThan(base.speed);
    expect([wide.hull, strong.hull]).toEqual([75, 80]);
    for (const { speed, turning } of [traitsOf(big), engine]) { expect(speed).toBeLessThanOrEqual(MAX_SPEED); expect(turning).toBeGreaterThan(0.5); }
  });
  it("sternik stoi przy sterze, a bez niego na wolnym polu z tyłu", () => {
    expect(helmCell(raftTemplates.home.plan)).toBe(deckAt(2, 4));
    expect(Math.floor(helmCell(raftTemplates.small.plan) / 5)).toBe(4);
  });
});

/** Buduje, dopóki starcza materiałów. */
const finishWhile = (state: GameState) => { for (;;) { const result = buildRaft({ ...state, stamina: 100, minute: 600, hunger: 100, thirst: 100 }); if (rejection(result)) return state; state = result.state; } };

describe("budowa tratwy", () => {
  const { small, home } = raftTemplates;
  it("wytyczona nie pływa, a po ułożeniu pokładu i wioseł już tak", () => {
    const placed = placeRaft(game({ inventory: [...tools, ...stock()] }), small.plan, { x: 4, z: 1, turn: 1 });
    expect(eventsOf(placed, "raftPlanned")).toHaveLength(1);
    expect(placed.state.boats).toEqual([{ zone: 0, x: 4, z: 1, turn: 1, plan: small.plan, built: [], hull: 0, food: 0, cargo: [] }]);
    expect(rejection(embark(placed.state, { x: 0, z: 0 }))).toBe("raftUnfinished");
    const steps = finish(placed.state), end = steps.at(-1)!.state;
    expect(steps.map((step) => eventsOf(step, "raftPiecesBuilt")[0])).toEqual([{ type: "raftPiecesBuilt", count: 4, left: 2, floats: false }, { type: "raftPiecesBuilt", count: 2, left: 0, floats: true }]);
    expect(end.boats[0]).toMatchObject({ hull: 60, built: finished(small.plan).built });
    expect([count(end, "wood"), count(end, "plank"), count(end, "rope")]).toEqual([60 - 8, 60 - 12, 60 - 4]);
    expect(rejection(buildRaft(end))).toBe("alreadyBuilt");
    expect(rejection(embark(end, { x: 0, z: 0 }))).toBeUndefined();
  });
  it("tylko nad morzem, z siekierą i z bliska", () => {
    expect(rejection(placeRaft(game({ zone: 1, inventory: tools }), small.plan))).toBe("notOnBeach");
    expect(rejection(placeRaft(game({ site: 0, inventory: tools }), small.plan))).toBe("notOnBeach");
    expect(rejection(placeRaft(game(), small.plan))).toBe("missingTools");
    expect(rejection(placeRaft(game({ inventory: tools }), emptyRaft()))).toBe("badPlan");
    const { state } = placeRaft(game({ inventory: tools }), small.plan);
    expect(rejection(buildRaft(state))).toBe("missingMaterials");
    expect(rejection(buildRaft({ ...state, position: { x: 100, z: 0 } }))).toBe("farFromBoat");
    expect(rejection(changeRaft({ ...state, position: { x: 100, z: 0 } }, small.plan))).toBe("farFromBoat");
  });
  it("brak rzadkiego materiału nie blokuje reszty, a na pokładzie nic nie stanie przed nim samym", () => {
    const { state } = placeRaft(game({ inventory: [...tools, { id: "wood", quantity: 60 }, { id: "plank", quantity: 60 }, { id: "stick", quantity: 60 }, { id: "twine", quantity: 9 }, { id: "rope", quantity: 20 }] }), home.plan), left = finishWhile(state);
    expect(missingRaftPieces(left.boats[0]!).map(({ kind }) => kind).sort()).toEqual(["cabin", "sail", "strong", "strong", "strong", "strong", "strong", "strong"]);
    expect(nextRaftPieces(game({ inventory: [{ id: "sailcloth", quantity: 9 }, { id: "rope", quantity: 9 }, { id: "wood", quantity: 1 }] }), state.boats[0]!)).toEqual([]);
  });
  it("rozbudowa zostawia gotowe części, a zdjęte oddaje w połowie, rzadkie w całości", () => {
    const rich = game({ inventory: [...tools], boats: [raftOf("small", { x: 3 })] }), grown = changeRaft(rich, setDeck(small.plan, deckAt(1, 2), true)).state;
    expect(grown.boats[0]!.built).toEqual(rich.boats[0]!.built);
    expect(missingRaftPieces(grown.boats[0]!)).toHaveLength(1);
    // Stare pola nie ruszają się z miejsca.
    const spots = (state: GameState) => deckSpots(state.boats[0]!.plan, state.boats[0]!), old = spots(rich);
    for (const p of old) expect(spots(grown).some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 1e-6)).toBe(true);
    const big = game({ inventory: tools, boats: [raftOf("big", { fuel: 0 })] }), apart = dismantleRaft(big);
    expect(apart.state.boats).toEqual([]);
    expect([count(apart.state, "engine"), count(apart.state, "sailcloth")]).toEqual([1, 2]);
    expect(count(apart.state, "hardwood")).toBe(12);
    // Silnik nie może przepaść.
    const full = { ...big, inventory: Array.from({ length: SLOTS.pockets }, () => ({ id: "axe" as const, quantity: 1 })) };
    expect(rejection(dismantleRaft(full))).toBe("inventoryFull");
  });
  it("przebudowa nie naprawia kadłuba", () => {
    const hurt = game({ inventory: tools, boats: [raftOf("home", { hull: finished(home.plan).hull / 2 })] }), after = changeRaft(hurt, small.plan).state.boats[0]!;
    expect(after.hull).toBeCloseTo(traitsOf({ ...small.plan, tops: {} }).hull / 2);
  });
  it("kajuta osłania na morzu i przy brzegu", () => {
    const camp = (name: "small" | "home", changes: Partial<GameState> = {}) => game({ boats: [raftOf(name)], ...changes });
    expect([isSheltered(camp("small")), isSheltered(camp("home")), isSheltered(camp("home", { position: { x: 40, z: 0 } }))]).toEqual([false, true, false]);
    expect([isSheltered(camp("small", { sailing: 0 })), isSheltered(camp("home", { sailing: 0 }))]).toEqual([false, true]);
    expect(sleepQuality(camp("home", { sailing: 0 })).sheltered).toBe(true);
  });
  it("naprawa zużywa drewno i nie przekracza pełnego kadłuba", () => {
    const state = game({ boats: [raftOf("small", { hull: 40 })], inventory: [{ id: "wood", quantity: 3 }] });
    const once = repairBoat(state).state, twice = repairBoat(once).state;
    expect([once.boats[0]!.hull, twice.boats[0]!.hull]).toEqual([40 + SEA.repairPerWood, 60]);
    expect(rejection(repairBoat(twice))).toBe("boatHasEnough");
    expect(rejection(repairBoat({ ...state, inventory: [] }))).toBe("missingItem");
  });
  it("twarde drewno daje tylko siekiera", () => {
    expect(rejection(gather(game({ zone: 7 }), { id: 1, kind: "mahogany" }))).toBe("needsAxe");
    expect(gather(game({ zone: 7, hand: "axe", inventory: tools }), { id: 1, kind: "mahogany" }).state.dropped.filter(({ itemId }) => itemId === "hardwood").length).toBeGreaterThanOrEqual(2);
  });
});

describe("żegluga", () => {
  it("wypływa się bliższą tratwą, a przybija na wybranym heksie razem z nią", () => {
    const state = game({ boats: [raftOf("small", { x: 9 }), raftOf("home", { x: -2 })] });
    expect(boatNearby(state)?.index).toBe(1);
    const out = embark(state, { x: 50, z: 60 }).state;
    expect(out).toMatchObject({ sailing: 1, position: { x: 50, z: 60 }, minute: 360 });
    const arrived = land(out, 8, { x: 100, z: 20, turn: 2 });
    expect(arrived.state).toMatchObject({ sailing: null, zone: 8, boats: [{ zone: 0 }, { hull: 255, zone: 8, x: 100, z: 20 }] });
    expect(arrived.state.discovered[8]).toBe(true);
    expect(eventsOf(arrived, "landed")).toEqual([{ type: "landed", zone: 8, newIsland: true }]);
    expect(rejection(land(out, 1, { x: 0, z: 0, turn: 0 }))).toBe("notOnBeach");
    expect(rejection(land(state, 8, { x: 0, z: 0, turn: 0 }))).toBe("notAtSea");
    expect(rejection(embark(game(), { x: 0, z: 0 }))).toBe("farFromBoat");
  });
  it("na wodzie nie da się robić tego co na lądzie", () => {
    const state = atSea("small", { zone: 1, inventory: [{ id: "wood", quantity: 20 }, { id: "stone", quantity: 9 }, ...tools], buildings: [nearby("campfire", 1)] });
    expect(rejection(enterZone(state, 0))).toBe("atSea");
    expect(rejection(drink(state))).toBe("noFreshWater");
    expect(rejection(enterSite(state, 2))).toBeDefined();
    expect(rejection(craft(state, "campfire"))).toBe("atSea");
    expect(rejection(gather(state, { id: 1, kind: "tree" }))).toBe("atSea");
    expect(rejection(placeRaft(state, raftTemplates.small.plan))).toBe("atSea");
  });
  it("mocniejsze uderzenie bardziej niszczy, a wzmocniona tratwa wytrzymuje więcej uderzeń", () => {
    const full = finished(raftTemplates.home.plan).hull, loss = (speed: number) => full - hitRock(atSea("home"), speed, 0).state.boats[0]!.hull;
    expect([loss(0), loss(SEA.hitSpeed), loss(99)]).toEqual([SEA.minHit, SEA.maxHit, SEA.maxHit]);
    expect(loss(6)).toBeLessThan(loss(9));
    const hits = (name: "small" | "home" | "big") => { let state = atSea(name), count = 0; while (state.sailing !== null) { state = hitRock(state, traitsOf(raftTemplates[name].plan).speed, 0).state; count++; } return count; };
    expect(hits("small")).toBeGreaterThanOrEqual(3);
    expect(hits("home")).toBeGreaterThan(hits("small") * 2);
    expect(hits("big")).toBeGreaterThan(hits("home"));
  });
  it("zatonięcie wyrzuca gracza na brzeg z ranami, ale z ekwipunkiem", () => {
    const state = atSea("small", { inventory: [{ id: "tar", quantity: 4 }] }, 5), result = hitRock(state, 13, 8);
    expect(result.state).toMatchObject({ boats: [], sailing: null, zone: 8, position: null, health: 100 - SEA.wreckDamage, inventory: [{ id: "tar", quantity: 4 }] });
    expect(eventsOf(result, "boatSunk")).toHaveLength(1);
    expect(hitRock({ ...state, health: 10 }, 13, 8).state.status).toBe("lost");
  });
  it("burza niszczy płynącą łódź, a na kotwicy jej nie zatapia", () => {
    expect(sail(atSea("small"), 60, 0).state.boats[0]!.hull).toBe(60);
    expect(sail(atSea("small", { weather: "storm" }), 60, 0).state.boats[0]!.hull).toBeCloseTo(60 - 60 * SEA.stormPerMinute);
    expect(sail(atSea("small", { weather: "storm" }, 5), 60, 3).state).toMatchObject({ zone: 3, sailing: null, boats: [] });
    expect(sleep(atSea("small", { weather: "storm", minute: 1200 }, 5)).state.boats[0]!.hull).toBe(1);
  });
  it("na morzu nie ma nocnych ataków, a schronienie na brzegu nie działa", () => {
    const state = atSea("small", { position: { x: 0, z: 0 }, buildings: [nearby("shelter")] });
    expect(nightRisk(state)).toMatchObject({ chance: 0, atSea: true, shelter: false });
    for (let rng = 1; rng < 60; rng++) expect(eventsOf(sleep({ ...state, rng, minute: 1200 }), "attacked")).toEqual([]);
  });
});

describe("powrót do domu", () => {
  const cans = { id: "cannedFood" as const, quantity: 9 };
  it("tylko tratwą na ocean, z zapasem i sprawnym kadłubem", () => {
    expect(rejection(sailHome(game()))).toBe("farFromBoat");
    const { hull } = finished(raftTemplates.home.plan);
    expect(rejection(sailHome(game({ boats: [raftOf()] })))).toBe("notOceanGoing");
    // Bez jednego wzmocnienia, żagla, steru albo kajuty ani rusz.
    for (const kind of ["strong", "sail", "rudder", "cabin"]) { const whole = raftOf("home", { food: VOYAGE.food }); expect(rejection(sailHome(game({ boats: [{ ...whole, built: whole.built.filter((id) => id !== whole.built.find((one) => one.startsWith(kind))) }] })))).toBe("notOceanGoing"); }
    expect(rejection(sailHome(game({ inventory: [], boats: [raftOf("home", { food: VOYAGE.food - 1 })] })))).toBe("needsProvisions");
    expect(rejection(sailHome(game({ boats: [raftOf("home", { food: VOYAGE.food, hull: hull / 2 - 1 })] })))).toBe("boatDamaged");
    const won = sailHome(game({ boats: [raftOf("home", { food: VOYAGE.food, hull: hull / 2 })] }));
    expect(won.state.status).toBe("won");
    expect(won.events).toEqual([{ type: "gameWon", by: "raft" }]);
  });
  it("na zapas nadaje się tylko trwałe jedzenie, a z kompasem wystarczy go mniej", () => {
    const state = game({ boats: [raftOf("home")], inventory: [cans, { id: "fish", quantity: 1 }, { id: "water", quantity: 1 }] });
    expect(packFood(state, "cannedFood").state).toMatchObject({ boats: [{ food: 50 }], inventory: [{ id: "cannedFood", quantity: 8 }, {}, {}] });
    expect(rejection(packFood(state, "fish"))).toBe("foodWouldSpoil");
    expect(rejection(packFood(state, "water"))).toBe("notFood");
    expect(rejection(packFood({ ...state, boats: [raftOf("small")] }, "cannedFood"))).toBe("notOceanGoing");
    // Tratwa stojąca bliżej nie przeszkadza.
    expect(packFood({ ...state, boats: [raftOf("small", { x: 1 }), raftOf("home")] }, "cannedFood").state.boats.map((one) => one.food)).toEqual([0, 50]);
    const compass = { ...state, boats: [raftOf("home", { food: VOYAGE.foodWithCompass })], inventory: [cans, { id: "compass" as const, quantity: 1 }] };
    expect([provisionsNeeded(state), provisionsNeeded(compass)]).toEqual([VOYAGE.food, VOYAGE.foodWithCompass]);
    expect(rejection(packFood(compass, "cannedFood"))).toBe("boatHasEnough");
    expect(sailHome(compass).state.status).toBe("won");
  });
});
