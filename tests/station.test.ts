import { describe, expect, it } from "vitest";
import { CRATER_ZONE, crater } from "../src/game/eruption";
import { createLand, depthInZone, VOLCANO } from "../src/world/field";
import { reachable } from "./reach";
import { scatterField } from "../src/world/fieldItems";
import { ruinShape, inFrontOf } from "../src/world/ruins";
import { createWalker } from "../src/world/walker";
import { seeds } from "./helpers";

describe.each(seeds(8))("stacja badawcza, świat %i", (seed) => {
  const land = createLand(seed), [ruin] = land.stations, items = scatterField(land, CRATER_ZONE), walker = createWalker(land, items);
  const { bounds, loot } = ruinShape("station"), middle = ruin!.toWorld(bounds.x, bounds.z);
  it("stoi u stóp wulkanu, na lądzie i na równym", () => {
    expect(land.stations.map(({ kind }) => kind)).toEqual(["station", "village"]);
    const away = Math.hypot(middle.x - crater.x, middle.z - crater.z);
    expect(away).toBeGreaterThan(VOLCANO.rim + 80);
    expect(depthInZone(CRATER_ZONE, middle)).toBeGreaterThan(20);
    for (let i = 0; i < 16; i++) {
      const p = { x: middle.x + Math.cos(i * Math.PI / 8) * 14, z: middle.z + Math.sin(i * Math.PI / 8) * 14 };
      expect(land.shoreAt(p.x, p.z)).toBeGreaterThan(3);
      expect(Math.abs(land.heightAt(p.x, p.z) - ruin!.y)).toBeLessThan(0.6);
    }
    for (const door of land.entrances) expect(Math.hypot(door.x - middle.x, door.z - middle.z)).toBeGreaterThan(30);
  });
  it("do każdej rzeczy da się dojść od frontu", () => {
    const reach = reachable(walker, inFrontOf(ruin!), middle, 26), end = items.findIndex(({ kind }) => kind === "seismograph") + 1, found = items.slice(end - loot.length - 1, end);
    expect(found.map(({ kind }) => kind)).toEqual([...loot.map(([kind]) => kind), "seismograph"]);
    for (const o of found) expect(reach.some((p) => Math.hypot(p.x - o.x, p.z - o.z) < o.radius + 1.6 && Math.abs(walker.footing(p) - o.y) < 1.2), `${o.kind}`).toBe(true);
  });
  it("dach chroni w lewej sali, a w zawalonej już nie", () => {
    expect(ruin!.covers(ruin!.toWorld(-5, 0))).toBe(true);
    expect(ruin!.covers(ruin!.toWorld(4, 2))).toBe(false);
    expect(ruin!.covers(inFrontOf(ruin!))).toBe(false);
  });
});
