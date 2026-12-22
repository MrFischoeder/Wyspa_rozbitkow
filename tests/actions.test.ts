import { describe, expect, it } from "vitest";
import { consume, craft, drink, launchRaft, move, rest, search, supplyRaft } from "../src/game/actions";
import { newGame } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { eventsOf, game, rejection, seeds } from "./helpers";

const tools = [{ id: "axe", quantity: 1 }, { id: "knife", quantity: 1 }, { id: "fishingRod", quantity: 1 }] as const;

describe("start", () => {
  it("zaczyna według zasad", () => {
    const state = newGame(7);
    expect(state).toMatchObject({ day: 1, zone: 0, energy: 4, health: 100, hunger: 100, thirst: 100, status: "playing" });
    expect(state.inventory).toEqual([{ id: "coconut", quantity: 2 }, { id: "wood", quantity: 3 }]);
    expect(state.discovered.filter(Boolean)).toHaveLength(1);
  });
});

describe("ruch", () => {
  it("na sąsiednie pole kosztuje 1 energii i odkrywa strefę", () => {
    const result = move(game(), 1);
    expect(result.state).toMatchObject({ zone: 1, energy: 3, stats: { distanceTraveled: 1 } });
    expect(result.state.discovered[1]).toBe(true);
    expect(eventsOf(result, "moved")).toEqual([{ type: "moved", from: 0, to: 1, firstVisit: true }]);
  });
  it.each([[0, 6], [0, 2], [0, 0], [4, 5], [0, -1], [24, 25], [20, 25], [0, 0.5]])("z %i na %d jest niedozwolony", (from, to) => {
    const state = game({ zone: from });
    const result = move(state, to);
    expect(rejection(result)).toBe("notAdjacent");
    expect(result.state).toBe(state);
  });
  it("bez energii jest niemożliwy", () => {
    expect(rejection(move(game({ energy: 0 }), 1))).toBe("noEnergy");
  });
});

describe("szukanie", () => {
  it("daje po 1-2 sztuki z puli strefy i kosztuje 1 energii", () => {
    const quantities = new Set<number>();
    for (const rng of seeds(200)) {
      const result = search(game({ zone: 7, rng }), "materials"); // wzgórze: bez skrzyń i drzew
      expect(result.state.energy).toBe(3);
      for (const e of eventsOf(result, "itemFound")) {
        expect(["stone", "wood"]).toContain(e.itemId);
        quantities.add(e.quantity);
      }
    }
    expect([...quantities].sort()).toEqual([1, 2]);
  });
  it("trzyma się szans z danych", () => {
    const hits = seeds(4000).filter((rng) => eventsOf(search(game({ zone: 7, rng }), "materials"), "itemFound").some((e) => e.itemId === "stone"));
    expect(hits.length / 4000).toBeCloseTo(0.7, 1);
  });
  it("na klifie nie ma jedzenia", () => {
    const result = search(game({ zone: 24 }), "food");
    expect(result.events).toEqual([{ type: "nothingFound" }]);
    expect(result.state.energy).toBe(3);
  });
  it("przy pełnym ekwipunku zgłasza utratę znaleziska", () => {
    const inventory = Array.from({ length: 12 }, () => ({ id: "axe" as const, quantity: 1 }));
    const lost = seeds(20).flatMap((rng) => {
      const result = search(game({ zone: 7, rng, inventory }), "materials");
      expect(result.state.inventory).toHaveLength(12);
      return eventsOf(result, "itemLost");
    });
    expect(lost.length).toBeGreaterThan(0);
  });
});

