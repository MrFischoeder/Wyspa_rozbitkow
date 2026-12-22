import { describe, expect, it } from "vitest";
import { consume, craft, drink, drop, launchRaft, move, packFood, enterSite, gather, leaveSite, rest, stepOn, supplyRaft, walk } from "../src/game/actions";
import { CLOCK, INVENTORY_SLOTS, NIGHT, PER_HOUR, RAFT } from "../src/game/data/balance";
import { items, type ItemId } from "../src/game/data/items";
import { hazards, type HazardKind } from "../src/game/data/hazards";
import { sites } from "../src/game/data/sites";
import { createInterior, furnish } from "../src/world/interior";
import { recipes, type RecipeId } from "../src/game/data/recipes";
import { gatherNodes, type NodeKind } from "../src/game/data/nodes";
import { isAdjacent, zones } from "../src/game/data/zones";
import { endDay } from "../src/game/night";
import { loadGame, saveGame } from "../src/game/save";
import { newGame, type GameState, type Position } from "../src/game/state";
import { countItem, hasLight, hasNearby, isNear, isNight, type TurnResult } from "../src/game/turn";
import { createRng } from "../src/game/rng";
import { createField, fieldOptions, insideHex } from "../src/world/field";
import { scatterField, type FieldItem } from "../src/world/fieldItems";
import { doorstep, isNode, WALK_SPEED } from "../src/world/walker";
import { freeze, rejection, seeds } from "./helpers";

/** Wszystko, co leży na heksach jednej przykładowej wyspy. */
const fields = zones.map((_, zone) => createField(fieldOptions(7, zone)));
const ponds = fields.map((field) => field.pond);
const world = fields.map((field) => scatterField(field).filter((o): o is FieldItem & { kind: NodeKind } => isNode(o) && insideHex(o)));

/** Wejścia i jaskinie ze smołą. */
const doors = fields.flatMap((field) => field.entrances);
const mazes = sites.map((_, site) => { const maze = createInterior(7, site); return { maze, tar: furnish(maze).filter((o): o is FieldItem & { kind: "tar" } => o.kind === "tar") }; });

interface Tally { metres: number; wood: number; hungryNights: number }

