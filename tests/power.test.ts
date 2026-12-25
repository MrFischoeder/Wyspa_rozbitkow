import { describe, expect, it } from "vitest";
import { craft, gather, wait } from "../src/game/actions";
import { LIGHT, POWER, WORK } from "../src/game/data/balance";
import { standing } from "../src/game/data/hulks";
import type { ItemId } from "../src/game/data/items";
import { nightRisk } from "../src/game/day";
import { byLamp, sourceFor } from "../src/game/power";
import { callRescue, listen, rescueState } from "../src/game/radio";
import { loadGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import type { Building, GameState } from "../src/game/state";
import { recipes } from "../src/game/data/recipes";
import { zones, placeIslands } from "../src/game/data/zones";
import { countItem } from "../src/game/turn";
import { eventsOf, game, memoryStore, nearby, rejection, seeds, sleep } from "./helpers";
import { worldOf } from "./world";
import { rollLayout } from "../src/game/layout";

// Wraki z drugiej połowy listy leżą tylko na większych wyspach.
placeIslands(rollLayout(7));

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
    const dawn = (changes: Partial<GameState>) => wait(game({ minute: 355, forecast: "sunny", buildings: [bed(), bed(), { ...nearby("dugWell"), water: 3 }, nearby("pump"), solar(50)], ...changes }), 10).state.buildings;
    const [one, two, well, , panel] = dawn({});
    expect([one!.crop!.watered, two!.crop!.watered]).toEqual([true, true]);
    expect(well!.water).toBeCloseTo(3 + 50 / 720 - 1);
    expect(panel!.power).toBeCloseTo(50 - POWER.pump, 0);
    expect(dawn({ buildings: [bed(), { ...nearby("well"), water: 5 }, nearby("pump"), solar(5)] })[0]!.crop!.watered).toBe(false);
    expect(dawn({ buildings: [bed(), nearby("pump"), solar(50)] })[0]!.crop!.watered).toBe(false);
  });
});

