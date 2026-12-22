import { CLOCK, NIGHT } from "./data/balance";
import { weathers } from "./data/weather";
import type { GameState } from "./state";
import { changeStat, damage, passTime, hasNearby, takeTurn, type TurnResult } from "./turn";
import { rollWeather } from "./weather";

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
