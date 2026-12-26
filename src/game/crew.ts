import { captives, type Trade } from "./data/captives";
import { CREW, dishes, orders, type Idle, type Order } from "./data/crew";
import { crops, isCrop, sown } from "./data/crops";
import { isMedicine, items, type ItemId } from "./data/items";
import { recipes, type BuildingId, type RecipeId } from "./data/recipes";
import { isBed, stores } from "./data/stores";
import { traps } from "./data/traps";
import { HEARTH } from "./data/balance";
import { fits, fuelIn, lay, logs } from "./hearth";
import { isStuck } from "./cooking";
import { burns, isFurnace, isHearth, countIn, put, roomIn, standsIn, takeFrom, type TurnResult, type Rejection } from "./effects";
import { isRipe } from "./growth";
import { coverAt } from "./joining";
import { knows } from "./milestones";
import { needsList } from "./parts";
import { cellCenter, cellUnder, fromPlan } from "./plan";
import type { Building, GameState, InventorySlot, Position, Store, Worker } from "./state";
import { isSet, takePrey } from "./trapping";

// Wspólnota: co jedzą, gdzie śpią i co robią wolni ludzie w bazie gracza. Bez akcji, bo woła to zegar.
// Rzeczy biorą i odkładają tylko w spichlerzu i w składziku, więc skrzyń gracza nie ruszają.

type Base = Pick<GameState, "stores" | "buildings" | "houses">;
/** Spichlerz jest jeden i wyznacza środek bazy. */
export const granaryOf = (state: Pick<GameState, "stores">): Store | null => state.stores.find(({ kind }) => kind === "granary") ?? null;
export const isAtBase = (state: Pick<GameState, "stores">, p: Position, reach: number = CREW.reach): boolean => { const heart = granaryOf(state); return heart !== null && Math.hypot(heart.x - p.x, heart.z - p.z) <= reach; };
export const atBase = (state: Base, reach?: number): Building[] => state.buildings.filter((one) => isAtBase(state, one, reach));

/** Miejsca do spania: schronienia i pokoje na parterze, które mają podłogę i dach. */
export function roofs(state: Base): Position[] {
  return [
    ...atBase(state).filter(({ id }) => id === "shelter").map(({ x, z }) => ({ x, z })),
    ...state.houses.filter((house) => isAtBase(state, house.place)).flatMap((house) => house.plan.rooms[0].filter((cell) => house.built.includes(`floor0:${cell}`) && coverAt(house, 0, cell, state.houses)).map((cell) => fromPlan(house.place, cellCenter(cell)))),
  ];
}
/** Łóżka pod dachem: na parterze domu albo przy schronieniu, a każde schronienie osłania jedno. */
export function bedsUnderRoof(state: Base): Store[] {
  const free = atBase(state).filter(({ id }) => id === "shelter");
  return state.stores.filter((one) => {
    if (!isBed(one.kind) || (one.level ?? 0) !== 0 || !isAtBase(state, one)) return false;
    if (state.houses.some((house) => coverAt(house, 0, cellUnder(house.place, one), state.houses))) return true;
    const near = free.findIndex((roof) => Math.hypot(roof.x - one.x, roof.z - one.z) < CREW.bedside);
    if (near >= 0) free.splice(near, 1);
    return near >= 0;
  });
}
export const bedOf = (state: Base, who: number): Store | null => bedsUnderRoof(state).find(({ owner }) => owner === who) ?? null;
/** Łóżka, w których nikt nie śpi. Po kimś, kto odszedł, łóżko jest wolne. */
export const freeBeds = (state: Base & Pick<GameState, "crew">): Store[] => bedsUnderRoof(state).filter(({ owner, mine }) => !mine && !state.crew.some(({ who }) => who === owner));
/** Oddaje łóżko nowej osobie. Dotychczasowe zwalnia. */
export function giveBed(state: Base, who: number, bed: Store | undefined): void {
  if (!bed) return;
  for (const one of state.stores) if (one.owner === who) delete one.owner;
  bed.owner = who;
}
/** Kto już jest w bazie. Zaproszony przypływa o najbliższym świcie. */
export const present = (state: Pick<GameState, "crew" | "day">): Worker[] => state.crew.filter(({ from }) => from <= state.day);