/** Prosty gracz, który zna mapę. Korzysta tylko z akcji dostępnych dla człowieka. */
function play(state: GameState, wantsCamp: boolean, tally: Tally): TurnResult {
  const has = (id: ItemId) => countItem(state, id);
  const here = state.position!;
  const distance = (o: Position) => Math.hypot(o.x - here.x, o.z - here.z);
  const taken = state.gathered[state.zone] ?? [];
  const find = (...kinds: NodeKind[]) => world[state.zone]!.filter((o) => kinds.includes(o.kind) && !taken.includes(o.id)).sort((a, b) => distance(a) - distance(b))[0];
  /** Marsz też zajmuje czas. */
  const goTo = ({ x, z }: Position): TurnResult => {
    tally.metres += distance({ x, z });
    const result = walk(state, (distance({ x, z }) / WALK_SPEED) * CLOCK.perWalkedSecond);
    return { ...result, state: { ...result.state, position: { x, z } } };
  };
  const take = (o: FieldItem & { kind: NodeKind }) => {
    const arrived = goTo(o), result = gather(arrived.state, { id: o.id, kind: o.kind });
    if (rejection(result) === "night") return arrived;
    tally.wood += countItem(result.state, "wood") - has("wood");
    return result;
  };
  const travel = (to: number) => {
    // Środkowy heks sąsiaduje ze wszystkimi, więc każda droga ma najwyżej dwa przejścia.
    const next = isAdjacent(state.zone, to) ? to : 1;
    tally.metres += 300;
    const result = move(walk(state, (300 / WALK_SPEED) * CLOCK.perWalkedSecond).state, next);
    if (rejection(result) === "night") return endDay(state);
    return { ...result, state: { ...result.state, position: { x: -290, z: 0 } } };
  };
  const inJungle = zones[state.zone]!.biome === "jungle";
  if (state.hunger < 45) {
    const food = (["berries", "fish", "coconut", "cookedFish"] as const).find((id) => has(id) > 0);
    if (food) return consume(state, food);
  }
  if (isNight(state)) {
    if (state.hunger <= NIGHT.hungerLoss) tally.hungryNights++;
    return endDay(state);
  }
  if (state.site !== null) {
    const { maze, tar } = mazes[state.site]!, start = maze.start;
    const lump = tar.filter((o) => !(state.gathered[100 + state.site!] ?? []).includes(o.id)).sort((a, b) => maze.wayOut(a) - maze.wayOut(b))[0];
    // Drogę między dwoma miejscami liczymy z zapasem: przez wejście.
    const wander = (to: Position) => {
      const metres = maze.wayOut(here) + maze.wayOut(to);
      tally.metres += metres;
      const result = walk(state, (metres / WALK_SPEED) * CLOCK.perWalkedSecond);
      return { ...result, state: { ...result.state, position: { x: to.x, z: to.z } } };
    };
    if (lump && hasLight(state) && has("tar") + state.raft.tar < RAFT.materials.tar) {
      const arrived = wander(lump), result = gather(arrived.state, { id: lump.id, kind: "tar" });
      return rejection(result) ? arrived : result;
    }
    const arrived = wander(start), result = leaveSite(arrived.state), door = doorstep({ ...doors.find((o) => o.site === state.site)!, radius: 6 } as FieldItem);
    return rejection(result) ? arrived : { ...result, state: { ...result.state, position: door } };
  }
  const shelter = state.buildings.find((b) => b.id === "shelter" && b.zone === state.zone);
  if (shelter && state.minute + (distance(shelter) / WALK_SPEED) * CLOCK.perWalkedSecond > CLOCK.dusk - 50) return hasNearby(state, "shelter") ? endDay(state) : goTo(shelter);
  // Do jeziorka trzeba dojść, więc bot pije tylko wtedy, gdy naprawdę musi.
  if (inJungle && state.thirst < 50) {
    const pond = ponds[state.zone]!;
    if (distance(pond) < 25) return drink(state);
    return goTo(pond);
  }
  if (state.thirst < 50 && has("water")) return consume(state, "water");

  const built = (id: "shelter" | "campfire") => !wantsCamp || state.buildings.some((b) => b.id === id);
  const goals: RecipeId[] = (["axe", "knife", "fishingRod"] as const).filter((id) => !has(id));
  const tarLeft = RAFT.materials.tar - state.raft.tar - has("tar");
  if (tarLeft > 0 && has("torch") < 3 && goals.length === 0) goals.push("torch");
  if (!built("shelter")) goals.push("shelter");
  if (!built("campfire")) goals.push("campfire");
  if (inJungle) for (const goal of goals) {
    const result = craft(state, goal);
    if (!rejection(result)) return result;
  }
  const { raft } = state, need: Record<"wood" | "rope" | "stone" | "leaf" | "tar", number> = { wood: RAFT.materials.wood - raft.wood, rope: RAFT.materials.rope - raft.rope, stone: 0, leaf: 0, tar: 0 };
  for (const goal of goals) for (const [id, quantity] of Object.entries(recipes[goal].requirements)) need[id as keyof typeof need] += quantity;
  if (has("rope") < need.rope && has("leaf") >= need.leaf + 5) return craft(state, "rope");
  if (goals.length === 0 && has("wood") >= need.wood && has("rope") >= need.rope) {
    if (tarLeft > 0) {
      const door = doors.filter((o) => mazes[o.site]!.tar.some((t) => !(state.gathered[100 + o.site] ?? []).includes(t.id)))
        .sort((a, b) => Number(sites[b.site]!.zone === state.zone) - Number(sites[a.site]!.zone === state.zone))[0]!;
      if (sites[door.site]!.zone !== state.zone) return travel(sites[door.site]!.zone);
      const arrived = goTo(doorstep({ ...door, radius: 6 } as FieldItem)), result = enterSite(arrived.state, door.site);
      return rejection(result) ? arrived : { ...result, state: { ...result.state, position: mazes[door.site]!.maze.start } };
    }
    const missing = RAFT.food - raft.food;
    // Zapas z kokosów z kilku plaż, z dokładką dla siebie.
    if (has("coconut") * 25 < missing) {
      const coconut = find("coconut");
      if (coconut) return take(coconut);
      if (state.hunger < 45 && inJungle) { const bush = find("berryBush"); if (bush) return take(bush); }
      const left = (zone: number) => world[zone]!.filter((o) => o.kind === "coconut" && !(state.gathered[zone] ?? []).includes(o.id)).length;
      const beaches = zones.map((_, id) => id).filter((id) => id !== state.zone && left(id) > 0).sort((a, b) => Number(isAdjacent(state.zone, b)) - Number(isAdjacent(state.zone, a)) || left(b) - left(a));
      if (beaches[0] !== undefined) return travel(beaches[0]);
      return endDay(state);
    }
    const site = raft.place?.zone ?? 0;
    if (state.zone !== site) return travel(site);
    if (raft.place && !isNear(state, raft.place)) return goTo(raft.place);
    if (need.wood > 0) return supplyRaft(state, "wood");
    if (need.rope > 0) return supplyRaft(state, "rope");
    if (raft.tar < RAFT.materials.tar) return supplyRaft(state, "tar");
    if (missing > 0) return packFood(state, "coconut");
    return launchRaft(state);
  }
  const wanted: NodeKind[] = [];
  // Kokosy się nie psują, a jagody bot zrywa dopiero, gdy jest głodny.
  wanted.push("coconut");
  if (state.hunger < 60 && has("berries") === 0) wanted.push("berryBush");
  if (has("stone") < need.stone) wanted.push("stone");
  if (has("rope") < need.rope || has("leaf") < need.leaf) wanted.push("leafPlant");
  if (has("rope") < need.rope && has("leaf") >= need.leaf) wanted.push("vine");
  if (has("wood") < need.wood) wanted.push("driftwood");
  const free = find(...wanted);
  if (free) return take(free);
  if (!inJungle) return travel(1);
  return take(find("tree")!);
}

