import { fuelIn } from "../src/game/hearth";
import { feedHearth, canKindle, fireSource, isCold, kindlingOf, lightHearth, lightTorch } from "../src/game/fire";
import { describe, expect, it } from "vitest";
import { consume, craft, drink, drop, enterSite, enterWater, enterZone, gather, hold, leaveSite, paddle, stepOn, wait, walk } from "../src/game/actions";
import { CLOCK, PER_HOUR, WORK, SLOTS, STAMINA } from "../src/game/data/balance";
import { items, type ItemId } from "../src/game/data/items";
import { hazards, type HazardKind } from "../src/game/data/hazards";
import { OLD_SITES, sites } from "../src/game/data/sites";
import { createInterior, furnish } from "../src/world/interior";
import { recipes, type RecipeId } from "../src/game/data/recipes";
import { gatherNodes, type NodeKind } from "../src/game/data/nodes";
import { hasCleanWater, isAdjacent, isCoastal, islands, zoneCenter, zones } from "../src/game/data/zones";
import { buildHouse, changePlan, demolishHouse, placeHouse } from "../src/game/house";
import { AT_ONCE, planCraft, planNeeds } from "../src/game/crafting";
import { needsList, type Needs } from "../src/game/parts";
import { emptyPlan, setRoom, templates } from "../src/game/plan";
import { climbAboard, dive, swim } from "../src/game/diving";
import { loadGame, saveGame } from "../src/game/save";
import { buildRaft, changeRaft, dismantleRaft, embark, hitRock, land, missingRaftPieces, packFood, placeRaft, provisionsNeeded, repairBoat, sail, sailHome } from "../src/game/sailing";
import { stores } from "../src/game/data/stores";
import { dismantleStore, putAway, putMaterials, takeOut } from "../src/game/storage";
import { builtTraits, cargoSlots, oceanGoing, raftCost, raftPieces, raftTemplates, seaworthy, setDeck, setStrong, toggleTop, topKinds } from "../src/game/raftPlan";
import { pickUp } from "../src/game/shooting";
import { newGame, type GameState, type Position } from "../src/game/state";
import { bagUsed, countItem, hasLight, jobSeconds, containersNearby, hasNearby, slotsUsed, isHearth, isNear, isNight, type TurnResult } from "../src/game/turn";
import { createRng } from "../src/game/rng";
import { createLand, ENTRANCE } from "../src/world/field";
import { idInZone, scatterField, type FieldItem } from "../src/world/fieldItems";
import { NUTS } from "../src/game/tides";
import { findsOn } from "../src/world/finds";
import { doorstep, isNode, WALK_SPEED } from "../src/world/walker";
import { eventsOf, freeze, raftOf, rejection, seeds, sleep, tools } from "./helpers";

/** Wszystko, co leży na heksach jednego przykładowego archipelagu, z numerami liczonymi w heksie. */
const isles = createLand(7), { fields } = isles;
const ponds = fields.map((field) => field.pond);
const fixed = fields.map((_, zone) => scatterField(isles, zone));
const loot = (list: readonly FieldItem[]) => list.map((o) => ({ ...o, id: idInZone(o.id) })).filter((o): o is FieldItem & { kind: NodeKind } => isNode(o));
const world = fixed.map(loot);
/** Rzeczy z heksu razem z tym, co przyniosła ostatnia burza, i z kokosami, które spadły do tego dnia. */
const washedUp = new Map<string, (FieldItem & { kind: NodeKind })[]>();
const lying = (zone: number, { storms, day, sprouts }: GameState) => {
  const key = `${zone}|${storms}|${day}|${sprouts.map(({ id }) => id)}`;
  if (!washedUp.has(key)) washedUp.set(key, [...world[zone]!, ...loot(findsOn(isles, zone, fixed[zone]!, { storms, day, sprouts }))]);
  return washedUp.get(key)!;
};

/** Wejścia i to, co leży w środku. */
const doors = fields.flatMap((field) => field.entrances);
const mazes = sites.slice(0, OLD_SITES).map((_, site) => { const maze = createInterior(7, site); return { maze, loot: furnish(maze).filter((o): o is FieldItem & { kind: NodeKind } => isNode(o)) }; });

interface Tally { full: number; metres: number; hardwood: number; hungryNights: number; seaMinutes: number; built: number[] }
const newTally = (): Tally => ({ full: 0, metres: 0, hardwood: 0, hungryNights: 0, seaMinutes: 0, built: [] });
const islandOf = (zone: number) => zones[zone]!.island;
/** Pierwszy krok na najkrótszej drodze lądem. */
function stepTowards(from: number, to: number): number {
  const first = new Map([[from, from]]);
  for (const [at, step] of first) for (let next = 0; next < zones.length; next++) if (!first.has(next) && isAdjacent(at, next)) first.set(next, at === from ? next : step);
  return first.get(to)!;
}

