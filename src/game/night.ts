import { BERTH, BRICK_SLEEP, BUNK, MAX_STAT, SLEEP } from "./data/balance";
import { attackSleeper, nightMinutes, untilDawn } from "./day";
import { isBed } from "./data/stores";
import { isNear } from "./effects";
import type { GameState, Position } from "./state";
import { byBunk, changeStat, inBrickHouse, isNight, isSheltered, passTime, takeTurn, type TurnResult } from "./turn";

export { nightRisk, type NightRisk } from "./day";

/** Ile zdrowia przywraca godzina snu w tym miejscu. Liczą się schronienie oraz głód i pragnienie. */
export function sleepQuality(state: GameState): { sleptWell: boolean; sheltered: boolean; health: number } {
  const sheltered = isSheltered(state), sleptWell = state.hunger > SLEEP.goodAbove && state.thirst > SLEEP.goodAbove;
  const rest = !sleptWell ? SLEEP.hungry : sheltered ? SLEEP.inShelter : SLEEP.outside;
  return { sleptWell, sheltered, health: rest.health * (inBrickHouse(state) ? BRICK_SLEEP : 1) * (!sheltered ? 1 : byBunk(state) ? BUNK.sleep : berthOf(state)?.kind === "cot" ? BUNK.cot : 1) };
}

/** Wysokość posłania, ułożenie i nazwa. */
export const BERTHS = { bunk: { high: 0.5, along: false, title: "Łóżko" }, cot: { high: 0.3, along: false, title: "Posłanie" }, shelter: { high: 0.06, along: true, title: "Szałas" } };
/** Gdzie gracz się położy: jego łóżko, wolne łóżko albo legowisko w schronieniu. `bed` to numer w `stores`. */
export interface Berth extends Position { kind: "bunk" | "cot" | "shelter"; turn: number; bed?: number; mine: boolean }
export function berthOf(state: GameState): Berth | null {
  const { position: me } = state;
  if (!me || state.dive || state.swimming || state.sailing !== null) return null;
  const away = (p: Position) => Math.hypot(p.x - me.x, p.z - me.z), found: (Berth & { away: number })[] = [];
  state.stores.forEach((one, bed) => {
    if (!isBed(one.kind) || !isNear(state, one) || (one.level ?? 0) !== (me.level ?? 0) || away(one) > BERTH.bed || state.crew.some(({ who }) => who === one.owner)) return;
    found.push({ kind: one.kind as "bunk" | "cot", x: one.x, z: one.z, turn: one.turn, ...(one.level && { level: one.level }), bed, mine: Boolean(one.mine), away: away(one) - (one.mine ? 1 : 0) });
  });
  if (!me.level) for (const one of state.buildings) if (one.id === "shelter" && isNear(state, one) && away(one) <= BERTH.shelter) found.push({ kind: "shelter", x: one.x, z: one.z, turn: one.turn, mine: true, away: away(one) + 1 });
  const best = found.sort((a, b) => a.away - b.away)[0];
  if (!best) return null;
  const { away: _away, ...berth } = best;
  return berth;
}
/** Kto się położy w wolnym łóżku, ten ma je na własność. Poprzednie zwalnia. */
export function claimBed(state: GameState, bed: number): GameState {
  if (!state.stores[bed] || !isBed(state.stores[bed]!.kind) || state.stores[bed]!.mine) return state;
  return { ...state, stores: state.stores.map((one, index) => { const { mine: _mine, ...rest } = one; if (index !== bed) return one.mine ? rest : one; const { owner: _owner, ...free } = rest; return { ...free, mine: true as const }; }) };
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
export function doze(state: GameState, minutes: number = SLEEP.step, /** Na wspólnej wyspie nie ma jeszcze zwierząt. */ calm = false): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const { sheltered, ...perHour } = sleepQuality(state), over = () => turn.state.status !== "playing";
    if (!calm) attackSleeper(turn, minutes);
    if (over()) return;
    passTime(turn, minutes, sheltered ? "sleepInShelter" : "sleep");
    if (over()) return;
    changeStat(turn, "health", (perHour.health * minutes) / 60);
  });
}

const rouses = (e: TurnResult["events"][number]) => e.type === "attacked" || e.type === "dayStarted" || e.type === "tremor" || e.type === "eruptionStarted" || e.type === "raidSighted" || e.type === "raidLanded" || e.type === "actionRejected" || (e.type === "exhausted" && e.stat !== "stamina");
/** Czy śpiący budzi się sam: o świcie, po ataku, gdy drży ziemia, z głodu albo pragnienia, a w dzień, gdy wyzdrowieje. Zdrowy może się jednak zdrzemnąć. */
export const wakesUp = ({ state, events }: TurnResult, nap = false) => state.status !== "playing" || (!nap && state.health >= MAX_STAT && !bedtime(state)) || events.some(rouses);
