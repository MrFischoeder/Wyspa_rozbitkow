import { describe, expect, it } from "vitest";
import { zoneCenter } from "../src/game/data/zones";
import { batter, catchRunaway, endRaid, joinRaid, pillage, wing } from "../src/game/defence";
import { wound } from "../src/game/fight";
import { fallen, raiderId } from "../src/game/raid";
import type { Building, GameState, Position } from "../src/game/state";
import { wake, type Animal } from "../src/world/creatures";
import { createCrew } from "../src/world/crew";
import { awayFrom, endsOf, fenceBlocks, fenceEnds, fenceSpot, freeEnds, SPAN, traceFence } from "../src/world/fences";
import { createLand } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";
import { canoes, createRaiders, landingFor } from "../src/world/raiders";
import { createWalker } from "../src/world/walker";
import { game } from "./helpers";

const land = createLand(7), dry = (p: { x: number; z: number }) => land.heightAt(p.x, p.z) > 0.2, center = zoneCenter(3);
const items = scatterField(land, 3);
/** Cała bitwa krok po kroku. Gracz stoi w miejscu i nie walczy, chyba że test powie inaczej. */
function battle(more: { buildings?: Building[]; player?: Position; size?: number; seconds?: number; runaway?: number; each?: (all: readonly Animal[], time: number, state: GameState) => GameState | void } = {}) {
  const walker = createWalker(land, items), heart = walker.arrival({ x: center.x + 66, z: center.z - 30 }), place = { zone: 3, turn: 0 };
  let state: GameState = structuredClone(game({
    zone: 3, day: 20, position: more.player ?? { x: heart.x + 2, z: heart.z + 2 }, buildings: [{ id: "workshop", ...place, x: heart.x + 5, z: heart.z }, ...(more.buildings ?? [])],
    stores: [{ kind: "granary", items: [{ id: "smokedFish", quantity: 30 }], ...place, ...heart }], raid: { day: 20, zone: 3, phase: "ashore", left: 220, size: more.size ?? 5, loot: [], ...(more.runaway !== undefined && { runaway: more.runaway }) },
  })) as GameState;
  const block = () => walker.setBlocks([...state.stores.map(({ x, z }) => ({ x, z, radius: 1.1 })), ...state.buildings.flatMap((one) => (one.id === "workshop" ? [{ x: one.x, z: one.z, radius: 1.1 }] : fenceBlocks(one)))]);
  block();
  const landing = landingFor(land, heart), raiders = createRaiders(walker, dry, createCrew(walker, dry).route, 7);
  expect(raiders.spawns(state, landing)).toEqual([]);
  state = joinRaid(state).state;
  const all = raiders.spawns(state, landing).map(wake), counts = { throw: 0, strike: 0, pillage: 0, batter: 0, spiked: 0, caught: 0 }, player = state.position!;
  let hidden = 0, open = 0, jump = 0, slowest = 0;
  for (let time = 0; time < (more.seconds ?? 90); time += 0.05) {
    const before = all.map(({ x, z }) => ({ x, z })), started = performance.now();
    for (const one of all) {
      one.hurt = Math.max(0, one.hurt - 0.15);
      one.speed = 0;
      if (fallen(state).some((nth) => raiderId(state.raid!, nth) === one.spawn.id)) { one.mood = "dead"; continue; }
      raiders.guide(one, 0.05, { state, player, prey: true });
    }
    slowest = Math.max(slowest, performance.now() - started);
    all.forEach((one, i) => { if (one.hidden || one.mood === "dead") return; jump = Math.max(jump, Math.hypot(one.x - before[i]!.x, one.z - before[i]!.z)); if (one.aware) open++; else hidden++; });
    for (const event of raiders.events()) {
      counts[event.type]++;
      if (event.type === "batter") { state = batter(state, state.buildings.findIndex(({ x }) => x === event.at.x)).state; block(); }
      if (event.type === "caught") state = catchRunaway(state).state;
      if (event.type === "pillage") state = pillage(state, 0).state;
      if (event.type === "spiked") state = wing(state, { id: event.one.spawn.id, kind: event.one.spawn.kind, zone: 3 }, "spikes").state;
    }
    state = more.each?.(all, time, state) ?? state;
  }
  return { all, counts, hidden, open, jump, slowest, state, heart, player, landing };
}

