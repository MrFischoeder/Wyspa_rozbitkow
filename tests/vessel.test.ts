import { describe, expect, it } from "vitest";
import { DIVE } from "../src/game/data/balance";
import { isDiveSpot, wrecks } from "../src/game/data/wrecks";
import { swim } from "../src/game/diving";
import { createDiver, createUnderwater, type Point3, type Underwater } from "../src/world/underwater";
import { CELL, createVessel, isVessel, vessels, type VesselKind } from "../src/world/vessel";
import { isNode } from "../src/world/walker";
import { game } from "./helpers";

const ships = wrecks.flatMap(({ kind, name }, id) => (isVessel(kind) ? [[name, id] as const] : []));
const kinds = Object.keys(vessels) as VesselKind[];
const STEP = 0.5;
/** Dokąd dopłynie i dojdzie nurek zwykłym ruchem przy samym statku i w środku: miejsca i sekundy od tratwy. */
function explore(sea: Underwater, long: number): { p: Point3; t: number }[] {
  const diver = createDiver(sea), key = (p: Point3) => `${Math.round(p.x / STEP)},${Math.round(p.y / STEP)},${Math.round(p.z / STEP)}`, wide = sea.width / 2 + 1.2, top = -sea.depth + 10.8;
  const from = { x: sea.center.x, y: -sea.depth + 1.4, z: sea.center.z + sea.width / 2 + 0.9 }, seen = new Set([key(from)]), all = [{ p: from, t: Math.hypot(from.x - sea.start.x, from.y, from.z - sea.start.z) / 3.2 }];
  for (const { p, t } of all) for (const [x, z, lift] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
    const at = diver.step(p, { x, z }, lift, STEP / 3.2, false), id = key(at);
    if (seen.has(id) || Math.abs(at.x - sea.center.x) > long / 2 + 1 || Math.abs(at.z - sea.center.z) > wide || at.y > top) continue;
    seen.add(id);
    all.push({ p: at, t: t + STEP / 3.2 });
  }
  return all;
}

describe("statki do zwiedzania", () => {
  it.each(kinds)("%s: każdy egzemplarz ma inne przejścia, ale zawsze da się dojść do każdego pokoju", (kind) => {
    const shapes = new Set<string>(), rooms = new Set(vessels[kind].decks.flat().join("").replace(/[.x]/g, "")).size;
    for (let seed = 0; seed < 40; seed++) {
      const ship = createVessel(kind, 30, seed);
      shapes.add(JSON.stringify(ship.boxes));
      expect(createVessel(kind, 30, seed)).toEqual(ship);
      expect(ship.slots.length, `${kind} ${seed}`).toBeGreaterThanOrEqual(rooms - 1);
      expect(ship.pockets.filter(({ dry }) => dry)).toHaveLength(kind === "warship" ? 2 : 1);
      expect(ship.pockets.length).toBeGreaterThan(kind === "warship" ? 2 : 0);
      for (const { min, max } of ship.boxes) expect(max.x > min.x && max.y > min.y && max.z > min.z).toBe(true);
      expect(ship.width % CELL).toBe(0);
    }
    expect(shapes.size).toBeGreaterThan(20);
  });
  it.each(ships.flatMap(([name, id]) => [7, 21].map((seed) => [name, id, seed] as const)))("%s (%i, seed %i): do każdej rzeczy jest droga, a w suchym pokoju się oddycha", (_, id, seed) => {
    const sea = createUnderwater(seed, id), loot = sea.items.filter((o) => isNode(o) && Math.abs(o.x - sea.center.x) < sea.length / 2 && Math.abs(o.z - sea.center.z) < sea.width / 2), kind = wrecks[id]!.kind as VesselKind, spots = explore(sea, vessels[kind].decks[0]!.length * CELL), near = new Map<number, number>();
    expect(loot.length).toBeGreaterThan(5);
    const divers = loot.map((item) => ({ item, diver: createDiver({ ...sea, items: [item] }) }));
    for (const { p, t } of spots) for (const { item, diver } of divers) if (!near.has(item.id) && Math.hypot(item.x - p.x, item.z - p.z) < 2.7 && diver.nearest(p)) near.set(item.id, t);
    expect(loot.filter((o) => !near.has(o.id)).map(({ kind, x, y, z }) => ({ kind, x, y, z }))).toEqual([]);
    if (process.env.BALANCE) console.log(wrecks[id]!.name, seed, loot.map((o) => `${o.kind} ${near.get(o.id)!.toFixed(0)}s`).join(", "));
    const diver = createDiver(sea);
    for (const { dry, max } of sea.pockets) if (dry) {
      const inside = spots.filter(({ p }) => diver.airAt(p)?.floor !== null && diver.airAt(p) && Math.abs(diver.airAt(p)!.floor! - dry.floor) < 0.05 && p.y < max.y);
      expect(inside.length).toBeGreaterThan(20);
    }
    // Najgłębszy okręt leży za głęboko na jeden wdech, a w powietrze da się dopłynąć z jedną butlą.
    const breath = Math.min(...spots.filter(({ p }) => diver.airAt(p)).map(({ t }) => t));
    expect(breath).toBeLessThan(60);
  }, 60_000);
  it("w kieszeni powietrza oddech wraca, a pod wodą ucieka", () => {
    const [, id] = ships.at(-1)!, deep = game({ sailing: 0, dive: { wreck: id, y: -20, breath: 10, from: { x: 0, z: 0 } }, position: { x: 0, z: 0 } });
    expect(isDiveSpot(id)).toBe(true);
    expect(swim(deep, 2).state.dive!.breath).toBeLessThan(10);
    // Bardzo głęboko ciśnienie sprawia, że powietrze kończy się dwa razy szybciej.
    expect(swim(deep, 2).state.dive!.breath).toBeCloseTo(8);
    expect(swim({ ...deep, dive: { ...deep.dive!, y: -DIVE.deep - 1 } }, 2).state.dive!.breath).toBeCloseTo(6);
    expect(swim({ ...deep, dive: { ...deep.dive!, air: true } }, 2).state.dive!.breath).toBeGreaterThan(20);
  });
});
