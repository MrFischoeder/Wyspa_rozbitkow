import { describe, expect, it } from "vitest";
import { craft, gather, wait } from "../src/game/actions";
import { LIGHT, POWER, WORK } from "../src/game/data/balance";
import { hulks } from "../src/game/data/hulks";
import type { ItemId } from "../src/game/data/items";
import { nightRisk } from "../src/game/day";
import { byLamp, sourceFor } from "../src/game/power";
import { listen } from "../src/game/radio";
import { loadGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import type { Building, GameState } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { eventsOf, game, memoryStore, nearby, rejection, seeds, sleep } from "./helpers";
import { worldOf } from "./world";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const solar = (power: number): Building => ({ ...nearby("solar"), power });
const fed = { hunger: 100, thirst: 100, stamina: 100 };
/** Czeka tyle minut po kawałku, bez głodu. */
const pass = (state: GameState, minutes: number) => { for (let left = minutes; left > 0; left -= 10) state = { ...wait(state, Math.min(10, left)).state, ...fed }; return state; };

describe("prąd w obozie", () => {
  it("panel ładuje w dzień, najlepiej w słońcu, a w nocy wcale", () => {
    const after = (changes: Partial<GameState>) => pass(game({ minute: 600, buildings: [solar(0)], ...changes }), 60).buildings[0]!.power!;
    expect(after({ weather: "sunny" })).toBeCloseTo(POWER.perHour.sunny);
    expect(after({ weather: "rain" })).toBeCloseTo(POWER.perHour.rain);
    expect(after({ minute: 1300 })).toBe(0);
    expect(pass(game({ minute: 360, weather: "sunny", buildings: [solar(0)] }), 780).buildings[0]!.power).toBe(POWER.holds);
  });
  it("lampa w nocy chroni przed zwierzętami, dopóki ma prąd", () => {
    const night = (power: number, minute = 1300) => game({ minute, buildings: [nearby("lamp"), solar(power)] });
    expect([byLamp(night(50)), byLamp(night(0)), byLamp(night(50, 600))]).toEqual([true, false, false]);
    expect(nightRisk(night(50))).toMatchObject({ chance: 0, lamp: true });
    expect(nightRisk(night(0)).chance).toBeGreaterThan(0);
    // Pełny akumulator starcza na całą noc, a pusty gaśnie.
    const morning = pass(game({ minute: 1200, buildings: [nearby("lamp"), solar(100)] }), 590).buildings[1]!.power!;
    expect(morning).toBeCloseTo(100 - (590 / 60) * POWER.lamp, 0);
    for (const seed of seeds(40)) expect(eventsOf(sleep({ ...night(100), rng: seed }), "attacked")).toEqual([]);
  });
  it("przewody mają swoją długość", () => {
    expect(sourceFor([solar(50)], { x: 3 + POWER.reach - 1, z: 0 })).toBeDefined();
    expect(sourceFor([solar(50)], { x: 3 + POWER.reach + 1, z: 0 })).toBeUndefined();
  });
  it("latarka ładuje się przy panelu bez baterii", () => {
    const start = game({ minute: 600, weather: "storm", inventory: [slot("flashlight")], charge: 0, buildings: [solar(100)] }), full = pass(start, 70);
    expect(full.charge).toBe(LIGHT.battery);
    expect(full.buildings[0]!.power).toBeCloseTo(100 - POWER.flashlight + (70 / 60) * POWER.perHour.storm, 0);
    expect(pass({ ...start, position: { x: 60, z: 0 } }, 70).charge).toBe(0);
    expect(pass({ ...start, minute: 1300, buildings: [solar(0)] }, 60).charge).toBe(0);
  });
  it("pompa co rano podlewa grządki ze studni", () => {
    const bed = (): Building => ({ ...nearby("bed"), crop: { kind: "corn", grown: 1, watered: false } });
    const dawn = (changes: Partial<GameState>) => wait(game({ minute: 355, forecast: "sunny", buildings: [bed(), bed(), { ...nearby("well"), water: 5 }, nearby("pump"), solar(50)], ...changes }), 10).state.buildings;
    const [one, two, well, , panel] = dawn({});
    expect([one!.crop!.watered, two!.crop!.watered]).toEqual([true, true]);
    expect(well!.water).toBe(5 + 3 - 1);
    expect(panel!.power).toBeCloseTo(50 - POWER.pump, 0);
    expect(dawn({ buildings: [bed(), { ...nearby("well"), water: 5 }, nearby("pump"), solar(5)] })[0]!.crop!.watered).toBe(false);
    expect(dawn({ buildings: [bed(), nearby("pump"), solar(50)] })[0]!.crop!.watered).toBe(false);
  });
});

describe("radio i mapa", () => {
  it("prognoza zawsze się sprawdza, a nasłuch zużywa prąd", () => {
    for (const seed of seeds(30)) {
      const heard = listen(game({ rng: seed, minute: 340, buildings: [nearby("tower"), solar(60)] }), 0), again = listen(heard.state, 0);
      expect(heard.state.buildings[1]!.power).toBeCloseTo(60 - POWER.radio);
      expect(eventsOf(heard, "radioHeard")[0]!.first).toBe(true);
      expect(eventsOf(again, "radioHeard")[0]).toMatchObject({ weather: heard.state.forecast, first: false });
      const next = wait(heard.state, 30).state;
      expect(next.day).toBe(2);
      expect(next.weather).toBe(heard.state.forecast);
      expect(next.forecast).toBeUndefined();
      expect(next.charted).toBe(true);
    }
    expect(rejection(listen(game({ buildings: [nearby("tower"), solar(10)] }), 0))).toBe("noPower");
    expect(rejection(listen(game({ buildings: [nearby("lamp"), solar(90)] }), 0))).toBe("notHere");
    expect(WORK.listen).toBeGreaterThan(0);
  });
  it("urządzenia powstają z części z wraków", () => {
    const kit = (["pliers", "wrench", "hammer", "saw"] as const).map((id) => slot(id));
    expect(rejection(gather(game(), { id: 5, kind: "console" }))).toBe("needsPliers");
    expect(countItem(gather(game({ inventory: kit }), { id: 5, kind: "wiring" }).state, "wire")).toBeGreaterThanOrEqual(3);
    const made = craft(game({ inventory: [...kit, slot("brokenPanel"), slot("battery", 2), slot("electronics"), slot("wire", 3), slot("sheet")] }), "solar").state;
    expect(made.buildings.map(({ id }) => id)).toEqual(["solar"]);
    expect(countItem(craft(game({ inventory: [slot("canvas"), slot("charcoal")] }), "map").state, "map")).toBe(1);
  });
  it("zapis pamięta prąd i prognozę, a zepsute odrzuca", () => {
    const load = (saved: unknown) => { const disk = memoryStore(); disk.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state: saved })); return loadGame(disk); };
    const state = game({ inventory: [], forecast: "storm", charted: true, buildings: [solar(33.3), nearby("tower")] });
    expect(load(state)).toEqual(state);
    for (const bad of [{ forecast: "śnieg" }, { charted: 1 }, { buildings: [solar(101)] }, { buildings: [{ ...nearby("lamp"), power: 5 }] }]) expect(load({ ...state, ...bad })).toBeNull();
  });
  it.each([1, 7, 42])("części na każde urządzenie leżą przy wrakach (seed %i)", (seed) => {
    const { itemsOf } = worldOf(seed), wanted = { plane: { wiring: 1, console: 2, wreckRadio: 1, wreckPanel: 0 }, ship: { wiring: 2, console: 1, wreckRadio: 0, wreckPanel: 1 }, freighter: { wiring: 2, console: 1, wreckRadio: 0, wreckPanel: 1 }, container: { wiring: 1, console: 0, wreckRadio: 0, wreckPanel: 1 } };
    for (const zone of new Set(hulks.map((hulk) => hulk.zone))) for (const part of ["wiring", "console", "wreckRadio", "wreckPanel"] as const) {
      const all = hulks.filter((hulk) => hulk.zone === zone).reduce((sum, { kind }) => sum + wanted[kind][part], 0);
      expect(itemsOf(zone).filter((o) => o.kind === part).length, `${part} ${zone}`).toBe(all);
    }
  }, 60_000);
});