/**
 * Prosty gracz, który zna mapę. Korzysta tylko z akcji dostępnych dla człowieka.
 * Buduje małą tratwę, płynie nią po mahoń i płótno, a potem ją rozbudowuje i wraca do domu.
 */
function play(state: GameState, wantsCamp: boolean, tally: Tally): TurnResult {
  const has = (id: ItemId) => countItem(state, id);
  if (state.sailing !== null) return sleep(state);
  const here = state.position!;
  const distance = (o: Position) => Math.hypot(o.x - here.x, o.z - here.z);
  const free = (key: number, id: number) => !(state.gathered[key] ?? []).includes(id);
  const find = (...kinds: NodeKind[]) => lying(state.zone, state).filter((o) => kinds.includes(o.kind) && free(state.zone, o.id)).sort((a, b) => distance(a) - distance(b))[0];
  const at = (result: TurnResult, { x, z }: Position): TurnResult => ({ ...result, state: { ...result.state, position: { x, z } } });
  /** Marsz też zajmuje czas. */
  const goTo = (to: Position): TurnResult => {
    tally.metres += distance(to);
    return at(walk(state, (distance(to) / WALK_SPEED) * CLOCK.perSecond), to);
  };
  const take = (o: FieldItem & { kind: NodeKind }) => {
    const walked = goTo(o);
    // Drzewo ścina się tylko z siekierą w ręce.
    const armed = gatherNodes[o.kind].needs === "axe" && walked.state.hand !== "axe" ? hold(walked.state, "axe") : null, arrived = armed && !rejection(armed) ? { state: armed.state, events: [...walked.events, ...armed.events] } : walked, result = toil(gather(arrived.state, { id: o.id, kind: o.kind }), gatherNodes[o.kind].work);
    // Kto doszedł na miejsce bez sił, ten najpierw musi się przespać.
    if (rejection(result) === "inventoryFull") return makeRoom(arrived.state, tally);
    if (rejection(result)) return arrived;
    const tidy = collected(result);
    tally.hardwood += countItem(tidy.state, "hardwood") - has("hardwood");
    return tidy;
  };
  /** Na inną wyspę płynie się łodzią, która stoi tam, gdzie gracz ją zostawił. */
  const travel = (goal: number): TurnResult => {
    let to = goal;
    if (islandOf(to) !== islandOf(state.zone)) {
      // Środek wyspy nie ma brzegu, więc najpierw przybijamy obok.
      if (!isCoastal(to)) to = zones.findIndex((zone, id) => zone.island === islandOf(goal) && isCoastal(id));
      const boat = state.boats.find((o) => islandOf(o.zone) === islandOf(state.zone));
      // Po zatonięciu trzeba tu zbudować nową tratwę, więc na razie czekamy.
      if (!boat) return sleep(state);
      if (boat.zone !== state.zone) return travel(boat.zone);
      if (!isNear(state, boat)) return goTo(boat);
      if (!seaworthy(boat)) return sleep(state);
      const a = zoneCenter(state.zone), b = zoneCenter(to), metres = Math.hypot(a.x - b.x, a.z - b.z) * 1.15;
      let trip = embark(state, a);
      if (rejection(trip)) return sleep(state);
      const minutes = (metres / builtTraits(boat).speed) * CLOCK.perSecond;
      tally.seaMinutes += minutes;
      for (let left = minutes; left > 0 && trip.state.status === "playing" && trip.state.sailing !== null; left -= 10) {
        trip = sail(trip.state, Math.min(10, left), to);
      }
      if (trip.state.status !== "playing" || trip.state.sailing === null) return at(trip, SHORES[trip.state.zone]!);
      if (isNight(trip.state)) trip = sleep(trip.state);
      return trip.state.status === "playing" ? at(land(trip.state, to, { ...SHORES[to]!, turn: 0 }), SHORES[to]!) : trip;
    }
    // Trochę dalej niż w linii prostej, bo trzeba omijać drzewa i skały.
    const next = stepTowards(state.zone, to), c = zoneCenter(state.zone), d = zoneCenter(next), gate = { x: c.x + (d.x - c.x) * 0.55, z: c.z + (d.z - c.z) * 0.55 };
    const arrived = goTo(gate);
    return arrived.state.status === "playing" ? enterZone(arrived.state, next) : arrived;
  };
  if (state.hunger < 45) {
    const food = (["berries", "fish", "coconut", "cannedFood", "cookedFish"] as const).find((id) => has(id) > 0);
    if (food) return consume(state, food);
  }
  if (state.health < 60 && has("medkit")) return consume(state, "medkit");
  if (isNight(state)) {
    if (state.hunger <= 15) tally.hungryNights++;
    return sleep(state);
  }
  const { small, home: ocean } = raftTemplates, mine = state.boats.find((o) => islandOf(o.zone) === islandOf(state.zone)), raft = mine ?? state.boats[0], afloat = mine !== undefined && seaworthy(mine);
  const ready = raft !== undefined && oceanGoing(raft) && missingRaftPieces(raft).length === 0;
  /** Ile jeszcze trzeba zebrać: na tratwę, która dopłynie do domu, a po zatonięciu najpierw na małą. */
  const rest = raftCost(raftPieces(!afloat && !(raft && !mine) ? small.plan : ocean.plan).filter(({ id }) => !raft?.built.includes(id))).needs;
  const missing = (id: ItemId) => (rest[id] ?? 0) - has(id);

  if (state.site !== null) {
    const { maze, loot } = mazes[state.site]!, kind: NodeKind = sites[state.site]!.kind === "cave" ? "tar" : "sailRoll";
    const prize = loot.filter((o) => o.kind === kind && free(100 + state.site!, o.id)).sort((a, b) => maze.wayOut(a) - maze.wayOut(b))[0];
    // Drogę między dwoma miejscami liczymy z zapasem: przez wejście.
    const wander = (to: Position) => {
      const metres = maze.wayOut(here) + maze.wayOut(to);
      tally.metres += metres;
      return at(walk(state, (metres / WALK_SPEED) * CLOCK.perSecond), to);
    };
    if (prize && hasLight(state) && missing(kind === "tar" ? "tar" : "sailcloth") > 0) {
      const arrived = wander(prize), result = toil(gather(arrived.state, { id: prize.id, kind }), gatherNodes[kind].work);
      return rejection(result) ? arrived : result;
    }
    const arrived = wander(maze.start), result = leaveSite(arrived.state);
    return rejection(result) ? arrived : at(result, doorstep({ ...doors.find((o) => o.site === state.site)!, radius: ENTRANCE }));
  }
  const shelter = state.buildings.find((b) => b.id === "shelter" && b.zone === state.zone);
  if (shelter && state.minute + (distance(shelter) / WALK_SPEED) * CLOCK.perSecond > CLOCK.dusk - 50) return hasNearby(state, "shelter") ? sleep(state) : goTo(shelter);
  // Do jeziorka trzeba dojść, więc bot pije tylko wtedy, gdy naprawdę musi.
  if (hasCleanWater(state.zone) && state.thirst < 60) return distance(ponds[state.zone]!) < 25 ? toil(drink(state), WORK.drink) : goTo(ponds[state.zone]!);
  if (state.thirst < 50 && has("water")) return consume(state, "water");
  // Praca zajmuje chwilę, a przed następną trzeba złapać oddech.
  if (state.stamina < STAMINA.most) return wait(state, 5);

  const fresh = zones.findIndex((zone, id) => hasCleanWater(id) && zone.island === islandOf(state.zone));
  if (state.thirst < 25) return travel(fresh);

  const goals: RecipeId[] = (["knife", "axe", "hammer", "backpack"] as const).filter((id) => !has(id) && (id !== "backpack" || bagUsed(state) >= SLOTS.pockets - 2));
  const wantsCloth = afloat && missing("sailcloth") > 0;
  if (!goals.includes("axe") && (missing("tar") > 0 || missing("sailcloth") > 0) && has("torch") < 3 && (has("flashlight") === 0 || (state.charge < 200 && has("battery") === 0))) goals.push("torch");
  if (wantsCamp && !afloat && !state.buildings.some((b) => b.id === "shelter")) goals.push("shelter");
  if (wantsCamp && !afloat && !state.buildings.some((b) => b.id === "campfire")) goals.push("campfire");
  // Ułożone ognisko trzeba jeszcze rozpalić: na podpałkę bot struga patyk.
  const cold = state.buildings.findIndex((b) => isCold(b) && isNear(state, b));
  if (cold >= 0 && has("knife")) {
    const lit = kindlingOf(state) ? toil(lightHearth(state, cold), 30) : toil(craft(state, "carveStick"), 12);
    if (!rejection(lit)) return lit;
  }
  // Do dogasającego ognia dokłada, zanim zgaśnie.
  const hungry = state.buildings.findIndex((b) => isHearth(b.id) && isNear(state, b) && fuelIn(b) < 120);
  if (hungry >= 0 && has("stick")) return toil(feedHearth(state, hungry, "stick"), 2);
  for (const goal of goals) {
    const result = toil(craft(state, goal), planCraft(state, goal).work);
    if (!rejection(result)) return result;
  }
  // Głodny szuka jedzenia, zanim zacznie coś zbierać.
  if (state.hunger < 40) {
    const meals: readonly NodeKind[] = ["coconut", "berryBush"], meal = find(...meals);
    if (meal) return take(meal);
    const pantry = zones.map((_, id) => ({ id, count: lying(id, state).filter((o) => meals.includes(o.kind) && free(id, o.id)).length })).filter(({ id, count }) => id !== state.zone && count > 0 && (afloat || islandOf(id) === islandOf(state.zone))).sort((a, b) => Number(islandOf(b.id) === islandOf(state.zone)) - Number(islandOf(a.id) === islandOf(state.zone)) || b.count - a.count)[0];
    if (pantry) return travel(pantry.id);
  }
  // Rzadkie rzeczy zdobywa się w osobnych miejscach, patrz niżej.
  const rare: readonly ItemId[] = ["tar", "hardwood", "sailcloth"], away = afloat && rare.some((id) => missing(id) > 0);
  // Mała tratwa już pływa, więc najpierw rejs po rzadkie rzeczy, a zwykłe materiały na końcu.
  const needed: Needs = Object.fromEntries(needsList(rest).filter(([id]) => !away && !rare.includes(id)));
  for (const goal of goals) for (const [id, count] of needsList(recipes[goal].requirements)) needed[id] = (needed[id] ?? 0) + count;
  const plan = planNeeds(state, needed), need = plan.missing;
  // Sznurki i liny robi od razu, bo zajmują mniej miejsca niż włókna.
  if ((need.fiber ?? 0) > 0 && has("fiber") + has("vine") * 3 >= 9) {
    const result = toil(craft(state, "rope"), planCraft(state, "rope").work);
    if (!rejection(result)) return result;
  }
  // Wszystko zebrane, więc bot robi deski, sznurki i liny.
  if (needsList(need).length === 0 && plan.steps[0] && plan.tools.length === 0) {
    const { id, times } = plan.steps[0], batch = Math.min(AT_ONCE, times);
    const result = toil(craft(state, id, undefined, batch), planCraft(state, id, batch).work);
    // Co się nie zmieściło, leżałoby na ziemi, a bot woli najpierw zrobić miejsce.
    return rejection(result) === "inventoryFull" || result.events.some(({ type }) => type === "laidAtFeet") ? makeRoom(state, tally) : result;
  }
  // Więcej kokosów, niż trzeba na podróż, tylko zajmuje miejsce na materiały.
  const wanted: NodeKind[] = has("coconut") * items.coconut.restores!.hunger! < provisionsNeeded(state) + 50 ? ["coconut"] : [];
  if (state.hunger < 60 && has("berries") === 0) wanted.push("berryBush");
  const sources: Partial<Record<ItemId, NodeKind[]>> = { stick: ["stickPile", "driftwood"], fiber: ["fiberPlant", "vine"], leaf: ["leafPlant"], stone: ["stone"], trunk: has("axe") && has("hammer") ? ["tree", "palm"] : [] };
  const useful = needsList(need).flatMap(([id]) => sources[id] ?? []);
  // Drzewa są wszędzie, więc najpierw to, co leży na ziemi.
  const loose = find(...wanted, ...useful.filter((kind) => kind !== "tree" && kind !== "palm" && (kind !== "vine" || state.hunger > 0)));
  if (loose) return take(loose);
  if (useful.length > 0) {
    const tree = useful.includes("tree") ? find("tree", "palm") : undefined;
    if (tree) return take(tree);
    // Dopóki czegoś brakuje, bot krąży po tej wyspie, najpierw po dżunglach.
    const richer = zones.map((_, id) => id).filter((id) => islandOf(id) === islandOf(state.zone) && id !== state.zone && lying(id, state).some((o) => useful.includes(o.kind) && free(id, o.id))).sort((a, b) => Number(zones[b]!.biome === "jungle") - Number(zones[a]!.biome === "jungle"));
    if (richer[0] !== undefined) return travel(richer[0]);
    // Na małych wyspach nie ma wszystkiego, więc po resztę wraca na pierwszą.
    if (afloat && islandOf(state.zone) !== 0) return travel(1);
    return sleep(state);
  }

  const explore = (kind: "cave" | "fort", loot: NodeKind): TurnResult | null => {
    const door = doors.filter((o) => sites[o.site]!.kind === kind && (afloat || islandOf(sites[o.site]!.zone) === islandOf(state.zone)) && mazes[o.site]!.loot.some((t) => t.kind === loot && free(100 + o.site, t.id)))
      .sort((a, b) => Number(sites[b.site]!.zone === state.zone) - Number(sites[a.site]!.zone === state.zone))[0];
    if (!door) return null;
    const { zone } = sites[door.site]!;
    if (zone !== state.zone) return travel(zone);
    // Pochodnię trzeba od czegoś zapalić, więc przed zejściem bot zbiera patyki.
    const pile = has("flashlight") === 0 && !fireSource({ ...state, weather: "sunny", light: 0 }) ? find("stickPile") ?? find("driftwood") : undefined;
    if (pile) return take(pile);
    const arrived = goTo(doorstep({ ...door, radius: ENTRANCE })), entered = enterSite(arrived.state, door.site), result = canKindle(entered.state) ? lightTorch(entered.state) : entered;
    return rejection(entered) ? arrived : at(result, mazes[door.site]!.maze.start);
  };
  const cave = missing("tar") > 0 ? explore("cave", "tar") : null;
  if (cave) return cave;
  /** Podchodzi do tratwy i coś przy niej robi. */
  const atRaft = (work: () => TurnResult): TurnResult => {
    if (raft!.zone !== state.zone) return travel(raft!.zone);
    if (!isNear(state, raft!)) return goTo(raft!);
    const result = work(), done = eventsOf(result, "raftPiecesBuilt")[0];
    if (done?.floats || (done && oceanGoing(result.state.boats.find((o) => o.zone === raft!.zone)!) && !oceanGoing(raft!))) tally.built.push(state.day);
    return result;
  };
  if (!mine && !raft) return !isCoastal(state.zone) ? travel(zones.findIndex((zone, at) => zone.island === islandOf(state.zone) && isCoastal(at))) : distance(SHORES[state.zone]!) > 1 ? goTo(SHORES[state.zone]!) : placeRaft(state, small.plan);
  if (!afloat && mine) return atRaft(() => toil(buildRaft(state), 200));
  if (missing("hardwood") > 0) {
    const tree = find("mahogany");
    return tree ? take(tree) : travel(state.zone === 7 ? 9 : 7);
  }
  if (wantsCloth) return explore("fort", "sailRoll")!;
  if (!ready) return atRaft(() => (raft!.plan.deck.length < ocean.plan.deck.length ? changeRaft(state, ocean.plan) : toil(buildRaft(state), 200)));
  const home = raft!;
  if (home.food < provisionsNeeded(state)) {
    const durable = (["cannedFood", "cookedFish", "coconut"] as const).find((id) => has(id) > 0);
    if (durable && has("coconut") * 25 >= provisionsNeeded(state) - home.food) {
      if (home.zone !== state.zone) return travel(home.zone);
      return isNear(state, home) ? packFood(state, durable) : goTo(home);
    }
    const stock = (zone: number) => lying(zone, state).filter((o) => o.kind === "coconut" && free(zone, o.id)).length;
    const beaches = zones.map((_, id) => id).filter((id) => id !== state.zone && stock(id) > 0).sort((a, b) => Number(islandOf(b) === islandOf(state.zone)) - Number(islandOf(a) === islandOf(state.zone)) || stock(b) - stock(a));
    return beaches[0] === undefined ? sleep(state) : travel(beaches[0]);
  }
  if (home.hull < builtTraits(home).hull / 2 && has("wood") < 3) {
    const wood = find("driftwood", "tree", "palm");
    return wood ? take(wood) : travel(state.zone === 1 ? 0 : 1);
  }
  if (home.zone !== state.zone) return travel(home.zone);
  if (!isNear(state, home)) return goTo(home);
  const farewell = sailHome(state), fixed = rejection(farewell) === "boatDamaged" ? repairBoat(state) : farewell;
  return fixed;
}

