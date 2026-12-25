import { isStormProof } from "./armour";
import { ageHides, dryHides, rotCarcasses } from "./rot";
import { CELLAR, CLOCK, COLLECTOR, GRANARY, SEA } from "./data/balance";
import { animals, nightAnimals, PROTECTION, type AnimalId } from "./data/animals";
import { items, type ItemId } from "./data/items";
import { weathers } from "./data/weather";
import { zoneAt } from "./data/zones";
import { armor, chance, changeStat, countIn, countItem, damage, hasLight, hasNearby, houseCover, isNight, isSheltered, randomInt, removeItem, softened, takeFrom, useTool, type TurnResult } from "./effects";
import { crewMorning, crewWorks } from "./crew";
import { stirVolcano } from "./eruption";
import { growGarden } from "./growth";
import { byLamp, flow, runPumps } from "./power";
import type { GameState } from "./state";
import { stirRaid } from "./raid";
import { springTraps } from "./trapping";
import { buryRocks, dropFinds, fillIsle, FINDS, isBrewing, planStorm, SPROUTS } from "./tides";
import { nextWeather } from "./weather";

// To, co przychodzi z porą doby: zwierzęta w nocy i nowy dzień o świcie.

const DAY = 24 * 60;
const NIGHT_LENGTH = DAY - CLOCK.dusk + CLOCK.dawn;
/** Ile minut minęło od ostatniego świtu. */
const sinceDawn = (minute: number) => (minute - CLOCK.dawn + DAY) % DAY;
/** Ile z podanych minut wypada w nocy. */
export function nightMinutes(state: GameState, minutes: number): number {
  const from = sinceDawn(state.minute), to = from + minutes, dusk = DAY - NIGHT_LENGTH;
  return Math.max(0, Math.min(to, DAY) - Math.max(from, dusk)) + Math.max(0, to - DAY - dusk);
}
export const untilDawn = (state: GameState) => DAY - sinceDawn(state.minute);

export interface NightRisk {
  animal: AnimalId;
  /** Na wodzie zwierzęta nie zagrażają. */
  atSea: boolean;
  /** Szansa ataku w procentach przez całą noc, z uwzględnieniem obozu. */
  chance: number;
  shelter: boolean;
  campfire: boolean;
  /** Gracz jest w świetle lampy, do której nic nie podejdzie. */
  lamp: boolean;
  /** Broń, która osłabi atak: śpiący sięga po najlepszą, jaką ma, a czuwający broni się tym, co trzyma. */
  weapon: ItemId | null;
  /** Gracz jest w zamkniętym domu, do którego nic nie wejdzie. */
  indoors: boolean;
  /** Dom jest zamknięty, ale ma ściany z liści. */
  frail: boolean;
}

const bestWeapon = (state: GameState): ItemId | null => state.inventory.map(({ id }) => id).filter((id) => armor(id) < 1).sort((a, b) => armor(a) - armor(b))[0] ?? null;

/** Co grozi nocą graczowi tam, gdzie teraz stoi. */
export function nightRisk(state: GameState, awake = false): NightRisk {
  const animal = nightAnimals[zoneAt(state.zone).biome], shelter = isSheltered(state), cover = houseCover(state), indoors = cover === "closed", frail = cover === "frail", campfire = (["campfire", "fireRing", "spit", "tripod"] as const).some((id) => hasNearby(state, id)), lamp = byLamp(state);
  const atSea = state.sailing !== null, factor = atSea || indoors || lamp ? 0 : shelter && campfire ? 0 : frail ? PROTECTION.palmHouseChance : (shelter ? PROTECTION.shelterChance : 1) * (campfire ? PROTECTION.campfireChance : 1);
  return { animal, atSea, chance: Math.round(animals[animal].chance * factor), shelter, campfire, lamp, weapon: awake ? (state.hand && armor(state.hand) < 1 ? state.hand : null) : bestWeapon(state), indoors, frail };
}

