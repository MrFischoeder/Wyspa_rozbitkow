import { DARK, DIVE, DRINK_THIRST, MINUTES, PADDLE, REST } from "./data/balance";
import { hazards, type HazardKind } from "./data/hazards";
import { items, type ItemId } from "./data/items";
import { gatherNodes, type NodeKind } from "./data/nodes";
import { recipes, type RecipeId } from "./data/recipes";
import { sites } from "./data/sites";
import { weathers } from "./data/weather";
import { hasFreshWater, zones } from "./data/zones";
import { placeKey, type GameState, type Place } from "./state";
import { addItem, breathe, burnLight, canHold, chance, changeStat, countItem, damage, energyCost, hasLight, hasNearby, isSheltered, keepsBackpack, randomInt, removeItem, spend, takeTurn, type TurnResult } from "./turn";

/** Czas mijający podczas chodzenia. Bez światła łatwo się we wnętrzu potknąć. */
export function walk(state: GameState, minutes: number): TurnResult {
  return takeTurn(state, { minutes, effort: "walk" }, (turn) => {
    if (state.site !== null && !hasLight(turn.state) && chance(turn, DARK.chance * minutes)) damage(turn, randomInt(turn, DARK.minDamage, DARK.maxDamage), "dark");
  });
}

/** Czas mija także wtedy, gdy gracz stoi albo siedzi na zakotwiczonej łodzi. */
export function wait(state: GameState, minutes: number): TurnResult {
  return takeTurn(state, { minutes, effort: "idle" }, () => {});
}

/** Bierze do ręki broń albo światło, a null opróżnia rękę. Pochodnia sama zapala się w ciemności. */
export function hold(state: GameState, itemId: ItemId | null): TurnResult {
  return takeTurn(state, { minutes: 0 }, (turn) => {
    if (itemId && items[itemId].hold === undefined) return "cantHold";
    if (itemId && !canHold(state, itemId)) return "missingItem";
    turn.state.hand = itemId;
    turn.events.push({ type: "held", itemId });
    burnLight(turn, 0);
  });
}

/** Gracz wszedł na głęboką wodę albo z niej wyszedł. Woda gasi zapaloną pochodnię. */
export function enterWater(state: GameState, swimming: boolean): TurnResult {
  return takeTurn(state, { minutes: 0, underwater: true }, (turn) => {
    if (state.sailing !== null || state.site !== null || state.dive) return "notHere";
    turn.state.swimming = swimming;
    if (!swimming || state.light <= 0) return;
    turn.state.light = 0;
    turn.events.push({ type: "torchSoaked" });
  });
}

/** Czas mijający podczas pływania wpław. Kto opadnie z sił, ten zaczyna tonąć. */
export function paddle(state: GameState, minutes: number, moving: boolean): TurnResult {
  return takeTurn(state, { minutes, effort: moving ? "paddle" : "swim", underwater: true }, (turn) => {
    if (!state.swimming) return "notHere";
    if (weathers[turn.state.weather].moveDamage > 0) changeStat(turn, "energy", -energyCost(minutes, "paddle") * (PADDLE.storm - 1));
    if (turn.state.energy <= 0) damage(turn, PADDLE.drowning * minutes, "worn");
  });
}

/** Wejście do jaskini albo ruin na tym heksie. Światło bierze się do ręki samo. */
export function enterSite(state: GameState, site: number): TurnResult {
  return takeTurn(state, { minutes: MINUTES.site }, (turn) => {
    if (state.sailing !== null || state.site !== null || sites[site]?.zone !== state.zone) return "notHere";
    turn.state.site = site;
    turn.events.push({ type: "siteEntered", site });
    // Do ciemnego wnętrza gracz sam bierze światło. Potem może je zamienić na broń.
    if (!hasLight(state)) turn.state.hand = (["flashlight", "torch"] as const).find((id) => canHold(state, id)) ?? state.hand;
    burnLight(turn, 0);
    if (!hasLight(turn.state)) turn.events.push({ type: "lightOut" });
  });
}

export function leaveSite(state: GameState): TurnResult {
  return takeTurn(state, { minutes: MINUTES.site }, (turn) => {
    if (state.site === null) return "notHere";
    turn.state.site = null;
    turn.events.push({ type: "siteLeft", site: state.site });
  });
}

/** Gracz przeszedł na inny heks. Mapa jest ciągła, więc to tylko odnotowanie, gdzie jest. */
export function enterZone(state: GameState, to: number): TurnResult {
  return takeTurn(state, { minutes: 0, underwater: true }, (turn) => {
    const from = state.zone;
    if (state.site !== null) return "insideSite";
    if (state.sailing !== null) return "atSea";
    if (!zones[to] || to === from) return "notHere";
    turn.state.zone = to;
    turn.state.discovered[to] = true;
    turn.state.stats.distanceTraveled++;
    turn.events.push({ type: "moved", from, to, firstVisit: !state.discovered[to] });
  });
}

/** Rzecz na mapie: jej numer w heksie i sam heks, gdy to inny niż ten, na którym stoi gracz. */
interface Thing<Kind> { id: number; kind: Kind; zone?: number }
const keyOf = (state: GameState, { zone }: Thing<unknown>) => (state.site !== null || state.dive ? placeKey(state) : zone ?? placeKey(state));

