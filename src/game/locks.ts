import type { LockId } from "./data/locks";
import { insideKey } from "./data/sites";
import type { TurnResult } from "./effects";
import type { GameState } from "./state";
import { takeTurn } from "./turn";

// Klucze i bramy w lochach oraz wskazówki z gniazd. Klucz nie zajmuje miejsca w plecaku i nie da się go zgubić.

/** Zapisane razem z zabranymi łupami tych lochów, z numerami, których nie ma żadna rzecz. */
const KEYS = 9100, GATES = 9110, HINT = 9200;
export const UNLOCK_WORK = 10;

const has = ({ site, gathered }: GameState, mark: number) => site !== null && (gathered[insideKey(site)]?.includes(mark) ?? false);
export const hasKey = (state: GameState, lock: LockId) => has(state, KEYS + lock);
export const isUnlocked = (state: GameState, lock: LockId) => has(state, GATES + lock);

const mark = ({ state }: TurnResult, id: number) => { const key = insideKey(state.site!); state.gathered[key] = [...(state.gathered[key] ?? []), id]; };
/** Znaleziony klucz. Rzecz z mapy zdejmuje `gather`. */
export const takeKey = (turn: TurnResult, lock: LockId) => { mark(turn, KEYS + lock); turn.events.push({ type: "keyFound", lock }); };

/** Wskazówka z gniazda: od tej chwili wiadomo, gdzie w tych podziemiach leży skarb. */
export const hasHint = (state: GameState) => has(state, HINT);
export const takeHint = (turn: TurnResult) => { mark(turn, HINT); turn.events.push({ type: "hintFound" }); };

/** Otwiera bramę. Od środka wystarczy odsunąć rygiel, więc nikt nie zostanie zamknięty. */
export function unlock(state: GameState, lock: LockId, fromInside: boolean): TurnResult {
  return takeTurn(state, { work: UNLOCK_WORK, effort: "light" }, (turn) => {
    if (state.site === null || isUnlocked(state, lock)) return "notHere";
    if (!fromInside && !hasKey(state, lock)) return "needsKey";
    mark(turn, GATES + lock);
    turn.events.push({ type: "gateOpened", lock });
  });
}
