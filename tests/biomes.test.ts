import { expect, it } from "vitest";
import { biomes, zones, type BiomeId } from "../src/game/data/zones";
import { gather } from "../src/game/actions";
import { hazards } from "../src/game/data/hazards";
import { VOLCANO } from "../src/world/field";
import { WALK_SPEED } from "../src/world/walker";
import { countItem } from "../src/game/turn";
import { game } from "./helpers";
import { worldOf } from "./world";

const { land, itemsOf, walkerOn } = worldOf(7);
const zoneOf = (biome: BiomeId) => zones.findIndex((zone) => zone.biome === biome);

it("jest osiem typów terenu i każdy leży gdzieś na mapie", () => {
  expect(Object.keys(biomes)).toHaveLength(8);
  for (const biome of Object.keys(biomes) as BiomeId[]) expect(zoneOf(biome), biome).toBeGreaterThanOrEqual(0);
});
it.each([["savanna", "acacia"], ["swamp", "mangrove"], ["hills", "pine"], ["mountains", "pine"], ["volcano", "deadTree"], ["glowwood", "giantMushroom"]] as const)("%s ma własne drzewa: %s", (biome, kind) => {
  expect(itemsOf(zoneOf(biome)).filter((o) => o.kind === kind).length).toBeGreaterThan(100);
});
it("góry i wulkan są najwyższe, a bagna płytko zalane", () => {
  const high = (zone: number) => { const { center } = land.fields[zone]!; let top = 0, wet = 0; for (let x = -200; x <= 200; x += 5) for (let z = -200; z <= 200; z += 5) { const h = land.heightAt(center.x + x, center.z + z); top = Math.max(top, h); if (h < 0 && land.shoreAt(center.x + x, center.z + z) > 45) { wet++; expect(h).toBeGreaterThan(-0.9); } } return { top, wet }; };
  for (const biome of ["mountains", "volcano"] as const) expect(high(zoneOf(biome)).top).toBeGreaterThan(50);
  expect(high(zoneOf("swamp")).wet).toBeGreaterThan(300);
});
it("na krawędź krateru da się wejść, ale do lawy już nie", () => {
  const zone = zoneOf("volcano"), walker = walkerOn(zone), { center } = land.fields[zone]!;
  let best = 0, nearest = Infinity;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    let p = walker.arrival({ x: center.x + Math.sin(a) * 150, z: center.z + Math.cos(a) * 150 });
    for (let step = 0; step < 1200; step++) {
      const d = Math.hypot(center.x - p.x, center.z - p.z);
      p = walker.step(p, { x: (center.x - p.x) / d, z: (center.z - p.z) / d }, 0.05);
      best = Math.max(best, land.heightAt(p.x, p.z));
      nearest = Math.min(nearest, Math.hypot(center.x - p.x, center.z - p.z));
    }
  }
  expect(WALK_SPEED).toBeGreaterThan(0);
  expect(best).toBeGreaterThan(VOLCANO.level);
  expect(nearest).toBeGreaterThan(VOLCANO.lava);
});
it("obsydian i ruda wymagają kilofa, a gorąca szczelina parzy", () => {
  const zone = zoneOf("volcano"), rock = itemsOf(zone).find((o) => o.kind === "obsidianRock")!;
  const bare = gather(game({ zone, position: rock }), { id: 5, kind: "obsidianRock" });
  expect(bare.events[0]).toMatchObject({ type: "actionRejected" });
  const { state } = gather(game({ zone, position: rock, inventory: [{ id: "pickaxe", quantity: 1 }] }), { id: 5, kind: "obsidianRock" });
  expect(countItem(state, "obsidian")).toBeGreaterThan(0);
  expect(hazards.vent.maxDamage).toBeLessThan(20);
  expect(itemsOf(zone).filter((o) => o.kind === "vent").length).toBeGreaterThan(12);
});
