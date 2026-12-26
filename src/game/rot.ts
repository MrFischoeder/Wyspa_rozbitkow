import { carcasses, HIDES, isCarcass } from "./data/carcasses";
import { countIn, bagRoom, put, takeFrom, type TurnResult } from "./effects";
import type { Building } from "./state";

// Co świt robi ze skórami i tuszami. Bez akcji, bo woła to zegar.

/** Surowa skóra wytrzymuje dwa świty: po pierwszym zaczyna gnić, po drugim jest do wyrzucenia. */
export function ageHides({ state, events }: TurnResult): void {
  let going = 0, gone = 0;
  for (const list of [state.inventory, ...state.stores.map((store) => store.items), ...state.boats.flatMap((boat) => [boat.cargo, ...(boat.packs ?? []).map((pack) => pack.items)])]) {
    gone += takeFrom(list, "oldHide", countIn(list, "oldHide"));
    const fresh = takeFrom(list, "rawHide", countIn(list, "rawHide"));
    if (fresh) put(list, "oldHide", fresh);
    going += fresh;
  }
  state.dropped = state.dropped.flatMap((one) => (one.itemId === "oldHide" ? [] : [one.itemId === "rawHide" ? { ...one, itemId: "oldHide" as const } : one]));
  if (going || gone) events.push({ type: "hidesRot", going, gone });
}

/** Tusza nie doczeka rana: zostają z niej kości. */
export function rotCarcasses({ state, events }: TurnResult): void {
  const { carrying } = state;
  if (carrying && isCarcass(carrying)) {
    const bones = Math.min(carcasses[carrying].bones, bagRoom(state, "bone"));
    state.carrying = null;
    if (bones) put(state.inventory, "bone", bones);
    events.push({ type: "foodSpoiled", itemId: carrying, quantity: 1 });
  }
  if (state.dropped.some(({ itemId }) => isCarcass(itemId))) state.dropped = state.dropped.map((one) => (isCarcass(one.itemId) ? { itemId: "bone", site: one.site, x: one.x, y: one.y, z: one.z, quantity: carcasses[one.itemId].bones } : one));
}

export const isDry = ({ hides }: Building) => hides !== undefined && hides.dried >= HIDES.days;
/** Skóry na stojakach schną tylko w suchy dzień. */
export function dryHides(buildings: Building[], rainy: boolean): void {
  if (!rainy) for (const { hides } of buildings) if (hides) hides.dried = Math.min(HIDES.days, hides.dried + 1);
}
/** Zapis: czy to, co wisi na stojaku, ma sens. */
export function isGoodRack(id: string, value: unknown): boolean {
  if (value === undefined) return true;
  if (id !== "rack" || typeof value !== "object" || value === null) return false;
  const { count, dried } = value as Record<string, unknown>;
  return Number.isInteger(count) && (count as number) >= 1 && (count as number) <= HIDES.rack && Number.isInteger(dried) && (dried as number) >= 0 && (dried as number) <= HIDES.days;
}
