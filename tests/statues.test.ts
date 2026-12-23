import { expect, it } from "vitest";
import { zones } from "../src/game/data/zones";
import { createLand } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";

it("na każdej wyspie stoi posąg, a na jednej rząd kamiennych głów", () => {
  const islands = new Set(zones.filter(({ statues }) => statues).map(({ island }) => island));
  expect(islands.size).toBe(new Set(zones.map(({ island }) => island)).size);
  expect(zones.filter(({ statues }) => statues === "moai")).toHaveLength(1);
});
it.each([1, 7, 42, 1234])("seed %i: posągi stoją na lądzie, w wolnym miejscu i tyłem do morza", (seed) => {
  const land = createLand(seed);
  zones.forEach(({ statues }, zone) => {
    if (!statues) return;
    const items = scatterField(land, zone), found = items.filter((o) => o.kind === "tiki" || o.kind === "moai");
    expect(found.length, `heks ${zone}`).toBe(statues === "tiki" ? 1 : 5);
    for (const o of found) {
      expect(o.kind).toBe(statues);
      expect(land.heightAt(o.x, o.z)).toBeGreaterThan(0.3);
      expect(land.shoreAt(o.x + Math.sin(o.turn) * 6, o.z + Math.cos(o.turn) * 6)).toBeGreaterThan(land.shoreAt(o.x - Math.sin(o.turn) * 6, o.z - Math.cos(o.turn) * 6));
      expect(items.some((p) => p !== o && p.radius > 0 && Math.hypot(p.x - o.x, p.z - o.z) < p.radius + o.radius + 0.7), `heks ${zone}`).toBe(false);
    }
  });
}, 60_000);
