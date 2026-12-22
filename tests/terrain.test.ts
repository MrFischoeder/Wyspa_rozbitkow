import { describe, expect, it } from "vitest";
import { isAdjacent, zones } from "../src/game/data/zones";
import { findPath } from "../src/world/paths";
import { createTerrain, landformOverrides, zoneAtPoint, zoneCenter } from "../src/world/terrain";

const ids = zones.map((_, id) => id);
const byName = (name: string) => zones.findIndex((z) => z.name === name);

it("wyjątki w kształcie terenu dotyczą istniejących stref", () => {
  for (const name of Object.keys(landformOverrides)) expect(byName(name), name).toBeGreaterThanOrEqual(0);
});

it("środek strefy leży w tej strefie, a pełne morze w żadnej", () => {
  for (const id of ids) expect(zoneAtPoint(zoneCenter(id).x, zoneCenter(id).z)).toBe(id);
  expect(zoneAtPoint(500, 0)).toBeNull();
});

it("ten sam seed daje tę samą wyspę, inny seed inną", () => {
  const sample = (seed: number) => { const t = createTerrain(seed); return ids.map((id) => t.heightAt(zoneCenter(id).x + 3, zoneCenter(id).z)); };
  expect(sample(5)).toEqual(sample(5));
  expect(sample(5)).not.toEqual(sample(6));
});

describe.each([1, 7, 42, 1234, 987654])("wyspa z seedem %i", (seed) => {
  const terrain = createTerrain(seed);
  const height = (id: number) => { const p = terrain.stand(id); return terrain.heightAt(p.x, p.z); };

  it("ze wszystkich stron otacza ją morze", () => {
    for (let a = 0; a < 360; a += 5) {
      const x = Math.cos((a * Math.PI) / 180) * 45, z = Math.sin((a * Math.PI) / 180) * 45;
      expect(terrain.heightAt(x, z)).toBeLessThan(0);
    }
  });

  it("w każdej strefie postać staje na suchym lądzie we własnej strefie", () => {
    for (const id of ids) {
      const p = terrain.stand(id);
      expect(terrain.isWet(p.x, p.z), zones[id]!.name).toBe(false);
      expect(zoneAtPoint(p.x, p.z)).toBe(id);
    }
  });

  it("między sąsiadami da się przejść suchą stopą", () => {
    for (const from of ids) for (const to of ids) {
      if (!isAdjacent(from, to)) continue;
      const wet = findPath(terrain, from, to).filter((p) => terrain.isWet(p.x, p.z));
      expect(wet.length, `${zones[from]!.name} -> ${zones[to]!.name}`).toBe(0);
    }
  });

  it("Wzgórze Widokowe to najwyższe miejsce postoju", () => {
    const top = byName("Wzgórze Widokowe");
    for (const id of ids) if (id !== top) expect(height(id), zones[id]!.name).toBeLessThan(height(top));
  });
});
