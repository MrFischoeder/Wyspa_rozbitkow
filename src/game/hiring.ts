import type { Trade } from "./data/captives";
import { orders, type Order } from "./data/crew";
import { tendFires, bedOf, freeBeds, giveBed, hiringProblem, isAtBase } from "./crew";
import { inVillage } from "./tribe";
import { takeTurn, type TurnResult } from "./turn";
import type { GameState } from "./state";

// Zapraszanie wolnych ludzi do bazy i dzielenie pracy.

/** Zaproszony płynie łodzią osady i jest na miejscu o świcie. */
export function invite(state: GameState, who: number, skill: Trade): TurnResult {
  return takeTurn(state, {}, (turn) => {
    if (!inVillage(state) || !state.freed.includes(who) || state.crew.some((one) => one.who === who)) return "notHere";
    const problem = hiringProblem(state);
    if (problem) return problem;
    giveBed(turn.state, who, freeBeds(turn.state)[0]);
    turn.state.crew.push({ who, job: skill, sulk: 0, from: state.day + 1, made: [] });
    turn.events.push({ type: "crewJoined", who });
  });
}
const atHome = (state: GameState) => state.site === null && state.sailing === null && state.position !== null && isAtBase(state, state.position);
/** Zmienia zajęcie. W warsztacie trzeba jeszcze powiedzieć, co robić. */
export function assign(state: GameState, who: number, job: Trade | null, order?: Order): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const one = turn.state.crew.find((worker) => worker.who === who);
    if (!one || !atHome(state) || (order && !orders.includes(order))) return "notHere";
    one.job = job;
    delete one.idle;
    if (order) one.order = order;
    // Do ognia zagląda od razu.
    if (job === "fire") tendFires(turn);
  });
}
/** Przydziela łóżko: pierwsze wolne, a kto już ma swoje, dostaje następne. */
export function assignBed(state: GameState, who: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const one = turn.state.crew.find((worker) => worker.who === who);
    if (!one || !atHome(state)) return "notHere";
    const own = bedOf(turn.state, who), free = freeBeds(turn.state), from = own ? turn.state.stores.indexOf(own) : -1;
    if (!free.length) return "needsBed";
    giveBed(turn.state, who, free.find((bed) => turn.state.stores.indexOf(bed) > from) ?? free[0]);
    if (one.why === "bed") { one.sulk = 0; delete one.why; }
    turn.events.push({ type: "bedGiven", who });
  });
}
export function sendAway(state: GameState, who: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    if (!atHome(state) || !state.crew.some((one) => one.who === who)) return "notHere";
    turn.state.crew = turn.state.crew.filter((one) => one.who !== who);
    turn.events.push({ type: "crewLeft", who, asked: true });
  });
}