function strike(turn: TurnResult, { animal, shelter, weapon }: NightRisk): void {
  const { minDamage, maxDamage } = animals[animal], strength = randomInt(turn, minDamage, maxDamage);
  const { offhand } = turn.state, block = offhand && items[offhand].block;
  const amount = Math.round(strength * (shelter ? PROTECTION.shelterDamage : 1) * (weapon ? armor(weapon) : 1) * (block ?? 1));
  if (offhand && block) useTool(turn, offhand, items[offhand].wear?.hit ?? 0);
  if (weapon) useTool(turn, weapon, items[weapon].wear?.hit ?? 0);
  turn.events.push({ type: "attacked", animal, amount: Math.min(softened(turn.state, amount, "animal"), Math.ceil(turn.state.health)) });
  damage(turn, amount, "animal");
}

/** Atak na śpiącego w ciągu tylu minut. Osobny rzut mówi, czy podeszło i odstraszył je obóz. Cała noc daje razem szansę z `nightRisk`. */
export function attackSleeper(turn: TurnResult, minutes: number): void {
  const risk = nightRisk(turn.state), part = Math.min(1, nightMinutes(turn.state, minutes) / NIGHT_LENGTH);
  if (risk.atSea || part === 0 || turn.state.bitten) return;
  const inTime = (whole: number) => 100 * (1 - (1 - whole / 100) ** part);
  if (chance(turn, inTime(risk.chance))) {
    turn.state.bitten = true;
    return strike(turn, risk);
  }
  if (chance(turn, inTime(animals[risk.animal].chance - risk.chance))) turn.events.push({ type: "attackAvoided", animal: risk.animal });
}

/** Atak na kogoś, kto w nocy chodzi albo pracuje pod gołym niebem. Światło odstrasza. */
export function attackAwake(turn: TurnResult, before: GameState, minutes: number): void {
  const dark = nightMinutes(before, minutes), { state } = turn;
  if (dark === 0 || state.sailing !== null || state.swimming || state.site !== null || state.status !== "playing") return;
  const risk = nightRisk(state, true), lit = hasLight(state);
  const whole = (risk.chance / 100) * (lit ? PROTECTION.lightChance : 1);
  if (whole > 0 && chance(turn, 100 * (1 - (1 - whole) ** ((dark / NIGHT_LENGTH) * PROTECTION.awakeFactor)))) strike(turn, risk);
}

/** Świeże jedzenie nie doczeka rana. */
function spoilFood(turn: TurnResult): void {
  for (const itemId of Object.keys(items) as ItemId[]) {
    const quantity = items[itemId].spoils ? countItem(turn.state, itemId) : 0;
    if (quantity > 0 && removeItem(turn, itemId, quantity)) turn.events.push({ type: "foodSpoiled", itemId, quantity });
    if (!items[itemId].spoils) continue;
    // Skrzynia nie chłodzi, więc świeże jedzenie psuje się także w niej.
    let stored = [...turn.state.stores.filter(({ kind }) => kind !== "cellar" && kind !== "granary").map((store) => store.items), ...turn.state.boats.map((boat) => boat.cargo)].reduce((sum, list) => sum + takeFrom(list, itemId, countIn(list, itemId)), 0);
    // W piwniczce i w spichlerzu psuje się tylko część.
    for (const { kind, items: list } of turn.state.stores) {
      const cool = kind === "cellar" || kind === "granary" ? countIn(list, itemId) : 0;
      let bad = 0;
      for (let i = 0; i < cool; i++) if (chance(turn, kind === "cellar" ? CELLAR : GRANARY)) bad++;
      stored += bad ? takeFrom(list, itemId, bad) : 0;
    }
    if (stored > 0) turn.events.push({ type: "foodSpoiled", itemId, quantity: stored, stored: true });
  }
}

/** Jedzenie leżące na ziemi też nie doczeka rana. */
const rotOnGround = ({ state }: TurnResult) => { if (state.dropped.some(({ itemId }) => items[itemId].spoils)) state.dropped = state.dropped.filter(({ itemId }) => !items[itemId].spoils); };

