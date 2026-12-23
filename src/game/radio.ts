import { POWER, WORK } from "./data/balance";
import { sourceFor } from "./power";
import type { GameState } from "./state";
import { isNear, takeTurn, type TurnResult } from "./turn";
import { rollWeather } from "./weather";

/** Nasłuch z wieży: pogoda na jutro, a za pierwszym razem także położenie wszystkich wysp i wraków. */
export function listen(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: WORK.listen }, (turn) => {
    const next = turn.state, tower = next.buildings[index];
    if (state.sailing !== null || state.site !== null || tower?.id !== "tower" || !isNear(state, tower)) return "notHere";
    const source = sourceFor(next.buildings, tower, POWER.radio);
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
