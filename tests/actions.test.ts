import { describe, expect, it } from "vitest";
import { consume, craft, drink, drop, gather, launchRaft, move, packFood, rest, stepOn, supplyRaft, walk } from "../src/game/actions";
import { isAdjacent, neighborOf, sides, zones } from "../src/game/data/zones";
import { endDay } from "../src/game/night";
import { newGame, type GameState } from "../src/game/state";
import { INVENTORY_SLOTS, RAFT } from "../src/game/data/balance";
import { countItem } from "../src/game/turn";
import { eventsOf, game, nearby, rejection, seeds } from "./helpers";

const tools = [{ id: "axe", quantity: 1 }, { id: "knife", quantity: 1 }, { id: "fishingRod", quantity: 1 }] as const;

describe("start", () => {
  it("zaczyna według zasad", () => {
    const state = newGame(7);
    expect(state).toMatchObject({ day: 1, zone: 0, minute: 360, health: 100, hunger: 100, thirst: 100, status: "playing" });
    expect(state.inventory).toEqual([{ id: "coconut", quantity: 2 }, { id: "wood", quantity: 3 }]);
    expect(state.discovered.filter(Boolean)).toHaveLength(1);
  });
});

describe("mapa heksów", () => {
  it("sąsiedztwo jest wzajemne i po przeciwnych bokach", () => {
    zones.forEach((_, id) => sides.forEach((_, side) => {
      const next = neighborOf(id, side);
      if (next !== null) expect(neighborOf(next, (side + 3) % 6)).toBe(id);
    }));
  });
  it("na każdy heks da się dojść ze startu", () => {
    const seen = new Set([0]);
    for (const id of seen) zones.forEach((_, to) => { if (isAdjacent(id, to)) seen.add(to); });
    expect(seen.size).toBe(zones.length);
  });
  it("środek wyspy ma sąsiadów ze wszystkich stron, a start z trzech", () => {
    const count = (id: number) => sides.filter((_, side) => neighborOf(id, side) !== null).length;
    expect(count(1)).toBe(6);
    expect(count(0)).toBe(3);
  });
});

describe("przejście na inny heks", () => {
  it("na sąsiedni zajmuje 20 minut i go odkrywa", () => {
    const result = move(game(), 1);
    expect(result.state).toMatchObject({ zone: 1, minute: 380, stats: { distanceTraveled: 1 } });
    expect(result.state.discovered[1]).toBe(true);
    expect(eventsOf(result, "moved")).toEqual([{ type: "moved", from: 0, to: 1, firstVisit: true }]);
  });
  it.each([[0, 4], [0, 3], [0, 0], [2, 5], [0, -1], [6, 7], [0, 0.5]])("z %i na %d jest niedozwolony", (from, to) => {
    const state = game({ zone: from });
    const result = move(state, to);
    expect(rejection(result)).toBe("notAdjacent");
    expect(result.state).toBe(state);
  });
  it("w nocy jest niemożliwe", () => {
    expect(rejection(move(game({ minute: 1200 }), 1))).toBe("night");
  });
});

describe("zegar i głód", () => {
  it("dzień marszu kończy się zmrokiem", () => {
    const evening = walk(game({ minute: 1190 }), 9);
    expect(eventsOf(evening, "nightFell")).toHaveLength(0);
    const night = walk(evening.state, 1);
    expect(eventsOf(night, "nightFell")).toHaveLength(1);
    expect(rejection(walk(night.state, 1))).toBe("night");
  });
  it("w nocy wolno jeść i spać, ale nie pracować", () => {
    const night = game({ minute: 1200, hunger: 50 });
    expect(consume(night, "coconut").state.hunger).toBe(75);
    expect(rejection(gather(night, { id: 1, kind: "stone" }))).toBe("night");
    expect(rejection(craft(night, "axe"))).toBe("night");
    expect(endDay(night).state).toMatchObject({ day: 2, minute: 360 });
  });
  it("rąbanie męczy bardziej niż marsz przez ten sam czas", () => {
    const walked = walk(game(), 45).state, chopped = gather(game(), { id: 1, kind: "tree" }).state;
    expect(walked).toMatchObject({ minute: 405, hunger: 97 });
    expect(chopped).toMatchObject({ minute: 405, hunger: 92.5 });
    expect(chopped.thirst).toBeLessThan(walked.thirst);
  });
  it("głodny ani spragniony nie da rady rąbać, ale może szukać jedzenia", () => {
    const tree = { id: 1, kind: "tree" } as const;
    expect(rejection(gather(game({ hunger: 0 }), tree))).toBe("tooHungry");
    expect(rejection(gather(game({ thirst: 0 }), tree))).toBe("tooThirsty");
    expect(rejection(gather(game({ hunger: 0, thirst: 0 }), { id: 2, kind: "berryBush" }))).toBeUndefined();
    expect(rejection(gather(game({ hunger: 0, thirst: 0 }), { id: 3, kind: "fish" }))).toBeUndefined();
  });
});

