import { afterAll, describe, expect, it } from "vitest";
import { ERUPTION } from "../src/game/data/balance";
import { archipelago, isAdjacent, islands, placeIslands, zoneCenter, zoneUnder, zones } from "../src/game/data/zones";
import { crater, houseRisk } from "../src/game/eruption";
import { GAP, rollLayout } from "../src/game/layout";
import { loadGame, SAVE_KEY, saveGame } from "../src/game/save";
import { newGame } from "../src/game/state";
import { createLand } from "../src/world/field";
import { createOcean, launchPoint, nearestShore } from "../src/world/ocean";
import { memoryStore, seeds } from "./helpers";

afterAll(() => placeIslands(null));
const HEX = 600, spread = (a: number, b: number) => { const p = zoneCenter(a), q = zoneCenter(b); return Math.hypot(p.x - q.x, p.z - q.z); };

describe("losowy układ wysp", () => {
  it("wyspy się nie stykają, a każda zachowuje swój kształt", () => {
    placeIslands(null);
    const shape = zones.map((_, a) => zones.map((_, b) => spread(a, b)));
    for (const seed of seeds(200)) {
      placeIslands(rollLayout(seed));
      zones.forEach((one, a) => zones.forEach((other, b) => {
        if (one.island === other.island) expect(spread(a, b)).toBeCloseTo(shape[a]![b]!, 3);
        else expect(spread(a, b)).toBeGreaterThan(HEX * GAP * 0.86);
      }));
    }
  });
  it("Wyspa Rozbitków jest w środku, a archipelag nie rozłazi się po morzu", () => {
    for (const seed of seeds(200)) {
      placeIslands(rollLayout(seed));
      const [home, ...rest] = archipelago.islands, off = Math.hypot(home!.x - archipelago.center.x, home!.z - archipelago.center.z);
      expect(off, `seed ${seed}`).toBeLessThan(HEX);
      const away = rest.map((o) => Math.hypot(o.x - home!.x, o.z - home!.z));
      expect(Math.max(...away)).toBeLessThan(HEX * 6);
      // Wyspy leżą dookoła, a nie po jednej stronie.
      const turns = rest.map((o) => Math.atan2(o.z - home!.z, o.x - home!.x)).sort((a, b) => a - b);
      expect(Math.max(...turns.map((t, i) => (turns[i + 1] ?? turns[0]! + Math.PI * 2) - t))).toBeLessThan((Math.PI * 2) / 3);
      // Bunkry i mgły są dalej niż żółwie i mahoń.
      expect(Math.min(away[3]!, away[7]!)).toBeGreaterThan(Math.min(away[0]!, away[4]!));
      expect(archipelago.radius).toBeLessThan(84 * 60);
    }
  });
  it("każdy świat ma inny układ, ale zawsze ten sam dla seeda", () => {
    const all = seeds(50).map((seed) => JSON.stringify(rollLayout(seed)));
    expect(new Set(all).size).toBeGreaterThan(45);
    expect(all).toEqual(seeds(50).map((seed) => JSON.stringify(rollLayout(seed))));
  });
  it("wulkan, morze i sąsiedzi nadążają za układem", () => {
    for (const seed of [3, 11]) {
      placeIslands(rollLayout(seed));
      const volcano = zones.findIndex(({ biome }) => biome === "volcano");
      expect(crater).toEqual(zoneCenter(volcano));
      expect(houseRisk(crater)).toBe(ERUPTION.house[0]!.chance);
      expect(zoneUnder(zoneCenter(22))).toBe(22);
      expect(isAdjacent(20, 21)).toBe(true);
      const land = createLand(seed), sea = createOcean(land);
      islands.forEach((_, island) => {
        const zone = nearestShore(archipelago.islands[island]!);
        expect(zones[zone]!.island).toBe(island);
        expect(land.shoreAt(...(({ x, z }) => [x, z] as const)(launchPoint(sea, land.landing(zoneCenter(zone)))))).toBeLessThan(0);
      });
    }
  });
});

describe("zapis", () => {
  it("nowa gra pamięta układ, a dawna zostaje przy swoim", () => {
    const store = memoryStore(), fresh = { ...newGame(9), position: { x: 0, z: 0 } };
    placeIslands(null);
    saveGame(store, fresh);
    expect(loadGame(store)?.scattered).toBe(true);
    const { scattered: _, ...old } = fresh, spot = zoneCenter(20);
    store.setItem(SAVE_KEY, JSON.stringify({ version: 42, state: { ...old, discovered: old.discovered.slice(0, 20), swimming: true, position: { x: spot.x + 5, z: spot.z } } }));
    const back = loadGame(store)!;
    expect([back.scattered, back.discovered.length]).toEqual([undefined, zones.length]);
    for (const id of [20, 21]) expect(Math.hypot(back.position!.x - zoneCenter(id).x, back.position!.z - zoneCenter(id).z)).toBeGreaterThan(400);
  });
});
