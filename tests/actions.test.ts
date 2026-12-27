import { endFishing } from "../src/game/fishing";
import { describe, expect, it } from "vitest";
import { pickUp } from "../src/game/shooting";
import { consume, craft, drink, drop, enterZone, gather, stepOn, wait, walk } from "../src/game/actions";
import { isAdjacent, neighborOf, sides, zoneCenter, zones, zoneUnder } from "../src/game/data/zones";
import { newGame } from "../src/game/state";
import { HEARTH, SLOTS } from "../src/game/data/balance";
import { gatherNodes } from "../src/game/data/nodes";
import { recipes } from "../src/game/data/recipes";
import { countItem, jobSeconds } from "../src/game/turn";
import { eventsOf, game, nearby, rejection, seeds, tools } from "./helpers";

describe("start", () => {
  it("zaczyna według zasad", () => {
    const state = newGame(7);
    expect(state).toMatchObject({ day: 1, zone: 0, minute: 360, health: 100, hunger: 100, thirst: 100, status: "playing" });
    expect(state.inventory).toEqual([{ id: "coconut", quantity: 2 }, { id: "stick", quantity: 3 }, { id: "compass", quantity: 1 }, { id: "hidePack", quantity: 1 }]);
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
  it("nic nie kosztuje, tylko odkrywa nowe miejsce", () => {
    const state = game({ weather: "storm" }), result = enterZone(state, 1);
    expect(result.state).toEqual({ ...state, zone: 1, discovered: state.discovered.map((known, id) => known || id === 1), stats: { ...state.stats, distanceTraveled: 1 } });
    expect(result.events).toEqual([{ type: "moved", from: 0, to: 1, firstVisit: true }]);
    expect(eventsOf(enterZone(result.state, 0), "moved")[0]!.firstVisit).toBe(false);
  });
  it.each([0, -1, 99, 0.5])("na heks %d nie da się wejść", (to) => {
    const state = game(), result = enterZone(state, to);
    expect(rejection(result)).toBe("notHere");
    expect(result.state).toBe(state);
  });
  it("środek każdego heksu leży na nim, a sąsiednie środki są w równych odstępach", () => {
    zones.forEach((_, id) => {
      const a = zoneCenter(id);
      expect(zoneUnder(a)).toBe(id);
      sides.forEach((_, side) => { const next = neighborOf(id, side); if (next !== null) { const b = zoneCenter(next); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(600); } });
    });
  });
  it("rzecz tuż za granicą heksu zapisuje się przy swoim heksie", () => {
    const state = gather(game(), { id: 4, kind: "berryBush", zone: 1 }).state;
    expect(state).toMatchObject({ gathered: { 1: [4] }, regrowing: [{ zone: 1, id: 4 }] });
    expect(gather(state, { id: 4, kind: "stone" }).state.gathered).toEqual({ 0: [4], 1: [4] });
    expect(rejection(gather(state, { id: 4, kind: "berryBush", zone: 1 }))).toBe("alreadyGathered");
  });
});

describe("zegar, głód i stamina", () => {
  it("czas płynie także na postoju, a stojąc najszybciej wracają siły", () => {
    const idle = wait(game({ stamina: 0 }), 10).state, walked = walk(game({ stamina: 0 }), 10).state, working = wait(game({ stamina: 0 }), 10, true).state, chopped = gather(game({ hand: "axe", inventory: tools }), { id: 1, kind: "tree" }).state;
    expect(idle).toMatchObject({ minute: 370, stamina: 35, hunger: 99.5 });
    expect(walked).toMatchObject({ minute: 370, stamina: 20 });
    expect(chopped).toMatchObject({ minute: 360, stamina: 73, hunger: 92.5 });
    expect(working.stamina).toBe(0);
    // Głodny odpoczywa wolniej.
    expect(wait(game({ stamina: 0, hunger: 0 }), 10).state.stamina).toBeCloseTo(14);
  });
  it("praca nie przesuwa zegara, tylko męczy, a na ekranie trwa kilka sekund", () => {
    const inventory = [...tools, { id: "stick" as const, quantity: 20 }, { id: "stone" as const, quantity: 9 }, { id: "fiber" as const, quantity: 20 }];
    for (const result of [gather(game({ hand: "axe", inventory }), { id: 1, kind: "tree" }), craft(game({ inventory }), "axe"), craft(game({ inventory }), "campfire"), drink(game({ zone: 1 }))]) {
      expect(rejection(result)).toBeUndefined();
      expect(result.state.minute).toBe(360);
    }
    expect(jobSeconds(gatherNodes.tree.work)).toBe(10);
    expect(jobSeconds(recipes.shelter.work)).toBeCloseTo(13, 0);
    expect(jobSeconds(500)).toBe(15);
    expect(jobSeconds(gatherNodes.stone.work)).toBeLessThan(1);
    // Praca w nocy sama nie ściąga zwierząt ani nie wypala pochodni.
    const night = gather(game({ zone: 1, minute: 1300, offhand: "torch", light: 20, hand: "axe", inventory: tools }), { id: 1, kind: "tree" });
    expect([night.state.light, eventsOf(night, "stalked").length]).toEqual([20, 0]);
  });
  it("bez staminy można chodzić, zbierać i łowić, ale nie rąbać", () => {
    const tired = game({ stamina: 1, zone: 1 });
    expect(rejection(gather(tired, { id: 1, kind: "tree" }))).toBe("tooTired");
    expect(rejection(endFishing({ ...tired, inventory: [{ id: "fishingRod", quantity: 1 }] }, 300, "fishingRod", "caught"))).toBeUndefined();
    for (const result of [walk(tired, 60), drink(tired), gather(tired, { id: 3, kind: "coconut" }), gather(tired, { id: 4, kind: "berryBush" })]) expect(rejection(result)).toBeUndefined();
    expect(rejection(gather({ ...wait(tired, 30).state, hand: "axe", inventory: tools }, { id: 1, kind: "tree" }))).toBeUndefined();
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
    expect(rejection(endFishing(game({ hunger: 0, thirst: 0, inventory: [{ id: "fishingRod", quantity: 1 }] }), 300, "fishingRod", "caught"))).toBeUndefined();
  });
});

describe("jedzenie", () => {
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
    const result = craft(game({ inventory: [{ id: "stick", quantity: 5 }, { id: "blade", quantity: 1 }, { id: "twine", quantity: 1 }] }), "knife");
    expect(result.state.inventory).toEqual([{ id: "stick", quantity: 4 }, { id: "knife", quantity: 1 }]);
    expect(result.state.minute).toBe(360);
  });
  it("bez materiałów nic nie zabiera", () => {
    const state = game();
    const result = craft(state, "knife");
    expect(rejection(result)).toBe("missingMaterials");
    expect(result.state).toBe(state);
  });
  it("zrobiona rzecz, która nie mieści się w plecaku, leży przed graczem", () => {
    const state = game({
      inventory: [{ id: "stick", quantity: 9 }, { id: "stone", quantity: 9 }, { id: "twine", quantity: 9 }, ...Array.from({ length: SLOTS.pockets - 3 }, () => ({ id: "knife" as const, quantity: 1 }))],
    });
    const result = craft(state, "axe");
    expect(rejection(result)).toBeUndefined();
    expect(eventsOf(result, "laidAtFeet")).toEqual([{ type: "laidAtFeet", itemId: "axe", quantity: 1 }]);
    expect(result.state.dropped).toMatchObject([{ itemId: "axe", quantity: 1 }]);
    expect(countItem(result.state, "stick")).toBeLessThan(9);
    // Wystarczy zrobić miejsce i ją podnieść.
    const room = drop(result.state, "knife", { x: 3, y: 0, z: 3 }).state;
    expect(countItem(pickUp(room, 0).state, "axe")).toBe(1);
    // Miejsce pod nogami podaje świat.
    expect(craft(state, "axe", undefined, 1, undefined, { x: 5, y: 2, z: 6 }).state.dropped).toMatchObject([{ x: 5, y: 2, z: 6 }]);
    // W wodzie nie ma gdzie położyć, więc nic się nie dzieje i materiały zostają.
    const raft = craft({ ...state, swimming: true }, "axe");
    expect(raft.state.inventory).toEqual(state.inventory);
  });
  it("budowlę stawia się raz i nie zajmuje ona ekwipunku", () => {
    const first = craft(game({ inventory: [{ id: "stick", quantity: 10 }, { id: "stone", quantity: 13 }, { id: "leaf", quantity: 5 }] }), "campfire");
    expect(first.state.buildings).toEqual([{ id: "campfire", zone: 0, x: 0, z: 0, turn: 0, cold: true, fuel: HEARTH.start }]);
    expect(first.state.inventory).toHaveLength(3);
    expect(rejection(craft(first.state, "campfire"))).toBe("alreadyBuilt");
    // Dalej od pierwszego można założyć drugi obóz.
    const second = craft({ ...first.state, position: { x: 50, z: 0 } }, "campfire", { x: 52, z: 1, turn: 2 });
    expect(second.state.buildings[1]).toEqual({ id: "campfire", zone: 0, x: 52, z: 1, turn: 2, cold: true, fuel: HEARTH.start });
  });
  it("rybę gotuje się tylko przy zbudowanym ognisku", () => {
    const inventory = [{ id: "fishOnStick" as const, quantity: 1 }];
    expect(rejection(craft(game({ inventory }), "cookedFish"))).toBe("needsCampfire");
    const cooked = craft(game({ inventory, buildings: [nearby("campfire")] }), "cookedFish");
    expect(rejection(craft(game({ inventory, position: { x: 40, z: 0 }, buildings: [nearby("campfire")] }), "cookedFish"))).toBe("needsCampfire");
    expect(cooked.state.inventory).toEqual(expect.arrayContaining([{ id: "cookedFish", quantity: 1 }, { id: "sharpStick", quantity: 1 }]));
    expect(cooked.state.buildings).toHaveLength(1);
  });
});

