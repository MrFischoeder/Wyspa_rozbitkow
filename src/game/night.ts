import { BRICK_SLEEP, BUNK, MAX_STAT, SLEEP } from "./data/balance";
import { attackSleeper, nightMinutes, untilDawn } from "./day";
import type { GameState } from "./state";
import { byBunk, changeStat, inBrickHouse, isNight, isSheltered, passTime, takeTurn, type TurnResult } from "./turn";

export { nightRisk, type NightRisk } from "./day";

/** Ile zdrowia przywraca godzina snu w tym miejscu. Liczą się schronienie oraz głód i pragnienie. */
export function sleepQuality(state: GameState): { sleptWell: boolean; sheltered: boolean; health: number } {
  const sheltered = isSheltered(state), sleptWell = state.hunger > SLEEP.goodAbove && state.thirst > SLEEP.goodAbove;
  const rest = !sleptWell ? SLEEP.hungry : sheltered ? SLEEP.inShelter : SLEEP.outside;
  return { sleptWell, sheltered, health: rest.health * (inBrickHouse(state) ? BRICK_SLEEP : 1) * (sheltered && byBunk(state) ? BUNK.sleep : 1) };
}

/** Wieczorem i w nocy śpi się do rana. */
const bedtime = (state: GameState) => isNight(state) || state.minute >= SLEEP.evening;
/** W dzień zdrowy nie zaśnie. */
export const canDoze = (state: GameState) => bedtime(state) || state.health < MAX_STAT;
/** Ile mniej więcej potrwa sen, którego nikt nie przerwie: do świtu, a w dzień aż zagoją się rany. Kogo zastanie wieczór, ten też śpi do świtu. */
export function sleepMinutes(state: GameState): number {
  const needed = ((MAX_STAT - state.health) / sleepQuality(state).health) * 60;
  return bedtime(state) || state.minute + needed >= SLEEP.evening ? untilDawn(state) : needed;
}
/** Czy taki sen zahacza o noc, więc mogą przyjść zwierzęta. */
export const sleepsAtNight = (state: GameState) => nightMinutes(state, sleepMinutes(state)) > 0;
/** Czy obudzi się już następnego dnia, więc świeże jedzenie się zepsuje. */
export const sleepsPastDawn = (state: GameState) => sleepMinutes(state) >= untilDawn(state);

/** Kawałek snu. Zdrowie wraca po trochu, a zwierzę może podejść w każdej chwili. */
export function doze(state: GameState, minutes: number = SLEEP.step): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const { sheltered, ...perHour } = sleepQuality(state), over = () => turn.state.status !== "playing";
    attackSleeper(turn, minutes);
    if (over()) return;
    passTime(turn, minutes, sheltered ? "sleepInShelter" : "sleep");
    if (over()) return;
    changeStat(turn, "health", (perHour.health * minutes) / 60);
  });
}

/** Czy śpiący budzi się sam: o świcie, po ataku, gdy drży ziemia, z głodu albo pragnienia, a w dzień, gdy wyzdrowieje. */
export const wakesUp = ({ state, events }: TurnResult) => state.status !== "playing" || (state.health >= MAX_STAT && !bedtime(state)) ||
  events.some((e) => e.type === "attacked" || e.type === "dayStarted" || e.type === "tremor" || e.type === "eruptionStarted" || e.type === "raidSighted" || e.type === "raidLanded" || e.type === "actionRejected" || (e.type === "exhausted" && e.stat !== "stamina"));
