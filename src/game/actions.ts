import { DRINK_THIRST, MINUTES, RAFT, REST, SNAKE_BITE } from "./data/balance";
import { items, type ItemId } from "./data/items";
import { gatherNodes, type NodeKind } from "./data/nodes";
import { recipes, type RecipeId } from "./data/recipes";
import { weathers } from "./data/weather";
import { biomes, isAdjacent, zoneAt } from "./data/zones";
import type { GameState } from "./state";
import { addItem, chance, changeStat, countItem, damage, randomInt, removeItem, takeTurn, type TurnResult } from "./turn";

/** Czas mijający podczas chodzenia po heksie. */
export function walk(state: GameState, minutes: number): TurnResult {
  return takeTurn(state, { minutes }, () => {});
}

/** Przejście na sąsiedni heks. */
export function move(state: GameState, to: number): TurnResult {
  return takeTurn(state, { minutes: MINUTES.move }, (turn) => {
    const from = state.zone;
    if (!isAdjacent(from, to)) return "notAdjacent";
    turn.state.zone = to;
    turn.state.discovered[to] = true;
    turn.state.stats.distanceTraveled++;
    turn.events.push({ type: "moved", from, to, firstVisit: !state.discovered[to] });
    damage(turn, weathers[state.weather].moveDamage, "storm");
  });
}

/** Zabiera jedną rzecz z mapy. Przy nieudanej próbie albo pełnym ekwipunku rzecz zostaje na miejscu. */
export function gather(state: GameState, node: { id: number; kind: NodeKind }): TurnResult {
  const { minutes, effort, gives, min, max, chance: percent } = gatherNodes[node.kind];
  return takeTurn(state, { minutes, effort }, (turn) => {
    const taken = state.gathered[state.zone] ?? [];
    if (taken.includes(node.id)) return "alreadyGathered";
    const tools = (Object.keys(items) as ItemId[]).filter((id) => countItem(state, id) > 0).map((id) => items[id].gatherBonus);
    if (percent !== undefined) {
      const extra = tools.reduce((sum, tool) => sum + (tool?.chance?.[gives[0]!] ?? 0), 0);
      if (!chance(turn, percent + extra)) return void turn.events.push({ type: "nothingFound" });
    }
    const itemId = gives[randomInt(turn, 0, gives.length - 1)]!;
    const bonus = tools.reduce((sum, tool) => sum + (tool?.quantity?.[node.kind] ?? 0), 0);
    const quantity = randomInt(turn, min, max) + bonus;
    if (!addItem(turn, itemId, quantity)) return "inventoryFull";
    turn.state.gathered[state.zone] = [...taken, node.id];
    turn.events.push({ type: "itemFound", itemId, quantity });
  });
}

/** Picie prosto ze zbiornika. */
export function drink(state: GameState): TurnResult {
  return takeTurn(state, { minutes: MINUTES.drink }, (turn) => {
    if (!biomes[zoneAt(state.zone).biome].freshWater) return "noFreshWater";
    turn.events.push({ type: "drank", thirst: changeStat(turn, "thirst", DRINK_THIRST) });
  });
}

/** Gracz nadepnął na węża. Wąż po ukąszeniu ucieka, więc każdy kąsa tylko raz. */
export function snakeBite(state: GameState, id: number): TurnResult {
  return takeTurn(state, { minutes: 0 }, (turn) => {
    const taken = state.gathered[state.zone] ?? [];
    if (taken.includes(id)) return "alreadyGathered";
    turn.state.gathered[state.zone] = [...taken, id];
    damage(turn, randomInt(turn, SNAKE_BITE.min, SNAKE_BITE.max), "snake");
  });
}

export function rest(state: GameState): TurnResult {
  return takeTurn(state, { minutes: MINUTES.rest }, (turn) => {
    const inShelter = state.buildings.shelter !== null;
    const health = changeStat(turn, "health", inShelter ? REST.healthInShelter : REST.health);
    turn.events.push({ type: "rested", health, inShelter });
  });
}

/** Zjada lub wypija jedną sztukę. */
export function consume(state: GameState, itemId: ItemId): TurnResult {
  return takeTurn(state, { minutes: 0 }, (turn) => {
    const { restores } = items[itemId];
    if (!restores) return "notFood";
    if (!removeItem(turn, itemId, 1)) return "missingItem";
    changeStat(turn, "hunger", restores.hunger ?? 0);
    changeStat(turn, "thirst", restores.thirst ?? 0);
    changeStat(turn, "health", restores.health ?? 0);
    turn.state.stats.foodEaten++;
    turn.events.push({ type: "consumed", itemId });
  });
}

export function craft(state: GameState, recipeId: RecipeId): TurnResult {
  return takeTurn(state, { minutes: recipes[recipeId].minutes }, (turn) => {
    const { requirements, needsCampfire, result } = recipes[recipeId];
    if (result.kind === "building" && state.buildings[result.id] !== null) return "alreadyBuilt";
    if (needsCampfire && state.buildings.campfire === null) return "needsCampfire";
    for (const [id, quantity] of Object.entries(requirements) as [ItemId, number][]) {
      if (!removeItem(turn, id, quantity)) return "missingMaterials";
    }
    if (result.kind === "building") {
      turn.state.buildings[result.id] = state.zone;
      turn.events.push({ type: "buildingBuilt", buildingId: result.id, zone: state.zone });
    } else {
      if (!addItem(turn, result.id, 1)) return "inventoryFull";
      turn.events.push({ type: "itemCrafted", itemId: result.id });
    }
    turn.state.stats.itemsCrafted++;
  });
}

/** Odkłada na tratwę tyle materiału, ile jest w ekwipunku i ile jeszcze brakuje. */
export function supplyRaft(state: GameState, itemId: "wood" | "rope"): TurnResult {
  return takeTurn(state, { minutes: MINUTES.supplyRaft }, (turn) => {
    const missing = RAFT.materials[itemId] - state.raft[itemId];
    if (missing <= 0) return "raftHasEnough";
    const quantity = Math.min(missing, countItem(state, itemId));
    if (quantity === 0) return "missingItem";
    removeItem(turn, itemId, quantity);
    turn.state.raft[itemId] += quantity;
    turn.events.push({ type: "raftSupplied", itemId, quantity });
  });
}

export function isRaftReady(state: GameState): boolean {
  return (
    state.raft.wood >= RAFT.materials.wood &&
    state.raft.rope >= RAFT.materials.rope &&
    RAFT.tools.every((id) => countItem(state, id) > 0)
  );
}

export function launchRaft(state: GameState): TurnResult {
  return takeTurn(state, { minutes: 0 }, (turn) => {
    if (!isRaftReady(state)) return "raftIncomplete";
    turn.state.status = "won";
    turn.events.push({ type: "gameWon" });
  });
}
