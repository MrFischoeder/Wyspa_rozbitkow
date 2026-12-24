import { items, type ArmourSlot, type ItemId } from "./data/items";
import { UPKEEP } from "./data/upkeep";
import type { GameState, InventorySlot } from "./state";

// Co gracz ma na sobie i ile to daje. Zakładanie i zdejmowanie jest w `dressing.ts`, a rany i zużycie liczy `damage` w `effects.ts`.

export const armourSlots: readonly ArmourSlot[] = ["body", "head", "feet"];
export const isArmour = (id: ItemId) => items[id].guard !== undefined;

/** Punkty stanu: 100 to nowa zwykła rzecz, 300 nowe metalowe narzędzie, a 0 to złamana. */
export const conditionOf = ({ wear = 0 }: Pick<InventorySlot, "wear">) => Math.max(0, UPKEEP.full - wear);
/** Jaka część siły ciosu albo ochrony została rzeczy o tym stanie. */
export const bite = (condition: number) => (condition > UPKEEP.full ? UPKEEP.keen : condition >= UPKEEP.dull ? 1 : UPKEEP.weakest + (1 - UPKEEP.weakest) * (condition / UPKEEP.dull));

/** Ile procent rany zatrzymuje to, co gracz ma na sobie. */
export const protection = (state: Pick<GameState, "worn">) => armourSlots.reduce((sum, slot) => {
  const one = state.worn?.[slot];
  return sum + (one ? items[one.id].guard!.blocks * bite(conditionOf(one)) : 0);
}, 0);
const guards = (state: Pick<GameState, "worn">) => armourSlots.flatMap((slot) => { const one = state.worn?.[slot]; return one ? [items[one.id].guard!] : []; });
/** Dodatkowe miejsca w kieszeniach. */
export const pocketsOf = (state: Pick<GameState, "worn">) => guards(state).reduce((sum, { pockets = 0 }) => sum + pockets, 0);
export const isStormProof = (state: Pick<GameState, "worn">) => guards(state).some(({ storm }) => storm);
/** Jaka część rany zostaje po ukąszeniu przez but. */
export const biteLeft = (state: Pick<GameState, "worn">) => guards(state).reduce((left, { snakes = 1 }) => left * snakes, 1);
/** Metal ciągnie w dół podczas pływania. */
export const isHeavy = (state: Pick<GameState, "worn">) => armourSlots.some((slot) => { const one = state.worn?.[slot]; return one !== undefined && items[one.id].guard!.heavy === true; });
