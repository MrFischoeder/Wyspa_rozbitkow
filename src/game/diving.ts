import { CLOCK, DIVE, MINUTES } from "./data/balance";
import { weathers } from "./data/weather";
import { wrecks } from "./data/wrecks";
import type { GameState } from "./state";
import { breathe, comeUp, takeTurn, type TurnResult } from "./turn";

/** Skok do wody z łodzi stojącej nad wrakiem. O odległość od wraku dba świat. */
export function dive(state: GameState, wreck: number): TurnResult {
  return takeTurn(state, { minutes: MINUTES.dive }, (turn) => {
    if (state.sailing === null) return "notAtSea";
    if (!wrecks[wreck] || !state.position) return "notHere";
    if (weathers[state.weather].moveDamage > 0) return "roughSea";
    turn.state.dive = { wreck, y: -DIVE.surface, breath: DIVE.lungs, from: { ...state.position } };
    turn.state.position = { x: 0, z: 0 };
    turn.events.push({ type: "dived", wreck });
  });
}

/** Powrót na łódź. */
export function climbAboard(state: GameState): TurnResult {
  return takeTurn(state, { minutes: MINUTES.climbAboard, underwater: true }, (turn) => {
    if (!state.dive) return "notHere";
    if (state.dive.y < -DIVE.boarding) return "tooDeep";
    comeUp(turn);
  });
}

/** Czas mijający pod wodą, w sekundach. Bez rurki oddycha się tylko tuż pod powierzchnią. */
export function swim(state: GameState, seconds: number): TurnResult {
  return takeTurn(state, { minutes: seconds * CLOCK.perSecond, effort: "swim", underwater: true }, (turn) => {
    if (!state.dive) return "notHere";
    breathe(turn, seconds);
  });
}
