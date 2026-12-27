import { AGAVE, AGAVE_IDS } from "./agave";
import { isMode } from "./mode";
import { isLook } from "./data/looks";
import { sortMakes, takesWood } from "./effects";
import { makes, type Make } from "./data/upkeep";
import { isLog } from "./hearth";
import { isGoodPot } from "./kettle";
import { milestoneIds, type MilestoneId } from "./data/milestones";
import { AILMENTS, COLLECTOR, DIVE, ERUPTION, HEARTH, LIGHT, MAX_STAT, POWER, SEA, VOYAGE } from "./data/balance";
import { WELLS } from "./data/crops";
import { CRATER_ZONE } from "./eruption";
import { isGoodCrop } from "./growth";
import { items, type ItemId } from "./data/items";
import { buildings as buildingTypes, recipes, type RecipeId } from "./data/recipes";
import { isBed, isPack, stores as storeTypes, type StoreKind } from "./data/stores";
import { pageIds, type PageId } from "./data/story";
import { insideKey, sites } from "./data/sites";
import { CAVE_BACK, NEVER } from "./fight";
import { weathers } from "./data/weather";
import { isDiveSpot, wreckKey, wrecks } from "./data/wrecks";
import { everyZone, OLD_ZONES, zoneCenter, zones } from "./data/zones";
import { affordable, builtTraits, cargoSlots, COLS, deckAt, finished, raftCost, raftParts, raftPieces, raftProblem, raftTemplates, ROWS, seaworthy, tidyRaft, toggleTop, topKinds, traitsOf, type RaftPart } from "./raftPlan";
import type { Needs, PartType } from "./parts";
import { allEdges, GRID, piecesOf, planProblem, tidy } from "./plan";
import { isPin, PINS } from "./explore";
import { shooterFor, SHOOTING } from "./data/ranged";
import { isGoodRack } from "./rot";
import { isGoodTrap } from "./trapping";
import { VILLAGE_ZONE } from "./data/tribe";
import { captives } from "./data/captives";
import { RAID } from "./data/raid";
import { isGoodCrew } from "./crew";
import { isGoodRaid } from "./raid";
import { isGoodTribe } from "./tribe";
import { fits } from "./hands";
import { DECK_PACK } from "./packs";
import { placeOn } from "./armour";
import { canHold, slotsUsed } from "./turn";
import { vessels } from "./data/liquids";
import { bins } from "./bins";
import { newGame, type Bin, type GameState, type HousePlan, type InventorySlot, type Raft, type RaftPlan } from "./state";
import { FINDS, isBush, isRoamer, ROCKS, SPROUTS } from "./tides";

/** Podnieś po każdej zmianie kształtu GameState. */
export const SAVE_VERSION = 74;
export const SAVE_KEY = "wyspa-rozbitkow.save";

