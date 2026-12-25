import { describe, expect, it } from "vitest";
import { CLOCK } from "../src/game/data/balance";
import { captives, runaways } from "../src/game/data/captives";
import { creatures } from "../src/game/data/creatures";
import { fences, RAID, raiderKind, toughness } from "../src/game/data/raid";
import { batter, catchRunaway, endRaid, joinRaid, markFence, mendFence, pillage, wing } from "../src/game/defence";
import { hitCreature } from "../src/game/fight";
import { baseHeart, baseWorth, fallen, isRouted, isWarned, raiderId, raidSize } from "../src/game/raid";
import { loadGame, saveGame } from "../src/game/save";
import type { GameState, Raid, Store } from "../src/game/state";
import { craft, wait } from "../src/game/actions";
import { game, memoryStore, seeds } from "./helpers";

const box = (kind: Store["kind"], x: number, items: [string, number][]): Store => ({ kind, zone: 1, x, z: 0, turn: 0, items: items.map(([id, quantity]) => ({ id: id as "fish", quantity })) });
const thing = (id: GameState["buildings"][number]["id"], x: number, z = 4) => ({ id, zone: 1, x, z, turn: 0 });
const base = (more: Partial<GameState> = {}): GameState => game({
  day: 20, minute: 10 * 60, zone: 1, position: { x: 0, z: 0 },
  stores: [box("granary", 3, [["smokedFish", 12], ["corn", 6]]), box("woodshed", -3, [["wood", 10]]), { ...box("cot", 8, []), z: 2 }],
  buildings: ["campfire", "workshop", "bed", "bed", "bed", "bed", "loom", "kiln", "shelter"].map((id, i) => thing(id as "bed", i * 2 - 8)), ...more,
});
const raid = (more: Partial<Raid> = {}): Raid => ({ day: 20, zone: 1, phase: "ashore", left: 100, size: 4, loot: [], ...more });
const types = (r: { events: readonly { type: string }[] }) => r.events.map(({ type }) => type);

describe("kiedy przypływają", () => {
  it("nie grożą przed dwunastym dniem ani biednemu obozowi", () => {
    expect(wait(base({ day: RAID.from - 1 }), 60).state.raidIn).toBeUndefined();
    expect(wait(base({ buildings: [thing("campfire", 0)] }), 60).state.raidIn).toBeUndefined();
    const later = wait(base(), 60).state.raidIn!;
    expect(later).toBeGreaterThan(12 * 60);
  });
  it("obrona nie zwiększa wartości bazy", () => {
    const state = base(), more = base({ buildings: [...state.buildings, thing("palisade", 1), thing("watchtower", 5), thing("bell", 7)] });
    expect(baseWorth(more)).toBe(baseWorth(state));
  });
  it("łodzie widać wcześniej, z wieży dwa razy wcześniej, a potem lądują", () => {
    const plain = wait(base({ raidIn: 5 }), 6), tower = wait(base({ raidIn: 5, buildings: [...base().buildings, thing("watchtower", 5)] }), 6);
    expect(types(plain)).toContain("raidSighted");
    expect(plain.state.raid!.left).toBe(RAID.warning);
    expect(tower.state.raid!.left).toBe(RAID.warning + RAID.lookout);
    const ashore = wait(plain.state, RAID.warning + 1);
    expect(types(ashore)).toContain("raidLanded");
    expect(ashore.state.raid).toMatchObject({ phase: "ashore", size: raidSize(plain.state) });
  });
  it("w nocy i w burzę czekają", () => {
    expect(wait(base({ raidIn: 5, minute: 23 * 60 }), 6).state.raid).toBeUndefined();
    expect(wait(base({ raidIn: 5, weather: "storm" }), 6).state.raid).toBeUndefined();
  });
  it("z daleka ostrzega tylko dzwon", () => {
    const far = base({ position: { x: 300, z: 0 } }), heart = baseHeart(far)!;
    expect(isWarned(far, heart)).toBe(false);
    expect(isWarned({ ...far, buildings: [...far.buildings, thing("bell", 0)] }, heart)).toBe(true);
  });
  it("większa baza przyciąga więcej ludzi, ale nie bez końca", () => {
    expect(raidSize(base())).toBe(RAID.size[0]);
    expect(raidSize(base({ buildings: Array.from({ length: 90 }, () => thing("bed", 0)) }))).toBe(RAID.size[1]);
  });
});

