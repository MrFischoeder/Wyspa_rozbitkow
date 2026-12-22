import { REST_OF_DAY, SLEEP } from "./data/balance";
import { attackSleeper, nightMinutes, untilDawn } from "./day";
import type { GameState } from "./state";
import { changeStat, hasNearby, isNight, passTime, takeTurn, type TurnResult } from "./turn";

export { nightRisk, type NightRisk } from "./day";

/** Nocą śpi się do świtu, a w dzień tylko kilka godzin. Kto położy się tuż przed świtem, i tak musi się wyspać. */
export const sleepMinutes = (state: GameState) => (isNight(state) ? Math.max(REST_OF_DAY, untilDawn(state)) : REST_OF_DAY);
/** Czy taki sen zahacza o noc, więc mogą przyjść zwierzęta. */
export const sleepsAtNight = (state: GameState) => nightMinutes(state, sleepMinutes(state)) > 0;

/** Czy obudzi się już następnego dnia, więc świeże jedzenie się zepsuje. */
export const sleepsPastDawn = (state: GameState) => sleepMinutes(state) >= untilDawn(state);

/** Ile energii i zdrowia przywraca godzina snu w tym miejscu. */
export function sleepQuality(state: GameState): { sleptWell: boolean; sheltered: boolean; energy: number; health: number } {
  const sheltered = hasNearby(state, "shelter"), sleptWell = state.hunger > SLEEP.goodAbove && state.thirst > SLEEP.goodAbove;
  return { sleptWell, sheltered, ...(!sleptWell ? SLEEP.hungry : sheltered ? SLEEP.inShelter : SLEEP.outside) };
}

/** Sen przywraca energię i zdrowie. O jego jakości decydują schronienie oraz głód i pragnienie przed zaśnięciem. */
export function sleep(state: GameState): TurnResult {
  return takeTurn(state, { minutes: 0 }, (turn) => {
    const minutes = sleepMinutes(state), { sleptWell, sheltered, ...perHour } = sleepQuality(state), over = () => turn.state.status !== "playing";
    attackSleeper(turn, minutes);
    if (over()) return;
    passTime(turn, minutes, sheltered ? "sleepInShelter" : "sleep");
    if (over()) return;
    const energy = changeStat(turn, "energy", (perHour.energy * minutes) / 60), health = changeStat(turn, "health", (perHour.health * minutes) / 60);
    turn.events.push({ type: "slept", minutes, sleptWell, sheltered, inside: state.site !== null, atSea: state.sailing !== null, health, energy });
  });
}
