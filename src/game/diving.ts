import { CLOCK, DIVE, WORK } from "./data/balance";
import { weathers } from "./data/weather";
import { isDiveSpot } from "./data/wrecks";
import type { GameState, Position } from "./state";
import { breathe, comeUp, takeTurn, type TurnResult } from "./turn";

/** Skok pod wodę z tratwy albo wpław. `origin` to punkt zero wraku na mapie: dzięki niemu wrak leży pod wodą tam, gdzie widać go z góry. `wreck` to wrak albo kwadrat dna. O odległość od wraku i brzegu dba świat. */
export function dive(state: GameState, wreck: number, origin?: Position): TurnResult {
  return takeTurn(state, { work: WORK.dive, underwater: state.swimming && !state.dive }, (turn) => {
    if (state.site !== null || (state.sailing === null && !state.swimming)) return "notAtSea";
    if (!isDiveSpot(wreck) || !state.position) return "notHere";
    if (weathers[state.weather].moveDamage > 0) return "roughSea";
    turn.state.dive = { wreck, y: -DIVE.surface, breath: DIVE.lungs, from: origin ? { x: origin.x, z: origin.z } : { ...state.position } };
    // Tratwa staje na kotwicy w punkcie zero, a pływak nurkuje dokładnie tam, gdzie jest.
    turn.state.position = origin && state.swimming ? { x: state.position.x - origin.x, z: state.position.z - origin.z } : { x: 0, z: 0 };
    turn.events.push({ type: "dived", wreck });
  });
}

/** Powrót na tratwę. Kto nurkował wpław, wypływa w punkcie `at`. */
export function climbAboard(state: GameState, at?: Position): TurnResult {
  return takeTurn(state, { work: WORK.climbAboard, underwater: true }, (turn) => {
    if (!state.dive) return "notHere";
    if (state.dive.y < -DIVE.boarding) return "tooDeep";
    if (at && state.swimming) turn.state.dive!.from = at;
    comeUp(turn);
  });
}

/** Głowa nad wodą: nurek płynie dalej wpław z miejsca `at`. Tratwa, z której skoczył, stoi na kotwicy tam, gdzie ją zostawił. */
export function emerge(state: GameState, at: Position, turn = 0): TurnResult {
  return takeTurn(state, { underwater: true }, (result) => {
    const { state: next } = result;
    if (!state.dive || !next.dive) return "notHere";
    if (state.dive.y < -DIVE.boarding) return "tooDeep";
    if (state.sailing !== null) {
      Object.assign(next.boats[state.sailing]!, { x: state.dive.from.x, z: state.dive.from.z, turn });
      next.sailing = null;
      next.swimming = true;
    }
    next.dive.from = at;
    comeUp(result);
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
