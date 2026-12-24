import { AILMENTS } from "./data/balance";
import type { Ailment } from "./data/items";
import type { DamageCause, TurnResult } from "./effects";

// Krwawienie i jad: powoli zabierają zdrowie, aż same miną albo ktoś użyje leku. Bez akcji, bo woła to `effects.ts` i `turn.ts`.

const kinds = Object.keys(AILMENTS.lasts) as Ailment[];
/** Ciosy, od których się nie krwawi: jad, wypadki i wszystko, na co nie pomaga pancerz. */
const BLUNT: ReadonlySet<DamageCause> = new Set(["snake", "treeSnake", "viper", "spider", "jellyfish", "vent", "eruption", "dark", "sea", "drowning", "worn", "storm", "hunger", "thirst"]);
const VENOM: ReadonlySet<DamageCause> = new Set(["snake", "treeSnake", "viper", "spider"]);

/** Jaka dolegliwość zostaje po takiej ranie. */
export const ailmentOf = (cause: DamageCause, amount: number): Ailment | null => (VENOM.has(cause) ? (amount >= AILMENTS.bite ? "venom" : null) : !BLUNT.has(cause) && amount >= AILMENTS.deep ? "bleeding" : null);

export function fallIll(turn: TurnResult, kind: Ailment): void {
  const { state } = turn, fresh = !state.ailments?.[kind];
  state.ailments = { ...state.ailments, [kind]: AILMENTS.lasts[kind] };
  if (fresh) turn.events.push({ type: "ailing", kind });
}

export function cure(turn: TurnResult, cured: readonly Ailment[]): void {
  const { ailments } = turn.state;
  for (const kind of cured) if (ailments?.[kind]) { delete ailments[kind]; turn.events.push({ type: "cured", kind }); }
  if (ailments && Object.keys(ailments).length === 0) delete turn.state.ailments;
}

/** Mija czas: dolegliwości zabierają zdrowie, ale same nigdy nie zabijają. */
export function ail(turn: TurnResult, minutes: number): void {
  const { state } = turn;
  for (const kind of kinds) {
    const left = state.ailments?.[kind];
    if (!left) continue;
    state.health = Math.max(Math.min(state.health, AILMENTS.floor), state.health - (AILMENTS.perHour[kind] * Math.min(left, minutes)) / 60);
    if (left > minutes) state.ailments![kind] = left - minutes;
    else cure(turn, [kind]);
  }
}
