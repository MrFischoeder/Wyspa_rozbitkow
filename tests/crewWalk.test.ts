import { captives } from "../src/game/data/captives";
import { describe, expect, it } from "vitest";
import { roofs } from "../src/game/crew";
import { zoneCenter } from "../src/game/data/zones";
import { piecesOf, templates } from "../src/game/plan";
import type { House, Position } from "../src/game/state";
import { createCrew } from "../src/world/crew";
import { wake } from "../src/world/creatures";
import { createLand } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";
import { createWalker, WALK_SPEED } from "../src/world/walker";
import { game } from "./helpers";

const land = createLand(7), items = scatterField(land, 0), walker = createWalker(land, items), dry = (p: { x: number; z: number }) => land.heightAt(p.x, p.z) > 0.2;
/** Równa polana na dom, znaleziona tak samo jak w grze. */
const plan = templates[0]!.plan, spots = Array.from({ length: 1600 }, (_, i) => ({ x: zoneCenter(0).x - 100 + (i % 40) * 5, z: zoneCenter(0).z - 100 + Math.floor(i / 40) * 5, turn: 0.4 })).filter((p) => walker.siteProblem(plan, p) === null);
const place = { zone: 0, ...spots[Math.floor(spots.length / 2)]! }, house: House = { place, plan, built: piecesOf(plan).map(({ id }) => id) } as House;
const heart = walker.arrival({ x: place.x + 14, z: place.z });
const state = game({
  zone: 0, minute: 12 * 60, position: { x: heart.x + 3, z: heart.z }, houses: [house], freed: [0, 1], crew: [0, 1].map((who) => ({ who, job: who ? "cook" as const : "wood" as const, from: 1, sulk: 0, made: [] })),
  buildings: [{ id: "shelter", zone: 0, turn: 0, ...walker.arrival({ x: heart.x, z: heart.z - 6 }) }],
  stores: [{ kind: "granary", items: [], zone: 0, turn: 0, ...heart }, { kind: "woodshed", items: [], zone: 0, turn: 0, ...walker.arrival({ x: heart.x, z: heart.z + 5 }) }],
});
walker.setHouses(state.houses);
walker.setBlocks([...state.stores, ...state.buildings].map(({ x, z }) => ({ x, z, radius: 1 })));

describe("pracownicy na mapie", () => {
  it("trafiają do łóżka przez drzwi, a nie przez ścianę", () => {
    const crew = createCrew(walker, dry), bed = roofs(state).at(-1)!, from = walker.arrival({ x: heart.x + 2, z: heart.z + 2 }), started = performance.now(), path = crew.route(from, bed)!;
    expect(performance.now() - started).toBeLessThan(500);
    expect(path.length).toBeGreaterThan(1);
    // Tą samą drogą przechodzi gracz.
    let at: Position = from;
    for (const to of path) for (let i = 0; i < 400 && Math.hypot(to.x - at.x, to.z - at.z) > 0.15; i++) at = walker.step(at, { x: to.x - at.x, z: to.z - at.z }, 0.02);
    expect(Math.hypot(bed.x - at.x, bed.z - at.z)).toBeLessThan(0.3);
  });
  it("chodzą cały dzień bez skoków, a w nocy śpią pod dachem", () => {
    const crew = createCrew(walker, dry), all = crew.spawns(state).map(wake);
    expect(all).toHaveLength(captives.length);
    expect(crew.spawns(state)).toEqual([]);
    const moved = [0, 0];
    // Minuta gry na sekundę, prawie jak w grze.
    for (let minute = 12 * 60, t = 0; minute < 23.5 * 60; minute += 0.25, t++) for (const one of all) {
      const from = { x: one.x, z: one.z };
      crew.guide(one, 0.25, { ...state, minute }, { x: 0, z: 0 });
      if (one.spawn.captive! > 1) { expect(one.hidden).toBe(true); continue; }
      const far = Math.hypot(one.x - from.x, one.z - from.z);
      if (t) expect(far).toBeLessThan(WALK_SPEED * 0.25);
      moved[one.spawn.captive!]! += t ? far : 0;
    }
    expect(moved[0]).toBeGreaterThan(40);
    for (const one of all.slice(0, 2)) { expect(one.asleep).toBe(true); expect(roofs(state).some((bed) => Math.hypot(bed.x - one.x, bed.z - one.z) < 0.1)).toBe(true); }
  });
});
