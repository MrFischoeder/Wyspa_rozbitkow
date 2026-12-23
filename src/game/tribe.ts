import { items, type ItemId } from "./data/items";
import { amends, gifts, lines, people, TRIBE, VILLAGE_ZONE, type FolkKind } from "./data/tribe";
import { wares } from "./data/market";
import { changeStat, countItem, removeItem, takeTurn, type TurnResult } from "./turn";
import { creatures, type CreatureId } from "./data/creatures";
import { needsList } from "./parts";
import type { GameState } from "./state";

// Stosunki z tubylcami: przywitanie, dary, gościna i przeprosiny. Gniew po napaści wzbudza `fight.ts`.

export const isFolk = (kind: CreatureId): kind is FolkKind => creatures[kind].folk === true;
export const isFriend = ({ tribe }: GameState) => !tribe.angry && tribe.trust >= TRIBE.friend;

/** Czy gracz jest w osadzie na własnych nogach. */
export const inVillage = (state: GameState) => state.zone === VILLAGE_ZONE && state.sailing === null && state.site === null && !state.dive && !state.swimming;
const gain = (state: GameState, amount: number) => { const before = state.tribe.trust; state.tribe.trust = Math.min(TRIBE.most, before + amount); return state.tribe.trust - before; };

/** Czy gracz trzyma w ręce coś, czym bije. Z takim nikt w osadzie nie rozmawia. */
export const isArmed = ({ hand }: GameState) => hand !== null && items[hand].strike !== undefined;

/** Pierwsze przywitanie. */
export function greet(state: GameState): TurnResult {
  return takeTurn(state, { work: TRIBE.work }, (turn) => {
    if (!inVillage(state) || state.tribe.met) return "notHere";
    if (state.tribe.angry) return "tribeAngry";
    if (isArmed(state)) return "weaponOut";
    turn.state.tribe.met = true;
    turn.events.push({ type: "tribeTrust", why: "greeting", gained: gain(turn.state, TRIBE.greeting) });
  });
}

/** Jeden dar dziennie. */
export function give(state: GameState, itemId: ItemId): TurnResult {
  return takeTurn(state, { work: TRIBE.work }, (turn) => {
    const { tribe } = turn.state, worth = gifts[itemId];
    if (!inVillage(state) || !tribe.met || !worth) return "notHere";
    if (tribe.angry) return "tribeAngry";
    if (isArmed(state)) return "weaponOut";
    if (tribe.gave === state.day) return "giftToday";
    if (!removeItem(turn, itemId, 1)) return "missingItem";
    tribe.gave = state.day;
    const friend = isFriend(state);
    turn.events.push({ type: "tribeTrust", why: "gift", gained: gain(turn.state, worth) });
    if (!friend && isFriend(turn.state)) turn.events.push({ type: "tribeFriend" });
  });
}
/** Dary, które gracz ma przy sobie, od najcenniejszego. */
export const giftsOf = (state: GameState): ItemId[] => (Object.keys(gifts) as ItemId[]).filter((id) => countItem(state, id) > 0).sort((a, b) => gifts[b]! - gifts[a]!);

/** Miska gulaszu dla przyjaciela, raz dziennie. */
export function feast(state: GameState): TurnResult {
  return takeTurn(state, { work: TRIBE.work }, (turn) => {
    const { tribe } = turn.state;
    if (!inVillage(state) || !isFriend(state)) return "notHere";
    if (tribe.fed === state.day) return "fedToday";
    tribe.fed = state.day;
    changeStat(turn, "hunger", 60);
    changeStat(turn, "thirst", 40);
    turn.events.push({ type: "tribeFed" });
  });
}

/** Zestaw darów, na który gracza stać. */
export const amendsFor = (state: GameState) => amends.find((set) => needsList(set).every(([id, count]) => countItem(state, id) >= count)) ?? null;
/** Dary na kamieniu przed osadą kończą gniew, ale zaufanie trzeba budować od nowa. */
export function apologize(state: GameState): TurnResult {
  return takeTurn(state, { work: TRIBE.work }, (turn) => {
    const price = amendsFor(state);
    if (!inVillage(state) || !state.tribe.angry) return "notHere";
    if (!price) return "missingItem";
    for (const [id, count] of needsList(price)) removeItem(turn, id, count);
    turn.state.tribe = { trust: 0, met: true, angry: false };
    turn.events.push({ type: "tribePeace" });
  });
}

/** Co mówi ta osoba za `turn`-tym razem. */
export function lineOf(state: GameState, person: number, turn: number): string {
  const { role } = people[person]!, all = [...(isFriend(state) ? lines.friend : []), ...lines[role], ...lines.all];
  return all[(turn + person) % all.length]!;
}

const isGoodMarket = (value: unknown) => {
  if (value === undefined) return true;
  if (typeof value !== "object" || value === null) return false;
  const { day, bought, earned } = value as Record<string, unknown>;
  return Number.isInteger(day) && typeof earned === "number" && earned >= 0 && typeof bought === "object" && bought !== null && Object.entries(bought).every(([ware, count]) => Object.hasOwn(wares, ware) && Number.isInteger(count) && count > 0);
};
/** Zapis: czy stosunki z osadą mają sens. */
export function isGoodTribe(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  const { trust, met, angry, gave, fed, market } = value as Record<string, unknown>, day = (o: unknown) => o === undefined || (Number.isInteger(o) && (o as number) >= 1);
  return typeof trust === "number" && trust >= 0 && trust <= TRIBE.most && typeof met === "boolean" && typeof angry === "boolean" && day(gave) && day(fed) && isGoodMarket(market);
}
