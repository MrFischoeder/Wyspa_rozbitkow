import { MAX_ENERGY, NIGHT } from "./data/balance";
import { weathers } from "./data/weather";
import type { GameState } from "./state";
import { changeStat, damage, takeTurn, type TurnResult } from "./turn";
import { rollWeather } from "./weather";

/** Noc i początek następnego dnia. O utracie pragnienia i burzy decyduje pogoda kończącego się dnia. */
export function endDay(state: GameState): TurnResult {
  return takeTurn(state, 0, (turn) => {
    const next = turn.state;
    const weather = weathers[state.weather];
    const sheltered = state.buildings.shelter !== null;

    next.day++;
    next.energy = MAX_ENERGY;

    const sleptWell = state.hunger > NIGHT.goodSleepAbove && state.thirst > NIGHT.goodSleepAbove;
    const regeneration = sleptWell ? (sheltered ? NIGHT.healthInShelter : NIGHT.health) : NIGHT.healthBadSleep;
    const health = changeStat(turn, "health", regeneration);
    const hungerLost = -changeStat(turn, "hunger", -(sheltered ? NIGHT.hungerLossInShelter : NIGHT.hungerLoss));
    const thirstLoss = Math.round((sheltered ? NIGHT.thirstLossInShelter : NIGHT.thirstLoss) * weather.thirstMod);
    const thirstLost = -changeStat(turn, "thirst", -thirstLoss);
    turn.events.push({ type: "nightPassed", sleptWell, health, hungerLost, thirstLost });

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
