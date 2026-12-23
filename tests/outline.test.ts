import { expect, it } from "vitest";
import { biomes, islands, zoneCenter, zones } from "../src/game/data/zones";
import { contours, outlineIsland } from "../src/world/outline";
import type { Point } from "../src/world/hex";
import { worldOf } from "./world";

const area = (line: Point[]) => Math.abs(line.reduce((sum, p, i) => { const q = line[(i + 1) % line.length]!; return sum + p.x * q.z - q.x * p.z; }, 0)) / 2;
const inside = (line: Point[], { x, z }: Point) => line.reduce((odd, p, i) => { const q = line[(i + 1) % line.length]!; return (p.z > z) !== (q.z > z) && x < ((q.x - p.x) * (z - p.z)) / (q.z - p.z) + p.x ? !odd : odd; }, false);

it("koło daje jedną zamkniętą linię o właściwym polu", () => {
  const lines = contours((x, z) => 50 - Math.hypot(x, z), { x: -80, z: -80 }, 32, 32, 5);
  expect(lines).toHaveLength(1);
  expect(area(lines[0]!)).toBeGreaterThan(Math.PI * 2500 * 0.97);
  expect(area(lines[0]!)).toBeLessThan(Math.PI * 2500 * 1.01);
});
it.each(islands.map(({ name }, island) => [name, island] as const))("%s to jeden ląd, na którym leżą wszystkie jej heksy", (_, island) => {
  const { land } = worldOf(7), { coast, terrains } = outlineIsland(land, island), main = [...coast].sort((a, b) => area(b) - area(a))[0]!;
  zones.forEach((zone, id) => {
    if (zone.island !== island) return;
    expect(inside(main, zoneCenter(id)), zone.name).toBe(true);
    if (zone.biome !== "beach") expect(terrains.find(({ biome }) => biome === zone.biome)!.areas.length, biomes[zone.biome].name).toBeGreaterThan(0);
  });
  // Linia biegnie po brzegu.
  for (const p of main) expect(Math.abs(land.shoreAt(p.x, p.z))).toBeLessThan(6);
});
