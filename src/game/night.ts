import { BRICK_SLEEP, BUNK, MAX_STAT, SLEEP } from "./data/balance";
import { attackSleeper, nightMinutes, untilDawn } from "./day";
import type { GameState } from "./state";
import { byBunk, changeStat, inBrickHouse, isNight, isSheltered, passTime, takeTurn, type TurnResult } from "./turn";

export { nightRisk, type NightRisk } from "./day";

/** Ile energii i zdrowia przywraca godzina snu w tym miejscu. Liczą się schronienie oraz głód i pragnienie. */
export function sleepQuality(state: GameState): { sleptWell: boolean; sheltered: boolean; energy: number; health: number } {
  const sheltered = isSheltered(state), sleptWell = state.hunger > SLEEP.goodAbove && state.thirst > SLEEP.goodAbove;
  const rest = !sleptWell ? SLEEP.hungry : sheltered ? SLEEP.inShelter : SLEEP.outside;
  return { sleptWell, sheltered, ...rest, energy: rest.energy * (inBrickHouse(state) ? BRICK_SLEEP : 1) * (sheltered && byBunk(state) ? BUNK.sleep : 1) };
}

/** Ile mniej więcej potrwa sen, którego nikt nie przerwie: aż wróci cała energia, a kogo zastanie noc, ten śpi do świtu. */
export function sleepMinutes(state: GameState): number {
  const needed = ((MAX_STAT - state.energy) / sleepQuality(state).energy) * 60;
  return isNight(state) || nightMinutes(state, needed) > 0 ? Math.max(needed, untilDawn(state)) : needed;
}
/** Czy taki sen zahacza o noc, więc mogą przyjść zwierzęta. */
export const sleepsAtNight = (state: GameState) => nightMinutes(state, sleepMinutes(state)) > 0;
/** Czy obudzi się już następnego dnia, więc świeże jedzenie się zepsuje. */
export const sleepsPastDawn = (state: GameState) => sleepMinutes(state) >= untilDawn(state);

/** Kawałek snu. Energia i zdrowie wracają po trochu, a zwierzę może podejść w każdej chwili. */
export function doze(state: GameState, minutes: number = SLEEP.step): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const { sheltered, ...perHour } = sleepQuality(state), over = () => turn.state.status !== "playing";
    attackSleeper(turn, minutes);
    if (over()) return;
    passTime(turn, minutes, sheltered ? "sleepInShelter" : "sleep");
    if (over()) return;
    changeStat(turn, "energy", (perHour.energy * minutes) / 60);
    changeStat(turn, "health", (perHour.health * minutes) / 60);
  });
}

/** Czy śpiący budzi się sam: po ataku, z głodu albo pragnienia, a wyspany dopiero, gdy jest jasno. */
export const wakesUp = ({ state, events }: TurnResult) => state.status !== "playing" || (state.energy >= MAX_STAT && !isNight(state)) ||
  events.some((e) => e.type === "attacked" || e.type === "actionRejected" || (e.type === "exhausted" && e.stat !== "energy"));
