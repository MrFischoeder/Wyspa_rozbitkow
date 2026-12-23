import type { ItemId } from "./data/items";
import { isTrap, preys, TRAPPING, traps, type PreyId, type TrapId } from "./data/traps";
import { zoneAt } from "./data/zones";
import { chance, isNear, randomInt, type TurnResult } from "./effects";
import type { Building, GameState, TrapState } from "./state";

// Co dzieje się z pułapkami bez gracza: łapią o świcie i o zmroku. Bez akcji, bo woła to zegar.

type Set = Building & { id: TrapId; trap: TrapState };
export const isSet = (one: Building): one is Set => isTrap(one.id) && one.trap !== undefined;

/** Szansa pułapki na najbliższe pół doby. Zepsuta i pełna nie łapie. */
export function trapChance(state: GameState, one: Set): number {
  if (one.trap.left <= 0 || one.trap.prey) return 0;
  const same = state.buildings.filter(({ id, zone }) => id === one.id && zone === one.zone).length, { chance: bare, baited } = traps[one.id];
  return (one.trap.bait ? baited : bare) / (1 + TRAPPING.crowd * (same - 1));
}

/** Pół doby minęło: jedne pułapki coś złapały, a z innych zdobycz przepadła. */
export function springTraps(turn: TurnResult, stormy = false): void {
  const { state } = turn;
  for (const one of state.buildings) {
    if (!isSet(one)) continue;
    const { trap, id } = one;
    if (trap.prey && state.day - (trap.since ?? state.day) >= TRAPPING.keeps) {
      delete trap.prey;
      delete trap.since;
    }
    // Sztorm rwie sieci i przewraca klatki.
    if (stormy && traps[id].sea) trap.left = Math.max(0, trap.left - 1);
    const odds = trapChance(state, one), list = traps[id].preys[zoneAt(one.zone).biome] ?? [];
    if (odds === 0 || list.length === 0 || !chance(turn, odds)) continue;
    trap.prey = list[randomInt(turn, 0, list.length - 1)]!;
    trap.since = state.day;
    trap.left--;
    delete trap.bait;
    if (state.site === null && isNear(state, one)) turn.events.push({ type: "trapSprung", trap: id, prey: trap.prey });
  }
}

/** Wyjmuje zdobycz z pułapki i losuje, co z niej jest. */
export function takePrey(turn: TurnResult, trap: TrapState): [ItemId, number][] {
  const { prey } = trap;
  delete trap.prey;
  delete trap.since;
  return prey ? preys[prey].gives.map(({ id, min, max }) => [id, randomInt(turn, min, max)]) : [];
}

/** Zapis: czy stan pułapki ma sens. */
export function isGoodTrap(id: string, value: unknown): boolean {
  if (!isTrap(id)) return value === undefined;
  if (typeof value !== "object" || value === null) return false;
  const { left, bait, prey, since } = value as Record<string, unknown>;
  return Number.isInteger(left) && (left as number) >= 0 && (left as number) <= traps[id].uses && (bait === undefined || bait === true) &&
    (prey === undefined ? since === undefined : Object.hasOwn(preys, prey as PreyId) && Number.isInteger(since) && (since as number) >= 1);
}