describe("radio i mapa", () => {
  it("prognoza zawsze się sprawdza, a nasłuch zużywa prąd", () => {
    for (const seed of seeds(30)) {
      const heard = listen(game({ rng: seed, minute: 340, buildings: [nearby("radio"), solar(60), nearby("tower")] }), 0), again = listen(heard.state, 0);
      expect(heard.state.buildings[1]!.power).toBeCloseTo(60 - POWER.radio);
      expect(eventsOf(heard, "radioHeard")[0]!.first).toBe(true);
      expect(eventsOf(again, "radioHeard")[0]).toMatchObject({ weather: heard.state.forecast, first: false });
      const next = wait(heard.state, 30).state;
      expect(next.day).toBe(2);
      expect(next.weather).toBe(heard.state.forecast);
      expect(next.forecast).toBeUndefined();
      expect(next.charted).toBe(true);
    }
    expect(rejection(listen(game({ buildings: [nearby("radio"), solar(10), nearby("tower")] }), 0))).toBe("noPower");
    expect(rejection(listen(game({ buildings: [nearby("radio"), solar(90)] }), 0))).toBe("needsMast");
    expect(rejection(listen(game({ buildings: [nearby("lamp"), solar(90)] }), 0))).toBe("notHere");
    expect(WORK.listen).toBeGreaterThan(0);
  });
  it("naprawione radio z masztem i prądem wzywa ratunek i kończy grę", () => {
    const far = (one: Building): Building => ({ ...one, x: one.x + POWER.reach + 1 }), camp = (...buildings: Building[]) => game({ buildings });
    const ready = camp(nearby("radio"), nearby("tower"), solar(POWER.call + 1)), won = callRescue(ready, 0);
    expect(won.state.status).toBe("won");
    expect(won.events).toContainEqual({ type: "gameWon", by: "radio" });
    expect(rescueState(ready)).toMatchObject({ station: 0, radio: true, mast: true, panel: true, power: POWER.call + 1 });
    // Bez jednej z trzech budowli albo z rozładowanym akumulatorem nic z tego.
    expect(rejection(callRescue(camp(nearby("radio"), solar(100)), 0))).toBe("needsMast");
    expect(rejection(callRescue(camp(nearby("radio"), far(nearby("tower")), solar(100)), 0))).toBe("needsMast");
    expect(rejection(callRescue(camp(nearby("radio"), nearby("tower")), 0))).toBe("noPower");
    expect(rejection(callRescue(camp(nearby("radio"), nearby("tower"), far(solar(100))), 0))).toBe("noPower");
    expect(rejection(callRescue(camp(nearby("radio"), nearby("tower"), solar(POWER.call - 1)), 0))).toBe("weakPower");
    expect(rejection(callRescue(camp(nearby("tower"), solar(100)), 0))).toBe("notHere");
    expect(rejection(callRescue({ ...ready, position: { x: 90, z: 0 } }, 0))).toBe("notHere");
    expect(rejection(callRescue(camp(), 0))).toBe("notHere");
    expect(rescueState(camp(far(nearby("tower")), solar(5)))).toMatchObject({ station: -1, radio: false, mast: true, panel: true });
    expect(rescueState(camp(nearby("radio"), far(nearby("tower"))))).toMatchObject({ mast: false, panel: false, power: 0 });
  });
  it("części na radiostację, maszt i zasilanie są w grze, ale trzeba po nie popłynąć", () => {
    const needs = (["solar", "tower", "radio"] as const).map((id) => recipes[id].requirements), all = (id: ItemId) => needs.reduce((sum, one) => sum + (one[id] ?? 0), 0);
    const consoles = { plane: 2, ship: 1, freighter: 1, container: 0 }, found = (home: boolean) => standing.filter(({ zone }) => !home || zones[zone]!.island === 0).reduce((sum, { kind }) => sum + consoles[kind], 0);
    expect(found(false)).toBeGreaterThanOrEqual(all("electronics") + 2);
    expect(found(true)).toBeLessThan(all("electronics"));
    // Stal na maszt leży tylko poza pierwszą wyspą, patrz `towing.test.ts`.
    expect(recipes.tower.girders).toBeGreaterThan(0);
  });
  it("dawna wieża staje się masztem, a jej radio wraca do gracza", () => {
    const old = game({ inventory: [slot("electronics", 2)], buildings: [nearby("tower")] }), disk = memoryStore();
    disk.setItem(SAVE_KEY, JSON.stringify({ version: 31, state: old }));
    const loaded = loadGame(disk)!;
    expect([countItem(loaded, "brokenRadio"), countItem(loaded, "electronics"), loaded.buildings.length]).toEqual([1, 3, 1]);
  });
  it("urządzenia powstają z części z wraków", () => {
    const kit = (["pliers", "wrench", "hammer", "saw"] as const).map((id) => slot(id));
    expect(rejection(gather(game(), { id: 5, kind: "console" }))).toBe("needsPliers");
    expect(countItem(gather(game({ inventory: kit }), { id: 5, kind: "hangingWire" }).state, "wire")).toBeGreaterThanOrEqual(3);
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
    const { itemsOf } = worldOf(seed), wanted = { plane: { hangingWire: 1, console: 2, wreckRadio: 1, wreckPanel: 0 }, ship: { hangingWire: 2, console: 1, wreckRadio: 0, wreckPanel: 1 }, freighter: { hangingWire: 2, console: 1, wreckRadio: 0, wreckPanel: 1 }, container: { hangingWire: 1, console: 0, wreckRadio: 0, wreckPanel: 1 } };
    for (const zone of new Set(standing.map((hulk) => hulk.zone))) for (const part of ["hangingWire", "console", "wreckRadio", "wreckPanel"] as const) {
      const all = standing.filter((hulk) => hulk.zone === zone).reduce((sum, { kind, spare = [] }) => sum + wanted[kind][part] + spare.filter((one) => one === part).length, 0);
      expect(itemsOf(zone).filter((o) => o.kind === part).length, `${part} ${zone}`).toBe(all);
    }
  }, 60_000);
});