describe("napastnicy", () => {
  it("rzucają zza osłon, podbiegają i kradną, a nie stoją na widoku", () => {
    const { counts, hidden, open, jump, slowest } = battle();
    expect(counts.throw).toBeGreaterThan(4);
    expect(counts.strike).toBeGreaterThan(1);
    expect(counts.pillage).toBeGreaterThan(0);
    // Około jednej czwartej czasu siedzą w ukryciu, a resztę biegną, rzucają albo walczą wręcz.
    expect(hidden / (hidden + open)).toBeGreaterThan(0.12);
    expect(hidden / (hidden + open)).toBeLessThan(0.75);
    expect(jump).toBeLessThan(0.7);
    expect(slowest).toBeLessThan(400);
  }, 30_000);
  it("podchodzą z kilku stron", () => {
    let widest = 0;
    battle({ size: 6, seconds: 25, each: (all, time, state) => {
      if (time < 6) return;
      const angles = all.filter((one) => !one.hidden).map((one) => Math.atan2(one.x - state.position!.x, one.z - state.position!.z));
      for (const a of angles) for (const b of angles) widest = Math.max(widest, Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))));
    } });
    expect(widest).toBeGreaterThan(1);
  }, 30_000);
  it("po stratach uciekają do łodzi", () => {
    const { all } = battle({ size: 4, seconds: 60, each: (_, time, state) => {
      if (time < 10 || fallen(state).length >= 2) return;
      const turn = { state: structuredClone(state) as GameState, events: [] };
      for (const nth of [0, 2]) wound(turn, { id: raiderId(state.raid!, nth), kind: "cannibal", zone: 3 }, 500);
      return turn.state;
    } });
    expect(all.filter((one) => one.mood !== "dead").every((one) => one.hidden)).toBe(true);
  }, 30_000);
  it("gonią uciekiniera: bez pomocy ginie z oczu, a odbity zostaje przy bazie", () => {
    const runnerOf = (all: readonly Animal[]) => all.find(({ spawn }) => spawn.runner !== undefined)!;
    const lost = battle({ size: 3, seconds: 80, runaway: 5 });
    expect(lost.counts.caught).toBe(1);
    expect(lost.state.raid).toMatchObject({ caught: true });
    expect(runnerOf(lost.all).hidden).toBe(true);
    expect(lost.all.every(({ hidden }) => hidden)).toBe(true);
    // Każde trafienie w tego, kto go trzyma, uwalnia uciekiniera.
    let grabbed = 0;
    const saved = battle({ size: 3, seconds: 60, runaway: 5, each: (all, time, state) => {
      const runner = runnerOf(all), captor = all.find((one) => one.spawn.raider !== undefined && one.mood !== "dead" && !one.hidden && Math.hypot(one.x - runner.x, one.z - runner.z) < 1);
      if (!captor || time < 5 || fallen(state).length >= 2) return;
      grabbed++;
      captor.hurt = 1;
      const turn = { state: structuredClone(state) as GameState, events: [] };
      wound(turn, { id: captor.spawn.id, kind: captor.spawn.kind, zone: 3 }, 25);
      return turn.state;
    } });
    expect(grabbed).toBeGreaterThan(2);
    expect(saved.counts.caught).toBe(0);
    const runner = runnerOf(saved.all), after = endRaid(saved.state);
    expect(Math.hypot(runner.x - saved.heart.x, runner.z - saved.heart.z)).toBeLessThan(4);
    expect(after.state.freed).toContain(5);
    expect(after.events).toContainEqual({ type: "runawaySaved", who: 5, stays: false });
  }, 30_000);
  it("wyważają palisadę, która zagradza drogę", () => {
    const heart = createWalker(land, items).arrival({ x: center.x + 66, z: center.z - 30 });
    const count = Math.round((2 * Math.PI * 9) / SPAN), ring = Array.from({ length: count }, (_, i): Building => { const turn = (i / count) * Math.PI * 2; return { id: "palisade", zone: 3, x: heart.x + Math.sin(turn) * 9, z: heart.z + Math.cos(turn) * 9, turn }; });
    const { counts, state } = battle({ buildings: ring, seconds: 100 }), inside = battle({ buildings: ring, seconds: 18 });
    expect(counts.batter).toBeGreaterThan(6);
    expect(state.buildings.length).toBeLessThan(ring.length + 1);
    expect(inside.counts.pillage + inside.counts.strike).toBe(0);
  }, 30_000);
});