/** Zebrane jedzenie wraca na mapę, gdy przyjdzie jego dzień. */
function regrow(turn: TurnResult): void {
  const { state } = turn, ready = state.regrowing.filter(({ day }) => day <= state.day);
  if (ready.length === 0) return;
  state.regrowing = state.regrowing.filter(({ day }) => day > state.day);
  // Liany i bambusy pojawiają się gdzie indziej, a miejsce po ściętych zostaje puste.
  for (const { zone, kind } of ready) if (kind) {
    const id = FINDS.sprouts + (state.sprouted++ % SPROUTS.ids);
    state.sprouts.push({ zone, id, kind });
    state.gathered[zone] = (state.gathered[zone] ?? []).filter((taken) => taken !== id);
  }
  const same = ready.filter(({ kind }) => !kind);
  if (same.length === 0) return;
  for (const { zone, id } of same) state.gathered[zone] = (state.gathered[zone] ?? []).filter((taken) => taken !== id);
  turn.events.push({ type: "foodRegrown", zones: [...new Set(same.map(({ zone }) => zone))] });
}

/** Świt: koniec burzy minionej nocy, nowa pogoda, zepsute i odrośnięte jedzenie. */
function dawn(turn: TurnResult): void {
  const next = turn.state;
  // Pod skałą i w ruinach burza nie grozi, a pod wodą jej nie czuć.
  if (next.site === null && !next.dive && !isSheltered(next) && countItem(next, "coat") === 0 && !isStormProof(next)) damage(turn, weathers[next.weather].nightDamageWithoutShelter, "storm");
  // Kotwica trzyma, więc nocna burza uszkadza łódź, ale jej nie zatapia.
  const boat = next.sailing === null ? undefined : next.boats[next.sailing];
  if (boat && next.weather === "storm") boat.hull = Math.max(1, boat.hull - SEA.stormNight);
  if (next.status !== "playing") return;
  next.day++;
  next.bitten = false;
  crewMorning(turn);
  spoilFood(turn);
  rotOnGround(turn);
  rotCarcasses(turn);
  ageHides(turn);
  regrow(turn);
  fillIsle(turn);
  for (const [key, list] of Object.entries(next.hunted)) {
    const left = list.filter(({ day }) => day > next.day);
    if (left.length) next.hunted[Number(key)] = left;
    else delete next.hunted[Number(key)];
  }
  const stormy = next.weather === "storm", roll = next.forecast ? { weather: next.forecast, rng: next.rng } : nextWeather({ ...next, day: next.day - 1 });
  delete next.forecast;
  next.rng = roll.rng;
  next.weather = roll.weather;
  dropFinds(turn, stormy);
  buryRocks(turn);
  planStorm(turn);
  const rainy = roll.weather === "rain" || roll.weather === "storm";
  for (const one of next.buildings) if (one.id === "collector") one.water = Math.min(COLLECTOR.holds, (one.water ?? 0) + (rainy ? COLLECTOR.rain : COLLECTOR.dew));
  growGarden(next.buildings, rainy);
  dryHides(next.buildings, rainy);
  springTraps(turn, stormy);
  runPumps(next);
  const thirst = changeStat(turn, "thirst", weathers[roll.weather].thirstBonus);
  turn.events.push({ type: "dayStarted", day: next.day, weather: roll.weather, thirst });
  if (isBrewing(next)) turn.events.push({ type: "stormBrewing" });
}

/** Przesuwa zegar. Zmrok i świt przychodzą same, także w środku czynności. */
export function moveClock(turn: TurnResult, minutes: number): void {
  const { state } = turn, dark = isNight(state), left = untilDawn(state);
  // Ułamki minut się zaokrąglają, więc po świcie liczymy od równej godziny. Inaczej ten sam świt mógłby przyjść dwa razy.
  const morning = minutes >= left - 1e-6, night = nightMinutes(state, minutes);
  flow(state, minutes - night, night);
  const before = state.minute;
  state.minute = morning ? (CLOCK.dawn + Math.max(0, minutes - left)) % DAY : (state.minute + minutes) % DAY;
  if (morning) dawn(turn);
  if (state.status === "playing") crewWorks(turn, morning ? CLOCK.dawn : before, state.minute < before && !morning ? DAY : state.minute);
  if (!dark && isNight(state) && state.status === "playing") {
    turn.events.push({ type: "nightFell" });
    springTraps(turn);
  }
  if (state.status === "playing") stirVolcano(turn, minutes);
  if (state.status === "playing") stirRaid(turn, minutes);
}