/** Sytość w jedzeniu, które da się zjeść od razu. */
const filling = (id: ItemId) => (id === "medkit" || items[id].poisons ? 0 : items[id].restores?.hunger ?? 0);
export const foodIn = (list: readonly InventorySlot[]) => list.reduce((sum, { id, quantity }) => sum + filling(id) * quantity, 0);
/** Czego brakuje w bazie, żeby ktoś chciał w niej zamieszkać. */
export function hiringProblem(state: GameState): Rejection | null {
  const heart = granaryOf(state);
  return !heart ? "needsGranary" : roofs(state).length <= state.crew.length ? "needsRoof" : !freeBeds(state).length ? "needsBed" : foodIn(heart.items) < CREW.eats * (state.crew.length + 1) ? "needsStock" : null;
}

/** Posiłek jednej osoby: najpierw to, co się zepsuje, potem to, czego najmniej szkoda. */
function eat(box: Store): boolean {
  if (foodIn(box.items) < CREW.eats) return false;
  for (let left: number = CREW.eats; left > 0;) {
    const next = box.items.filter(({ id }) => filling(id) > 0).sort((a, b) => Number(items[b.id].spoils ?? false) - Number(items[a.id].spoils ?? false) || filling(a.id) - filling(b.id))[0]!;
    left -= filling(next.id);
    takeFrom(box.items, next.id, 1);
  }
  return true;
}

/** Świt w bazie, zanim zepsuje się jedzenie: wszyscy jedzą, a komu czegoś brakuje, ten się skarży. */
export function crewMorning(turn: TurnResult): void {
  const { state } = turn, heart = granaryOf(state), places = roofs(state).length;
  let slept = 0;
  // Kolejność jest zawsze ta sama, więc gdy czegoś brakuje, to ostatniemu zaproszonemu.
  for (const one of present(state)) {
    const fed = heart !== null && eat(heart), roofed = ++slept <= places, rested = bedOf(state, one.who) !== null;
    delete one.idle;
    one.made = [];
    if (fed && roofed && rested) { one.sulk = 0; delete one.why; continue; }
    one.why = !fed ? "food" : !roofed ? "roof" : "bed";
    // Z braku łóżka nikt nie odchodzi, tylko nie chce pracować.
    one.sulk = one.why === "bed" ? 1 : one.sulk + 1;
    if (one.sulk < CREW.patience) turn.events.push({ type: "crewSulks", who: one.who, why: one.why, left: CREW.patience - one.sulk });
    else {
      state.crew = state.crew.filter((other) => other !== one);
      turn.events.push({ type: "crewLeft", who: one.who });
    }
  }
}

/** Pojemniki, z których korzystają wszyscy: najpierw składzik na materiały, a spichlerz na jedzenie. */
const shared = (state: Base, food: boolean): Store[] => {
  const heart = granaryOf(state), sheds = state.stores.filter((one) => one.kind === "woodshed" && isAtBase(state, one));
  return heart ? (food ? [heart] : [...sheds, heart]) : [];
};
const boxes = (state: Base) => shared(state, false);
export const inStock = (state: Base, id: ItemId) => boxes(state).reduce((sum, box) => sum + countIn(box.items, id), 0);
const isFood = (id: ItemId) => (items[id].category === "food" && !isMedicine(id)) || (isCrop(id) && id !== "agave");
/** Odkłada rzeczy na miejsce i zapisuje, co ktoś dziś zrobił. */
function store(state: GameState, one: Worker, id: ItemId, quantity: number): number {
  let left = quantity;
  for (const box of shared(state, isFood(id))) {
    const part = Math.min(left, roomIn(box.items, stores[box.kind].slots, id));
    if (part > 0) { put(box.items, id, part); left -= part; }
  }
  if (left < quantity) put(one.made, id, quantity - left);
  return quantity - left;
}
const hasRoom = (state: Base, id: ItemId) => shared(state, isFood(id)).some((box) => roomIn(box.items, stores[box.kind].slots, id) > 0);
const take = (state: Base, id: ItemId, quantity: number) => { let left = quantity; for (const box of boxes(state)) left -= takeFrom(box.items, id, Math.min(left, countIn(box.items, id))); };

