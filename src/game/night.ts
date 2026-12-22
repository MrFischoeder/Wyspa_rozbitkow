import { CLOCK, NIGHT } from "./data/balance";
import { animals, nightAnimals, PROTECTION, type AnimalId } from "./data/animals";
import { weathers } from "./data/weather";
import { zoneAt } from "./data/zones";
import type { GameState } from "./state";
import { changeStat, damage, passTime, hasNearby, randomInt, takeTurn, type TurnResult } from "./turn";
import { rollWeather } from "./weather";

export interface NightRisk {
  animal: AnimalId;
  /** Szansa ataku w procentach, z uwzględnieniem obozu. */
  chance: number;
  shelter: boolean;
  campfire: boolean;
}

/** Co grozi graczowi, jeśli pójdzie spać tam, gdzie teraz stoi. */
export function nightRisk(state: GameState): NightRisk {
  const animal = nightAnimals[zoneAt(state.zone).biome], shelter = hasNearby(state, "shelter"), campfire = hasNearby(state, "campfire");
  const factor = shelter && campfire ? 0 : (shelter ? PROTECTION.shelterChance : 1) * (campfire ? PROTECTION.campfireChance : 1);
  return { animal, chance: Math.round(animals[animal].chance * factor), shelter, campfire };
}

/** Jeden rzut decyduje, czy zwierzę podeszło i czy obóz je zatrzymał. */
function nightAttack(turn: TurnResult, { animal, chance, shelter }: NightRisk): void {
  const { chance: unprotected, minDamage, maxDamage } = animals[animal];
  const roll = randomInt(turn, 1, 100), strength = randomInt(turn, minDamage, maxDamage);
  if (roll > unprotected) return;
  if (roll > chance) return void turn.events.push({ type: "attackAvoided", animal });
  const amount = Math.round(strength * (shelter ? PROTECTION.shelterDamage : 1));
  turn.events.push({ type: "attacked", animal, amount: Math.min(amount, turn.state.health) });
  damage(turn, amount, "animal");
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
    turn.events.push({ type: "nightPassed", sleptWell, sheltered, health, hungerLost, thirstLost });

    nightAttack(turn, nightRisk(state));
    if (!sheltered) damage(turn, weather.nightDamageWithoutShelter, "storm");
    if (next.hunger === 0) damage(turn, NIGHT.starvationDamage, "hunger");
    if (next.thirst === 0) damage(turn, NIGHT.dehydrationDamage, "thirst");
    if (next.status !== "playing") return;

    const roll = rollWeather(next.rng);
    next.rng = roll.rng;
    next.weather = roll.weather;
    const thirst = changeStat(turn, "thirst", weathers[roll.weather].thirstBonus);
    turn.events.push({ type: "dayStarted", day: next.day, weather: roll.weather, thirst });
  });
}
