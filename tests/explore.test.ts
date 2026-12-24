import { describe, expect, it } from "vitest";
import { cellAt, survey, SURVEY } from "../src/game/explore";
import { zoneCenter } from "../src/game/data/zones";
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