/** Robi rzecz według receptury z tego, co jest we wspólnych pojemnikach. Narzędzia każdy ma swoje. */
function make(state: GameState, one: Worker, id: RecipeId): Idle | null {
  const { requirements, or = [], station, count = 1, result } = recipes[id];
  if (result.kind !== "item") return "noMaterials";
  // W piecu, którego potrzebuje, pracownik sam rozpala.
  if (station && !standsIn(atBase(state).map((o) => (isFurnace(o.id) ? { id: o.id } : o)), station)) return "noStation";
  // Kucharz zostawia trochę warzyw na sadzonki.
  const spare = (item: ItemId) => inStock(state, item) - (isCrop(item) ? CREW.seeds : 0);
  // Nad ogniem kucharz ma własny patyk, więc bierze samo jedzenie.
  const sets = [requirements, ...or].flatMap((one) => { const stuck = (Object.keys(one) as ItemId[]).find(isStuck); return stuck ? [recipes[stuck].requirements, ...(recipes[stuck].or ?? [])].map(({ sharpStick: _, ...food }) => food) : [one]; });
  const set = sets.map(needsList).find((needs) => needs.every(([item, wanted]) => spare(item) >= wanted));
  if (!set) return "noMaterials";
  if (!hasRoom(state, result.id)) return "full";
  for (const [item, wanted] of set) take(state, item, wanted);
  store(state, one, result.id, count);
  return null;
}

/** Jedna praca. Zwraca, czego do niej brakuje, albo null, gdy się udała albo nie ma nic do zrobienia. */
type Task = (turn: TurnResult, one: Worker) => Idle | null;
const tasks: Record<Trade, Task> = {
  garden({ state }, one) {
    const beds = atBase(state).filter(({ id }) => id === "bed"), ripe = beds.find(({ crop }) => crop && isRipe(crop)), empty = beds.find(({ crop }) => !crop);
    if (!beds.length) return "noBeds";
    if (ripe) {
      const { kind } = ripe.crop!;
      if (!hasRoom(state, kind)) return "full";
      // Jedna sztuka od razu wraca do ziemi.
      store(state, one, kind, crops[kind].yields - 1);
      if (crops[kind].wild) delete ripe.crop; else ripe.crop = { kind, grown: 0, watered: false };
      return null;
    }
    const dry = beds.filter(({ crop }) => crop && !crop.watered && !isRipe(crop)).slice(0, CREW.waters);
    if (dry.length) { for (const { crop } of dry) crop!.watered = true; return null; }
    if (!empty) return null;
    const seed = [...sown].sort((a, b) => inStock(state, b) - inStock(state, a))[0]!;
    if (!inStock(state, seed)) return "noSeeds";
    take(state, seed, 1);
    empty.crop = { kind: seed, grown: 0, watered: true };
    return null;
  },
  traps(turn, one) {
    const { state } = turn, set = atBase(state, CREW.traps).filter(isSet), full = set.find(({ trap }) => trap.prey), broken = set.filter(({ trap }) => trap.left <= 0 && !trap.prey);
    if (!set.length) return "noTraps";
    if (full) {
      if (!hasRoom(state, "meat")) return "full";
      for (const [id, quantity] of takePrey(turn, full.trap)) store(state, one, id === "rawHide" ? "scrapedHide" : id, quantity);
      return null;
    }
    for (const trap of broken) {
      const needs = needsList(traps[trap.id].mend);
      if (needs.some(([id, wanted]) => inStock(state, id) < wanted)) continue;
      for (const [id, wanted] of needs) take(state, id, wanted);
      trap.trap.left = traps[trap.id].uses;
      return null;
    }
    // Na przynętę idzie tylko to, co i tak by się zepsuło.
    for (const trap of set) {
      const bait = trap.trap.left > 0 && !trap.trap.bait ? traps[trap.id].baits.find((id) => items[id].spoils && inStock(state, id) > 0) : undefined;
      if (bait) { take(state, bait, 1); trap.trap.bait = true; return null; }
    }
    return broken.length ? "noMaterials" : null;
  },
  wood({ state }, one) {
    if (!state.stores.some((box) => box.kind === "woodshed" && isAtBase(state, box))) return "noWoodshed";
    if (!hasRoom(state, "wood")) return "full";
    store(state, one, "wood", 1);
    store(state, one, "branch", 1);
    return null;
  },
  cook({ state }, one) {
    if (!atBase(state).some(burns)) return "noFire";
    let why: Idle = "nothingToCook";
    for (const id of dishes) {
      const problem = knows(state, id) ? make(state, one, id) : "noMaterials";
      if (!problem) return null;
      if (problem === "full") why = problem;
    }
    return why;
  },
  /** Dokłada drewna do każdego ognia w bazie, a zgaszony rozpala na nowo. Bierze patyki, a kłody dopiero na końcu. */
  fire({ state, events }) {
    const hearths = atBase(state).filter(({ id }) => isHearth(id));
    let done = false;
    for (const one of hearths) {
      for (const log of logs) while (fits(one, log) && inStock(state, log) > 0) { take(state, log, 1); lay(one, log); done = true; }
      if (one.cold && fuelIn(one) > 0) { delete one.cold; done = true; }
    }
    if (done) events.push({ type: "fireTended" });
    return !hearths.length ? "noHearth" : hearths.some((one) => fuelIn(one) < HEARTH.start) ? "noFuel" : null;
  },
  craft({ state }, one) {
    if (!one.order) return "noOrder";
    const { result } = recipes[one.order];
    return result.kind === "item" && inStock(state, result.id) >= CREW.enough ? "enough" : make(state, one, one.order);
  },
};

