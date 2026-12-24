import { HEARTH } from "./data/balance";
import type { ItemId } from "./data/items";
import type { BuildingId } from "./data/recipes";
import { burns, isHearth, isNear, type TurnResult } from "./effects";
import type { Building } from "./state";

// Drewno w ognisku: ile go jest, jak szybko się wypala i kiedy ogień gaśnie. Bez akcji, bo woła to zegar.

export type Log = keyof typeof HEARTH.logs;
/** Czym się pali, od najdrobniejszego. */
export const logs = Object.keys(HEARTH.logs) as Log[];
export const isLog = (id: ItemId): id is Log => Object.hasOwn(HEARTH.logs, id);
const pace = (id: BuildingId): number => HEARTH.spends[id as keyof typeof HEARTH.spends] ?? 1;

/** Ile drewna leży w ognisku. Budowla bez tej liczby jest pełna. */
export const fuelIn = ({ fuel }: Building): number => fuel ?? HEARTH.holds;
/** Na ile minut gry starczy drewna. */
export const burnsFor = (one: Building): number => fuelIn(one) / pace(one.id);
/** Czy zmieści się jeszcze taki kawałek. Ostatni może trochę wystawać. */
export const fits = (one: Building, log: Log): boolean => HEARTH.holds - fuelIn(one) >= HEARTH.logs[log] / 2;
export const lay = (one: Building, log: Log): void => { one.fuel = Math.min(HEARTH.holds, fuelIn(one) + HEARTH.logs[log]); };

/** Wypala drewno we wszystkich ogniskach. */
export function burnHearths(turn: TurnResult, minutes: number): void {
  for (const one of turn.state.buildings) {
    if (!isHearth(one.id) || !burns(one)) continue;
    const before = burnsFor(one), after = before - minutes, near = isNear(turn.state, one);
    one.fuel = Math.max(0, after * pace(one.id));
    if (after <= 0) { one.fuel = 0; one.cold = true; turn.events.push({ type: "fireOut", near }); }
    else if (before > HEARTH.low && after <= HEARTH.low) turn.events.push({ type: "fireLow", near });
  }
}
