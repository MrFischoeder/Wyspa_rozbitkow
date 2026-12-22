import { describe, expect, it } from "vitest";
import { consume, craft, drink, isRaftReady, launchRaft, move, gather, rest, snakeBite, supplyRaft, walk } from "../src/game/actions";
import { CLOCK, INVENTORY_SLOTS, RAFT } from "../src/game/data/balance";
import { items, type ItemId } from "../src/game/data/items";
import { recipes, type RecipeId } from "../src/game/data/recipes";
import { gatherNodes, type NodeKind } from "../src/game/data/nodes";
import { isAdjacent, zones } from "../src/game/data/zones";
import { endDay } from "../src/game/night";
import { loadGame, saveGame } from "../src/game/save";
import { newGame, type GameState } from "../src/game/state";
import { countItem, isNight, type TurnResult } from "../src/game/turn";
import { createRng } from "../src/game/rng";
import { createField, fieldOptions, insideHex } from "../src/world/field";
import { scatterField, type FieldItem } from "../src/world/fieldItems";
import { isNode, WALK_SPEED } from "../src/world/walker";
import { freeze, rejection, seeds } from "./helpers";

/** Wszystko, co leży na heksach jednej przykładowej wyspy. */
const world = zones.map((_, zone) => scatterField(createField(fieldOptions(7, zone))).filter((o): o is FieldItem & { kind: NodeKind } => isNode(o) && insideHex(o)));

function stepTowards(state: GameState, biome: "beach" | "jungle"): TurnResult {
  // Z każdego heksu widać i plażę, i dżunglę o jeden krok, bo dżungla jest w środku.
  return move(state, zones.findIndex((zone, id) => isAdjacent(state.zone, id) && zone.biome === biome));
}

/** Prosty gracz, który zna mapę. Korzysta tylko z akcji dostępnych dla człowieka. */
function play(state: GameState, path: { x: number; z: number; metres: number }): TurnResult {
  const has = (id: ItemId) => countItem(state, id);
  const distance = (o: { x: number; z: number }) => Math.hypot(o.x - path.x, o.z - path.z);
  const taken = state.gathered[state.zone] ?? [];
  const find = (...kinds: NodeKind[]) => world[state.zone]!.filter((o) => kinds.includes(o.kind) && !taken.includes(o.id)).sort((a, b) => distance(a) - distance(b))[0];
  const take = (o: { id: number; kind: NodeKind; x: number; z: number }) => {
    const metres = distance(o);
    path.metres += metres;
    Object.assign(path, { x: o.x, z: o.z });
    // Marsz też zajmuje czas. Gdy w drodze zapadnie noc, zostaje tylko sen.
    const arrived = walk(state, (metres / WALK_SPEED) * CLOCK.perWalkedSecond);
    const result = gather(arrived.state, { id: o.id, kind: o.kind });
    return rejection(result) === "night" ? arrived : result;
  };
  const inJungle = zones[state.zone]!.biome === "jungle";
  if (isRaftReady(state)) return launchRaft(state);
  if (state.hunger < 60) {
    const food = (["fish", "coconut", "berries"] as const).find((id) => has(id) > 0);
    if (food) return consume(state, food);
  }
  if (isNight(state)) return endDay(state);
  if (inJungle && state.thirst < 70) return drink(state);
  if (state.thirst < 50 && has("water")) return consume(state, "water");
  for (const tool of RAFT.tools) {
    if (has(tool)) continue;
    const result = craft(state, tool as RecipeId);
    if (!rejection(result)) return result;
  }
  if (has("leaf") >= 5) return craft(state, "rope");
  const ready = RAFT.tools.every((id) => has(id) > 0);
  if (ready) for (const id of ["wood", "rope"] as const) if (has(id) && state.raft[id] < RAFT.materials[id]) return supplyRaft(state, id);
  const wanted: NodeKind[] = [];
  if (has("berries") + has("coconut") < 4) wanted.push("berryBush", "coconut");
  if (has("stone") < 4 && !ready) wanted.push("stone");
  if (state.raft.rope + has("rope") < RAFT.materials.rope + 1) wanted.push("leafPlant");
  wanted.push("driftwood");
  const free = find(...wanted);
  if (free) return take(free);
  if (!inJungle) {
    path.metres += 300;
    Object.assign(path, { x: -290, z: 0 });
    return stepTowards(state, "jungle");
  }
  if (state.raft.wood + has("wood") >= RAFT.materials.wood + 6) return take(find("vine", "tree")!);
  return take(find("tree")!);
}

const walked: number[] = [];
function playToEnd(seed: number): GameState {
  const path = { x: -180, z: 0, metres: 0 };
  let state = freeze(newGame(seed));
  for (let turn = 0; turn < 2000 && state.status === "playing"; turn++) {
    const result = play(state, path);
    expect(rejection(result)).toBeUndefined();
    state = freeze(result.state);
  }
  walked.push(path.metres);
  return state;
}

describe("cała rozgrywka", () => {
  it("automatyczny gracz wygrywa zwykłymi akcjami", () => {
    const games = seeds(200).map(playToEnd);
    expect(games.every((g) => g.status !== "playing")).toBe(true);
    const won = games.filter((g) => g.status === "won");
    if (process.env.BALANCE) {
      const days = won.map((g) => g.day).sort((a, b) => a - b);
      console.log(`wygrane ${won.length}/200, dni: ${days[0]} - mediana ${days[days.length >> 1]} - ${days.at(-1)}, sam marsz około ${Math.round(walked.reduce((a, b) => a + b) / walked.length / WALK_SPEED / 60)} min`);
    }
    expect(won.length).toBeGreaterThan(150);
  });
  it("ten sam seed i te same ruchy dają ten sam wynik", () => {
    expect(playToEnd(11)).toEqual(playToEnd(11));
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
    let state = freeze(newGame(seed));
    for (let turn = 0; turn < 300 && state.status === "playing"; turn++) {
      const result = pick([
        () => move(state, Math.floor(random() * 7)),
        () => move(state, state.zone + pick([1, -1])),
        () => gather(state, { id: Math.floor(random() * 40), kind: pick(Object.keys(gatherNodes) as NodeKind[]) }),
        () => snakeBite(state, Math.floor(random() * 40)),
        () => drink(state),
        () => rest(state),
        () => walk(state, random() * 40),
        () => consume(state, pick(Object.keys(items) as ItemId[])),
        () => craft(state, pick(Object.keys(recipes) as RecipeId[])),
        () => supplyRaft(state, pick(["wood", "rope"])),
        () => launchRaft(state),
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