describe("losowe wydarzenia", () => {
  it("zdarzają się tylko w swoich strefach i mieszczą się w liczbach", () => {
    const seen = new Set<string>();
    for (const rng of seeds(3000)) {
      for (const to of [1, 5]) {
        const result = move(game({ rng }), to); // gaj palmowy i dżungla
        for (const e of eventsOf(result, "randomEvent")) {
          expect(e.id).not.toBe("treasureChest");
          if (to === 1) expect(e.id).not.toBe("freshSpring");
          seen.add(e.id);
        }
        for (const e of eventsOf(result, "damaged")) {
          expect(e.amount).toBeGreaterThanOrEqual(5);
          expect(e.amount).toBeLessThanOrEqual(19);
        }
      }
    }
    expect(seen).toEqual(new Set(["wildAnimal", "fruitTree", "freshSpring"]));
  });
  it("na plaży trafia się skrzynia", () => {
    const chests = seeds(2000).filter((rng) => eventsOf(move(game({ zone: 1, rng }), 0), "randomEvent").some((e) => e.id === "treasureChest"));
    expect(chests.length / 2000).toBeGreaterThan(0.06);
    expect(chests.length / 2000).toBeLessThan(0.1);
  });
});

describe("odpoczynek i jedzenie", () => {
  it("odpoczynek leczy 10, a ze schronieniem 20", () => {
    const tired = { health: 50, hunger: 60, thirst: 60 };
    expect(rest(game(tired)).state).toMatchObject({ health: 60, hunger: 55, thirst: 55, energy: 2 });
    expect(rest(game({ ...tired, buildings: { shelter: 0, campfire: null } })).state.health).toBe(70);
    expect(rejection(rest(game({ energy: 1 })))).toBe("noEnergy");
  });
  it("jedzenie zużywa sztukę i nie przekracza 100", () => {
    const result = consume(game({ hunger: 90, thirst: 50 }), "coconut");
    expect(result.state).toMatchObject({ hunger: 100, thirst: 60, energy: 4, stats: { foodEaten: 1 } });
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
    expect(result.state.energy).toBe(4);
  });
  it("bez materiałów nic nie zabiera", () => {
    const state = game();
    const result = craft(state, "axe");
    expect(rejection(result)).toBe("missingMaterials");
    expect(result.state).toBe(state);
  });
  it("przy pełnym ekwipunku nie zabiera materiałów (błąd starej wersji)", () => {
    const state = game({
      inventory: [{ id: "wood", quantity: 9 }, { id: "stone", quantity: 9 }, ...Array.from({ length: 10 }, () => ({ id: "knife" as const, quantity: 1 }))],
    });
    const result = craft(state, "axe");
    expect(rejection(result)).toBe("inventoryFull");
    expect(result.state).toBe(state);
  });
  it("budowlę stawia się raz i nie zajmuje ona ekwipunku", () => {
    const first = craft(game({ inventory: [{ id: "wood", quantity: 10 }, { id: "stone", quantity: 6 }] }), "campfire");
    expect(first.state.buildings.campfire).toBe(0);
    expect(first.state.inventory).toHaveLength(2);
    expect(rejection(craft(first.state, "campfire"))).toBe("alreadyBuilt");
  });
  it("rybę gotuje się tylko przy zbudowanym ognisku", () => {
    const inventory = [{ id: "fish" as const, quantity: 1 }];
    expect(rejection(craft(game({ inventory }), "cookedFish"))).toBe("needsCampfire");
    const cooked = craft(game({ inventory, buildings: { shelter: null, campfire: 3 } }), "cookedFish");
    expect(cooked.state.inventory).toEqual([{ id: "cookedFish", quantity: 1 }]);
    expect(cooked.state.buildings.campfire).toBe(3);
  });
});

