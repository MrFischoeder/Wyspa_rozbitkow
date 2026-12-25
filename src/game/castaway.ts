import { CLOCK, MAX_STAT, START } from "./data/balance";
import { stores } from "./data/stores";
import type { GameState, Place } from "./state";

// Co się dzieje po śmierci. Zasadę wybiera gracz na początku gry.

/** Po śmierci na plaży budzi się następny rozbitek. Bez tej zasady śmierć kończy grę. */
export const heirsAllowed = (state: GameState) => state.heirs !== undefined;

/**
 * Następny rozbitek: budzi się o świcie następnego dnia na plaży, bez niczego poza tym, z czym zaczyna każdy.
 * Wyspa, budowle, pojemniki, odkryta mapa i księga receptur zostają. Kto się budzi, wybiera gracz. Rzeczy poprzednika czekają w `spot`,
 * a tratwa, którą płynął, wraca tam, skąd wypłynęła.
 */
export function nextCastaway(state: GameState, spot: Place): GameState {
  const { hearty: _hearty, ailments: _ailments, forecast: _forecast, look: _look, worn, ...kept } = state, left = [...Object.values(worn ?? {}), ...state.inventory].slice(0, stores.bundle.slots).map(({ back: _back, ...slot }) => slot);
  return {
    ...kept,
    status: "playing",
    heirs: (state.heirs ?? 0) + 1,
    day: state.day + 1,
    minute: CLOCK.dawn,
    zone: START.zone,
    site: null, sailing: null, dive: null, tunnel: null, position: null, hand: null, offhand: null,
    swimming: false, bitten: false,
    air: 0, light: 0, charge: 0,
    health: MAX_STAT, hunger: MAX_STAT, thirst: MAX_STAT, stamina: MAX_STAT,
    inventory: START.items.map((slot) => ({ ...slot })),
    stores: left.length ? [...state.stores, { kind: "bundle", items: left, ...spot }] : state.stores,
  };
}