describe("odpoczynek i jedzenie", () => {
  it("odpoczynek leczy 10, a ze schronieniem 20", () => {
    const tired = { health: 50, hunger: 60, thirst: 60 };
    expect(rest(game(tired)).state).toMatchObject({ health: 60, hunger: 52, thirst: 54, minute: 480 });
    expect(rest(game({ ...tired, buildings: [nearby("shelter")] })).state.health).toBe(70);
    // Schronienie na innym heksie nie pomaga.
    expect(rest(game({ ...tired, buildings: [nearby("shelter", 1)] })).state.health).toBe(60);
    expect(rejection(rest(game({ minute: 1200 })))).toBe("night");
  });
  it("jedzenie zużywa sztukę i nie przekracza 100", () => {
    const result = consume(game({ hunger: 90, thirst: 50 }), "coconut");
    expect(result.state).toMatchObject({ hunger: 100, thirst: 60, minute: 360, stats: { foodEaten: 1 } });
    expect(countItem(result.state, "coconut")).toBe(1);
  });
  it("nie da się zjeść drewna ani czegoś, czego nie ma", () => {
    expect(rejection(consume(game(), "wood"))).toBe("notFood");
    expect(rejection(consume(game(), "fish"))).toBe("missingItem");
  });
});

describe("crafting", () => {
  it("zużywa materiały i daje przedmiot", () => {
    const result = craft(game({ inventory: [{ id: "wood", quantity: 5 }, { id: "stone", quantity: 2 }] }), "axe");
    expect(result.state.inventory).toEqual([{ id: "wood", quantity: 2 }, { id: "axe", quantity: 1 }]);
    expect(result.state.minute).toBe(400);
  });
  it("bez materiałów nic nie zabiera", () => {
    const state = game();
    const result = craft(state, "axe");
    expect(rejection(result)).toBe("missingMaterials");
    expect(result.state).toBe(state);
  });
  it("przy pełnym ekwipunku nie zabiera materiałów (błąd starej wersji)", () => {
    const state = game({
      inventory: [{ id: "wood", quantity: 9 }, { id: "stone", quantity: 9 }, ...Array.from({ length: INVENTORY_SLOTS - 2 }, () => ({ id: "knife" as const, quantity: 1 }))],
    });
    const result = craft(state, "axe");
    expect(rejection(result)).toBe("inventoryFull");
    expect(result.state).toBe(state);
  });
  it("budowlę stawia się raz i nie zajmuje ona ekwipunku", () => {
    const first = craft(game({ inventory: [{ id: "wood", quantity: 10 }, { id: "stone", quantity: 6 }] }), "campfire");
    expect(first.state.buildings).toEqual([{ id: "campfire", zone: 0, x: 0, z: 0, turn: 0 }]);
    expect(first.state.inventory).toHaveLength(2);
    expect(rejection(craft(first.state, "campfire"))).toBe("alreadyBuilt");
    // Dalej od pierwszego można założyć drugi obóz.
    const second = craft({ ...first.state, position: { x: 50, z: 0 } }, "campfire", { x: 52, z: 1, turn: 2 });
    expect(second.state.buildings[1]).toEqual({ id: "campfire", zone: 0, x: 52, z: 1, turn: 2 });
  });
  it("rybę gotuje się tylko przy zbudowanym ognisku", () => {
    const inventory = [{ id: "fish" as const, quantity: 1 }];
    expect(rejection(craft(game({ inventory }), "cookedFish"))).toBe("needsCampfire");
    const cooked = craft(game({ inventory, buildings: [nearby("campfire")] }), "cookedFish");
    expect(rejection(craft(game({ inventory, position: { x: 40, z: 0 }, buildings: [nearby("campfire")] }), "cookedFish"))).toBe("needsCampfire");
    expect(cooked.state.inventory).toEqual([{ id: "cookedFish", quantity: 1 }]);
    expect(cooked.state.buildings).toHaveLength(1);
  });
});

