import { POWER, WORK } from "./data/balance";
import { sourceFor } from "./power";
import type { Building, GameState } from "./state";
import { isNear, takeTurn, type Rejection, type TurnResult } from "./turn";
import { rollWeather } from "./weather";

// Radiostacja działa, gdy w zasięgu przewodów stoją maszt i panel z naładowanym akumulatorem.

const within = (from: Building) => (one: Building) => Math.hypot(one.x - from.x, one.z - from.z) <= POWER.reach;
const mastFor = (buildings: readonly Building[], station: Building) => buildings.filter((one) => one.id === "tower").find(within(station));
const problemWith = (state: GameState, station: Building | undefined): Rejection | null => {
  if (state.sailing !== null || state.site !== null || station?.id !== "radio" || !isNear(state, station)) return "notHere";
  return mastFor(state.buildings, station) ? null : "needsMast";
};

/** Nasłuch: pogoda na jutro, a za pierwszym razem także położenie wszystkich wysp i wraków. */
export function listen(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: WORK.listen }, (turn) => {
    const next = turn.state, station = next.buildings[index]!, problem = problemWith(next, station);
    if (problem) return problem;
    const source = sourceFor(next.buildings, station, POWER.radio);
    if (!source) return "noPower";
    source.power! -= POWER.radio;
    if (!next.forecast) {
      const roll = rollWeather(next.rng);
      next.rng = roll.rng;
      next.forecast = roll.weather;
    }
    turn.events.push({ type: "radioHeard", weather: next.forecast, first: !next.charted });
    next.charted = true;
  });
}

/** Wezwanie pomocy, czyli wygrana. Nadawanie bierze dużo prądu, więc akumulator musi być dobrze naładowany. */
export function callRescue(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: WORK.call }, (turn) => {
    const next = turn.state, station = next.buildings[index]!, problem = problemWith(next, station);
    if (problem) return problem;
    const source = sourceFor(next.buildings, station, POWER.call);
    if (!source) return next.buildings.filter((one) => one.id === "solar").some(within(station)) ? "weakPower" : "noPower";
    source.power! -= POWER.call;
    next.status = "won";
    turn.events.push({ type: "gameWon", by: "radio" });
  });
}

export interface RescueState {
  /** Numer radiostacji w `buildings` albo -1. */
  station: number;
  radio: boolean;
  mast: boolean;
  panel: boolean;
  /** Prąd w najlepszym akumulatorze w zasięgu. */
  power: number;
}
/** Co już stoi. Dopóki nie ma radiostacji, maszt i panel liczą się wszędzie, a potem tylko w zasięgu jej przewodów. Z kilku radiostacji liczy się najbliższa graczowi. */
export function rescueState({ buildings, position }: GameState): RescueState {
  const away = ({ x, z }: Building) => (position ? Math.hypot(x - position.x, z - position.z) : 0);
  const radio = buildings.filter((one) => one.id === "radio").sort((a, b) => away(a) - away(b))[0], reached = radio ? buildings.filter(within(radio)) : buildings;
  const panels = reached.filter((one) => one.id === "solar");
  return { station: radio ? buildings.indexOf(radio) : -1, radio: radio !== undefined, mast: reached.some((one) => one.id === "tower"), panel: panels.length > 0, power: Math.max(0, ...panels.map((one) => one.power ?? 0)) };
}