/** Zabiera jedną rzecz z mapy. Przy nieudanej próbie albo pełnym ekwipunku rzecz zostaje na miejscu. */
export function gather(state: GameState, node: Thing<NodeKind>): TurnResult {
  const { minutes, effort, gives, min, max, chance: percent, regrowDays, needs } = gatherNodes[node.kind];
  return takeTurn(state, { minutes, effort, underwater: true }, (turn) => {
    // Świt w środku pracy mógł zmienić listę zebranych rzeczy, więc czytamy ją już po upływie czasu.
    const key = keyOf(state, node), taken = turn.state.gathered[key] ?? [];
    if (taken.includes(node.id)) return "alreadyGathered";
    if (state.sailing !== null && !state.dive) return "atSea";
    if (state.site !== null && !hasLight(state)) return "tooDark";
    if (needs && countItem(state, needs) === 0) return "needsAxe";
    breathe(turn, DIVE.gathering);
    const tools = (Object.keys(items) as ItemId[]).filter((id) => countItem(state, id) > 0).map((id) => items[id].gatherBonus);
    if (percent !== undefined) {
      const extra = tools.reduce((sum, tool) => sum + (tool?.chance?.[gives[0]!] ?? 0), 0);
      if (!chance(turn, percent + extra)) return void turn.events.push({ type: "nothingFound" });
    }
    const itemId = gives[randomInt(turn, 0, gives.length - 1)]!;
    const bonus = tools.reduce((sum, tool) => sum + (tool?.quantity?.[node.kind] ?? 0), 0);
    const quantity = randomInt(turn, min, max) + bonus;
    if (!addItem(turn, itemId, quantity)) return "inventoryFull";
    turn.state.gathered[key] = [...taken, node.id];
    if (regrowDays !== undefined) turn.state.regrowing.push({ zone: key, id: node.id, day: turn.state.day + regrowDays });
    turn.events.push({ type: "itemFound", itemId, quantity, ...(regrowDays !== undefined && { regrowDays }) });
  });
}

/** Picie prosto ze zbiornika. */
export function drink(state: GameState): TurnResult {
  return takeTurn(state, { minutes: MINUTES.drink }, (turn) => {
    if (state.sailing !== null || state.site !== null || !hasFreshWater(state.zone)) return "noFreshWater";
    turn.events.push({ type: "drank", thirst: changeStat(turn, "thirst", DRINK_THIRST) });
  });
}

/** Gracz nadepnął na węża albo pułapkę. Każda rani tylko raz. */
export function stepOn(state: GameState, hazard: Thing<HazardKind>): TurnResult {
  const { id, kind } = hazard;
  return takeTurn(state, { minutes: 0, underwater: true }, (turn) => {
    if (state.sailing !== null && !state.dive) return "atSea";
    const key = keyOf(state, hazard), taken = state.gathered[key] ?? [];
    if (taken.includes(id)) return "alreadyGathered";
    turn.state.gathered[key] = [...taken, id];
    damage(turn, randomInt(turn, hazards[kind].minDamage, hazards[kind].maxDamage), kind);
  });
}

export function rest(state: GameState): TurnResult {
  return takeTurn(state, { minutes: MINUTES.rest, effort: "rest" }, (turn) => {
    const inShelter = isSheltered(state);
    const health = changeStat(turn, "health", inShelter ? REST.healthInShelter : REST.health);
    const energy = changeStat(turn, "energy", inShelter ? REST.energyInShelter : REST.energy);
    turn.events.push({ type: "rested", health, energy, inShelter });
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
    changeStat(turn, "energy", restores.energy ?? 0);
    turn.state.stats.foodEaten++;
    turn.events.push({ type: "consumed", itemId });
  });
}

/** Wyrzuca cały stos albo jedno narzędzie, żeby zwolnić miejsce w ekwipunku. */
export function drop(state: GameState, itemId: ItemId): TurnResult {
  return takeTurn(state, { minutes: 0, underwater: true }, (turn) => {
    const quantity = items[itemId].stack > 1 ? countItem(state, itemId) : 1;
    if (countItem(state, itemId) > 0 && !keepsBackpack(state, itemId)) return "backpackInUse";
    if (quantity === 0 || !removeItem(turn, itemId, quantity)) return "missingItem";
    turn.events.push({ type: "itemDropped", itemId, quantity });
  });
}

/** Miejsce na budowlę: podane przez świat, a bez niego tam, gdzie stoi gracz. */
export type Spot = Omit<Place, "zone">;
export const placeFor = (state: GameState, spot?: Spot): Place => ({ zone: state.zone, turn: 0, x: state.position?.x ?? 0, z: state.position?.z ?? 0, ...spot });

export function craft(state: GameState, recipeId: RecipeId, spot?: Spot): TurnResult {
  return takeTurn(state, { minutes: recipes[recipeId].minutes }, (turn) => {
    const { requirements, needsCampfire, result } = recipes[recipeId];
    if (result.kind !== "item" && state.sailing !== null) return "atSea";
    if (result.kind !== "item" && state.site !== null) return "insideSite";
    if (result.kind === "building" && hasNearby(state, result.id)) return "alreadyBuilt";
    if (needsCampfire && !hasNearby(state, "campfire")) return "needsCampfire";
    for (const [id, quantity] of Object.entries(requirements) as [ItemId, number][]) {
      if (!spend(turn, id, quantity)) return "missingMaterials";
    }
    if (result.kind === "building") {
      turn.state.buildings.push({ id: result.id, ...placeFor(state, spot) });
      turn.events.push({ type: "buildingBuilt", buildingId: result.id, zone: state.zone });
    } else if (result.kind === "store") {
      turn.state.stores.push({ kind: result.id, items: [], ...placeFor(state, spot) });
      turn.events.push({ type: "storeBuilt", kind: result.id });
    } else {
      if (!addItem(turn, result.id, 1)) return "inventoryFull";
      turn.events.push({ type: "itemCrafted", itemId: result.id });
    }
    turn.state.stats.itemsCrafted++;
  });
}