const START_AT = createField(fieldOptions(7, 0)).start;
function playToEnd(seed: number, wantsCamp = false, tally: Tally = { metres: 0, wood: 0, hungryNights: 0 }): GameState {
  let state: GameState = freeze({ ...newGame(seed), position: START_AT });
  for (let turn = 0; turn < 2000 && state.status === "playing"; turn++) {
    const result = play(state, wantsCamp, tally);
    expect(rejection(result)).toBeUndefined();
    state = freeze(result.state);
  }
  return state;
}

describe("ile jedzenia daje wyspa", () => {
  /** Sytość na dzień z jednego heksu, gdy gracz zbiera wszystko, co odrasta, i gotuje ryby. */
  const perDay = (zone: number) => world[zone]!.reduce((sum, { kind }) => {
    const { gives, min, max, regrowDays } = gatherNodes[kind];
    if (!regrowDays) return sum;
    const id = gives[0]! === "fish" ? "cookedFish" : gives[0]!;
    return sum + ((min + max) / 2) * items[id].restores!.hunger! / regrowDays;
  }, 0);
  const daily = (PER_HOUR.light.hunger * (CLOCK.dusk - CLOCK.dawn)) / 60 + NIGHT.hungerLoss;
  it("jeden heks nie wyżywi gracza, trzeba wędrować", () => {
    for (let zone = 0; zone < zones.length; zone++) {
      if (process.env.BALANCE) console.log(`${zones[zone]!.name}: ${Math.round(perDay(zone))} sytości na dzień, potrzeba ${daily}`);
      expect(perDay(zone)).toBeLessThan(daily);
    }
  });
  it("cała wyspa daje dość, żeby przeżyć i odłożyć zapas", () => {
    expect(zones.reduce((sum, _, zone) => sum + perDay(zone), 0)).toBeGreaterThan(daily * 2);
  });
});

