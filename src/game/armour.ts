import { items, type ArmourSlot, type ItemId } from "./data/items";
import { UPKEEP } from "./data/upkeep";
import type { GameState, InventorySlot } from "./state";

// Co gracz ma na sobie i ile to daje. Zakładanie i zdejmowanie jest w `dressing.ts`, a rany i zużycie liczy `damage` w `effects.ts`.

export const armourSlots: readonly ArmourSlot[] = ["head", "face", "body", "hands", "legs", "feet", "waist", "back", "spare"];
/** Czy to osłona przed ranami, a nie sam sprzęt. */
export const isArmour = (id: ItemId) => items[id].guard !== undefined;
/** Miejsce na ciele, na które się to zakłada. */
export const placeOn = (id: ItemId): ArmourSlot | null => items[id].guard?.slot ?? items[id].on ?? null;
/** Czy gracz ma tę rzecz na sobie. */
export const wears = ({ worn }: Pick<GameState, "worn">, id: ItemId) => armourSlots.some((slot) => worn?.[slot]?.id === id);

/** Punkty stanu: 100 to nowa zwykła rzecz, 300 nowe metalowe narzędzie, a 0 to złamana. */
export const conditionOf = ({ wear = 0 }: Pick<InventorySlot, "wear">) => Math.max(0, UPKEEP.full - wear);
/** Jaka część siły ciosu albo ochrony została rzeczy o tym stanie. */
export const bite = (condition: number) => (condition > UPKEEP.full ? UPKEEP.keen : condition >= UPKEEP.dull ? 1 : UPKEEP.weakest + (1 - UPKEEP.weakest) * (condition / UPKEEP.dull));

/** Ile procent rany zatrzymuje to, co gracz ma na sobie. */
export const protection = (state: Pick<GameState, "worn">) => armourSlots.reduce((sum, slot) => {
  const one = state.worn?.[slot];
  return sum + (one ? (items[one.id].guard?.blocks ?? 0) * bite(conditionOf(one)) : 0);
}, 0);
const guards = (state: Pick<GameState, "worn">) => armourSlots.flatMap((slot) => { const guard = state.worn?.[slot] && items[state.worn[slot].id].guard; return guard ? [guard] : []; });
/** Dodatkowe miejsca w kieszeniach. */
export const pocketsOf = (state: Pick<GameState, "worn">) => guards(state).reduce((sum, { pockets = 0 }) => sum + pockets, 0);
export const isStormProof = (state: Pick<GameState, "worn">) => guards(state).some(({ storm }) => storm);
/** Jaka część rany zostaje po ukąszeniu przez but. */
export const biteLeft = (state: Pick<GameState, "worn">) => guards(state).reduce((left, { snakes = 1 }) => left * snakes, 1);
/** Metal ciągnie w dół podczas pływania. */
export const isHeavy = (state: Pick<GameState, "worn">) => guards(state).some(({ heavy }) => heavy);

/** Co widać na postaci w każdym miejscu. */
export type WornIds = Partial<Record<ArmourSlot, ItemId>>;
export const wornIds = ({ worn }: Pick<GameState, "worn">): WornIds => Object.fromEntries(armourSlots.flatMap((slot) => (worn?.[slot] ? [[slot, worn[slot].id]] : [])));