/** Tyle z localStorage potrzebuje zapis. Dzięki temu logika nie zna przeglądarki. */
export interface SaveStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Zapisuje trwającą grę, a po wygranej lub śmierci kasuje zapis. Zwraca false, gdy się nie udało. */
export function saveGame(store: SaveStore, state: GameState): boolean {
  try {
    if (state.status === "playing") store.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state }));
    else store.removeItem(SAVE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Wczytuje zapis. Brak, uszkodzenie albo inna wersja dają null zamiast błędu. */
export function loadGame(store: SaveStore, key = SAVE_KEY): GameState | null {
  try {
    const data: unknown = JSON.parse(store.getItem(key) ?? "null");
    if (!isRecord(data)) return null;
    const { version } = data;
    const { state: raw } = data;
    // Stary zapis przechodzi po kolei przez wszystkie późniejsze zmiany.
    const changes: readonly [number, (old: unknown) => unknown][] = [[8, upgrade], [9, withDiving], [10, withEnergy], [11, withHouses], [12, withOneMap], [13, withRafts], [14, withStores], [15, withHand], [16, withRuins], [17, withBites], [18, withTunnels], [19, withBatteries], [20, withNewCrafting], [25, withFuel], [27, withHunting], [28, withMilestones], [29, withFreshLand], [30, withIslandOfFire], [31, withStamina], [32, withRadioStation], [33, withDropped], [34, withTowing], [35, withCooking], [36, withTowers], [37, withLowBunkers], [39, withJournal], [40, withEruptions], [42, withTechnology], [43, withNewIslands], [44, withHearths], [46, withTribe], [47, withFreed], [48, withCrew], [49, (old) => old], [50, withStorms], [51, withGrid], [52, withHands], [53, withSprouts], [54, withShotWear], [55, withRocks], [60, withSpits], [56, (old) => old], [57, (old) => old], [62, withOneLeaf], [63, withTwoHands], [65, withMoreZones], [65, withOneFiber], [65, withoutScraperParts], [66, withTankAir], [67, withOneSea], /* Doszła lista kontenerów na plażach. Dawny zapis jej nie ma i jest dobry bez zmian. */ [68, (old) => old], [70, withClothes], [71, withOneWater], [72, withPots], [73, withMakes], [74, withCaveLife]];
    const state = typeof version === "number" && version >= 5 && version <= SAVE_VERSION ? changes.reduce((old, [since, change]) => (version < since ? change(old) : old), raw) : null;
    return isPlayableState(state) ? state : null;
  } catch {
    return null;
  }
}

/** Od wersji 46 w Świecącym Lesie stoi osada, więc rzeczy i stworzenia na tym heksie mają nowe numery i wracają. */
function withTribe(old: unknown): unknown {
  if (!isRecord(old) || !isRecord(old.gathered) || !Array.isArray(old.regrowing)) return old;
  const without = (list: unknown) => (isRecord(list) ? Object.fromEntries(Object.entries(list).filter(([key]) => Number(key) !== VILLAGE_ZONE)) : list);
  return { ...old, tribe: { trust: 0, met: false, angry: false }, gathered: without(old.gathered), hunted: without(old.hunted), regrowing: old.regrowing.filter((one) => isRecord(one) && one.zone !== VILLAGE_ZONE) };
}
/** Od wersji 50 burza ma swój dzień, a po niej na plażach leżą nowe rzeczy. */
/** Pnie nosi się w rękach. */
const withHands = (old: unknown) => (isRecord(old) ? { ...old, carrying: null } : old);
/** Siatka craftingu: w starej grze każdą rzecz też trzeba raz ułożyć. */
const withGrid = (old: unknown) => (isRecord(old) ? { ...old, mastered: [] } : old);
/** Od wersji 53 liany i bambusy wyrastają w nowych miejscach. */
const withRocks = (old: unknown) => (isRecord(old) ? { ...old, eruptions: [] } : old);
const withShotWear = (old: unknown) => (isRecord(old) ? { ...old, shotWear: {} } : old);
const withSprouts = (old: unknown) => (isRecord(old) ? { ...old, sprouts: [], sprouted: 0 } : old);
const withStorms = (old: unknown) => (isRecord(old) ? { ...old, storms: 0, stormDay: Number(old.day) + 3 } : old);
/** Od wersji 47 można wykupić jeńców. */
const withFreed = (old: unknown) => (isRecord(old) ? { ...old, freed: [] } : old);
/** Od wersji 48 wolni ludzie mogą pracować w bazie. */
const withCrew = (old: unknown) => (isRecord(old) ? { ...old, crew: [] } : old);
/** Od wersji 9 można nurkować. */
const withDiving = (old: unknown) => (isRecord(old) ? { ...old, dive: null, air: 0 } : null);

/** Rzeczy na heksach dostały nowe miejsca i numery, więc zebrane i ścięte wracają. Wnętrza i dno morza zostają, jak były. */
/** Dawne ognisko miało od razu kamienie i kij do pieczenia. */
/** Garnek można teraz zdjąć z ognia, więc trójnogi i kuchnie z dawnych zapisów dostają ten, z którym powstały. */
/** Od wersji 74 w jaskiniach z czasem pojawiają się nowe potwory, także w miejsce tych, które gracz pokonał wcześniej. */
const withCaveLife = (old: unknown) => {
  if (!isRecord(old) || !isRecord(old.hunted) || typeof old.day !== "number") return old;
  const back = old.day + CAVE_BACK[0], caves = new Set(sites.flatMap(({ kind }, site) => (kind === "cave" ? [String(insideKey(site))] : [])));
  return { ...old, hunted: Object.fromEntries(Object.entries(old.hunted).map(([key, list]) => [key, caves.has(key) && Array.isArray(list) ? list.map((one, i) => (isRecord(one) && one.day === NEVER ? { ...one, day: back + (i % 5) } : one)) : list])) };
};
/** Od wersji 73 narzędzie pamięta, z czego jest, a każde lepsze leży osobno. */
const withMakes = (old: unknown) => {
  if (!isRecord(old)) return old;
  const next = structuredClone(old) as Partial<GameState>;
  for (const list of [next.inventory, ...(Array.isArray(next.stores) ? next.stores.map((one) => one?.items) : []), ...(Array.isArray(next.boats) ? next.boats.map((one) => one?.cargo) : [])]) if (Array.isArray(list)) sortMakes(list);
  return next;
};
const withPots = (old: unknown) => (isRecord(old) && Array.isArray(old.buildings) ? { ...old, buildings: old.buildings.map((one) => (isRecord(one) && (one.id === "tripod" || one.id === "kitchen") ? { ...one, pot: { inside: [] } } : one)) } : old);
const withSpits = (old: unknown) => (isRecord(old) && Array.isArray(old.buildings) ? { ...old, buildings: old.buildings.map((one) => (isRecord(one) && one.id === "campfire" ? { ...one, id: "spit" } : one)) } : old);
const withFreshLand = (old: unknown) => (isRecord(old) ? { ...old, gathered: isRecord(old.gathered) ? Object.fromEntries(Object.entries(old.gathered).filter(([key]) => Number(key) >= everyZone.length)) : {}, regrowing: Array.isArray(old.regrowing) ? old.regrowing.filter((one) => isRecord(one) && Number(one.zone) >= everyZone.length) : [] } : null);
/** Od wersji 37 nad ziemię wystaje tylko mała część bunkrów, więc rzeczy na ich heksach mają nowe numery i wracają. */
function withLowBunkers(old: unknown): unknown {
  if (!isRecord(old) || !isRecord(old.gathered) || !Array.isArray(old.regrowing)) return old;
  const changed = new Set(sites.filter(({ kind }) => kind === "bunker").map(({ zone }) => zone));
  return { ...old, gathered: Object.fromEntries(Object.entries(old.gathered).filter(([key]) => !changed.has(Number(key)))), regrowing: old.regrowing.filter((one) => isRecord(one) && !changed.has(Number(one.zone))) };
}
/** Od wersji 30 jest siódma wyspa i nowe tereny, więc rzeczy na heksach znów mają nowe numery. */
function withIslandOfFire(old: unknown): unknown {
  const fresh = withFreshLand(old);
  if (!isRecord(fresh) || !isRecord(old) || !Array.isArray(old.discovered)) return null;
  const known = old.discovered as unknown[];
  return { ...fresh, discovered: everyZone.map((_, id) => known[id] ?? false) };
}
/** Od wersji 31 zamiast energii jest stamina, która sama wraca. */
function withStamina(old: unknown): unknown {
  if (!isRecord(old)) return null;
  const { energy: _, ...state } = old;
  return { ...state, stamina: MAX_STAT };
}
/** Od wersji 36 dom ma do czterech poziomów, a na każdy prowadzą osobne schody albo drabina. */
const withTowers = (old: unknown) => {
  if (!isRecord(old) || !Array.isArray(old.houses)) return old;
  const grown = (h: unknown) => {
    if (!isRecord(h) || !isRecord(h.plan) || !Array.isArray(h.plan.rooms) || !Array.isArray(h.plan.edges)) return h;
    return { ...h, plan: { ...h.plan, rooms: [...h.plan.rooms, [], []], edges: [...h.plan.edges, {}, {}], stairs: [h.plan.stairs, null, null, null] } };
  };
  return { ...old, houses: old.houses.map(grown) };
};
/** Od wersji 39 jest dziennik. */
const withJournal = (old: unknown) => (isRecord(old) ? { ...old, journal: [] } : null);
/** Od wersji 40 wulkan wybucha, a pod nim stoi stacja badawcza, więc rzeczy na jego heksie mają nowe numery i wracają. */
function withEruptions(old: unknown): unknown {
  if (!isRecord(old) || !isRecord(old.gathered) || !Array.isArray(old.regrowing)) return old;
  const { [CRATER_ZONE]: _, ...gathered } = old.gathered;
  return { ...old, gathered, regrowing: old.regrowing.filter((one) => isRecord(one) && one.zone !== CRATER_ZONE), ...(old.heart !== "returned" && { volcano: ERUPTION.migrated * 24 * 60 }) };
}
/** Od wersji 35 jest ciepły posiłek i piwniczka. */
const withCooking = (old: unknown) => old;
/** Od wersji 34 są segmenty masztu i holowanie. Maszt, który już stoi, zostaje. */
const withTowing = (old: unknown) => old;
/** Od wersji 33 pociski i rzucona broń leżą na ziemi. */
const withDropped = (old: unknown) => (isRecord(old) ? { ...old, dropped: [] } : null);
/** Od wersji 32 radio stoi osobno, a dawna wieża jest masztem. Jej radio i elektronika wracają do gracza, na nową radiostację. */
function withRadioStation(old: unknown): unknown {
  if (!isRecord(old) || !Array.isArray(old.buildings) || !Array.isArray(old.inventory)) return null;
  const towers = old.buildings.filter((one) => isRecord(one) && one.id === "tower").length, inventory = (old.inventory as InventorySlot[]).map((slot) => ({ ...slot }));
  if (towers > 0) for (const id of ["brokenRadio", "electronics"] as const) {
    const slot = inventory.find((one) => one.id === id);
    if (slot) slot.quantity += towers;
    else inventory.push({ id, quantity: towers });
  }
  return { ...old, inventory };
}
/** Od wersji 44 zupy gotuje trójnóg, a wędzarnię zastąpił kamienny piec. Kto znał ich receptury, zna je dalej. */
function withHearths(old: unknown): unknown {
  if (!isRecord(old) || !Array.isArray(old.milestones) || !Array.isArray(old.buildings)) return old;
  const known = old.milestones as string[], knew = new Set([...known, ...(known.includes("kiln") || known.includes("kitchen") ? ["tripod"] : []), ...(known.includes("workshop") ? ["oven"] : [])]);
  return { ...old, milestones: milestoneIds.filter((id) => knew.has(id)), buildings: old.buildings.map((one) => (isRecord(one) && one.id === "smokehouse" ? { ...one, id: "oven" } : one)) };
}
/** Od wersji 43 jest dziewięć wysp. Dawna gra zachowuje swój układ, a dwie nowe wyspy stają tam na pustym morzu, więc tratwa z tego miejsca musi się odsunąć. */
function withNewIslands(old: unknown): unknown {
  if (!isRecord(old) || !Array.isArray(old.discovered)) return null;
  const known = old.discovered as unknown[], fresh = zones.flatMap(({ island }, id) => (island >= 7 ? [zoneCenter(id)] : [])), afloat = old.sailing !== null || old.swimming === true;
  const clear = (p: unknown): unknown => {
    if (!isRecord(p) || typeof p.x !== "number" || typeof p.z !== "number") return p;
    const { x, z } = p, near = fresh.find((o) => Math.hypot(o.x - x, o.z - z) < 420);
    // Od środka obu nowych heksów na zewnątrz, więc nie trafi na drugi.
    return near ? clear({ ...p, x: x + (x >= near.x ? 60 : -60), z: z + (z >= near.z ? 60 : -60) }) : p;
  };
  return { ...old, discovered: everyZone.map((_, id) => known[id] ?? false), ...(afloat && { position: clear(old.position), ...(isRecord(old.dive) && { dive: { ...old.dive, from: clear(old.dive.from) } }) }) };
}
/** Od wersji 42 kroki to tylko zrobione narzędzia i budowle. Kto poznał receptury w dawnym kroku, zna je dalej. */
const OLD_STEPS: Record<string, readonly MilestoneId[]> = { axe: ["axe", "hammer"], explorer: ["hammer", "workshop", "loom"], hunt: ["tailor"], loom: ["loom", "tailor"], scrap: ["kiln", "forge"], power: ["electrics"], oil: ["forge", "refinery"] };
const withTechnology = (old: unknown) => (isRecord(old) && Array.isArray(old.milestones) ? { ...old, milestones: [...new Set((old.milestones as string[]).flatMap((id) => OLD_STEPS[id] ?? [id as MilestoneId]))] } : old);
/** Od wersji 28 receptury odkrywa się krokami. Kto grał wcześniej, znał już wszystkie. */
const withMilestones = (old: unknown) => (isRecord(old) ? { ...old, milestones: [...milestoneIds] } : null);
/** Od wersji 27 po mapie chodzą stworzenia. */
const withHunting = (old: unknown) => (isRecord(old) ? { ...old, hunted: {} } : null);
/** Od wersji 25 silnik potrzebuje paliwa. Ten, który już stoi na tratwie, dostaje pełny bak. */
/** Rzecz, która przestała być osobna: oba stosy z jednego plecaka albo pojemnika łączą się w jeden. */
const merge = (from: string, to: ItemId) => function change(old: unknown): unknown {
  if (Array.isArray(old)) {
    const list = old.map(change), same = list.filter((one) => isRecord(one) && one.id === to && typeof one.quantity === "number" && one.x === undefined) as { quantity: number }[];
    if (same.length < 2) return list;
    const all = { ...same[0]!, quantity: same.reduce((sum, { quantity }) => sum + quantity, 0) };
    return list.flatMap((one) => (one === same[0] ? [all] : same.includes(one as { quantity: number }) ? [] : [one]));
  }
  if (!isRecord(old)) return old === from ? to : old;
  return Object.fromEntries(Object.entries(old).map(([key, one]) => [key, change(one)]));
};
/**
 * Od v0.162.0 każda słodka woda jest taka sama: surowa staje się zwykłą, a w beczce obie to jeden płyn. Filtr nie był już do niczego
 * potrzebny, więc wraca z niego płótno.
 */
const withOneWater = (old: unknown): unknown => {
  const tidy = (one: unknown): unknown => {
    if (Array.isArray(one)) return one.map(tidy);
    if (!isRecord(one)) return one;
    if (one.id === "waterFilter" && one.x === undefined) return { id: "canvas", quantity: 2 };
    const next = Object.fromEntries(Object.entries(one).map(([key, value]) => [key, tidy(value)]));
    if (one.itemId === "waterFilter") { delete next.wear; Object.assign(next, { itemId: "canvas", quantity: 2 }); }
    if (isRecord(next.filled)) next.filled = { water: Number(next.filled.water ?? 0) + Number(next.filled.rawWater ?? 0) };
    return next;
  };
  if (!isRecord(old)) return old;
  const next = tidy(old) as Record<string, unknown>;
  for (const key of ["hand", "offhand"]) if (next[key] === "waterFilter") next[key] = null;
  if (Array.isArray(next.mastered)) next.mastered = next.mastered.filter((id) => id !== "waterFilter" && id !== "boiledWater");
  return merge("rawWater", "water")(next);
};
/** Od v0.111.0 suchy liść palmy to zwykły liść palmowy. */
const withOneLeaf = merge("dryFrond", "leaf");
/** Od v0.128.0 włókno z agawy to zwykłe włókno. Receptura ma dalej swoją nazwę, więc opanowanych nie ruszamy. */
const withOneFiber = (old: unknown) => { const next = merge("agaveFiber", "fiber")(old); return isRecord(next) && isRecord(old) ? { ...next, mastered: old.mastered } : next; };
/** Od v0.128.0 skrobak składa się od razu. Bęben oddaje kłodę, a korba patyk. */
const withoutScraperParts = (old: unknown) => { const next = isRecord(old) && Array.isArray(old.mastered) ? { ...old, mastered: old.mastered.filter((id) => id !== "roller" && id !== "crank") } : old; return merge("crank", "stick")(merge("roller", "wood")(next)); };
/** Od wersji 67 morze jest częścią mapy: nurek ma na niej swoje miejsce, a tratwa, z której skoczył, stoi obok na kotwicy. */
const withOneSea = (old: unknown) => {
  if (!isRecord(old) || !isRecord(old.dive)) return old;
  const { from, ...dive } = old.dive, place = (p: unknown) => (isRecord(p) && typeof p.x === "number" && typeof p.z === "number" ? { x: p.x, z: p.z } : null), spot = place(from), at = place(old.position) ?? { x: 0, z: 0 };
  // Bez miejsca na mapie nurkowania nie da się dokończyć, więc zapis zostaje taki, jaki jest, i odrzuci go sprawdzanie.
  if (!spot) return old;
  const boats = Array.isArray(old.boats) ? old.boats.map((boat, i) => (i === old.sailing && isRecord(boat) ? { ...boat, x: spot.x, z: spot.z } : boat)) : old.boats;
  return { ...old, dive, boats, sailing: null, swimming: true, position: { x: spot.x + at.x, z: spot.z + at.z } };
};
/** Od wersji 66 każda butla leży osobno, bo sama pamięta, ile ma powietrza. */
const withTankAir = (old: unknown) => {
  const apart = (list: unknown) => (Array.isArray(list) ? list.flatMap((one) => (isRecord(one) && one.id === "airTank" ? Array.from({ length: Number(one.quantity) || 0 }, () => ({ ...one, quantity: 1 })) : [one])) : list);
  return isRecord(old) ? { ...old, inventory: apart(old.inventory), ...(Array.isArray(old.stores) && { stores: old.stores.map((box) => (isRecord(box) ? { ...box, items: apart(box.items) } : box)) }), ...(Array.isArray(old.boats) && { boats: old.boats.map((boat) => (isRecord(boat) ? { ...boat, cargo: apart(boat.cargo) } : boat)) }) } : old;
};
const withFuel = (old: unknown) => (isRecord(old) && Array.isArray(old.boats) ? { ...old, boats: old.boats.map((boat) => (isRecord(boat) && Array.isArray(boat.built) && boat.built.some((id) => String(id).startsWith("engine:")) ? { ...boat, fuel: SEA.tank } : boat)) } : null);

/** Od wersji 14 są pojemniki i ładunek na tratwie. Kto miał więcej, niż teraz uniesie, zachowuje wszystko, ale nic nowego nie podniesie. */
const withStores = (old: unknown) => (isRecord(old) && Array.isArray(old.boats) ? { ...old, stores: [], boats: old.boats.map((boat) => (isRecord(boat) ? { ...boat, cargo: [] } : boat)) } : null);

/** Od wersji 15 światło i broń trzeba trzymać w ręce. Gracz dostaje do ręki to, co działało dotąd samo. */
function withHand(old: unknown): unknown {
  if (!isRecord(old) || !Array.isArray(old.inventory)) return null;
  const has = (id: ItemId) => (old.inventory as unknown[]).some((slot) => isRecord(slot) && slot.id === id);
  return { ...old, swimming: false, hand: has("flashlight") ? "flashlight" : Number(old.light) > 0 ? "torch" : has("spear") ? "spear" : null };
}

/** Od wersji 63 są dwie ręce: światło trzyma lewa. */
/** Doszło ubranie. Rurka i płetwy z plecaka są od razu na sobie, a kto właśnie nurkuje, ma dalej całe powietrze ze swoich butli. */
function withClothes(old: unknown): unknown {
  if (!isRecord(old) || !Array.isArray(old.inventory)) return old;
  const inventory = [...old.inventory] as unknown[], worn: Record<string, unknown> = isRecord(old.worn) ? { ...old.worn } : {};
  for (const [id, slot] of [["snorkel", "face"], ["fins", "feet"]] as const) {
    const at = inventory.findIndex((one) => isRecord(one) && one.id === id);
    if (at >= 0 && !worn[slot]) worn[slot] = { id, quantity: 1, ...(isRecord(inventory[at]) && inventory[at].wear !== undefined && { wear: inventory[at].wear }) }, inventory.splice(at, 1);
  }
  let air = Number(old.air) || 0;
  if (old.dive || old.tunnel) inventory.forEach((one, i) => {
    if (!isRecord(one) || one.id !== "airTank") return;
    const taken = Math.min(DIVE.tank - air, (DIVE.tank * (100 - (Number(one.wear) || 0))) / 100);
    if (taken <= 0) return;
    air += taken;
    inventory[i] = { ...one, wear: Math.min(100, (Number(one.wear) || 0) + (taken / DIVE.tank) * 100) };
  });
  return { ...old, inventory, ...(old.air !== undefined && { air }), ...(Object.keys(worn).length && { worn }) };
}
const withTwoHands = (old: unknown) => (isRecord(old) ? (old.hand === "torch" || old.hand === "flashlight" ? { ...old, hand: null, offhand: old.hand } : { ...old, offhand: null }) : null);

/** Od wersji 16 stoją wielkie ruiny. Na ich heksach rzeczy leżą gdzie indziej i mają inne numery, więc zebrane wracają. Obóz odsuwa od murów `relocate.ts`. */
function withRuins(old: unknown): unknown {
  if (!isRecord(old) || !isRecord(old.gathered) || !Array.isArray(old.regrowing)) return null;
  const changed = new Set(sites.flatMap(({ kind, zone }) => (kind === "cave" ? [] : [zone])));
  return { ...old, gathered: Object.fromEntries(Object.entries(old.gathered).filter(([key]) => !changed.has(Number(key)))), regrowing: old.regrowing.filter((one) => isRecord(one) && !changed.has(Number(one.zone))) };
}

/** Od wersji 17 śpiącego widać, a po ataku można spać dalej. */
const withBites = (old: unknown) => (isRecord(old) ? { ...old, bitten: false } : null);

/** Od wersji 18 są zalane tunele. */
const withTunnels = (old: unknown) => (isRecord(old) ? { ...old, tunnel: null } : null);

/** Od wersji 19 latarka działa na baterie. Kto już ją ma, dostaje pełną. */
const withBatteries = (old: unknown) => (isRecord(old) ? { ...old, charge: JSON.stringify(old).includes(`"flashlight"`) ? LIGHT.battery : 0 } : null);

/** Od wersji 20 drewno to kłody, a narzędzia się zużywają. Drewno i narzędzia ze starego zapisu zostają, więc wystarczy, że są. Dawne części domów i tratw stoją dalej. */
const withNewCrafting = (old: unknown) => old;

/** Dawne koszty części tratwy, w drewnie i linach. */
const oldNeeds: Record<RaftPart, Needs> = { dugout: {}, float: {}, paddle: {}, shell: {}, deck: { wood: 3, rope: 1 }, strong: { hardwood: 2, tar: 1 }, oar: { wood: 1 }, sail: { wood: 2, rope: 1, sailcloth: 1 }, rudder: { wood: 2, rope: 1 }, cabin: { wood: 4, leaf: 3 }, engine: { wood: 1, engine: 1 }, chest: { wood: 6, rope: 1 }, bamboo: raftParts.bamboo.needs, palmSail: raftParts.palmSail.needs };
const oldPart = (kind: RaftPart): PartType => ({ name: raftParts[kind].name, work: raftParts[kind].work, needs: oldNeeds[kind] });
const oldParts: Record<RaftPart, PartType> = { dugout: oldPart("dugout"), float: oldPart("float"), paddle: oldPart("paddle"), shell: oldPart("shell"), deck: oldPart("deck"), bamboo: oldPart("bamboo"), palmSail: oldPart("palmSail"), strong: oldPart("strong"), oar: oldPart("oar"), sail: oldPart("sail"), rudder: oldPart("rudder"), cabin: oldPart("cabin"), engine: oldPart("engine"), chest: oldPart("chest") };

/** Dawne typy łodzi: wytrzymałość kadłuba i plan, w który się zamieniają. */
const oneSail = toggleTop(raftTemplates.small.plan, deckAt(1, 4), "sail");
const oldBoats: Record<string, { hull: number; plan: RaftPlan }> = { raft: { hull: 60, plan: raftTemplates.small.plan }, canoe: { hull: 45, plan: oneSail }, proa: { hull: 70, plan: oneSail }, cutter: { hull: 160, plan: raftTemplates.home.plan } };

/** Od wersji 13 są tylko tratwy z części. Dawna łódź staje się podobną tratwą, a materiały z niedokończonych łodzi idą w nowe części albo wracają do gracza. */
function withRafts(old: unknown): unknown {
  if (!isRecord(old) || !Array.isArray(old.boats) || !Array.isArray(old.yards) || !Array.isArray(old.inventory)) return null;
  const { yards, ...state } = old, inventory = (old.inventory as { id: ItemId; quantity: number }[]).map((slot) => ({ ...slot }));
  const place = (from: Record<string, unknown>) => ({ zone: from.zone, x: from.x, z: from.z, turn: from.turn });
  const boats = old.boats.map((boat) => {
    const before = isRecord(boat) ? oldBoats[boat.id as string] : undefined;
    if (!before) return null;
    const raft = finished(before.plan);
    return { ...place(boat), ...raft, hull: (raft.hull * Number(boat.hull)) / before.hull, food: boat.food };
  });
  for (const yard of yards as unknown[]) {
    const before = isRecord(yard) ? oldBoats[yard.boat as string] : undefined;
    if (!before || !isRecord(yard) || !isRecord(yard.stored) || !isRecord(yard.place)) return null;
    const stored = yard.stored as Partial<Record<ItemId, number>>, pieces = affordable(before.plan, [], (id) => stored[id] ?? 0, Infinity, oldParts), { needs } = raftCost(pieces, oldParts), raft = { plan: before.plan, built: pieces.map(({ id }) => id) };
    for (const id of Object.keys(stored) as ItemId[]) giveBack(inventory, id, stored[id]! - (needs[id] ?? 0));
    boats.push({ ...place(yard.place), ...raft, hull: builtTraits(raft).hull, food: 0, cargo: [] });
  }
  return { ...state, inventory, boats };
}

/** Od wersji 12 jest jedna ciągła mapa: wszystkie miejsca liczą się od jej środka, a nie od środka heksu. Ścięte drzewa i zebrane rzeczy na heksach wracają, bo mają nowe numery. */
function withOneMap(old: unknown): unknown {
  if (!isRecord(old)) return null;
  const shift = <T>(place: T, zone: unknown = isRecord(place) ? place.zone : null): T => {
    if (!isRecord(place) || !zones[zone as number]) return place;
    const center = zoneCenter(zone as number);
    return { ...place, x: Number(place.x) + center.x, z: Number(place.z) + center.z };
  };
  const list = (value: unknown, change: (one: Record<string, unknown>) => unknown) => (Array.isArray(value) ? value.map((one) => (isRecord(one) ? change(one) : one)) : value);
  const apart = (key: unknown) => Number(key) >= everyZone.length, inside = old.site !== null, afloat = old.sailing !== null;
  return {
    ...old,
    // Na morzu miejsce wskaże świat: przy brzegu ostatnio odwiedzonego heksu.
    dive: null, position: afloat ? null : inside ? old.position : shift(old.position, old.zone),
    boats: list(old.boats, (boat) => shift(boat)), buildings: list(old.buildings, (one) => shift(one)),
    yards: list(old.yards, (yard) => ({ ...yard, place: shift(yard.place) })), houses: list(old.houses, (house) => ({ ...house, place: shift(house.place) })),
    gathered: isRecord(old.gathered) ? Object.fromEntries(Object.entries(old.gathered).filter(([key]) => apart(key))) : {},
    regrowing: Array.isArray(old.regrowing) ? old.regrowing.filter((one) => isRecord(one) && apart(one.zone)) : [],
  };
}

/** Od wersji 65 nowe gry mają większe wyspy. Dawny świat zostaje, jaki był, tylko lista odkrytych terenów jest dłuższa. */
const withMoreZones = (old: unknown) => (isRecord(old) && Array.isArray(old.discovered) ? { ...old, discovered: everyZone.map((_, id) => (old.discovered as unknown[])[id] ?? false) } : old);
/** Od wersji 11 można budować domy. */
const withHouses = (old: unknown) => (isRecord(old) ? { ...old, houses: [] } : null);

/** Od wersji 10 jest energia, a zegar chodzi całą dobę i wraca do zera o północy. */
const withEnergy = (old: unknown) => (isRecord(old) ? { ...old, energy: MAX_STAT, minute: Number(old.minute) % (24 * 60) } : null);

/** Tyle rodzajów rzeczy mieścił ekwipunek przed wersją 14. */
const OLD_SLOTS = 15;
/** Oddaje rzeczy do ekwipunku ze starego zapisu, jeśli jest na nie miejsce. */
function giveBack(inventory: { id: ItemId; quantity: number }[], id: ItemId, quantity: number): void {
  const slot = inventory.find((one) => one.id === id);
  if (quantity > 0 && slot) slot.quantity += quantity;
  else if (quantity > 0 && inventory.length < OLD_SLOTS) inventory.push({ id, quantity });
}

/**
 * Stare zapisy, od wersji 5. Od wersji 8 jest archipelag: ruiny stoją na innych wyspach, a rzeczy na mapie mają inne numery,
 * więc zebrane wracają na miejsce. Dawna tratwa zamienia się w nową, a nadmiar materiałów i zapas jedzenia wracają do gracza.
 */
function upgrade(old: unknown): unknown {
  if (!isRecord(old) || !isRecord(old.raft) || !Array.isArray(old.inventory) || !Array.isArray(old.discovered)) return null;
  const { raft, ...state } = old, discovered = old.discovered as unknown[];
  const site = typeof state.site === "number" && sites[state.site]?.zone === state.zone ? state.site : null, moved = typeof state.site === "number" && site === null;
  const inside = (key: string) => Number(key) >= insideKey(0);
  const inventory = (old.inventory as { id: ItemId; quantity: number }[]).map((slot) => ({ ...slot }));
  const stored: Partial<Record<ItemId, number>> = {}, materials: Partial<Record<ItemId, number>> = { wood: 14, rope: 3 };
  for (const id of ["wood", "rope", "tar"] as const) {
    const had = Number(raft[id] ?? 0), kept = Math.min(had, materials[id] ?? 0);
    if (kept > 0) stored[id] = kept;
    giveBack(inventory, id, had - kept);
  }
  giveBack(inventory, "coconut", Math.ceil(Number(raft.food ?? 0) / 25));
  const done = (Object.keys(materials) as ItemId[]).every((id) => (stored[id] ?? 0) >= materials[id]!), place = isRecord(raft.place) ? raft.place : null;
  return {
    light: 0, ...state, site, sailing: null, inventory,
    position: moved ? null : state.position,
    discovered: everyZone.map((_, id) => discovered[id] ?? false),
    gathered: isRecord(state.gathered) ? Object.fromEntries(Object.entries(state.gathered).filter(([key]) => inside(key))) : {},
    regrowing: [],
    boats: place && done ? [{ ...place, id: "raft", hull: 60, food: 0 }] : [],
    yards: place && !done ? [{ boat: "raft", place, stored }] : [],
  };
}

/** „Nowa gra”: od razu nadpisuje stary zapis, więc nic go już nie przywróci. */
export function startNewGame(store: SaveStore, seed: number): GameState {
  const state = newGame(seed);
  saveGame(store, state);
  return state;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isInt(value: unknown, min: number, max: number = Number.MAX_SAFE_INTEGER): boolean {
  return Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
}

function isNumber(value: unknown, min: number, max: number): boolean {
  return typeof value === "number" && value >= min && value <= max;
}

function isPlayableState(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  const { inventory, discovered, gathered, regrowing, boats, buildings, houses, stores, stats } = value;
  const isZone = (id: unknown) => isInt(id, 0, (value.wide === true ? everyZone.length : OLD_ZONES) - 1);
  const isKey = (id: unknown) => isZone(id) || sites.some((_, site) => insideKey(site) === id) || wrecks.some((_, wreck) => wreckKey(wreck) === id) || (isInt(id, wreckKey(wrecks.length)) && isDiveSpot(Number(id) - wreckKey(0)));
  /** Plan musi być dokładnie taki, jaki zostawia `tidy`, a gotowe części muszą do niego należeć. */
  const isHouse = (h: unknown) => {
    if (!isRecord(h) || !isPlace(h.place) || !isRecord(h.plan) || !Array.isArray(h.built)) return false;
    const { rooms, edges, stairs, joints, material } = h.plan, isLight = (one: unknown) => one === "palm" || one === "bamboo" || one === "brick";
    if (!(material === undefined || isLight(material)) || !(h.made === undefined || (isRecord(h.made) && Object.entries(h.made).every(([id, one]) => (h.built as unknown[]).includes(id) && isLight(one))))) return false;
    if (!Array.isArray(rooms) || rooms.length !== 4 || !rooms.every((level) => Array.isArray(level) && level.every((cell) => isInt(cell, 0, GRID * GRID - 1)))) return false;
    if (!Array.isArray(edges) || edges.length !== 4 || !edges.every((level) => isRecord(level) && Object.entries(level).every(([edge, kind]) => allEdges.includes(edge) && ["wall", "door", "window", "open", "rail"].includes(kind as string)))) return false;
    if (!Array.isArray(stairs) || stairs.length !== 4 || !stairs.every((rise) => rise === null || (isRecord(rise) && isInt(rise.cell, 0, GRID * GRID - 1) && isInt(rise.way, 0, 3) && (rise.ladder === undefined || rise.ladder === true)))) return false;
    if (joints !== undefined && !(Array.isArray(joints) && joints.length > 0 && joints.every((one) => typeof one === "string"))) return false;
    const plan = h.plan as unknown as HousePlan, ids = new Set(piecesOf(plan).map(({ id }) => id));
    const same = tidy(plan), sorted = (edges: object) => JSON.stringify(Object.entries(edges).sort());
    return !planProblem(plan) && JSON.stringify(same.rooms) === JSON.stringify(plan.rooms) && JSON.stringify(same.stairs) === JSON.stringify(plan.stairs) && JSON.stringify(same.joints) === JSON.stringify(joints) && plan.edges.every((level, i) => sorted(level) === sorted(same.edges[i]!)) &&
      new Set(h.built).size === h.built.length && h.built.every((id) => ids.has(id as string));
  };
  const isMake = (id: unknown, make: unknown) => make === undefined || makes[id as ItemId]?.[make as Make] !== undefined;
  // Lepsze narzędzia rozkładają się na osobne okienka także w pełnej skrzyni, więc mogą zająć w niej trochę więcej.
  const isItems = (list: unknown, slots: number) => Array.isArray(list) && list.length <= 2000 && list.every((slot) => isRecord(slot) && typeof slot.id === "string" && Object.hasOwn(items, slot.id) && isInt(slot.quantity, 1) && (slot.old === undefined || isInt(slot.old, 0, slot.quantity as number)) && (slot.foul === undefined || (vessels[slot.id as ItemId] !== undefined && isInt(slot.foul, 1, slot.quantity as number))) && (slot.apart === undefined || isInt(slot.apart, 1, 1_000_000)) && (slot.held === undefined || slot.held === true) && (slot.back === undefined || slot.back === true) && (slot.bin === undefined || bins.includes(slot.bin as Bin)) && isMake(slot.id, slot.make) && (slot.wear === undefined || (isNumber(slot.wear, -200, 100) && (slot.wear !== 100 || slot.id === "airTank") && slot.quantity === 1))) && slotsUsed(list as InventorySlot[]) <= slots + (list as InventorySlot[]).filter(({ make }) => make).length;
  /** W beczce jest najwyżej jeden płyn, za to więcej, niż wynosi zwykły stos. */
  const inStore = (list: unknown, { slots, holds }: (typeof storeTypes)[StoreKind]) => holds ? Array.isArray(list) && list.length <= 1 && list.every((one) => isRecord(one) && Object.hasOwn(holds, String(one.id)) && isInt(one.quantity, 1, holds[one.id as ItemId]!)) : isItems(list, slots);
  const isPosition = (p: unknown) => isRecord(p) && isNumber(p.x, -9000, 9000) && isNumber(p.z, -9000, 9000) && (p.level === undefined || isInt(p.level, 0, 3));
  const isPlace = (p: unknown) => isPosition(p) && isRecord(p) && isZone(p.zone) && isNumber(p.turn, -100, 100);
  /** Tak samo jak dom: plan po `tidyRaft`, gotowe części z tego planu i kadłub nie mocniejszy, niż pozwala pokład. */
  const isRaft = (b: unknown) => {
    if (isRecord(b) && b.tow !== undefined && !(isInt(b.tow, 1, 2) && Array.isArray(b.built))) return false;
    if (!isRecord(b) || !isPlace(b) || !isRecord(b.plan) || !Array.isArray(b.built)) return false;
    const { deck, strong, tops, bamboo, shell, canoe } = b.plan, isCell = (cell: unknown) => isInt(cell, 0, COLS * ROWS - 1);
    if (!Array.isArray(deck) || !deck.every(isCell) || !Array.isArray(strong) || !strong.every(isCell) || ![bamboo, shell].every((cells) => cells === undefined || (Array.isArray(cells) && cells.every(isCell))) || !isRecord(tops) || !Object.entries(tops).every(([cell, kind]) => isCell(Number(cell)) && topKinds.includes(kind as (typeof topKinds)[number]))) return false;
    const raft = b as unknown as Raft, ids = new Set(raftPieces(raft.plan).map(({ id }) => id));
    return !raftProblem(raft.plan) && JSON.stringify(tidyRaft(raft.plan)) === JSON.stringify({ deck, strong, tops, bamboo, shell, canoe }) &&
      new Set(raft.built).size === raft.built.length && raft.built.every((id) => ids.has(id)) && isNumber(b.hull, 0, traitsOf(raft.plan).hull) && (b.fuel === undefined || isNumber(b.fuel, 0, SEA.tank)) && isInt(b.food, 0, VOYAGE.food) && isItems(b.cargo, cargoSlots(raft)) && (b.packs === undefined || (Array.isArray(b.packs) && b.packs.length > 0 && b.packs.length <= 20 && b.packs.every((one) => isRecord(one) && typeof one.kind === "string" && isPack(one.kind as StoreKind) && isItems(one.items, storeTypes[one.kind as StoreKind].slots + DECK_PACK))));
  };
  return (
    value.status === "playing" &&
    isInt(value.seed, 0, 0xffffffff) &&
    (value.scattered === undefined || value.scattered === true) && (value.wide === undefined || value.wide === true) && (value.split === undefined || (value.split === true && value.wide === true)) && (value.deep === undefined || (value.deep === true && value.split === true)) &&
    isInt(value.rng, 0, 0xffffffff) &&
    isInt(value.day, 1) &&
    isZone(value.zone) &&
    (value.site === null || (isInt(value.site, 0, sites.length - 1) && sites[value.site as number]!.zone === value.zone)) &&
    (value.sailing === null || (value.site === null && Array.isArray(boats) && isInt(value.sailing, 0, boats.length - 1) && isRaft(boats[value.sailing as number]) && seaworthy(boats[value.sailing as number]))) &&
    (value.dive === null || (value.swimming === true && value.position !== null && isRecord(value.dive) && isDiveSpot(Number(value.dive.wreck)) && isNumber(value.dive.y, -100, 0) && isNumber(value.dive.breath, -1, DIVE.lungs))) &&
    isNumber(value.air, 0, DIVE.tank) &&
    isNumber(value.light, 0, LIGHT.torch) &&
    isNumber(value.charge, 0, LIGHT.battery) &&
    ([["hand", "right"], ["offhand", "left"]] as const).every(([key, side]) => value[key] === null || (typeof value[key] === "string" && Object.hasOwn(items, value[key]) && fits(value[key] as ItemId, side) && canHold(value as unknown as GameState, value[key] as ItemId))) &&
    (value.worn === undefined || (isRecord(value.worn) && Object.entries(value.worn).every(([slot, one]) => isItems([one], 1) && (placeOn((one as InventorySlot).id) === slot || (slot === "spare" && (one as InventorySlot).id === "airTank" && isRecord(value.worn) && value.worn.back !== undefined))))) &&
    typeof value.bitten === "boolean" &&
    Array.isArray(value.mastered) && new Set(value.mastered).size === value.mastered.length && value.mastered.every((id) => typeof id === "string" && Object.hasOwn(recipes, id as RecipeId)) &&
    Array.isArray(value.milestones) && new Set(value.milestones).size === value.milestones.length && value.milestones.every((id) => milestoneIds.includes(id as MilestoneId)) &&
    isRecord(value.hunted) && Object.entries(value.hunted).every(([key, list]) => isKey(Number(key)) && Array.isArray(list) && list.every((one) => isRecord(one) && isInt(one.id, 0) && isNumber(one.hurt, 0, 10_000) && isInt(one.day, 1))) &&
    (value.swimming === false || (value.swimming === true && value.sailing === null)) &&
    // W jaskini płynie się tylko zalanym tunelem i zawsze z zapasem powietrza.
    (value.tunnel === null ? !(value.swimming && value.site !== null) : value.swimming === true && value.site !== null && isRecord(value.tunnel) && isNumber(value.tunnel.breath, -1, DIVE.lungs) && typeof value.tunnel.under === "boolean") &&
    (value.position === null || isPosition(value.position)) &&
    isNumber(value.minute, 0, 24 * 60) && value.minute !== 24 * 60 &&
    isNumber(value.health, 0, MAX_STAT) && value.health !== 0 &&
    isNumber(value.hunger, 0, MAX_STAT) &&
    isNumber(value.thirst, 0, MAX_STAT) &&
    isNumber(value.stamina, 0, MAX_STAT) &&
    (value.forecast === undefined || (typeof value.forecast === "string" && Object.hasOwn(weathers, value.forecast))) && (value.seen === undefined || (Array.isArray(value.seen) && value.seen.length <= 40_000 && value.seen.every((one) => isInt(one, 0, 999_999)))) && (value.caves === undefined || (isRecord(value.caves) && Object.entries(value.caves).every(([site, cells]) => isInt(Number(site), 0, sites.length - 1) && Array.isArray(cells) && cells.length <= 3000 && cells.every((one) => isInt(one, 0, 999_999))))) && (value.pins === undefined || (Array.isArray(value.pins) && value.pins.length <= PINS.most && value.pins.every(isPin))) && (value.fencePlan === undefined || (Array.isArray(value.fencePlan) && value.fencePlan.length <= RAID.plan && value.fencePlan.every((one) => isPosition(one) && isRecord(one) && isNumber(one.turn, -100, 100)))) && (value.charted === undefined || typeof value.charted === "boolean") &&
    typeof value.weather === "string" && Object.hasOwn(weathers, value.weather) && isInt(value.storms, 0) && (value.stormed === undefined || isInt(value.stormed, 1)) && (value.ashore === undefined || (Array.isArray(value.ashore) && value.ashore.every((one) => isPlace(one) && isRecord(one) && isInt(one.storm, 1) && isInt(one.goes, 1)))) && isInt(value.stormDay, 1) &&
    Array.isArray(discovered) && discovered.length === everyZone.length && discovered.every((d) => typeof d === "boolean") &&
    // Ze starego zapisu można mieć przy sobie więcej, niż pozwalają miejsca.
    isItems(inventory, Infinity) &&
    isRecord(gathered) && Object.entries(gathered).every(([zone, ids]) => isKey(Number(zone)) && Array.isArray(ids) && ids.every((id) => isInt(id, 0))) &&
    Array.isArray(regrowing) && regrowing.every((r) => isRecord(r) && isKey(r.zone) && isInt(r.id, 0) && isInt(r.day, 1) && (r.kind === undefined || isRoamer(r.kind)) && (r.full === undefined || (isBush(r.kind) && isInt(r.full, 1)))) &&
    Array.isArray(value.eruptions) && value.eruptions.length <= ROCKS.turns && value.eruptions.every((one) => isRecord(one) && isInt(one.id, 0, ROCKS.turns - 1) && isInt(one.day, 1)) &&
    isRecord(value.shotWear) && Object.entries(value.shotWear).every(([id, used]) => isInt(used, 0, (shooterFor(id as ItemId)?.shooter.uses ?? 0) - 1)) &&
    isInt(value.sprouted, 0) && Array.isArray(value.sprouts) && value.sprouts.length <= SPROUTS.ids && value.sprouts.every((one) => isRecord(one) && isZone(one.zone) && (isInt(one.id, FINDS.sprouts, FINDS.sprouts + SPROUTS.ids - 1) || (isInt(one.id, AGAVE_IDS, AGAVE_IDS + AGAVE.spots - 1) && one.kind === "agavePlant")) && isRoamer(one.kind) && (one.full === undefined || (isBush(one.kind) && isInt(one.full, 1)))) &&
    Array.isArray(boats) && boats.every(isRaft) &&
    Array.isArray(buildings) && buildings.every((b) => isPlace(b) && isRecord(b) && typeof b.id === "string" && Object.hasOwn(buildingTypes, b.id) && isGoodTrap(b.id, b.trap) && isGoodRack(b.id, b.hides) && (b.cold === undefined || (b.cold === true && takesWood(b.id as "campfire"))) && (b.fuel === undefined || (takesWood(b.id as "campfire") && isNumber(b.fuel, 0, HEARTH.holds))) && isGoodPot(b.id as "campfire", b.pot) && (b.pile === undefined || (isRecord(b.pile) && Object.entries(b.pile).every(([log, count]) => isLog(log as ItemId) && isInt(count, 0)))) && (b.hurt === undefined || isInt(b.hurt, 1, 100)) && (b.crop === undefined || (b.id === "bed" && isGoodCrop(b.crop))) && (b.power === undefined || (b.id === "solar" && isNumber(b.power, 0, POWER.holds))) && (b.water === undefined || (b.id === "waterHole" || b.id === "dugWell" ? isNumber(b.water, 0, WELLS[b.id].holds) : isInt(b.water, 0, b.id === "well" ? 12 : COLLECTOR.holds)))) &&
    (value.ailments === undefined || (isRecord(value.ailments) && Object.keys(value.ailments).length > 0 && Object.entries(value.ailments).every(([kind, left]) => Object.hasOwn(AILMENTS.lasts, kind) && isNumber(left, 0, 600) && left !== 0))) &&
    (value.hearty === undefined || (isNumber(value.hearty, 0, 600) && value.hearty !== 0)) &&
    Array.isArray(value.journal) && new Set(value.journal).size === value.journal.length && value.journal.every((id) => pageIds.includes(id as PageId)) &&
    (value.heart === undefined || value.heart === "carried" || value.heart === "returned") &&
    (value.volcano === undefined || (isNumber(value.volcano, -ERUPTION.lasts, ERUPTION.pause[1] * 24 * 60) && value.heart !== "returned")) &&
    isGoodTribe(value.tribe) &&
    Array.isArray(value.freed) && new Set(value.freed).size === value.freed.length && value.freed.every((who) => isInt(who, 0, captives.length - 1)) && isGoodCrew(value.crew, value.freed) && isGoodRaid(value.raid) && (value.raidIn === undefined || isNumber(value.raidIn, 0, 100 * 24 * 60)) &&
    (value.heirs === undefined || isInt(value.heirs, 0)) &&
    (value.mode === undefined || (isMode(value.mode) && (value.mode === "real") === (value.heirs === undefined))) &&
    (value.look === undefined || isLook(value.look)) &&
    (value.adrift === undefined || isInt(value.adrift, 1, 20)) &&
    Array.isArray(houses) && houses.every(isHouse) &&
    Array.isArray(stores) && stores.every((s) => isPlace(s) && isRecord(s) && typeof s.kind === "string" && Object.hasOwn(storeTypes, s.kind) && (s.owner === undefined || (isBed(s.kind as StoreKind) && Number.isInteger(s.owner))) && (s.washed === undefined || isInt(s.washed, 1)) && (s.mine === undefined || (isBed(s.kind as StoreKind) && s.mine === true)) && inStore(s.items, storeTypes[s.kind as StoreKind])) &&
    (value.carrying === null || (typeof value.carrying === "string" && Object.hasOwn(items, value.carrying) && items[value.carrying as ItemId].heavy === true)) &&
    Array.isArray(value.dropped) && value.dropped.length <= SHOOTING.lying + SHOOTING.laid && value.dropped.every((one) => isPosition(one) && isRecord(one) && isNumber(one.y, -100, 500) && typeof one.itemId === "string" && Object.hasOwn(items, one.itemId) &&
      (one.quantity === undefined ? one.itemId === "obsidian" || shooterFor(one.itemId as ItemId) !== null : isInt(one.quantity, 1)) &&
      (one.site === null || isInt(one.site, 0, sites.length - 1)) && (one.old === undefined || isInt(one.old, 0)) && (one.filled === undefined || (isRecord(one.filled) && vessels[one.itemId as ItemId] !== undefined && (one.filled.water === undefined || isInt(one.filled.water, 0)) && (one.filled.dirtyWater === undefined || isInt(one.filled.dirtyWater, 0)))) && isMake(one.itemId, one.make) && (one.wear === undefined || isNumber(one.wear, -1000, 100)) && (one.turn === undefined || isNumber(one.turn, -100, 100)) && (one.burns === undefined || isNumber(one.burns, 0, LIGHT.torch))) &&
    isRecord(stats) && [stats.itemsCrafted, stats.distanceTraveled, stats.foodEaten].every((n) => isInt(n, 0))
  );
}
