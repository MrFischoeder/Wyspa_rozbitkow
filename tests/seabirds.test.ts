import { describe, expect, it } from "vitest";
import { rollLayout } from "../src/game/layout";
import { placeIslands } from "../src/game/data/zones";
import { createLand } from "../src/world/field";
import { createSeabirds, GULLS, seabirds, type SeabirdMoment, type SeabirdWorld } from "../src/world/seabirds";

// Prosta plaża: ląd po stronie dodatnich x, a morze po drugiej.
const beach: SeabirdWorld = { shoreAt: (x) => x, floorAt: (x) => Math.max(-6, x * 0.1), waveAt: () => 0 };
const day: SeabirdMoment = { player: { x: 0, y: 0, z: 0 }, fair: true, wind: { x: 1, z: 0 } };
const run = (flock: ReturnType<typeof createSeabirds>, seconds: number, now: SeabirdMoment = day, each?: () => void) => { const cries = []; for (let t = 0; t < seconds; t += 0.05) { cries.push(...flock.update(0.05, now)); each?.(); } return cries; };

describe("ptaki morskie", () => {
  it("są trzy gatunki, każdy na swojej wysokości, i nigdy nie wlatują w ziemię ani w wodę", () => {
    const flock = createSeabirds(beach, 7), high: Record<string, number[]> = { gull: [], frigate: [], albatross: [] };
    run(flock, 90, day, () => { for (const { kind, x, y, z } of flock.birds()) { expect(Number.isFinite(x + y + z)).toBe(true); expect(y).toBeGreaterThanOrEqual(Math.max(0, beach.floorAt(x, z)) - 0.01); high[kind]!.push(y); } });
    const mean = (kind: string) => high[kind]!.reduce((sum, y) => sum + y, 0) / high[kind]!.length;
    expect(mean("frigate")).toBeGreaterThan(30);
    expect(mean("gull")).toBeLessThan(20);
    expect(mean("albatross")).toBeLessThan(18);
  });
  it("fregaty i albatrosy głównie szybują, a mewy często machają", () => {
    const flock = createSeabirds(beach, 7), beats: Record<string, number[]> = { gull: [], frigate: [], albatross: [] };
    run(flock, 20);
    run(flock, 60, day, () => { for (const { kind, beat } of flock.birds()) beats[kind]!.push(beat); });
    const mean = (kind: string) => beats[kind]!.reduce((sum, beat) => sum + beat, 0) / beats[kind]!.length;
    expect(mean("gull")).toBeGreaterThan(0.2);
    expect(mean("frigate")).toBeLessThan(0.2);
    expect(mean("albatross")).toBeLessThan(0.35);
  });
  it("mewy siadają na plaży i na wodzie, a kto podejdzie, ten je spłoszy", () => {
    const flock = createSeabirds(beach, 3), places = new Set<boolean>();
    let sitting = flock.birds();
    run(flock, 240, day, () => { const now = flock.birds().filter(({ folded }) => folded === 1); for (const { afloat, kind } of now) { places.add(afloat); expect(kind).toBe("gull"); } if (now.length) sitting = now; });
    expect(places).toEqual(new Set([true, false]));
    while (!flock.birds().some(({ folded }) => folded === 1)) flock.update(0.05, day);
    sitting = flock.birds().filter(({ folded }) => folded === 1);
    const one = sitting[0]!, near = { ...day, player: { x: one.x + GULLS.scared / 2, y: one.y, z: one.z } }, start = one.y;
    const cries = run(flock, 4, near);
    expect(cries.some(({ loud }) => loud === 1)).toBe(true);
    expect(one.folded).toBe(0);
    expect(one.y).toBeGreaterThan(start + 1);
  });
  it("w burzę i nocą odlatują, a potem wracają", () => {
    const flock = createSeabirds(beach, 5), all = Object.values(seabirds).reduce((sum, { flocks, size }) => sum + flocks * size[0], 0);
    run(flock, 5);
    expect(flock.birds().length).toBeGreaterThanOrEqual(all);
    expect(run(flock, 120, { ...day, fair: false })).toEqual([]);
    expect(flock.birds()).toEqual([]);
    run(flock, 5);
    expect(flock.birds().length).toBeGreaterThanOrEqual(all);
    for (const { x, z } of flock.birds()) expect(Math.hypot(x, z)).toBeGreaterThan(60);
  });
  it("na prawdziwej wyspie mewy są przy plaży, a w głębi dżungli ich nie ma", () => {
    placeIslands(rollLayout(7, true, true, true));
    const land = createLand(7), { start } = land.fields[0]!, world: SeabirdWorld = { shoreAt: (x, z) => land.shoreAt(x, z), floorAt: (x, z) => land.heightAt(x, z), waveAt: () => 0 }, flock = createSeabirds(world, 7);
    run(flock, 3, { ...day, player: { ...start!, y: 0 } });
    const gulls = flock.birds().filter(({ kind }) => kind === "gull");
    expect(gulls.length).toBeGreaterThan(8);
    for (const { x, z } of gulls) expect(land.shoreAt(x, z)).toBeLessThan(45);
    placeIslands(null);
  });
});
