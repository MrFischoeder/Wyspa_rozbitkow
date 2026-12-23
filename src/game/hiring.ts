import type { Trade } from "./data/captives";
import { CREW, orders, type Order } from "./data/crew";
import { foodIn, granaryOf, isAtBase, roofs } from "./crew";
import { inVillage } from "./tribe";
import { takeTurn, type Rejection, type TurnResult } from "./turn";
import type { GameState } from "./state";

// Zapraszanie wolnych ludzi do bazy i dzielenie pracy.

/** Czego brakuje w bazie, żeby ktoś chciał w niej zamieszkać. */
export function hiringProblem(state: GameState): Rejection | null {
  const heart = granaryOf(state);
  return !heart ? "needsGranary" : roofs(state).length <= state.crew.length ? "needsRoof" : foodIn(heart.items) < CREW.eats * (state.crew.length + 1) ? "needsStock" : null;
}
/** Zaproszony płynie łodzią osady i jest na miejscu o świcie. */
export function invite(state: GameState, who: number, skill: Trade): TurnResult {
  return takeTurn(state, {}, (turn) => {
    if (!inVillage(state) || !state.freed.includes(who) || state.crew.some((one) => one.who === who)) return "notHere";
    const problem = hiringProblem(state);
    if (problem) return problem;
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
  });
}
export function sendAway(state: GameState, who: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    if (!atHome(state) || !state.crew.some((one) => one.who === who)) return "notHere";
    turn.state.crew = turn.state.crew.filter((one) => one.who !== who);
    turn.events.push({ type: "crewLeft", who, asked: true });
  });
}