/** Jedna pora pracy. Kto się skarży, ten nie pracuje. */
function work(turn: TurnResult): void {
  if (!granaryOf(turn.state)) return;
  for (const one of present(turn.state)) {
    if (one.sulk > 0 || !one.job || one.job === "fire") continue;
    delete one.idle;
    const [usual, skilled] = CREW.pace[one.job];
    for (let i = 0; i < (captives[one.who]!.skill === one.job ? skilled : usual); i++) {
      const idle = tasks[one.job](turn, one);
      if (!idle) continue;
      // Gdy choć jedna rzecz się udała, to nie jest przestój.
      if (i === 0) one.idle = idle;
      break;
    }
  }
}
/** Ognia ktoś pilnuje także w nocy. */
export function tendFires(turn: TurnResult): void {
  if (!granaryOf(turn.state)) return;
  for (const one of present(turn.state)) {
    if (one.job !== "fire" || one.sulk > 0) continue;
    const idle = tasks.fire(turn, one);
    if (idle) one.idle = idle; else delete one.idle;
  }
}
/** Mija czas od jednej do drugiej minuty tego samego dnia. */
export function crewWorks(turn: TurnResult, from: number, to: number): void {
  if (!turn.state.crew.length) return;
  const strikes = (hour: number) => from < hour * 60 && hour * 60 <= to;
  for (const hour of CREW.hours) if (strikes(hour)) work(turn);
  if (HEARTH.keeps.some(strikes)) tendFires(turn);
}

/** Przy czym ktoś teraz pracuje, do pokazania na mapie. */
export function workplaces(state: Base, { job, order }: Worker): Position[] {
  const here = atBase(state), heart = granaryOf(state), sheds = state.stores.filter((one) => one.kind === "woodshed" && isAtBase(state, one));
  const station: BuildingId | undefined = order && recipes[order].station;
  const found: readonly Position[] = job === "garden" ? here.filter(({ id }) => id === "bed") : job === "traps" ? atBase(state, CREW.traps).filter(isSet) : job === "cook" ? here.filter(burns) : job === "fire" ? here.filter(({ id }) => isHearth(id)) : job === "wood" ? sheds
    : job === "craft" ? (station ? here.filter(({ id }) => id === station) : here.filter(({ id }) => id === "workshop").concat(sheds as never[])) : [];
  return (found.length ? found : heart ? [heart] : []).map(({ x, z }) => ({ x, z }));
}

/** Zapis: czy lista ludzi ma sens. */
export const isGoodCrew = (value: unknown, freed: readonly number[]): value is Worker[] => Array.isArray(value) && new Set(value.map((one) => one?.who)).size === value.length && value.every((one: unknown) => {
  if (typeof one !== "object" || one === null) return false;
  const { who, job, order, sulk, from, made } = one as Record<string, unknown>;
  return freed.includes(who as number) && (job === null || (typeof job === "string" && Object.hasOwn(tasks, job))) && (order === undefined || orders.includes(order as Order)) && Number.isInteger(sulk) && (sulk as number) >= 0 && Number.isInteger(from) &&
    Array.isArray(made) && made.every((slot: InventorySlot | null) => slot && Object.hasOwn(items, slot.id) && slot.quantity > 0);
});