describe("walka o bazę", () => {
  it("skradzione rzeczy wracają po wygranej, a przepadają po przegranej", () => {
    const joined = joinRaid(base({ raid: raid() })).state, robbed = pillage(joined, 0).state;
    expect(robbed.stores[0]!.items.find(({ id }) => id === "smokedFish")!.quantity).toBe(12 - RAID.grabs);
    expect(robbed.raid!.loot).toEqual([{ id: "smokedFish", quantity: RAID.grabs }]);
    let state = robbed;
    for (const nth of [0, 1]) while (!fallen(state).includes(nth)) state = hitCreature({ ...state, stamina: 100 }, { id: raiderId(state.raid!, nth), kind: raiderKind(nth), zone: 1 }).state;
    expect(isRouted(state)).toBe(true);
    const won = endRaid(state), count = (s: GameState) => [...s.inventory, ...s.stores.flatMap(({ items }) => items)].filter(({ id }) => id === "smokedFish").reduce((sum, { quantity }) => sum + quantity, 0);
    expect(won.events.find(({ type }) => type === "raidOver")).toMatchObject({ won: true });
    expect(count(won.state)).toBe(12);
    expect(won.state.raid).toBeUndefined();
    expect(won.state.raidIn).toBeGreaterThanOrEqual(RAID.pause[0] * 1440);
    const lost = endRaid(robbed);
    expect(lost.events).toContainEqual({ type: "raidOver", won: false, stolen: robbed.raid!.loot });
    expect(count(lost.state)).toBe(12 - RAID.grabs);
  });
  it("ciężkiego drewna nie wynoszą", () => { expect(types(pillage(base({ raid: raid() }), 1))).toContain("actionRejected"); });
  it("znacznik palisady jest w zapisie, a wkopany odcinek z niego znika", () => {
    const spots = [{ x: 0, z: 0, turn: 0 }, { x: 2.4, z: 0, turn: 0 }], store = memoryStore();
    const state = markFence(game({ inventory: [{ id: "axe", quantity: 1 }, { id: "hammer", quantity: 1 }, { id: "wood", quantity: 4 }, { id: "twine", quantity: 4 }] }), spots);
    saveGame(store, state);
    expect(loadGame(store)!.fencePlan).toEqual(spots);
    const built = craft(state, "palisade", { x: 2.4, z: 0, turn: 0 });
    expect(built.state.buildings.map(({ id }) => id)).toEqual(["palisade"]);
    expect(built.state.fencePlan).toEqual([spots[0]]);
    expect(markFence(state, [])).not.toHaveProperty("fencePlan");
  });
  it("palisada wytrzymuje kilka uderzeń i da się ją naprawić", () => {
    let state = base({ raid: raid(), buildings: [thing("palisade", 0, 1)], inventory: [{ id: "wood", quantity: 2 }] });
    for (let i = 1; i < toughness.palisade!.hits; i++) state = batter(state, 0).state;
    const mended = mendFence(state, 0);
    expect(mended.state.buildings[0]!.hurt).toBeUndefined();
    expect(mended.state.inventory[0]!.quantity).toBe(1);
    const broken = batter(state, 0);
    expect(broken.state.buildings).toHaveLength(0);
    expect(types(broken)).toContain("fenceBroken");
  });
  it("pale ranią tylko napastników", () => {
    const state = base({ raid: raid() }), id = raiderId(state.raid!, 0);
    expect(wing(state, { id, kind: raiderKind(0), zone: 1 }, "spikes").state.hunted[1]).toMatchObject([{ id, hurt: RAID.spikes }]);
    expect(types(wing(state, { id: 3, kind: "wildBoar", zone: 1 }, "tower"))).toContain("actionRejected");
  });
  it("dobrej obrony nikt nie sforsuje pod nieobecność gracza", () => {
    const away = { position: { x: 400, z: 0 }, raid: raid({ left: 1 }) }, bare = wait(base(away), 2), walls = Array.from({ length: 24 }, (_, i) => thing("palisade", i - 12, 9));
    const guarded = wait(base({ ...away, buildings: [...base().buildings, ...walls, thing("watchtower", 5), thing("bell", 6)] }), 2);
    const stolen = (r: typeof bare) => r.events.flatMap((e) => (e.type === "raidReport" ? e.stolen : [])).reduce((sum, { quantity }) => sum + quantity, 0);
    expect(types(guarded)).toContain("raidReport");
    expect(stolen(bare)).toBeGreaterThan(stolen(guarded) + 4);
    expect(bare.state.raid).toBeUndefined();
  });
  it("uratowany zostaje w bazie, gdy jest dla niego miejsce, a złapany może uciec innym razem", () => {
    const state = base({ raid: raid({ size: 3, seen: true, runaway: runaways[0]! }) }), saved = endRaid(state), roofless = endRaid({ ...state, buildings: [thing("workshop", 0)] }), lost = endRaid(catchRunaway(state).state);
    expect(saved.state.crew).toMatchObject([{ who: runaways[0], job: captives[runaways[0]!]!.skill, from: 20 }]);
    expect(roofless.state).toMatchObject({ freed: [runaways[0]], crew: [] });
    expect(lost.state).toMatchObject({ freed: [], crew: [] });
    expect(lost.events).toContainEqual({ type: "raidOver", won: false, stolen: [] });
  });
  it("część najazdów to pogoń, a uwolnionych nikt już nie goni", () => {
    const chases = seeds(60).map((rng) => wait(base({ raidIn: 5, rng }), 6).state.raid!), free = seeds(20).map((rng) => wait(base({ raidIn: 5, rng, freed: [...runaways] }), 6).state.raid!);
    const chased = chases.filter(({ runaway }) => runaway !== undefined);
    expect(chased.length).toBeGreaterThan(12);
    expect(chased.length).toBeLessThan(40);
    expect(chased.every(({ size, runaway }) => size <= RAID.chasers && runaways.includes(runaway!))).toBe(true);
    expect(free.every(({ runaway }) => runaway === undefined)).toBe(true);
  });
  it("najazd zapisuje się i wczytuje", () => {
    const store = memoryStore(), state = { ...pillage(base({ raid: raid(), raidIn: 0 }), 0).state };
    saveGame(store, state);
    expect(loadGame(store)?.raid).toEqual(state.raid);
  });
  it("dane mają sens", () => {
    expect(RAID.warning / CLOCK.perSecond).toBeGreaterThan(30);
    expect(fences).toHaveLength(3);
    for (const nth of [0, 1, 2]) expect(creatures[raiderKind(nth)].threat).toBeDefined();
  });
});
