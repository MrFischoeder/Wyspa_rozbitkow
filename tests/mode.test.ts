import { expect, it } from "vitest";
import { heirsAllowed } from "../src/game/castaway";
import { modes, tells, withMode } from "../src/game/mode";
import { loadGame, saveGame } from "../src/game/save";
import { buryWorld, readSlot, writeSlot } from "../src/game/slots";
import { newGame } from "../src/game/state";
import { describe as say } from "../src/ui/hud";
import { game, memoryStore } from "./helpers";

it("tryb mówi, czy budzi się kolejny rozbitek i czy gra podpowiada, i zostaje w zapisie", () => {
  expect(modes.map((mode) => { const state = withMode(newGame(7), mode); return [heirsAllowed(state), tells(state)]; })).toEqual([[true, true], [true, false], [false, false]]);
  // Gry sprzed wyboru trybu dalej podpowiadają.
  expect(tells(newGame(7))).toBe(true);
  for (const mode of modes) { const store = memoryStore(); saveGame(store, withMode(newGame(7), mode)); expect(loadGame(store)?.mode).toBe(mode); }
});

it("bez podpowiedzi gra nie zdradza czasów", () => {
  const events = [
    { type: "itemFound", itemId: "leaf", quantity: 2, regrowDays: 3 },
    { type: "itemFound", itemId: "vine", quantity: 1, roams: true },
    { type: "tankOpened", seconds: 120, left: 0 },
    { type: "airLow", seconds: 10 },
    { type: "lightLow", flashlight: false, minutes: 15 },
    { type: "fireFed", itemId: "stick", minutes: 90 },
    { type: "stormPassed" },
    { type: "hidesHung", count: 2 },
  ] as Parameters<typeof say>[0][];
  const hours = /\d+ (s|min|h|dni)\b|dni\b|godzin/;
  for (const event of events) expect([event.type, hours.test(say(event)!), hours.test(say(event, false)!)]).toEqual([event.type, true, false]);
});

it("śmierć w trybie realistycznym zabiera kopie tego świata, a inne zapisy zostawia", () => {
  const store = memoryStore(), real = withMode(game({ seed: 11 }), "real"), other = withMode(game({ seed: 12 }), "real"), easy = withMode(game({ seed: 11 }), "easy");
  [real, other, easy].forEach((state, slot) => expect(writeSlot(store, slot, state, 1)).toBe(true));
  buryWorld(store, easy);
  expect([0, 1, 2].map((slot) => readSlot(store, slot) !== null)).toEqual([true, true, true]);
  buryWorld(store, real);
  expect([0, 1, 2].map((slot) => readSlot(store, slot) !== null)).toEqual([false, true, true]);
});
