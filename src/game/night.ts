import { CLOCK, NIGHT, SEA } from "./data/balance";
import { animals, nightAnimals, PROTECTION, type AnimalId } from "./data/animals";
import { items, type ItemId } from "./data/items";
import { weathers } from "./data/weather";
import { zoneAt } from "./data/zones";
import type { GameState } from "./state";
import { changeStat, damage, passTime, countItem, hasNearby, randomInt, removeItem, takeTurn, type TurnResult } from "./turn";
import { rollWeather } from "./weather";

export interface NightRisk {
  animal: AnimalId;
  /** Na wodzie zwierzęta nie zagrażają. */
  atSea: boolean;
  /** Szansa ataku w procentach, z uwzględnieniem obozu. */
  chance: number;
  shelter: boolean;
  campfire: boolean;
  spear: boolean;
}

/** Co grozi graczowi, jeśli pójdzie spać tam, gdzie teraz stoi. */
export function nightRisk(state: GameState): NightRisk {
  const animal = nightAnimals[zoneAt(state.zone).biome], shelter = hasNearby(state, "shelter"), campfire = hasNearby(state, "campfire");
  const atSea = state.sailing !== null, factor = atSea ? 0 : shelter && campfire ? 0 : (shelter ? PROTECTION.shelterChance : 1) * (campfire ? PROTECTION.campfireChance : 1);
  return { animal, atSea, chance: Math.round(animals[animal].chance * factor), shelter, campfire, spear: countItem(state, "spear") > 0 };
}

/** Jeden rzut decyduje, czy zwierzę podeszło i czy obóz je zatrzymał. */
function nightAttack(turn: TurnResult, { animal, atSea, chance, shelter, spear }: NightRisk): void {
  const { chance: unprotected, minDamage, maxDamage } = animals[animal];
  if (atSea) return;
  const roll = randomInt(turn, 1, 100), strength = randomInt(turn, minDamage, maxDamage);
  if (roll > unprotected) return;
  if (roll > chance) return void turn.events.push({ type: "attackAvoided", animal });
  const amount = Math.round(strength * (shelter ? PROTECTION.shelterDamage : 1) * (spear ? PROTECTION.spearDamage : 1));
  turn.events.push({ type: "attacked", animal, amount: Math.min(amount, turn.state.health) });
  damage(turn, amount, "animal");
}

/** Świeże jedzenie nie doczeka rana. */
function spoilFood(turn: TurnResult): void {
  for (const itemId of Object.keys(items) as ItemId[]) {
    const quantity = items[itemId].spoils ? countItem(turn.state, itemId) : 0;
    if (quantity > 0 && removeItem(turn, itemId, quantity)) turn.events.push({ type: "foodSpoiled", itemId, quantity });
  }
}

/** Zebrane jedzenie wraca na mapę, gdy przyjdzie jego dzień. */
function regrow(turn: TurnResult): void {
  const { state } = turn, ready = state.regrowing.filter(({ day }) => day <= state.day);
  if (ready.length === 0) return;
  state.regrowing = state.regrowing.filter(({ day }) => day > state.day);
  for (const { zone, id } of ready) state.gathered[zone] = (state.gathered[zone] ?? []).filter((taken) => taken !== id);
  turn.events.push({ type: "foodRegrown", zones: [...new Set(ready.map(({ zone }) => zone))] });
}

/** Noc i początek następnego dnia. Kto kładzie się przed zmrokiem, ten przesypia resztę dnia i też głodnieje. O utracie pragnienia i burzy decyduje pogoda kończącego się dnia. */
export function endDay(state: GameState): TurnResult {
  return takeTurn(state, { minutes: 0 }, (turn) => {
    const next = turn.state;
    const weather = weathers[state.weather];
    const sheltered = hasNearby(state, "shelter");

    passTime(turn, Math.max(0, CLOCK.dusk - next.minute));
    next.day++;
    next.minute = CLOCK.dawn;

    const sleptWell = next.hunger > NIGHT.goodSleepAbove && next.thirst > NIGHT.goodSleepAbove;
    const regeneration = sleptWell ? (sheltered ? NIGHT.healthInShelter : NIGHT.health) : NIGHT.healthBadSleep;
    const health = changeStat(turn, "health", regeneration);
    const hungerLost = -changeStat(turn, "hunger", -(sheltered ? NIGHT.hungerLossInShelter : NIGHT.hungerLoss));
    const thirstLoss = Math.round((sheltered ? NIGHT.thirstLossInShelter : NIGHT.thirstLoss) * weather.thirstMod);
    const thirstLost = -changeStat(turn, "thirst", -thirstLoss);
    turn.events.push({ type: "nightPassed", atSea: state.sailing !== null, sleptWell, sheltered, inside: state.site !== null, health, hungerLost, thirstLost });

    nightAttack(turn, nightRisk(state));
    // Pod skałą i w ruinach burza nie grozi, ale zwierzęta tam wchodzą.
    if (!sheltered && state.site === null) damage(turn, weather.nightDamageWithoutShelter, "storm");
    // Kotwica trzyma, więc nocna burza uszkadza łódź, ale jej nie zatapia.
    const boat = state.sailing === null ? undefined : next.boats[state.sailing];
    if (boat && state.weather === "storm") boat.hull = Math.max(1, boat.hull - SEA.stormNight);
    if (next.hunger === 0) damage(turn, NIGHT.starvationDamage, "hunger");
    if (next.thirst === 0) damage(turn, NIGHT.dehydrationDamage, "thirst");
    if (next.status !== "playing") return;

    spoilFood(turn);
    regrow(turn);
    const roll = rollWeather(next.rng);
    next.rng = roll.rng;
    next.weather = roll.weather;
    const thirst = changeStat(turn, "thirst", weathers[roll.weather].thirstBonus);
    turn.events.push({ type: "dayStarted", day: next.day, weather: roll.weather, thirst });
  });
}
