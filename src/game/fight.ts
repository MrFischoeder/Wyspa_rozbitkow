import { randomInt, armor, bagRoom, chance, damage, put, useTool, type TurnResult } from "./effects";
import { creatures, FIGHT, FIST, type CreatureId } from "./data/creatures";
import { items } from "./data/items";
import { placeKey, type GameState } from "./state";
import { takeTurn } from "./turn";

/** Stworzenie na mapie: numer liczony w heksie albo we wnętrzu. */
export interface Beast { id: number; kind: CreatureId; zone?: number }

const keyOf = (state: GameState, { zone }: Beast) => (state.site !== null || state.dive ? placeKey(state) : zone ?? placeKey(state));
/** Ile zdrowia straciło już to stworzenie. */
export const hurtOf = (state: GameState, beast: Beast) => state.hunted[keyOf(state, beast)]?.find(({ id }) => id === beast.id)?.hurt ?? 0;
/** Zdrowie stworzenia w procentach. */
export const vigor = (state: GameState, beast: Beast) => { const { threat } = creatures[beast.kind]; return threat ? Math.max(0, Math.ceil((1 - hurtOf(state, beast) / threat.health) * 100)) : 100; };
/** Numery pokonanych stworzeń, które jeszcze nie wróciły w miejsce o tym kluczu. */
export const slainAt = (state: GameState, key: number, kindOf: (id: number) => CreatureId | undefined) =>
  (state.hunted[key] ?? []).filter(({ id, hurt }) => hurt >= (creatures[kindOf(id) ?? "crab"].threat?.health ?? Infinity)).map(({ id }) => id);

/** Dzień, który nigdy nie przyjdzie. */
export const NEVER = 1_000_000;

/** Gracz uderza tym, co trzyma, albo pięścią. Rany groźnych stworzeń goją się do rana, a pokonane na lądzie wracają po kilku dniach. */
export function hitCreature(state: GameState, beast: Beast): TurnResult {
  const { threat } = creatures[beast.kind];
  return takeTurn(state, { work: FIGHT.work, stamina: FIGHT.stamina, underwater: true }, (turn) => {
    if (!threat || hurtOf(state, beast) >= threat.health) return "alreadyGathered";
    const next = turn.state, weapon = next.hand, power = (weapon && items[weapon].strike) || FIST;
    if (weapon && items[weapon].strike) useTool(turn, weapon, 1);
    const list = (next.hunted[keyOf(next, beast)] ??= []), known = list.find(({ id }) => id === beast.id), one = known ?? { id: beast.id, hurt: 0, day: 0 };
    if (!known) list.push(one);
    one.hurt += randomInt(turn, Math.round(power * 0.8), Math.round(power * 1.2));
    one.day = next.day + 1;
    if (one.hurt < threat.health) return void turn.events.push({ type: "creatureHit", kind: beast.kind, left: vigor(next, beast) });
    // W przeszukanych podziemiach i wrakach nic nowego się nie pojawia.
    one.day = next.site !== null || next.dive ? NEVER : next.day + threat.returnDays;
    turn.events.push({ type: "creatureSlain", kind: beast.kind });
    for (const { id, chance: percent } of threat.loot) if (chance(turn, percent) && bagRoom(next, id) > 0) {
      put(next.inventory, id, 1);
      turn.events.push({ type: "itemFound", itemId: id, quantity: 1 });
    }
  });
}

/** Stworzenie dosięgło gracza. Broń w ręce osłabia ranę. */
export function sufferBite(state: GameState, kind: CreatureId): TurnResult {
  const { threat } = creatures[kind];
  return takeTurn(state, { underwater: true }, (turn) => {
    if (!threat) return "alreadyGathered";
    const { hand } = turn.state, strength = randomInt(turn, threat.minDamage, threat.maxDamage);
    damage(turn, Math.max(1, Math.round(strength * (hand ? armor(hand) : 1))), kind);
  });
}