/** Praca nie przesuwa zegara, ale na ekranie trwa kilka sekund, a wtedy zegar idzie zwykłym tempem. */
function toil(result: TurnResult, work: number): TurnResult {
  if (rejection(result)) return result;
  const after = wait(result.state, jobSeconds(work) * CLOCK.perSecond, true);
  return { state: after.state, events: [...result.events, ...after.events] };
}

/** Po ścięciu drzewa bot zbiera drobiazgi i od razu łupie pnie na kłody. */
function collected(result: TurnResult): TurnResult {
  let { state } = result;
  const events = [...result.events], step = (next: TurnResult) => { if (rejection(next)) return false; state = next.state; events.push(...next.events); return true; };
  while (state.dropped.some(({ itemId }) => itemId === "trunk") && countItem(state, "wood") < 40 && step(toil(craft({ ...state, stamina: STAMINA.most }, "splitLog"), recipes.splitLog.work)));
  // Liści i gałęzi jest z każdego drzewa dużo, więc zapas mu wystarczy.
  const enough = (id: ItemId) => id === "trunk" || ((id === "leaf" || id === "branch") && countItem(state, id) >= 15);
  for (let i = 0; i < state.dropped.length;) if (enough(state.dropped[i]!.itemId) || !step(pickUp(state, i))) i++;
  // Czego nie uniesie, to zostawia.
  return { state: { ...state, dropped: [] }, events };
}