describe("tratwa", () => {
  it("odłożenie materiałów zabiera je z ekwipunku, ale nie ponad potrzebę (błąd 4)", () => {
    const first = supplyRaft(game({ inventory: [{ id: "wood", quantity: 15 }] }), "wood");
    expect(first.state).toMatchObject({ raft: { wood: 15, rope: 0 }, inventory: [], energy: 4 });
    const second = supplyRaft(game({ raft: { wood: 15, rope: 0 }, inventory: [{ id: "wood", quantity: 15 }] }), "wood");
    expect(second.state).toMatchObject({ raft: { wood: 20 }, inventory: [{ id: "wood", quantity: 10 }] });
    expect(rejection(supplyRaft(second.state, "wood"))).toBe("raftHasEnough");
    expect(rejection(supplyRaft(game(), "rope"))).toBe("missingItem");
  });
  it("samo znalezienie drewna nie buduje tratwy (błąd 4)", () => {
    for (const rng of seeds(50)) expect(search(game({ zone: 8, rng }), "materials").state.raft).toEqual({ wood: 0, rope: 0 });
  });
  it("lina z craftingu liczy się do tratwy (błąd 3)", () => {
    const crafted = craft(game({ inventory: [{ id: "leaf", quantity: 5 }] }), "rope");
    expect(supplyRaft(crafted.state, "rope").state.raft.rope).toBe(1);
  });
  it("trzy noże nie zastąpią topora, noża i wędki (błąd 2)", () => {
    const raft = { wood: 20, rope: 5 };
    const knives = Array.from({ length: 3 }, () => ({ id: "knife" as const, quantity: 1 }));
    expect(rejection(launchRaft(game({ raft, inventory: knives })))).toBe("raftIncomplete");
    expect(rejection(launchRaft(game({ raft: { wood: 19, rope: 5 }, inventory: [...tools] })))).toBe("raftIncomplete");
    const won = launchRaft(game({ raft, inventory: [...tools] }));
    expect(won.state.status).toBe("won");
    expect(won.state.inventory).toEqual(tools);
    expect(won.events).toEqual([{ type: "gameWon" }]);
  });
});

describe("narzędzia (błąd 7)", () => {
  const findings = (zone: number, itemId: string, inventory: { id: "axe" | "knife" | "fishingRod"; quantity: number }[]) =>
    seeds(2000).flatMap((rng) =>
      eventsOf(search(game({ zone, rng, inventory }), itemId === "fish" ? "food" : "materials"), "itemFound").filter((e) => e.itemId === itemId).map((e) => e.quantity),
    );
  it.each([["axe", "wood", 8], ["knife", "rope", 8], ["knife", "leaf", 12]] as const)("%s daje +1 do %s", (tool, item, zone) => {
    expect(new Set(findings(zone, item, []))).toEqual(new Set([1, 2]));
    expect(new Set(findings(zone, item, [{ id: tool, quantity: 1 }]))).toEqual(new Set([2, 3]));
  });
  it("drugi taki sam nóż nic nie dodaje", () => {
    expect(Math.max(...findings(12, "leaf", [{ id: "knife", quantity: 1 }, { id: "knife", quantity: 1 }]))).toBe(3);
  });
  it("wędka podnosi szansę na rybę o 25 punktów, ale nie tam, gdzie ryb nie ma", () => {
    const rod = [{ id: "fishingRod" as const, quantity: 1 }];
    expect(findings(13, "fish", []).length / 2000).toBeCloseTo(0.6, 1);
    expect(findings(13, "fish", rod).length / 2000).toBeCloseTo(0.85, 1);
    expect(findings(12, "fish", rod)).toHaveLength(0);
  });
});

describe("woda (błąd 8)", () => {
  it.each([10, 11, 13, 21])("w strefie %i można pić", (zone) => {
    expect(drink(game({ zone, thirst: 30 })).state).toMatchObject({ thirst: 70, energy: 3 });
  });
  it.each([0, 1, 2, 9, 23, 24])("w strefie %i nie można i nic to nie kosztuje", (zone) => {
    const state = game({ zone, thirst: 30 });
    expect(rejection(drink(state))).toBe("noFreshWater");
    expect(drink(state).state).toBe(state);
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
    for (const result of [move(lost.state, 0), search(lost.state, "food"), consume(lost.state, "coconut"), launchRaft(lost.state)]) {
      expect(rejection(result)).toBe("gameOver");
    }
  });
});
