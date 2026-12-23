import { captives, CAPTIVES } from "./data/captives";
import type { ItemId } from "./data/items";
import { MARKET, wanted, wares } from "./data/market";
import { TRIBE } from "./data/tribe";
import { isArmed, isFriend, inVillage } from "./tribe";
import { countItem, removeItem, stow, takeTurn, type Rejection, type TurnResult } from "./turn";
import type { GameState } from "./state";

// Handel z osadą i wykup jeńców. Płaci się monetami i perłami, które gracz ma przy sobie.

/** Majątek gracza w monetach. */
export const wealth = (state: GameState) => countItem(state, "gold") + countItem(state, "pearl") * MARKET.pearl;
/** Cena po zniżce dla przyjaciela. */
export const priceFor = (state: GameState, price: number) => (isFriend(state) ? Math.max(1, Math.ceil((price * MARKET.friend) / 100)) : price);

/** Płaci najpierw monetami, potem perłami. Resztę z pereł dostaje w monetach. */
function pay(turn: TurnResult, price: number): boolean {
  if (wealth(turn.state) < price) return false;
  const coins = Math.min(price, countItem(turn.state, "gold")), pearls = Math.ceil((price - coins) / MARKET.pearl);
  if (coins) removeItem(turn, "gold", coins);
  if (pearls) removeItem(turn, "pearl", pearls);
  const change = coins + pearls * MARKET.pearl - price;
  if (change) stow(turn, "gold", change);
  return true;
}

/** Czy osada chce teraz handlować. */
function unwilling(state: GameState): Rejection | null {
  if (!inVillage(state) || !state.tribe.met) return "notHere";
  return state.tribe.angry ? "tribeAngry" : isArmed(state) ? "weaponOut" : state.tribe.trust < MARKET.from ? "noTrust" : null;
}
/** Dzisiejsze zakupy. Każdego dnia zaczynają się od nowa. */
const today = ({ tribe, day }: GameState) => (tribe.market?.day === day ? tribe.market : { day, bought: {}, earned: 0 });
/** Ile porcji towaru zostało na dziś. */
export const leftOf = (state: GameState, ware: number) => wares[ware]!.daily - (today(state).bought[ware] ?? 0);
export const purseOf = (state: GameState) => MARKET.purse - today(state).earned;

export function buy(state: GameState, ware: number): TurnResult {
  return takeTurn(state, { work: TRIBE.work }, (turn) => {
    const one = wares[ware], no = unwilling(state);
    if (no || !one) return no ?? "notHere";
    if (leftOf(state, ware) <= 0) return "soldOut";
    if (!pay(turn, priceFor(state, one.price))) return "tooPoor";
    if (stow(turn, one.id, one.count) < one.count) return "inventoryFull";
    const market = today(state);
    turn.state.tribe.market = { ...market, bought: { ...market.bought, [ware]: (market.bought[ware] ?? 0) + 1 } };
    turn.events.push({ type: "bought", itemId: one.id, quantity: one.count });
  });
}
export function sell(state: GameState, id: ItemId): TurnResult {
  return takeTurn(state, { work: TRIBE.work }, (turn) => {
    const no = unwilling(state), price = wanted[id];
    if (no || !price) return no ?? "notHere";
    if (purseOf(state) < price) return "emptyPurse";
    if (!removeItem(turn, id, 1)) return "missingItem";
    if (stow(turn, "gold", price) < price) return "inventoryFull";
    const market = today(state);
    turn.state.tribe.market = { ...market, earned: market.earned + price };
    turn.events.push({ type: "sold", itemId: id, coins: price });
  });
}

/** Jeńcy, którzy są teraz w zagrodzie. */
export const heldNow = (state: Pick<GameState, "day" | "freed">): number[] => captives.flatMap(({ price }, who) => (price && who < CAPTIVES.first + Math.floor((state.day - 1) / CAPTIVES.every) && !state.freed.includes(who) ? [who] : []));
/** Wykupiony jest od razu wolny. Zostaje w osadzie jako gość, dopóki gracz nie ma dla niego miejsca u siebie. */
export function ransom(state: GameState, who: number): TurnResult {
  return takeTurn(state, { work: TRIBE.work }, (turn) => {
    const no = unwilling(state);
    if (no || !heldNow(state).includes(who)) return no ?? "notHere";
    if (!isFriend(state)) return "notFriend";
    if (!pay(turn, captives[who]!.price)) return "tooPoor";
    turn.state.freed.push(who);
    turn.events.push({ type: "captiveFreed", who });
  });
}
