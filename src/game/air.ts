import { DIVE } from "./data/balance";
import type { GameState, InventorySlot } from "./state";

// Butle tlenowe. Każda leży osobno i sama pamięta, ile ma powietrza: `wear` to zużyta część w procentach, 0 to pełna, a 100 pusta.

type Tank = Pick<InventorySlot, "wear">;
/** Ile sekund powietrza jest w butli. */
export const airIn = ({ wear = 0 }: Tank) => (DIVE.tank * (100 - wear)) / 100;
export const tanksIn = (list: readonly InventorySlot[]) => list.filter(({ id }) => id === "airTank");
/** Butle na plecach. Tylko z nich da się oddychać. */
export const tanksOn = ({ worn }: Pick<GameState, "worn">): InventorySlot[] => [worn?.back, worn?.spare].flatMap((one) => (one ? [one] : []));
export const tankAir = (list: readonly InventorySlot[]) => tanksIn(list).reduce((sum, one) => sum + airIn(one) * one.quantity, 0);
/** Warto ją dopełnić. */
export const isLow = ({ wear = 0 }: Tank) => wear >= 1;
export const fullTank = (tank: InventorySlot) => { delete tank.wear; };
/** Butla, z której się teraz oddycha: najpierw ta, w której zostało najmniej. */
export const nextTank = (list: readonly InventorySlot[]): InventorySlot | undefined => tanksIn(list).filter((one) => airIn(one) > 0).sort((a, b) => airIn(a) - airIn(b))[0];
/** Bierze z butli powietrze na tyle sekund. */
export function useAir(tank: InventorySlot, seconds: number): void {
  const left = airIn(tank) - seconds;
  tank.wear = left < 0.001 ? 100 : 100 - (left / DIVE.tank) * 100;
}
/** Ustawia butle na liście tak, żeby pierwsze szły pełne albo puste. Inne rzeczy zostają na swoich miejscach. */
export function sortTanks(list: InventorySlot[], first: "full" | "empty"): void {
  const sorted = tanksIn(list).sort((a, b) => (first === "full" ? airIn(b) - airIn(a) : airIn(a) - airIn(b)));
  list.forEach((one, i) => { if (one.id === "airTank") list[i] = sorted.shift()!; });
}
/** „120 s, 42 s, pusta” */
export const airText = (list: readonly InventorySlot[]) => tanksIn(list).sort((a, b) => airIn(b) - airIn(a)).map((one) => (airIn(one) > 0 ? `${Math.ceil(airIn(one))} s` : "pusta")).join(", ");
