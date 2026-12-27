import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hulks } from "../src/game/data/hulks";
import { islands, placeIslands, zones } from "../src/game/data/zones";
import { rollLayout } from "../src/game/layout";
import { createLand } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";

describe("woda, włókno i skały", () => {
  beforeAll(() => placeIslands(rollLayout(7)));
  afterAll(() => placeIslands(null));
  it.each([7, 101, 2024, 55, 4242])("na każdej wyspie jest słodka woda, przy statku starcza włókna, a w dżungli wiszą liany (świat %i)", (seed) => {
    const land = createLand(seed), all = zones.map((_, zone) => scatterField(land, zone));
    const count = (zone: number, kind: string) => all[zone]!.filter((o) => o.kind === kind).length;
    islands.forEach((_, island) => {
      const mine = zones.flatMap((zone, id) => (zone.island === island ? [id] : []));
      const wet = mine.filter((id) => land.fields[id]!.pond);
      expect(wet.length, `wyspa ${island}`).toBeGreaterThan(0);
      for (const id of wet) {
        // Do wody da się dojść: brzeg jeziorka leży na suchym lądzie, a nie w morzu.
        const water = all[id]!.filter((o) => o.kind === "water");
        expect(water.length).toBeGreaterThan(20);
        expect(water.filter((o) => land.shoreAt(o.x, o.z) > 12).length, `heks ${id}`).toBeGreaterThan(20);
      }
      expect(mine.reduce((sum, id) => sum + count(id, "boulder"), 0) / mine.length).toBeGreaterThan(14);
    });
    const { start } = land.fields[0]!, close = all[0]!.filter((o) => o.kind === "fiberPlant" && Math.hypot(o.x - start!.x, o.z - start!.z) < 75);
    // Nóż, siekiera i młotek to 21 włókien, czyli pięć albo sześć kęp.
    expect(close.length).toBeGreaterThanOrEqual(11);
    zones.forEach(({ biome }, id) => {
      if (biome === "jungle") expect(count(id, "vine"), `liany ${id}`).toBeGreaterThan(35);
      if (biome === "beach") expect(count(id, "fiberPlant"), `włókno ${id}`).toBeGreaterThan(40);
    });
  }, 40_000);
  it("statki z częściami masztu mieszczą się w każdym świecie", () => {
    // W świecie 16 frachtowiec nie miał dość miejsca.
    for (const seed of [16, 3, 8]) {
      placeIslands(rollLayout(seed));
      const land = createLand(seed);
      for (const { zone, kind } of hulks.filter(({ girders }) => girders)) expect(scatterField(land, zone).map((o) => o.kind), `świat ${seed}, heks ${zone}`).toContain(kind === "container" ? "mastPart" : kind);
    }
  });
});
