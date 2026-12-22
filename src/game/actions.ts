import { DRINK_THIRST, ENERGY_COST, RAFT, REST, SEARCH_QUANTITY } from "./data/balance";
import { items, type ItemId } from "./data/items";
import { gatherNodes, type NodeKind } from "./data/nodes";
import { recipes, type RecipeId } from "./data/recipes";
import { weathers } from "./data/weather";
import { biomeAt, isAdjacent, type SearchKind } from "./data/zones";
import { triggerRandomEvents } from "./events";
import type { GameState } from "./state";
import { addItem, chance, changeStat, countItem, damage, findItem, randomInt, removeItem, takeTurn, type TurnResult } from "./turn";

export function move(state: GameState, to: number): TurnResult {
  return takeTurn(state, ENERGY_COST.move, (turn) => {
    const from = state.zone;
    if (!isAdjacent(from, to)) return "notAdjacent";
    turn.state.zone = to;
    turn.state.discovered[to] = true;
    turn.state.stats.distanceTraveled++;
    turn.events.push({ type: "moved", from, to, firstVisit: !state.discovered[to] });
    damage(turn, weathers[state.weather].moveDamage, "storm");
    triggerRandomEvents(turn);
  });
}

export function search(state: GameState, kind: SearchKind): TurnResult {
  return takeTurn(state, ENERGY_COST.search, (turn) => {
    const pool = Object.entries(biomeAt(state.zone).resources[kind]) as [ItemId, number][];
    const bonuses = (Object.keys(items) as ItemId[]).filter((id) => countItem(state, id) > 0).map((id) => items[id].searchBonus);
    for (const [id, percent] of pool) {
      const extraChance = bonuses.reduce((sum, bonus) => sum + (bonus?.chance?.[id] ?? 0), 0);
      if (!chance(turn, percent + extraChance)) continue;
      const extraQuantity = bonuses.reduce((sum, bonus) => sum + (bonus?.quantity?.[id] ?? 0), 0);
      findItem(turn, id, randomInt(turn, SEARCH_QUANTITY.min, SEARCH_QUANTITY.max) + extraQuantity);
    }
    if (turn.events.length === 0) turn.events.push({ type: "nothingFound" });
    // Jak w starej wersji: gdzie nie ma czego szukać, tam nie ma też wydarzeń.
    if (pool.length > 0) triggerRandomEvents(turn);
  });
}

/** Zabiera jedną rzecz z mapy. Przy pełnym ekwipunku rzecz zostaje na miejscu. */
export function gather(state: GameState, node: { id: number; kind: NodeKind }): TurnResult {
  const { energy, gives, min, max } = gatherNodes[node.kind];
  return takeTurn(state, energy, (turn) => {
    const taken = state.gathered[state.zone] ?? [];
    if (taken.includes(node.id)) return "alreadyGathered";
    const itemId = gives[randomInt(turn, 0, gives.length - 1)]!;
    const bonus = (Object.keys(items) as ItemId[]).reduce((sum, id) => sum + (countItem(state, id) > 0 ? (items[id].searchBonus?.quantity?.[itemId] ?? 0) : 0), 0);
    // Premia za narzędzie dotyczy pracy, a nie podnoszenia z ziemi.
    const quantity = randomInt(turn, min, max) + (energy > 0 ? bonus : 0);
    if (!addItem(turn, itemId, quantity)) return "inventoryFull";
    turn.state.gathered[state.zone] = [...taken, node.id];
    turn.events.push({ type: "itemFound", itemId, quantity });
  });
}

export function drink(state: GameState): TurnResult {
  return takeTurn(state, ENERGY_COST.drink, (turn) => {
    if (!biomeAt(state.zone).freshWater) return "noFreshWater";
    turn.events.push({ type: "drank", thirst: changeStat(turn, "thirst", DRINK_THIRST) });
  });
}

export function rest(state: GameState): TurnResult {
  return takeTurn(state, ENERGY_COST.rest, (turn) => {
    const inShelter = state.buildings.shelter !== null;
    const health = changeStat(turn, "health", inShelter ? REST.healthInShelter : REST.health);
    changeStat(turn, "hunger", -REST.hungerCost);
    changeStat(turn, "thirst", -REST.thirstCost);
    turn.events.push({ type: "rested", health, inShelter });
  });
}

/** Zjada lub wypija jedną sztukę. */
export function consume(state: GameState, itemId: ItemId): TurnResult {
  return takeTurn(state, 0, (turn) => {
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
  return takeTurn(state, 0, (turn) => {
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
  return takeTurn(state, 0, (turn) => {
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
  return takeTurn(state, 0, (turn) => {
    if (!isRaftReady(state)) return "raftIncomplete";
    turn.state.status = "won";
    turn.events.push({ type: "gameWon" });
  });
}
