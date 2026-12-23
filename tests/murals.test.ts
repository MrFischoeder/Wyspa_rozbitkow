import { describe, expect, it } from "vitest";
import { sites } from "../src/game/data/sites";
import { muralArt } from "../src/models/murals";
import { createInterior, TILE } from "../src/world/interior";
import { hasWall, motifs, placeMurals, SHEET, wallPoint } from "../src/world/murals";

const kinds = Object.keys(motifs) as (keyof typeof motifs)[];
describe("malowidła i napisy na ścianach podziemi", () => {
  it("każdy obrazek jest narysowany, mieści się na kartce i nie zachodzi na inny", () => {
    for (const kind of kinds) {
      const used = new Set<string>();
      for (const { id, u, v, width, height, up } of motifs[kind]) {
        expect(muralArt, id).toContain(id);
        expect(u + width).toBeLessThanOrEqual(SHEET);
        expect(v + height).toBeLessThanOrEqual(SHEET);
        expect(up + height).toBeLessThanOrEqual(kind === "bunker" ? 3 : 4);
        for (let a = u; a < u + width; a++) for (let b = v; b < v + height; b++) { expect(used.has(`${a},${b}`), `${kind} ${id}`).toBe(false); used.add(`${a},${b}`); }
      }
    }
  });
  it.each(sites.map(({ name }, site) => [name, site] as const))("%s: obrazki są tylko na ścianach i nie nakładają się", (_, site) => {
    for (const seed of [7, 101, 2024]) {
      const inside = createInterior(seed, site), { all, stairs } = placeMurals(inside), { local } = inside, taken = new Set<string>();
      expect(all.length).toBeGreaterThan(8);
      expect(placeMurals(inside).all).toEqual(all);
      expect(all.slice(stairs).every(({ cell }) => cell.j < local.size - 1)).toBe(true);
      for (const { cell, side, from, motif } of all) {
        expect(hasWall(local, cell, side)).toBe(true);
        expect(from).toBeGreaterThanOrEqual(-TILE / 2);
        expect(from + motif.width).toBeLessThanOrEqual(TILE / 2);
        for (let s = 0; s < motif.width; s++) for (let row = 0; row < motif.height; row++) { const key = [cell.i, cell.j, side, from + s, motif.up + row].join(); expect(taken.has(key), key).toBe(false); taken.add(key); }
      }
    }
  });
  it("w bunkrze nazwy urządzeń wiszą tuż przy nich", () => {
    for (const site of sites.flatMap(({ kind }, id) => (kind === "bunker" ? [id] : []))) for (const seed of [1, 7, 33, 101]) {
      const inside = createInterior(seed, site), { local } = inside, base = local.basement!, { all } = placeMurals(inside), near = (id: string, spot: { x: number; z: number }) => Math.min(...all.filter(({ motif }) => motif.id === id).map(({ cell, side }) => { const [x, , z] = wallPoint(local, cell, side, 0, 0); return Math.hypot(x - spot.x, z - spot.z); }));
      for (const spot of [base.lift.upper, base.lift.lower]) expect(near("lift", spot)).toBeLessThan(7);
      for (const spot of [base.hatch.upper, base.hatch.lower]) expect(near("ladder", spot)).toBeLessThan(7);
      expect(near("generator", base.generator)).toBeLessThan(8);
    }
  });
});
