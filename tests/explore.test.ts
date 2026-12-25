import { describe, expect, it } from "vitest";
import { addPin, cellAt, PINS, removePin, renamePin, survey, SURVEY } from "../src/game/explore";
import { zoneCenter } from "../src/game/data/zones";
import { nextCastaway } from "../src/game/castaway";
import { loadGame, saveGame } from "../src/game/save";
import { newGame } from "../src/game/state";
import { memoryStore } from "./helpers";
import { worldOf } from "./world";

describe("mapa odkrytego terenu", () => {
  it("odsłania się wokół drogi gracza i zostaje w zapisie", () => {
    const fresh = newGame(7), one = survey(fresh, { x: 0, z: 0 }), two = survey(one, { x: 300, z: -80 });
    expect(fresh.seen).toEqual([]);
    expect(one.seen!.length).toBeGreaterThan(6);
    for (const { i, j } of one.seen!.map(cellAt)) expect(Math.hypot((i + 0.5) * SURVEY.cell, (j + 0.5) * SURVEY.cell)).toBeLessThanOrEqual(SURVEY.reach);
    expect(two.seen!.length).toBeGreaterThan(one.seen!.length);
    expect(new Set(two.seen).size).toBe(two.seen!.length);
    expect(survey(two, { x: 3, z: 2 }).seen!.length).toBeGreaterThanOrEqual(two.seen!.length);
    expect(survey(one, { x: 0, z: 0 })).toBe(one);
    const store = memoryStore();
    saveGame(store, two);
    expect(loadGame(store)!.seen).toEqual(two.seen);
  });
  it("w starszym zapisie odwiedzony heks jest od razu cały na mapie", () => {
    const { seen, ...old } = newGame(7), { x, z } = zoneCenter(0);
    void seen;
    expect(survey(old, { x, z }).seen!.length).toBeGreaterThan(100);
  });
  it.each([1, 7, 42])("kompas i mapa leżą przy statku ze startu: seed %i", (seed) => {
    const { land, itemsOf } = worldOf(seed), zone = land.fields.findIndex(({ wreck }) => wreck !== null), items = itemsOf(zone), ship = items.find(({ kind }) => kind === "wreck")!;
    for (const kind of ["compassCase", "mapCase"]) {
      const found = items.filter((one) => one.kind === kind);
      expect(found).toHaveLength(1);
      expect(Math.hypot(found[0]!.x - ship.x, found[0]!.z - ship.z)).toBeLessThan(11);
    }
  });
});

describe("własne znaki na mapie", () => {
  const known = survey(newGame(7), { x: 0, z: 0 });
  it("stoją tylko na odkrytym terenie, mają krótki podpis i jest ich najwyżej osiem", () => {
    expect(addPin(known, { x: 900, z: 0 }, "daleko")).toBe(known);
    const one = addPin(known, { x: 12.4, z: -8 }, "  dużo   jagód pod wielką skałą  ");
    expect(one.pins).toEqual([{ x: 12, z: -8, text: "dużo jagód pod wielk" }]);
    let full = one;
    for (let i = 0; i < 12; i++) full = addPin(full, { x: i, z: i }, `znak ${i}`);
    expect(full.pins).toHaveLength(PINS.most);
    const renamed = renamePin(full, 1, "woda");
    expect([renamed.pins![1]!.text, renamed.pins![2]!.text]).toEqual(["woda", "znak 1"]);
    expect(removePin(renamed, 1).pins!.map(({ text }) => text)).not.toContain("woda");
  });
  it("zostają w zapisie i u następnego rozbitka, a zepsute zapis odrzuca", () => {
    const store = memoryStore(), state = { ...addPin(known, { x: 1, z: 2 }, "skarb"), position: { x: 0, z: 0 } };
    saveGame(store, state);
    expect(loadGame(store)!.pins).toEqual([{ x: 1, z: 2, text: "skarb" }]);
    expect(nextCastaway(state, { zone: 0, x: 0, z: 0, turn: 0 }).pins).toHaveLength(1);
    for (const pins of [[{ x: 1, z: 2 }], [{ x: 1e9, z: 0, text: "" }], [{ x: 0, z: 0, text: "x".repeat(50) }], Array(9).fill({ x: 0, z: 0, text: "" })]) { saveGame(store, { ...state, pins } as never); expect(loadGame(store)).toBeNull(); }
  });
});
