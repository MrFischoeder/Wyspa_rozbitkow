import { SAVE_VERSION, loadGame, type SaveStore } from "./save";
import type { GameState } from "./state";

/** Miejsca na zapisy robione przez gracza. Trwająca gra zapisuje się sama osobno, pod `SAVE_KEY`. */
export const SLOT_COUNT = 5;
export const slotKey = (slot: number) => `wyspa-rozbitkow.save.${slot}`;

export interface SavedGame { state: GameState; /** Kiedy gracz zapisał, w milisekundach. */ at: number }

/** Zapisana gra z danego miejsca albo null, gdy jest puste lub uszkodzone. */
export function readSlot(store: SaveStore, slot: number): SavedGame | null {
  const state = loadGame(store, slotKey(slot));
  if (!state) return null;
  const { at } = JSON.parse(store.getItem(slotKey(slot))!) as { at?: unknown };
  return { state, at: typeof at === "number" ? at : 0 };
}

export const readSlots = (store: SaveStore): (SavedGame | null)[] => Array.from({ length: SLOT_COUNT }, (_, slot) => readSlot(store, slot));

/** Zapisuje kopię gry. Zwraca false, gdy w przeglądarce nie ma już miejsca albo gra się skończyła. */
export function writeSlot(store: SaveStore, slot: number, state: GameState, at: number): boolean {
  if (state.status !== "playing" || slot < 0 || slot >= SLOT_COUNT) return false;
  try {
    store.setItem(slotKey(slot), JSON.stringify({ version: SAVE_VERSION, at, state }));
    return true;
  } catch {
    return false;
  }
}

/** Śmierć w trybie realistycznym zabiera też kopie tego samego świata, bo inaczej dałoby się ją cofnąć. */
export function buryWorld(store: SaveStore, { mode, seed }: Pick<GameState, "mode" | "seed">): void {
  if (mode !== "real") return;
  readSlots(store).forEach((game, slot) => { if (game?.state.mode === "real" && game.state.seed === seed) clearSlot(store, slot); });
}

export function clearSlot(store: SaveStore, slot: number): void {
  try { store.removeItem(slotKey(slot)); } catch { /* Bez pamięci przeglądarki nie ma czego kasować. */ }
}
