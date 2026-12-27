import { afterEach, describe, expect, it } from "vitest";
import { DIVE } from "../src/game/data/balance";
import { OLD_SITES, sites } from "../src/game/data/sites";
import { everyZone, placeIslands, zones } from "../src/game/data/zones";
import { rollLayout } from "../src/game/layout";
import { loadGame, SAVE_VERSION } from "../src/game/save";
import { newGame } from "../src/game/state";
import { spawnInside } from "../src/world/creatures";
import { fieldOptions } from "../src/world/field";
import { createInterior, FLOOR, furnish, TILE } from "../src/world/interior";
import { createWalker, SWIM_PACE, WALK_SPEED } from "../src/world/walker";
import { game } from "./helpers";

afterEach(() => placeIslands(null));
const deep = sites.flatMap((site, id) => (site.deeper ? [id] : [])), seeds = [1, 7, 42];

describe("jaskinie z niższymi poziomami", () => {
  it("Wyspa Rozbitków ma co najmniej cztery z syfonami, a każda inna jedną albo dwie dodatkowe", () => {
    const added = sites.slice(OLD_SITES), on = (island: number, list: typeof added) => list.filter(({ zone }) => everyZone[zone]!.island === island).length;
    expect(on(0, added.filter(({ deeper }) => deeper))).toBeGreaterThanOrEqual(4);
    for (let island = 1; island < 9; island++) { expect(on(island, added), `wyspa ${island}`).toBeGreaterThanOrEqual(1); expect(on(island, added)).toBeLessThanOrEqual(2); }
    expect(added.every(({ kind }) => kind === "cave")).toBe(true);
  });
  it("dawne światy nie mają nowych wejść, więc ich teren się nie zmienia", () => {
    const doors = () => zones.flatMap((_, zone) => fieldOptions(1, zone).sites).sort((a, b) => a - b), all = sites.map((_, id) => id);
    placeIslands(rollLayout(7));
    expect(doors()).toEqual(all);
    for (const layout of [null, rollLayout(7, false), rollLayout(7, true, true, false)]) { placeIslands(layout); expect(doors()).toEqual(all.slice(0, OLD_SITES)); }
    const load = (state: unknown) => loadGame({ getItem: () => JSON.stringify({ version: SAVE_VERSION, state }), setItem: () => {}, removeItem: () => {} });
    expect(load(newGame(1))?.deep).toBe(true);
    const { deep: _, ...before } = newGame(1);
    expect(load(before)?.deep).toBeUndefined();
    expect(load({ ...game(), deep: true })).toBeNull();
  });
  it.each(deep)("jaskinia %i: do każdej kratki da się dojść, a na niższy poziom tylko przez wodę", (site) => {
    for (const seed of seeds) {
      const inside = createInterior(seed, site), { levels, siphons, center, bounds, waterAt, isFlooded, isOpen } = inside;
      expect(levels).toHaveLength(sites[site]!.deeper!.length);
      for (const [n, { cells, slope, siphon, drop, entry }] of levels.entries()) {
        const { path } = siphon, name = `${seed}/${n}`;
        for (const cell of [...slope, ...path, ...cells]) { expect(isOpen(cell.i, cell.j)).toBe(true); expect(inside.depth(center(cell)), name).toBeGreaterThan(0); expect(inside.levelAt(center(cell))).toBe(n + 1); }
        // Suche korytarze leżą nad wodą swojego poziomu, a syfon pod nią.
        for (const cell of cells) { const p = center(cell); expect(inside.heightAt(p.x, p.z)).toBe(FLOOR - drop); expect(waterAt(p.x, p.z)).toBe(-drop); expect(isFlooded(p)).toBe(false); }
        for (const cell of slope) { const p = center(cell); expect(inside.heightAt(p.x, p.z)).toBeGreaterThan(waterAt(p.x, p.z) + 0.5); }
        expect(path.filter((cell) => isFlooded(center(cell))).length).toBeGreaterThanOrEqual(sites[site]!.deeper![n]!.cells);
        // Korytarze syfonu nie stykają się bokami, a z labiryntem łączy go tylko jedno przejście.
        const list = [...slope, ...path, entry], beside = (a: { i: number; j: number }, b: { i: number; j: number }) => Math.abs(a.i - b.i) + Math.abs(a.j - b.j) === 1;
        for (let a = 0; a < path.length + slope.length; a++) for (let b = a + 2; b < path.length + slope.length; b++) expect(beside(list[a]!, list[b]!), `${name} ${a}-${b}`).toBe(false);
        for (let a = 1; a < path.length + slope.length; a++) expect(beside(list[a - 1]!, list[a]!)).toBe(true);
        // Podłoga i sufit nie mają uskoków na granicach kratek.
        for (let a = 1; a < path.length + slope.length; a++) {
          const [u, v] = [list[a - 1]!, list[a]!], p = center(u), q = center(v), x = (p.x + q.x) / 2, z = (p.z + q.z) / 2, one = bounds(u, x, z), two = bounds(v, x, z);
          expect(Math.abs(one.floor - two.floor), `${name} ${a}`).toBeLessThan(0.05);
          expect(Math.abs(one.ceiling - two.ceiling)).toBeLessThan(0.05);
        }
        expect(cells.length).toBeGreaterThan(30);
      }
      // Pierwszy syfon da się przepłynąć na samych butlach, których nie trzeba więcej niż jednej.
      for (const { length } of siphons) expect(length / (WALK_SPEED * SWIM_PACE)).toBeLessThan(DIVE.lungs + DIVE.tank);
    }
  });
  it.each(deep)("jaskinia %i: przez pochylnię i wszystkie zakręty syfonu postać przechodzi od początku do końca", (site) => {
    const inside = createInterior(seeds[0]!, site), walker = createWalker(inside, furnish(inside));
    for (const { slope, siphon, entry } of inside.levels) {
      const stops = [...slope, ...siphon.path, entry].map(inside.center);
      let at = stops[0]!;
      for (const to of stops) {
        for (let step = 0; step < 60 && Math.hypot(to.x - at.x, to.z - at.z) > 0.3; step++) { const far = Math.hypot(to.x - at.x, to.z - at.z); at = walker.step(at, { x: (to.x - at.x) / far, z: (to.z - at.z) / far }, 0.05); }
        expect(Math.hypot(to.x - at.x, to.z - at.z)).toBeLessThan(1);
      }
    }
  });
  it.each(deep)("jaskinia %i: na każdym niższym poziomie leżą wszystkie łupy i żyją potwory", (site) => {
    for (const seed of seeds) {
      const inside = createInterior(seed, site), items = furnish(inside), beasts = spawnInside(inside);
      sites[site]!.deeper!.forEach(({ loot }, n) => {
        const here = items.filter((item) => inside.levelAt(item) === n + 1);
        for (const kind of new Set(loot)) expect(here.filter((item) => item.kind === kind).length, `${seed} ${kind}`).toBeGreaterThanOrEqual(loot.filter((one) => one === kind).length);
        // Stalaktyty i skały w ścianach nie leżą na podłodze.
        for (const item of here) if (item.kind !== "stalactite" && (item.kind !== "caveRock" || item.radius > 0)) { expect(item.y).toBeCloseTo(FLOOR - inside.levels[n]!.drop); expect(inside.margin(item)).toBeGreaterThan(0); }
        expect(beasts.filter((one) => inside.levelAt(one) === n + 1).length).toBeGreaterThanOrEqual(4);
      });
      expect(items.map(({ id }) => id)).toEqual(items.map((_, id) => id));
      expect(new Set(items.map(({ x, z }) => `${x.toFixed(2)},${z.toFixed(2)}`)).size).toBe(items.length);
    }
  });
  it("najgłębszy syfon głównej wyspy wymaga butli, a pierwszy na każdej drodze już nie", () => {
    const seconds = createInterior(7, sites.findIndex(({ name }) => name === "Orla Otchłań")).siphons.map(({ length }) => length / (WALK_SPEED * SWIM_PACE));
    expect(seconds[0]).toBeLessThan(DIVE.lungs * 0.75);
    expect(seconds[1]).toBeGreaterThan(DIVE.lungs);
  });
  it("wysokość szyi nad wodą: pochylnia z powietrzem kończy się po kilku metrach", () => {
    const inside = createInterior(7, deep[0]!), { mouth } = inside.siphons[0]!;
    expect(inside.isFlooded({ x: mouth.x, z: mouth.z - 1 })).toBe(false);
    expect(inside.isFlooded({ x: mouth.x, z: mouth.z - 3 * TILE - 1 })).toBe(true);
  });
});