/** Pełny ekwipunek: bot wyrzuca najmniej potrzebną rzecz. */
function makeRoom(state: GameState, tally: ReturnType<typeof newTally>): TurnResult {
  tally.full++;
  const useless = (["shell", "obsidian", "gold", "stone", "water", "berries", "leaf", "branch", "coconut", "stick", "wood"] as const).find((id) => countItem(state, id) > 0);
  return useless ? drop(state, useless) : sleep(state);
}

/** Miejsce na brzegu najbliżej środka każdego heksu. */
const SHORES = fields.map(({ center }) => isles.landing(center));
function playToEnd(seed: number, wantsCamp = false, tally = newTally()): GameState {
  let state: GameState = freeze({ ...newGame(seed), position: isles.start });
  for (let turn = 0; turn < 4000 && state.status === "playing"; turn++) {
    const tried = play(state, wantsCamp, tally), result = rejection(tried) === "tooTired" ? sleep(state) : tried;
    expect(rejection(result)).toBeUndefined();
    state = freeze(result.state);
  }
  return state;
}

describe("ile jedzenia daje wyspa", () => {
  /** Sytość na dzień z jednego heksu, gdy gracz zbiera wszystko, co odrasta, i gotuje ryby. */
  const perDay = (zone: number) => world[zone]!.reduce((sum, { kind }) => {
    const { gives, min, max, regrowDays } = gatherNodes[kind];
    // Trujących jagód i grzybów nikt nie je dla sytości.
    if (!regrowDays || !items[gives[0]!].restores?.hunger || items[gives[0]!].poisons) return sum;
    const id = gives[0]! === "fish" ? "cookedFish" : gives[0]!;
    return sum + ((min + max) / 2) * items[id].restores!.hunger! / regrowDays;
  }, findsOn(isles, zone, fixed[zone]!, { storms: 0, day: 1 + NUTS.days }).filter(({ kind }) => kind === "coconut").length * items.coconut.restores!.hunger! / NUTS.days);
  const daily = (PER_HOUR.light.hunger * (CLOCK.dusk - CLOCK.dawn) + PER_HOUR.sleep.hunger * (24 * 60 - CLOCK.dusk + CLOCK.dawn)) / 60;
  it("plaża ledwo wyżywi gracza, a żaden inny heks sam nie wystarczy", () => {
    for (let zone = 0; zone < zones.length; zone++) {
      if (process.env.BALANCE) console.log(`${zones[zone]!.name}: ${Math.round(perDay(zone))} sytości na dzień, potrzeba ${daily}`);
      // Na przetrwanie wystarcza plaża (życzenie właściciela), ale tylko temu, kto wyzbiera wszystko.
      // Żółwia Plaża żywi z małym zapasem, ale nie ma na niej materiałów.
      // Od v0.162.0 czerwone jagody odrastają co tydzień (życzenie właściciela), stąd odrobina więcej.
      // W dżungli rosną jeszcze tykwy (życzenie właściciela), rzadko, więc dają o parę procent więcej.
      expect(perDay(zone)).toBeLessThan(daily * (zones[zone]!.rich === "food" ? 1.37 : zones[zone]!.biome === "beach" ? 1.12 : zones[zone]!.biome === "jungle" ? 1.07 : 1.02));
    }
  });
  it("pierwsza wyspa daje dość, żeby przeżyć, a najbardziej obfita plaża jest na małej wyspie", () => {
    expect(zones.reduce((sum, { island }, zone) => sum + (island === 0 ? perDay(zone) : 0), 0)).toBeGreaterThan(daily * 2);
    // Ryb nie ma na żadnym heksie: łowi się je w morzu, a ile, zależy od cierpliwości.
    expect(zones.map((_, zone) => zone).filter((zone) => zones[zone]!.biome === "beach").sort((a, b) => perDay(b) - perDay(a))[0]).toBe(zones.findIndex((zone) => zone.rich === "food"));
  });
  it("nie wszystko jest na jednej wyspie", () => {
    const has = (kind: NodeKind) => islands.map((_, island) => island).filter((island) => world.some((things, zone) => zones[zone]!.island === island && things.some((o) => o.kind === kind)) || mazes.some(({ loot }, site) => zones[sites[site]!.zone]!.island === island && loot.some((o) => o.kind === kind)));
    expect(has("mahogany")).toEqual([1]);
    expect(has("sailRoll")).toEqual([3]);
    expect(has("altar")).toEqual([2]);
    expect(has("locker")).toEqual([4]);
    expect(has("motor")).toEqual([4]);
    // Na tratwę wystarcza to, co jest na pierwszej wyspie.
    for (const kind of ["tree", "leafPlant", "stone", "stickPile", "fiberPlant", "vine", "tar"] as const) expect(has(kind)).toContain(0);
  });
});

