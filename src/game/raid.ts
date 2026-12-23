import { items, type ItemId } from "./data/items";
import { isFence, RAID, raiderKind, tooHeavy, toughness } from "./data/raid";
import { zoneAt } from "./data/zones";
import { creatures } from "./data/creatures";
import { chance, countIn, put, randomInt, stow, takeFrom, type TurnResult } from "./effects";
import { granaryOf, present } from "./crew";
import type { Building, GameState, House, InventorySlot, Position, Raid, Store } from "./state";

// Najazdy kanibali bez akcji gracza: kiedy przypływają, co robią, gdy nikogo nie ma, i jak silna jest obrona. Woła to zegar.
// Walkę, którą gracz widzi, prowadzi świat (`src/world/raiders.ts`), a jej skutki liczą akcje z `defence.ts`.

const DAY = 24 * 60;
/** Serce bazy, na które idą napastnicy: spichlerz, dom albo pierwsza porządna budowla. */
export function baseHeart(state: Pick<GameState, "stores" | "houses" | "buildings">): (Position & { zone: number }) | null {
  const one = granaryOf(state) ?? state.houses[0]?.place ?? state.buildings.find(({ id }) => id === "workshop" || id === "shelter");
  return one ? { x: one.x, z: one.z, zone: one.zone } : null;
}
const around = (heart: Position, p: Position, reach: number) => Math.hypot(heart.x - p.x, heart.z - p.z) <= reach;
const REACH = 40;
export const isDefence = ({ id }: Building) => isFence(id) || id === "watchtower" || id === "bell";
/** Ile jest warta baza. Obrona się nie liczy, żeby nikt nie bał się jej stawiać. */
export function baseWorth(state: GameState): number {
  const heart = baseHeart(state);
  if (!heart) return 0;
  const rooms = (house: House) => house.built.filter((id) => id.startsWith("floor")).length;
  return state.buildings.filter((one) => !isDefence(one) && around(heart, one, REACH)).length + state.houses.filter(({ place }) => around(heart, place, REACH)).reduce((sum, house) => sum + rooms(house), 0) +
    state.stores.filter((one) => one.items.length > 0 && around(heart, one, REACH)).length + state.crew.length * 2;
}
export const raidSize = (state: GameState) => Math.min(RAID.size[1], RAID.size[0] + Math.floor(Math.max(0, baseWorth(state) - RAID.worth) / RAID.grows));
const standing = (state: GameState, id: Building["id"], heart: Position) => state.buildings.filter((one) => one.id === id && around(heart, one, REACH)).length;

/** Numery napastników w `hunted` są inne w każdym najeździe. */
export const RAIDERS = 10_000;
export const raiderId = (raid: Raid, nth: number) => RAIDERS + raid.day * 10 + nth;
export const isRaider = (id: number) => id >= RAIDERS;
export const raiderKindOf = (id: number) => raiderKind(id % 10);
/** Ilu napastników już padło. */
export const fallen = (state: GameState): number[] => {
  const { raid } = state;
  if (!raid) return [];
  return Array.from({ length: raid.size }, (_, i) => i).filter((i) => (state.hunted[raid.zone]?.find(({ id }) => id === raiderId(raid, i))?.hurt ?? 0) >= creatures[raiderKind(i)].threat!.health);
};
/** Po takich stratach reszta ucieka do łodzi. */
export const isRouted = (state: GameState) => state.raid !== undefined && fallen(state).length >= Math.ceil(state.raid.size * RAID.rout);

/** Pojemniki, do których dobierają się napastnicy. */
export const loot = (state: GameState): Store[] => { const heart = baseHeart(state); return heart ? state.stores.filter((one) => one.kind !== "girder" && one.kind !== "bundle" && !one.level && one.items.some(({ id }) => !tooHeavy.includes(id)) && around(heart, one, REACH)) : []; };
/** Napastnik wyjmuje coś z pojemnika. */
export function grab({ state }: TurnResult, box: Store): InventorySlot | null {
  const slot = box.items.filter(({ id }) => !tooHeavy.includes(id)).sort((a, b) => Number(items[b.id].category === "food") - Number(items[a.id].category === "food") || b.quantity - a.quantity)[0];
  if (!slot || !state.stores.includes(box)) return null;
  const quantity = takeFrom(box.items, slot.id, Math.min(RAID.grabs, countIn(box.items, slot.id)));
  return { id: slot.id, quantity };
}
export const add = (list: InventorySlot[], one: InventorySlot) => put(list, one.id, one.quantity);