describe("cała rozgrywka", () => {
  it.each([["prosto do tratwy", false], ["z obozem", true]])("automatyczny gracz wygrywa zwykłymi akcjami: %s", (name, wantsCamp) => {
    const tallies: Tally[] = [];
    const games = seeds(100).map((seed) => {
      const tally = { metres: 0, wood: 0, hungryNights: 0 };
      tallies.push(tally);
      return playToEnd(seed, wantsCamp, tally);
    });
    expect(games.every((g) => g.status !== "playing")).toBe(true);
    const won = games.filter((g) => g.status === "won");
    if (wantsCamp) expect(won.every((g) => g.buildings.length === 2)).toBe(true);
    if (process.env.BALANCE) {
      const days = won.map((g) => g.day).sort((a, b) => a - b);
      const mean = (pick: (t: Tally) => number) => Math.round(tallies.reduce((sum, t) => sum + pick(t), 0) / tallies.length);
      console.log(`${name}: wygrane ${won.length}/100, dni: ${days[0]} - mediana ${days[days.length >> 1]} - ${days.at(-1)}, sam marsz ${mean((t) => t.metres / WALK_SPEED / 60)} min, zebrane drewno ${mean((t) => t.wood)}, głodne noce ${tallies.reduce((sum, t) => sum + t.hungryNights, 0) / 100}`);
    }
    expect(won.length).toBeGreaterThan(75);
  });
  it("ten sam seed i te same ruchy dają ten sam wynik", () => {
    expect(playToEnd(11, true)).toEqual(playToEnd(11, true));
  });
  it("bierny gracz ginie", () => {
    let state = newGame(3);
    for (let day = 0; day < 60 && state.status === "playing"; day++) state = endDay(state).state;
    expect(state.status).toBe("lost");
  });
});

it("przypadkowe klikanie nigdy nie psuje stanu", () => {
  for (const seed of seeds(150)) {
    const random = createRng(seed * 7919);
    const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
    let state: GameState = freeze({ ...newGame(seed), position: { x: 0, z: 0 } });
    for (let turn = 0; turn < 300 && state.status === "playing"; turn++) {
      const result = pick([
        () => move(state, Math.floor(random() * 7)),
        () => move(state, state.zone + pick([1, -1])),
        () => gather(state, { id: Math.floor(random() * 40), kind: pick(Object.keys(gatherNodes) as NodeKind[]) }),
        () => stepOn(state, { id: Math.floor(random() * 40), kind: pick(Object.keys(hazards) as HazardKind[]) }),
        () => enterSite(state, Math.floor(random() * 11)),
        () => leaveSite(state),
        () => drink(state),
        () => rest(state),
        () => walk(state, random() * 40),
        () => consume(state, pick(Object.keys(items) as ItemId[])),
        () => craft(state, pick(Object.keys(recipes) as RecipeId[])),
        () => supplyRaft(state, pick(["wood", "rope"])),
        () => launchRaft(state),
        () => packFood(state, pick(Object.keys(items) as ItemId[])),
        () => drop(state, pick(Object.keys(items) as ItemId[])),
        () => ({ state: { ...state, position: { x: random() * 40, z: 0 } }, events: [] }),
        () => endDay(state),
      ])();
      if (rejection(result)) expect(result.state).toBe(state);
      state = freeze(result.state);
      expect(state.inventory.length).toBeLessThanOrEqual(INVENTORY_SLOTS);
      if (state.status === "playing") {
        // Walidacja zapisu sprawdza przy okazji zakresy wszystkich liczb.
        let saved = "";
        const store = { getItem: () => saved, setItem: (_: string, v: string) => { saved = v; }, removeItem: () => {} };
        saveGame(store, state);
        expect(loadGame(store)).toEqual(state);
      }
    }
  }
});