describe("ekwipunek", () => {
  it("wyrzucenie zwalnia miejsce: cały stos albo jedno narzędzie", () => {
    const state = game({ inventory: [{ id: "shell", quantity: 9 }, { id: "axe", quantity: 1 }, { id: "axe", quantity: 1 }] });
    expect(drop(state, "shell").state).toMatchObject({ inventory: [{ id: "axe" }, { id: "axe" }], minute: 360, dropped: [{ itemId: "shell" }] });
    expect(drop(state, "axe").state.inventory).toHaveLength(2);
    expect(rejection(drop(state, "wood"))).toBe("missingItem");
    // Ze stosu da się wyrzucić tylko część.
    const heap = drop(game({ position: { x: 0, z: 0 }, inventory: [{ id: "stone", quantity: 9 }] }), "stone", undefined, 4).state;
    expect([heap.inventory, heap.dropped.map(({ quantity }) => quantity)]).toEqual([[{ id: "stone", quantity: 5 }], [4]]);
    expect(drop(heap, "stone", undefined, 99).state.inventory).toEqual([]);
  });
});

describe("woda (błąd 8)", () => {
  it("w dżungli można pić, na plaży nie", () => {
    expect(drink(game({ zone: 1, thirst: 30 })).state).toMatchObject({ thirst: 69.75, minute: 360 });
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

describe("koniec gry", () => {
  it("zdrowie 0 kończy grę i blokuje dalsze akcje", () => {
    const lost = stepOn(game({ health: 3 }), { id: 9, kind: "snake" });
    expect(lost.state).toMatchObject({ health: 0, status: "lost" });
    expect(lost.events.at(-1)).toEqual({ type: "gameLost", cause: "snake" });
    for (const result of [enterZone(lost.state, 1), stepOn(lost.state, { id: 1, kind: "snake" }), consume(lost.state, "coconut")]) {
      expect(rejection(result)).toBe("gameOver");
    }
  });
});