/** Koniec najazdu: łodzie odpływają, a następne wrócą po kilku dniach. */
export function closeRaid(turn: TurnResult): void {
  delete turn.state.raid;
  turn.state.raidIn = randomInt(turn, RAID.pause[0] * DAY, RAID.pause[1] * DAY);
}
/** Gracza nie było przy bazie: wynik zależy od obrony i od ludzi. */
function unseen(turn: TurnResult): void {
  const { state } = turn, raid = state.raid!, heart = baseHeart(state);
  if (heart) {
    const walls = state.buildings.filter((one) => isFence(one.id) && around(heart, one, REACH)).length, tower = standing(state, "watchtower", heart) > 0;
    const guard = Math.min(40, walls * 2) + (tower ? 12 + present(state).length * 4 : 0) + (standing(state, "bell", heart) ? 8 : 0) + present(state).length * 5, share = Math.max(0, 1 - guard / (raid.size * 13));
    const stolen: InventorySlot[] = [];
    for (let n = Math.round(raid.size * share); n > 0; n--) { const boxes = loot(state), box = boxes[randomInt(turn, 0, Math.max(0, boxes.length - 1))], one = box && grab(turn, box); if (one) add(stolen, one); }
    // Czasem zostaje po nich wyrwa w palisadzie.
    const weak = state.buildings.filter((one) => toughness[one.id as "palisade"] && around(heart, one, REACH));
    if (share > 0 && weak.length && chance(turn, 60)) weak[randomInt(turn, 0, weak.length - 1)]!.hurt = toughness.palisade!.hits - 2;
    turn.events.push({ type: "raidReport", stolen });
  }
  closeRaid(turn);
}
/** Czy ktoś w porę zauważy łodzie: dzwon słychać na całej wyspie, a z bliska widać je samemu. */
export const isWarned = (state: GameState, heart: Position & { zone: number }): boolean => {
  const sameIsland = state.site === null && !state.dive && zoneAt(state.zone).island === zoneAt(heart.zone).island;
  return sameIsland && (standing(state, "bell", heart) > 0 || (state.position !== null && around(heart, state.position, RAID.near * 1.6)));
};

/** Przesuwa odliczanie i przebieg najazdu. */
export function stirRaid(turn: TurnResult, minutes: number): void {
  const { state } = turn, heart = baseHeart(state), { raid } = state;
  if (raid) {
    raid.left -= minutes;
    if (raid.left > 0) return;
    if (!heart) return closeRaid(turn);
    if (raid.phase === "coming") {
      raid.phase = "ashore";
      raid.left = RAID.stays;
      if (isWarned(state, heart)) turn.events.push({ type: "raidLanded", size: raid.size });
      return;
    }
    if (!raid.seen) return unseen(turn);
    turn.events.push({ type: "raidOver", won: false, stolen: raid.loot });
    return closeRaid(turn);
  }
  if (state.raidIn === undefined) {
    // Pierwszy najazd grozi dopiero komuś, kto ma już coś do stracenia.
    if (state.day >= RAID.from && baseWorth(state) >= RAID.worth) state.raidIn = randomInt(turn, DAY, 3 * DAY);
    return;
  }
  state.raidIn = Math.max(0, state.raidIn - minutes);
  const hour = state.minute / 60;
  if (state.raidIn > 0 || !heart || hour < RAID.hours[0] || hour > RAID.hours[1] || baseWorth(state) < RAID.worth || state.weather === "storm") return;
  const lookout = standing(state, "watchtower", heart) > 0;
  state.raid = { day: state.day, zone: heart.zone, phase: "coming", size: raidSize(state), left: RAID.warning + (lookout ? RAID.lookout : 0), loot: [] };
  if (isWarned(state, heart)) turn.events.push({ type: "raidSighted", size: state.raid.size, minutes: state.raid.left });
}
/** Wyrzuca zdobycz pokonanych z powrotem do pojemników albo plecaka. */
export function giveBackLoot(turn: TurnResult): InventorySlot[] {
  const { raid } = turn.state, back: InventorySlot[] = [];
  for (const { id, quantity } of raid?.loot ?? []) {
    const box = turn.state.stores.find((one) => one.items.some((slot) => slot.id === id)), kept = stow(turn, id, quantity);
    if (kept < quantity && box) put(box.items, id, quantity - kept);
    put(back, id, quantity);
  }
  if (raid) raid.loot = [];
  return back;
}

const isCount = (n: unknown, most = Infinity) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= most;
/** Zapis: czy najazd ma sens. */
export function isGoodRaid(value: unknown): boolean {
  if (value === undefined) return true;
  if (typeof value !== "object" || value === null) return false;
  const { day, zone, phase, size, left, loot: taken, seen } = value as Record<string, unknown>;
  return Number.isInteger(day) && isCount(day) && Number.isInteger(zone) && isCount(zone) && (phase === "coming" || phase === "ashore") && Number.isInteger(size) && isCount(size, 10) && isCount(left, 1000) && (seen === undefined || seen === true) &&
    Array.isArray(taken) && taken.every((one: InventorySlot | null) => one && Object.hasOwn(items, one.id as ItemId) && one.quantity > 0);
}
