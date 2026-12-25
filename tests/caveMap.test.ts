import { describe, expect, it } from "vitest";
import { sites } from "../src/game/data/sites";
import { cellAt, cellKey, surveyCave } from "../src/game/explore";
import { loadGame, saveGame } from "../src/game/save";
import { newGame } from "../src/game/state";
import { cellUnder, corridorsSeen, outline, wayBack } from "../src/world/caveMap";
import { createInterior, placeInterior, type Interior } from "../src/world/interior";
import { memoryStore } from "./helpers";

const placed = (site: number) => placeInterior(createInterior(7, site), { x: 310, z: -90, y: 4, turn: 0.7 });
/** Wszystkie kratki, które widzi ktoś, kto przeszedł całe podziemia. */
const walked = (place: Interior, unlocked = () => true) => {
  const seen = new Set<number>(), { size } = place;
  for (let i = -size - 5; i < size + 5; i++) for (let j = -size * 2; j < size + 12; j++) if (place.isOpen(i, j)) for (const key of corridorsSeen(place, place.center({ i, j }), true, unlocked)) seen.add(key);
  return [...seen];
};

describe("plan podziemi", () => {
  it("kratka pod nogami jest ta sama, z której środka liczy się miejsce", () => {
    const cave = placed(0);
    for (const cell of [cave.entry, ...cave.stairs]) expect(cellUnder(cave, cave.center(cell))).toEqual(cell);
  });
  it("widać korytarz ze światłem dalej niż po omacku, a ściana zasłania", () => {
    const cave = placed(0), at = cave.center(cave.entry), lit = corridorsSeen(cave, at, true, () => true), dark = corridorsSeen(cave, at, false, () => true);
    expect(lit.length).toBeGreaterThan(dark.length);
    expect(lit).toEqual(expect.arrayContaining(dark));
    for (const { j } of corridorsSeen(cave, cave.center(cave.stairs.at(-1)!), true, () => true).map(cellAt)) expect(j).toBeLessThanOrEqual(cave.stairs.at(-1)!.j);
    expect(corridorsSeen(cave, { x: 5000, z: 5000 }, true, () => true)).toEqual([]);
  });
  it("krata zasłania dalszy ciąg lochów, dopóki nie jest otwarta", () => {
    const fort = placed(sites.findIndex(({ kind }) => kind === "fort")), gate = fort.gates.find(({ lock }) => lock !== null)!;
    const side = { x: gate.x + Math.sin(gate.turn) * 2, z: gate.z + Math.cos(gate.turn) * 2 }, other = { x: gate.x - Math.sin(gate.turn) * 2, z: gate.z - Math.cos(gate.turn) * 2 }, { i, j } = cellUnder(fort, other);
    expect(corridorsSeen(fort, side, true, () => false)).not.toContain(cellKey(i, j));
    expect(corridorsSeen(fort, side, true, () => true)).toContain(cellKey(i, j));
  });
  it.each(sites.map(({ name }, site) => [name, site] as const))("z każdej kratki da się wrócić po planie do drzwi: %s", (_, site) => {
    const place = placed(site), seen = walked(place), end = place.stairs.at(-1)!;
    expect(outline(place, seen).ends).toEqual([]);
    expect(outline(place, seen).walls.length).toBeGreaterThan(40);
    for (const cell of [place.entry, ...(place.basement?.cells ?? []), ...(place.tunnel?.path ?? [])]) {
      const path = wayBack(place, seen, place.center(cell), () => true);
      expect(path[0]).toEqual(cell);
      expect(path.at(-1)).toEqual(end);
    }
  });
  it("droga prowadzi tylko po tym, co gracz już zna, a nieznany korytarz jest zaznaczony", () => {
    const cave = placed(0), seen = corridorsSeen(cave, cave.center(cave.entry), true, () => true);
    expect(outline(cave, seen).ends.length).toBeGreaterThan(0);
    expect(wayBack(cave, [], cave.center({ i: cave.entry.i, j: cave.entry.j - 4 }), () => true)).toEqual([]);
  });
  it("plan zostaje w zapisie, a dawny zapis bez niego dalej działa", () => {
    const fresh = newGame(7), one = surveyCave(fresh, 3, [500_500, 500_501]), store = memoryStore();
    expect(fresh.caves).toBeUndefined();
    expect(surveyCave(one, 3, [500_500])).toBe(one);
    saveGame(store, one);
    expect(loadGame(store)!.caves).toEqual({ 3: [500_500, 500_501] });
    saveGame(store, fresh);
    expect(loadGame(store)).not.toBeNull();
  });
});
