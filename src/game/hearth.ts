import { HEARTH } from "./data/balance";
import type { ItemId } from "./data/items";
import type { BuildingId } from "./data/recipes";
import { isHot, isNear, type TurnResult } from "./effects";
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
/** Od najkrócej palącego się, bo drobne kawałki znikają pierwsze. */
const bySize = [...logs].sort((a, b) => HEARTH.logs[a] - HEARTH.logs[b]);
/** Ile kawałków widać w ogniu. Ogień ze starego zapisu nie pamięta, czym się pali, więc liczy się w patykach. */
export function pileIn(one: Building): Partial<Record<Log, number>> {
  const fuel = fuelIn(one), pile = { ...one.pile }, minutes = () => bySize.reduce((sum, log) => sum + (pile[log] ?? 0) * HEARTH.logs[log], 0);
  for (const log of bySize) while ((pile[log] ?? 0) > 0 && minutes() - HEARTH.logs[log] >= fuel - 0.01) pile[log]!--;
  const short = Math.ceil((fuel - minutes() - 0.01) / HEARTH.logs.stick);
  if (short > 0) pile.stick = (pile.stick ?? 0) + short;
  return Object.fromEntries(Object.entries(pile).filter(([, count]) => count > 0));
}
/** Ile takich kawałków jeszcze wejdzie. */
export function mostLogs(one: Building, log: Log): number {
  const now = { ...one };
  let count = 0;
  while (fits(now, log)) { now.fuel = Math.min(HEARTH.holds, fuelIn(now) + HEARTH.logs[log]); count++; }
  return count;
}
export const lay = (one: Building, log: Log): void => {
  const pile = pileIn(one);
  one.fuel = Math.min(HEARTH.holds, fuelIn(one) + HEARTH.logs[log]);
  one.pile = { ...pile, [log]: (pile[log] ?? 0) + 1 };
};

/** Danie w garnku dochodzi tylko nad ogniem. Gotowe czeka na gracza i nigdy się nie przypala. */
function simmer(turn: TurnResult, one: Building, minutes: number, near: boolean): void {
  const { pot } = one;
  if (!pot?.dish || !pot.left) return;
  pot.left = Math.max(0, pot.left - minutes);
  if (pot.left === 0) turn.events.push({ type: "potReady", itemId: pot.dish.id, near });
}
/** Wypala drewno we wszystkich ogniskach. */
export function burnHearths(turn: TurnResult, minutes: number): void {
  for (const one of turn.state.buildings) {
    if (!isHot(one)) continue;
    const before = burnsFor(one), after = before - minutes, near = isNear(turn.state, one);
    simmer(turn, one, Math.min(minutes, before), near);
    one.fuel = Math.max(0, after * pace(one.id));
    if (after <= 0) { one.fuel = 0; one.cold = true; delete one.pile; turn.events.push({ type: "fireOut", near }); }
    else if (before > HEARTH.low && after <= HEARTH.low) turn.events.push({ type: "fireLow", near });
  }
}