describe("ekwipunek", () => {
  it("wyrzucenie zwalnia miejsce: cały stos albo jedno narzędzie", () => {
    const state = game({ inventory: [{ id: "shell", quantity: 9 }, { id: "axe", quantity: 1 }, { id: "axe", quantity: 1 }] });
    expect(drop(state, "shell").state).toMatchObject({ inventory: [{ id: "axe" }, { id: "axe" }], minute: 360 });
    expect(drop(state, "axe").state.inventory).toHaveLength(2);
    expect(rejection(drop(state, "wood"))).toBe("missingItem");
  });
});

describe("tratwa", () => {
  const place = { zone: 0, x: 2, z: 2, turn: 0 };
  it("powstaje tylko na plaży, a kolejne rzeczy trzeba przynieść w to samo miejsce", () => {
    const inventory = [{ id: "wood" as const, quantity: 3 }];
    expect(rejection(supplyRaft(game({ zone: 1, inventory }), "wood"))).toBe("notOnBeach");
    const started = supplyRaft(game({ inventory }), "wood", { x: 4, z: 1, turn: 1 }).state;
    expect(started.raft.place).toEqual({ zone: 0, x: 4, z: 1, turn: 1 });
    expect(rejection(supplyRaft({ ...started, inventory, position: { x: 100, z: 0 } }, "wood"))).toBe("farFromRaft");
    expect(rejection(supplyRaft({ ...started, inventory, zone: 2 }, "wood"))).toBe("farFromRaft");
  });
  it("odłożenie materiałów zabiera je z ekwipunku, ale nie ponad potrzebę (błąd 4)", () => {
    const first = supplyRaft(game({ inventory: [{ id: "wood", quantity: 15 }] }), "wood");
    expect(first.state).toMatchObject({ raft: { wood: 15, rope: 0, tar: 0, food: 0, place: { zone: 0, x: 0, z: 0 } }, inventory: [], minute: 370 });
    const second = supplyRaft(game({ raft: { wood: 15, rope: 0, tar: 0, food: 0, place }, inventory: [{ id: "wood", quantity: 15 }] }), "wood");
    expect(second.state).toMatchObject({ raft: { wood: 20 }, inventory: [{ id: "wood", quantity: 10 }] });
    expect(rejection(supplyRaft(second.state, "wood"))).toBe("raftHasEnough");
    expect(rejection(supplyRaft(game(), "rope"))).toBe("missingItem");
  });
  it("zapas na drogę: tylko jedzenie, które się nie psuje, i tylko przy tratwie", () => {
    const raft = { wood: 1, rope: 0, tar: 0, food: 0, place };
    const state = game({ raft, inventory: [{ id: "coconut", quantity: 2 }, { id: "cookedFish", quantity: 7 }, { id: "fish", quantity: 1 }, { id: "water", quantity: 1 }] });
    expect(packFood(state, "coconut").state).toMatchObject({ raft: { food: 25 }, inventory: [{ id: "coconut", quantity: 1 }, {}, {}, {}] });
    expect(rejection(packFood(state, "fish"))).toBe("foodWouldSpoil");
    expect(rejection(packFood(state, "water"))).toBe("notFood");
    expect(rejection(packFood(state, "wood"))).toBe("notFood");
    expect(rejection(packFood(state, "berries"))).toBe("foodWouldSpoil");
    expect(rejection(packFood({ ...state, position: { x: 90, z: 0 } }, "coconut"))).toBe("farFromRaft");
    expect(rejection(packFood({ ...state, raft: { ...raft, place: null } }, "coconut"))).toBe("farFromRaft");
    let full: GameState = state;
    for (let i = 0; i < 6; i++) full = packFood(full, "cookedFish").state;
    expect(full.raft.food).toBe(RAFT.food);
    expect(rejection(packFood(full, "cookedFish"))).toBe("raftHasEnough");
  });
  it("lina z craftingu liczy się do tratwy (błąd 3)", () => {
    const crafted = craft(game({ inventory: [{ id: "leaf", quantity: 5 }] }), "rope");
    expect(supplyRaft(crafted.state, "rope").state.raft.rope).toBe(1);
  });
  it("trzy noże nie zastąpią topora, noża i wędki (błąd 2)", () => {
    const raft = { wood: 20, rope: 5, tar: 4, food: RAFT.food, place };
    const knives = Array.from({ length: 3 }, () => ({ id: "knife" as const, quantity: 1 }));
    expect(rejection(launchRaft(game({ raft, inventory: knives })))).toBe("raftIncomplete");
    expect(rejection(launchRaft(game({ raft: { wood: 19, rope: 5, tar: 4, food: RAFT.food, place }, inventory: [...tools] })))).toBe("raftIncomplete");
    expect(rejection(launchRaft(game({ raft: { ...raft, food: RAFT.food - 1 }, inventory: [...tools] })))).toBe("raftIncomplete");
    expect(rejection(launchRaft(game({ raft, inventory: [...tools], position: { x: 90, z: 0 } })))).toBe("farFromRaft");
    const won = launchRaft(game({ raft, inventory: [...tools] }));
    expect(won.state.status).toBe("won");
    expect(won.state.inventory).toEqual(tools);
    expect(won.events).toEqual([{ type: "gameWon" }]);
  });
});

