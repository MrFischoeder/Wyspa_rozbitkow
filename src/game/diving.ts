import { CLOCK, DIVE, WORK } from "./data/balance";
import { weathers } from "./data/weather";
import { isDiveSpot } from "./data/wrecks";
import { seaworthy } from "./raftPlan";
import { boatNearby } from "./sailing";
import type { GameState, Position } from "./state";
import { breathe, comeUp, takeTurn, type TurnResult } from "./turn";

/**
 * Pod wodę: wpław albo skacząc z tratwy. Morze jest tą samą mapą, więc nurek zostaje tam, gdzie był. Z tratwy wskakuje w miejscu `beside`,
 * a ona staje na kotwicy zwrócona w stronę `turn`. `wreck` to wrak albo kwadrat dna. O głębokość dba świat.
 */
export function dive(state: GameState, wreck: number, turn = 0, beside?: Position): TurnResult {
  return takeTurn(state, { work: WORK.dive, underwater: state.swimming && !state.dive }, (result) => {
    const { state: next } = result;
    if (state.site !== null || (state.sailing === null && !state.swimming)) return "notAtSea";
    if (!isDiveSpot(wreck) || !state.position) return "notHere";
    if (weathers[state.weather].moveDamage > 0) return "roughSea";
    if (state.sailing !== null) {
      Object.assign(next.boats[state.sailing]!, { x: state.position.x, z: state.position.z, turn });
      next.sailing = null;
      next.swimming = true;
      if (beside) next.position = { x: beside.x, z: beside.z };
    }
    next.dive = { wreck, y: -DIVE.surface, breath: DIVE.lungs };
    result.events.push({ type: "dived", wreck });
  });
}

/** Z wody prosto na tratwę, która stoi obok na kotwicy. */
export function climbAboard(state: GameState): TurnResult {
  return takeTurn(state, { work: WORK.climbAboard, underwater: true }, (turn) => {
    const near = boatNearby(state);
    if (!state.dive) return "notHere";
    if (state.dive.y < -DIVE.boarding) return "tooDeep";
    if (!near) return "farFromBoat";
    if (!seaworthy(near.boat)) return "raftUnfinished";
    comeUp(turn);
    turn.state.sailing = near.index;
    turn.state.swimming = false;
    turn.state.position = { x: near.boat.x, z: near.boat.z };
  });
}

/** Głowa nad wodą: nurek płynie dalej wpław. `at` podaje świat, gdy tuż nad nim jest burta tratwy. */
export function emerge(state: GameState, at?: Position): TurnResult {
  return takeTurn(state, { underwater: true }, (turn) => {
    if (!state.dive) return "notHere";
    if (state.dive.y < -DIVE.boarding) return "tooDeep";
    if (at) turn.state.position = { x: at.x, z: at.z };
    comeUp(turn);
  });
}

/** Kolejne sekundy w zalanym tunelu. `under` mówi, czy sufit jest pod wodą. Zegar i zmęczenie liczy `paddle`. */
export function holdBreath(state: GameState, seconds: number, under: boolean): TurnResult {
  return takeTurn(state, { underwater: true }, (turn) => {
    if (!turn.state.tunnel) return "notHere";
    turn.state.tunnel.under = under;
    breathe(turn, seconds);
  });
}

/** Czas mijający pod wodą, w sekundach. Bez rurki oddycha się tylko tuż pod powierzchnią. */
export function swim(state: GameState, seconds: number): TurnResult {
  return takeTurn(state, { minutes: seconds * CLOCK.perSecond, effort: "swim", underwater: true }, (turn) => {
    if (!state.dive) return "notHere";
    breathe(turn, seconds);
  });
}