describe("łodzie i mur", () => {
  it("lądują na brzegu i płyną do niego z morza", () => {
    const { landing } = battle({ seconds: 1 }), far = canoes({ raid: { day: 1, zone: 3, phase: "coming", left: 40, size: 3, loot: [] } }, landing), near = canoes({ raid: { day: 1, zone: 3, phase: "ashore", left: 40, size: 3, loot: [] } }, landing);
    expect(far).toHaveLength(2);
    for (const one of far) expect(land.heightAt(one.x, one.z)).toBeLessThan(-0.3);
    for (const one of near) expect(Math.abs(land.heightAt(one.x, one.z))).toBeLessThan(1.2);
    expect(canoes({}, landing)).toEqual([]);
  });
  it("odcinki dostawiają się koniec do końca i zamykają okrąg", () => {
    const flat = { heightAt: () => 1 }, walls: Building[] = [];
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2, from = { x: Math.sin(angle) * 4.2, z: Math.cos(angle) * 4.2 }, end = freeEnds(walls).at(-1)?.at, spot = fenceSpot(flat, walls, end ? { x: end.x * 0.8, z: end.z * 0.8 } : from, { x: Math.cos(angle), z: -Math.sin(angle) }, []);
      expect(spot).not.toBeNull();
      walls.push({ id: "palisade", zone: 0, ...spot! });
    }
    expect(freeEnds(walls).length).toBeLessThanOrEqual(2);
    for (const one of walls) expect(Math.hypot(endsOf(one)[0].x - endsOf(one)[1].x, endsOf(one)[0].z - endsOf(one)[1].z)).toBeCloseTo(SPAN);
  });
  it("z linii narysowanej na ziemi powstają odcinki koniec do końca, a koło się domyka", () => {
    const line = Array.from({ length: 61 }, (_, i) => ({ x: Math.sin((i / 60) * Math.PI * 2) * 8, z: Math.cos((i / 60) * Math.PI * 2) * 8 })), spots = traceFence(line);
    expect(spots.length).toBeGreaterThan(18);
    spots.slice(1).forEach((one, i) => expect(Math.min(...endsOf(one).flatMap((a) => endsOf(spots[i]!).map((b) => Math.hypot(a.x - b.x, a.z - b.z))))).toBeLessThan(0.5));
    // Kto idzie dookoła, ten nigdzie nie znajdzie szpary szerszej niż postać.
    for (const p of line) expect(Math.min(...spots.map((one) => awayFrom(one, p)))).toBeLessThan(0.45);
    expect(traceFence([{ x: 0, z: 0 }, { x: 1, z: 0 }])).toEqual([]);
    // Nowa linia zaczyna się dokładnie tam, gdzie kończy się poprzednia.
    const [first] = traceFence([{ x: 0, z: 0 }, { x: 2.5, z: 0 }]), [next] = traceFence([{ x: 2.9, z: 0.6 }, { x: 2.9, z: 6 }], fenceEnds([], [first!]));
    expect(Math.min(...endsOf(next!).map((p) => Math.hypot(p.x - SPAN, p.z)))).toBeLessThan(0.01);
  });
  it("brama przepuszcza swoich, a zatrzymuje obcych, palisada zatrzymuje wszystkich", () => {
    const walker = createWalker(land, []), start = walker.arrival({ x: center.x + 66, z: center.z - 30 });
    const cross = (id: "gate" | "palisade", stranger: boolean) => {
      const wall: Building = { id, zone: 3, x: start.x, z: start.z + 2, turn: 0 };
      walker.setBlocks(fenceBlocks(wall));
      let at: Position = start;
      for (let i = 0; i < 60; i++) at = walker.step(at, { x: 0, z: 1 }, 0.03, stranger);
      expect(awayFrom(wall, wall)).toBe(0);
      return at.z > wall.z;
    };
    expect([cross("gate", false), cross("gate", true), cross("palisade", false)]).toEqual([true, false, false]);
  });
});