describe("cała rozgrywka", () => {
  it.each([["prosto do domu", false], ["z obozem", true]])("automatyczny gracz wygrywa zwykłymi akcjami: %s", (name, wantsCamp) => {
    const tallies: Tally[] = [];
    const games = seeds(100).map((seed) => {
      const tally = newTally();
      tallies.push(tally);
      return playToEnd(seed, wantsCamp, tally);
    });
    expect(games.every((g) => g.status !== "playing")).toBe(true);
    const won = games.filter((g) => g.status === "won");
    if (wantsCamp) expect(won.every((g) => g.buildings.length === 2)).toBe(true);
    if (process.env.BALANCE) {
      const days = won.map((g) => g.day).sort((a, b) => a - b);
      const mean = (pick: (t: Tally) => number) => Math.round(tallies.reduce((sum, t) => sum + pick(t), 0) / tallies.length);
      console.log(`${name}: wygrane ${won.length}/100, dni: ${days[0]} - mediana ${days[days.length >> 1]} - ${days.at(-1)}, sam marsz ${mean((t) => t.metres / WALK_SPEED / 60)} min, na morzu ${mean((t) => t.seaMinutes)} min gry, tratwa dnia ${mean((t) => t.built[0] ?? 0)}, rozbudowa dnia ${mean((t) => t.built[1] ?? 0)}, przegrane dni: ${games.filter((g) => g.status === "lost").map((g) => g.day).join(" ")}, pełny ekwipunek ${mean((t) => t.full)} razy, głodne noce ${tallies.reduce((sum, t) => sum + t.hungryNights, 0) / 100}`);
    }
    expect(won.length).toBeGreaterThan(75);
  }, 150_000);
  it("ten sam seed i te same ruchy dają ten sam wynik", () => {
    expect(playToEnd(11, true)).toEqual(playToEnd(11, true));
  });
  it.each(islands.map(({ name }, island) => [name, island] as const))("rozbitek bez łodzi zbuduje nową: %s", (_, island) => {
    const zone = zones.findIndex((one, id) => one.island === island && isCoastal(id));
    let mauled = 0;
    for (const seed of seeds(10)) {
      let state: GameState = freeze({ ...newGame(seed), zone, position: SHORES[zone]!, health: 75, milestones: ["knife", "axe"], inventory: [{ id: "axe", quantity: 1 }, { id: "knife", quantity: 1 }, { id: "tar", quantity: 6 }] });
      for (let turn = 0; turn < 600 && state.status === "playing" && !state.boats.some(seaworthy); turn++) {
        const tried = play(state, false, newTally()), result = rejection(tried) === "tooTired" ? sleep(state) : tried;
        expect(rejection(result)).toBeUndefined();
        state = freeze(result.state);
        if (eventsOf(result, "gameLost")[0]?.cause === "animal") mauled++;
      }
      // Pech z panterą nie świadczy o tym, że brakuje materiałów. Każda inna przegrana to błąd.
      if (state.status === "lost" && mauled === 1) continue;
      expect(state.boats.map(seaworthy), `seed ${seed}, dzień ${state.day}`).toEqual([true]);
    }
  });
  it("bierny gracz ginie", () => {
    let state = newGame(3);
    for (let nap = 0; nap < 5000 && state.status === "playing"; nap++) state = sleep(state).state;
    expect(state.status).toBe("lost");
  });
});

