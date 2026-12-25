import { expect, it } from "vitest";
import { SAVE_KEY, loadGame, saveGame } from "../src/game/save";
import { SLOT_COUNT, clearSlot, readSlot, readSlots, slotKey, writeSlot } from "../src/game/slots";
import { game } from "./helpers";

const memory = () => { const kept = new Map<string, string>(); return { kept, getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) }; };

it("zapis w miejscu nie zależy od trwającej gry", () => {
  const store = memory();
  saveGame(store, game({ day: 3 }));
  expect(writeSlot(store, 2, game({ day: 3 }), 1234)).toBe(true);
  saveGame(store, game({ day: 8 }));
  expect([loadGame(store)!.day, readSlot(store, 2)!.state.day, readSlot(store, 2)!.at]).toEqual([8, 3, 1234]);
  expect(readSlots(store).map((one) => one !== null)).toEqual(Array.from({ length: SLOT_COUNT }, (_, slot) => slot === 2));
  // Śmierć kasuje trwającą grę, a zapis zostaje.
  saveGame(store, game({ status: "lost" }));
  expect([store.kept.has(SAVE_KEY), readSlot(store, 2) !== null]).toEqual([false, true]);
  clearSlot(store, 2);
  expect(readSlot(store, 2)).toBeNull();
});
it("skończonej gry się nie zapisuje, a uszkodzony zapis i pełna pamięć nie psują menu", () => {
  const store = memory();
  expect(writeSlot(store, 0, game({ status: "lost" }), 1)).toBe(false);
  expect(writeSlot(store, SLOT_COUNT, game(), 1)).toBe(false);
  store.setItem(slotKey(1), "{zepsute");
  expect(readSlot(store, 1)).toBeNull();
  expect(writeSlot({ ...store, setItem: () => { throw new Error("pełno"); } }, 0, game(), 1)).toBe(false);
});
