import { describe, expect, it } from "vitest";
import { consume, craft, drink, drop, gather, move, rest, stepOn, wait, walk } from "../src/game/actions";
import { isAdjacent, neighborOf, sides, zones } from "../src/game/data/zones";
import { newGame } from "../src/game/state";
import { INVENTORY_SLOTS } from "../src/game/data/balance";
import { countItem } from "../src/game/turn";
import { eventsOf, game, nearby, rejection, seeds } from "./helpers";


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
  it("na każdy heks pierwszej wyspy da się dojść ze startu", () => {
    const seen = new Set([0]);
    for (const id of seen) zones.forEach((_, to) => { if (isAdjacent(id, to)) seen.add(to); });
    expect(seen.size).toBe(zones.filter((zone) => zone.island === 0).length);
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
});

describe("zegar, głód i energia", () => {
  it("czas płynie także na postoju, ale energia spada wtedy wolniej", () => {
    const idle = wait(game(), 60).state, walked = walk(game(), 60).state, chopped = gather(game(), { id: 1, kind: "tree" }).state;
    expect(idle).toMatchObject({ minute: 420, energy: 98, hunger: 97 });
    expect(walked).toMatchObject({ minute: 420, energy: 96, hunger: 96.5 });
    expect(chopped).toMatchObject({ minute: 405, energy: 89.5, hunger: 92.5 });
  });
  it("bez energii można chodzić i podnieść coś z ziemi, ale nie pracować", () => {
    const tired = game({ energy: 1, zone: 1 });
    expect(rejection(gather(tired, { id: 1, kind: "tree" }))).toBe("tooTired");
    expect(rejection(gather(tired, { id: 2, kind: "fish" }))).toBe("tooTired");
    expect(rejection(craft(game({ energy: 0, inventory: [{ id: "wood", quantity: 3 }, { id: "stone", quantity: 2 }] }), "axe"))).toBe("tooTired");
    for (const result of [walk(tired, 60), move(tired, 0), drink(tired), rest(tired), gather(tired, { id: 3, kind: "coconut" }), gather(tired, { id: 4, kind: "berryBush" })]) expect(rejection(result)).toBeUndefined();
    expect(eventsOf(walk(tired, 60), "exhausted")).toEqual([{ type: "exhausted", stat: "energy" }]);
    expect(eventsOf(walk(walk(tired, 60).state, 60), "exhausted")).toEqual([]);
  });
  it("pusty żołądek i brak wody powoli zabierają zdrowie, a w końcu życie", () => {
    expect(wait(game({ hunger: 0 }), 60).state.health).toBe(98);
    expect(wait(game({ thirst: 0 }), 60).state.health).toBe(97);
    const dead = wait(game({ thirst: 0, health: 2 }), 60);
    expect(dead.state).toMatchObject({ health: 0, status: "lost" });
    expect(dead.events.at(-1)).toEqual({ type: "gameLost", cause: "thirst" });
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
  it("odpoczynek przywraca energię i zdrowie, a przy schronieniu więcej", () => {
    const tired = { health: 50, hunger: 60, thirst: 60, energy: 20 };
    expect(rest(game(tired)).state).toMatchObject({ health: 60, energy: 36, hunger: 54, minute: 480 });
    expect(rest(game({ ...tired, buildings: [nearby("shelter")] })).state).toMatchObject({ health: 70, energy: 44 });
    // Schronienie na innym heksie nie pomaga.
    expect(rest(game({ ...tired, buildings: [nearby("shelter", 1)] })).state.health).toBe(60);
  });
  it("jedzenie dodaje trochę energii", () => {
    expect(consume(game({ energy: 40, inventory: [{ id: "cookedFish", quantity: 1 }] }), "cookedFish").state.energy).toBeGreaterThan(45);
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
    for (const result of [move(lost.state, 0), stepOn(lost.state, { id: 1, kind: "snake" }), consume(lost.state, "coconut")]) {
      expect(rejection(result)).toBe("gameOver");
    }
  });
});