it("przypadkowe klikanie nigdy nie psuje stanu", () => {
  for (const seed of seeds(150)) {
    const random = createRng(seed * 7919);
    const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
    // Połowa gier zaczyna z łodzią, żeby często trafiać na morze.
    let state: GameState = freeze({ ...newGame(seed), position: { x: 0, z: 0 }, boats: seed % 2 ? [raftOf()] : [] });
    for (let turn = 0; turn < 300 && state.status === "playing"; turn++) {
      const result = pick([
        () => enterZone(state, Math.floor(random() * 18)),
        () => enterZone(state, state.zone + pick([1, -1])),
        () => gather(state, { id: Math.floor(random() * 40), kind: pick(Object.keys(gatherNodes) as NodeKind[]) }),
        () => stepOn(state, { id: Math.floor(random() * 40), kind: pick(Object.keys(hazards) as HazardKind[]) }),
        () => enterSite(state, Math.floor(random() * 11)),
        () => leaveSite(state),
        () => drink(state),
        () => walk(state, random() * 40),
        () => wait(state, random() * 40),
        () => hold(state, pick(["torch", "flashlight", "spear", "axe", null] as const)),
        () => enterWater(state, random() < 0.3),
        () => paddle(state, random() * 20, random() < 0.5),
        () => consume(state, pick(Object.keys(items) as ItemId[])),
        () => craft(state, pick(Object.keys(recipes) as RecipeId[])),
        () => (state.boats.length > 1 ? wait(state, 1) : placeRaft(state, pick(Object.values(raftTemplates)).plan)),
        () => buildRaft(state),
        ...[putAway, takeOut].map((move) => () => { const box = containersNearby(state)[0], id = pick([...state.inventory, ...(box?.items ?? [])])?.id; return box && id ? move(state, box.ref, id, 1 + Math.floor(random() * 30)) : wait(state, 1); }),
        () => { const box = containersNearby(state)[0]; return box ? putMaterials(state, box.ref) : wait(state, 1); },
        () => (random() < 0.2 ? dismantleStore(state, 0) : wait(state, 1)),
        () => { const plan = state.boats[0]?.plan ?? raftTemplates.small.plan, cell = Math.floor(random() * 30); return changeRaft(state, pick([setDeck(plan, cell, random() < 0.7), setStrong(plan, cell, random() < 0.7), toggleTop(plan, cell, pick(topKinds))])); },
        () => (random() < 0.2 ? dismantleRaft(state) : wait(state, 1)),
        () => (random() < 0.2 ? { state: { ...state, hand: null, offhand: null, inventory: [...tools, ...(["wood", "plank", "stick", "fiber", "twine", "branch", "vine", "stone", "rope", "leaf", "tar", "hardwood", "sailcloth"] as const).map((id) => ({ id, quantity: 9 }))] }, events: [] } : wait(state, 1)),
        () => repairBoat(state),
        () => embark(state, { x: random() * 900, z: random() * 900 }),
        () => sail(state, random() * 30, pick([0, 8, 16])),
        () => hitRock(state, random() * 14, pick([0, 8, 16])),
        () => land(state, Math.floor(random() * 18), { x: 3, z: 3, turn: 1 }),
        () => dive(state, Math.floor(random() * 7)),
        () => swim(state, random() * 30),
        () => climbAboard(state),
        () => ({ state: state.dive ? { ...state, dive: { ...state.dive, y: -random() * 9 } } : state, events: [] }),
        () => state.houses.length > 1 ? wait(state, 1) : placeHouse(state, pick(templates).plan, { x: random() * 9, z: random() * 9, turn: random() * 6 }),
        () => buildHouse(state, Math.floor(random() * 2)),
        () => changePlan(state, 0, setRoom(state.houses[0]?.plan ?? emptyPlan(), 0, Math.floor(random() * 25), random() < 0.7)),
        () => (random() < 0.2 ? demolishHouse(state, 0) : wait(state, 1)),
        () => sailHome(state),
        () => packFood(state, pick(Object.keys(items) as ItemId[])),
        () => drop(state, pick(Object.keys(items) as ItemId[])),
        () => ({ state: { ...state, position: { x: random() * 40, z: 0 } }, events: [] }),
        () => sleep(state),
      ])();
      if (rejection(result)) expect(result.state).toBe(state);
      state = freeze(result.state);
      expect(state.inventory.every((slot) => slot.quantity > 0) && state.stores.every((store) => slotsUsed(store.items) <= stores[store.kind].slots) && state.boats.every((boat) => slotsUsed(boat.cargo) <= cargoSlots(boat))).toBe(true);
      if (state.status === "playing") {
        // Walidacja zapisu sprawdza przy okazji zakresy wszystkich liczb.
        let saved = "";
        const store = { getItem: () => saved, setItem: (_: string, v: string) => { saved = v; }, removeItem: () => {} };
        saveGame(store, state);
        expect(loadGame(store)).toEqual(state);
      }
    }
  }
}, 90_000);