describe("woda (błąd 8)", () => {
  it("w dżungli można pić, na plaży nie", () => {
    expect(drink(game({ zone: 1, thirst: 30 })).state).toMatchObject({ thirst: 69.75, minute: 365 });
    const state = game({ zone: 0, thirst: 30 });
    expect(rejection(drink(state))).toBe("noFreshWater");
    expect(drink(state).state).toBe(state);
  });
});

describe("węże", () => {
  it("ukąszenie zabiera 5-19 zdrowia, a ten sam wąż nie kąsa drugi raz", () => {
    const amounts = new Set(seeds(500).map((rng) => 100 - stepOn(game({ zone: 1, rng }), { id: 9, kind: "snake" }).state.health));
    expect(Math.min(...amounts)).toBe(5);
    expect(Math.max(...amounts)).toBe(19);
    const bitten = stepOn(game({ zone: 1 }), { id: 9, kind: "snake" }).state;
    expect(rejection(stepOn(bitten, { id: 9, kind: "snake" }))).toBe("alreadyGathered");
  });
  it("może zabić", () => {
    expect(stepOn(game({ zone: 1, health: 3 }), { id: 9, kind: "snake" }).events.at(-1)).toEqual({ type: "gameLost", cause: "snake" });
  });
});

describe("burza i koniec gry", () => {
  it("ruch w burzy zabiera 5 zdrowia (błąd 6)", () => {
    const damaged = eventsOf(move(game({ weather: "storm" }), 1), "damaged");
    expect(damaged[0]).toEqual({ type: "damaged", cause: "storm", amount: 5 });
  });
  it("zdrowie 0 kończy grę i blokuje dalsze akcje", () => {
    const lost = move(game({ weather: "storm", health: 3 }), 1);
    expect(lost.state).toMatchObject({ health: 0, status: "lost" });
    expect(lost.events.at(-1)).toEqual({ type: "gameLost", cause: "storm" });
    for (const result of [move(lost.state, 0), stepOn(lost.state, { id: 1, kind: "snake" }), consume(lost.state, "coconut"), launchRaft(lost.state)]) {
      expect(rejection(result)).toBe("gameOver");
    }
  });
});
