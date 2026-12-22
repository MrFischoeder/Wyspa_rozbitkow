import { DRINK_THIRST, MINUTES, RAFT, REST, SNAKE_BITE } from "./data/balance";
import { items, type ItemId } from "./data/items";
import { gatherNodes, type NodeKind } from "./data/nodes";
import { recipes, type RecipeId } from "./data/recipes";
import { weathers } from "./data/weather";
import { biomes, isAdjacent, zoneAt } from "./data/zones";
import type { GameState, Place } from "./state";
import { addItem, chance, changeStat, countItem, damage, hasNearby, isNear, randomInt, removeItem, takeTurn, type TurnResult } from "./turn";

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
  const { minutes, effort, gives, min, max, chance: percent, regrowDays } = gatherNodes[node.kind];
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
    if (regrowDays !== undefined) turn.state.regrowing.push({ zone: state.zone, id: node.id, day: state.day + regrowDays });
    turn.events.push({ type: "itemFound", itemId, quantity, ...(regrowDays !== undefined && { regrowDays }) });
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
    const inShelter = hasNearby(state, "shelter");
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

/** Wyrzuca cały stos albo jedno narzędzie, żeby zwolnić miejsce w ekwipunku. */
export function drop(state: GameState, itemId: ItemId): TurnResult {
  return takeTurn(state, { minutes: 0 }, (turn) => {
    const quantity = items[itemId].stackable ? countItem(state, itemId) : 1;
    if (quantity === 0 || !removeItem(turn, itemId, quantity)) return "missingItem";
    turn.events.push({ type: "itemDropped", itemId, quantity });
  });
}

/** Miejsce na budowlę: podane przez świat, a bez niego tam, gdzie stoi gracz. */
type Spot = Omit<Place, "zone">;
const placeFor = (state: GameState, spot?: Spot): Place => ({ zone: state.zone, x: 0, z: 0, turn: 0, ...state.position, ...spot });

export function craft(state: GameState, recipeId: RecipeId, spot?: Spot): TurnResult {
  return takeTurn(state, { minutes: recipes[recipeId].minutes }, (turn) => {
    const { requirements, needsCampfire, result } = recipes[recipeId];
    if (result.kind === "building" && hasNearby(state, result.id)) return "alreadyBuilt";
    if (needsCampfire && !hasNearby(state, "campfire")) return "needsCampfire";
    for (const [id, quantity] of Object.entries(requirements) as [ItemId, number][]) {
      if (!removeItem(turn, id, quantity)) return "missingMaterials";
    }
    if (result.kind === "building") {
      turn.state.buildings.push({ id: result.id, ...placeFor(state, spot) });
      turn.events.push({ type: "buildingBuilt", buildingId: result.id, zone: state.zone });
    } else {
      if (!addItem(turn, result.id, 1)) return "inventoryFull";
      turn.events.push({ type: "itemCrafted", itemId: result.id });
    }
    turn.state.stats.itemsCrafted++;
  });
}

/** Odkłada na tratwę tyle materiału, ile jest w ekwipunku i ile jeszcze brakuje. Pierwsza rzecz wyznacza miejsce budowy na plaży. */
export function supplyRaft(state: GameState, itemId: "wood" | "rope", spot?: Spot): TurnResult {
  return takeTurn(state, { minutes: MINUTES.supplyRaft }, (turn) => {
    if (state.raft.place === null) {
      if (zoneAt(state.zone).biome !== "beach") return "notOnBeach";
      turn.state.raft.place = placeFor(state, spot);
    } else if (!isNear(state, state.raft.place)) return "farFromRaft";
    const missing = RAFT.materials[itemId] - state.raft[itemId];
    if (missing <= 0) return "raftHasEnough";
    const quantity = Math.min(missing, countItem(state, itemId));
    if (quantity === 0) return "missingItem";
    removeItem(turn, itemId, quantity);
    turn.state.raft[itemId] += quantity;
    turn.events.push({ type: "raftSupplied", itemId, quantity });
  });
}

/** Pakuje na tratwę jedną sztukę trwałego jedzenia. Tratwa musi już stać. */
export function packFood(state: GameState, itemId: ItemId): TurnResult {
  return takeTurn(state, { minutes: MINUTES.packFood }, (turn) => {
    const { restores, spoils } = items[itemId];
    if (!restores?.hunger) return "notFood";
    if (spoils) return "foodWouldSpoil";
    if (!isNear(state, state.raft.place)) return "farFromRaft";
    if (state.raft.food >= RAFT.food) return "raftHasEnough";
    if (!removeItem(turn, itemId, 1)) return "missingItem";
    turn.state.raft.food = Math.min(RAFT.food, state.raft.food + restores.hunger);
    turn.events.push({ type: "raftSupplied", itemId, quantity: 1 });
  });
}

export function isRaftReady(state: GameState): boolean {
  return (
    state.raft.wood >= RAFT.materials.wood &&
    state.raft.rope >= RAFT.materials.rope &&
    state.raft.food >= RAFT.food &&
    RAFT.tools.every((id) => countItem(state, id) > 0)
  );
}

export function launchRaft(state: GameState): TurnResult {
  return takeTurn(state, { minutes: 0 }, (turn) => {
    if (!isRaftReady(state)) return "raftIncomplete";
    if (!isNear(state, state.raft.place)) return "farFromRaft";
    turn.state.status = "won";
    turn.events.push({ type: "gameWon" });
  });
}
