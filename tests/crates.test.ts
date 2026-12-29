import { describe, expect, it } from "vitest";
import { gather, wait } from "../src/game/actions";
import { CRATE, CRATE_IDS, crateAround, cratesAshore, inTideZone, noteCrate } from "../src/game/crates";
import { isCoastal, placeIslands, zones } from "../src/game/data/zones";
import { setStore, shiftLoad } from "../src/game/hauling";
import { rollLayout } from "../src/game/layout";
import { loadGame, saveGame } from "../src/game/save";
import type { GameState } from "../src/game/state";
import { FINDS } from "../src/game/tides";
import { crateBays, crateParts, crateSpots, fromCrate, inCrate, isAttached, SEA_CRATE, toCrate } from "../src/world/crates";
import { idInZone, worldId } from "../src/world/fieldItems";
import { findsOn } from "../src/world/finds";
import { hulkShapes } from "../src/world/hulks";
import { createWalker } from "../src/world/walker";
import { eventsOf, game, memoryStore } from "./helpers";
import { worldOf } from "./world";

placeIslands(rollLayout(7));
const slot = (id: "wrench") => ({ id, quantity: 1 });
const dawn = (state: GameState) => wait({ ...state, minute: 355, health: 100, hunger: 100, thirst: 100 }, 10);

describe("kontenery ze sztormu", () => {
  it("po każdej burzy jeden leży na wyspie startowej, zostaje od 2 do 4 dni i znika", () => {
    for (let storms = 1; storms < 60; storms++) {
      const at = (day: number) => cratesAshore({ seed: 7, storms, stormed: 10, day }), first = at(10);
      expect(first.filter(({ zone }) => zones[zone]!.island === 0)).toHaveLength(1);
      for (const { zone, goes } of first) {
        expect(isCoastal(zone)).toBe(true);
        expect(goes - 10).toBeGreaterThanOrEqual(CRATE.stays[0]);
        expect(goes - 10).toBeLessThanOrEqual(CRATE.stays[1]);
        expect(at(goes - 1).some((one) => one.zone === zone)).toBe(true);
        expect(at(goes).some((one) => one.zone === zone)).toBe(false);
      }
    }
    expect(cratesAshore({ seed: 7, storms: 0, stormed: undefined, day: 1 })).toEqual([]);
  });
  it("numery nie wchodzą na sąsiednie znaleziska", () => {
    expect(CRATE_IDS.end).toBeLessThanOrEqual(FINDS.sprouts);
    expect(CRATE_IDS.parts + crateParts.length).toBeLessThanOrEqual(CRATE_IDS.walls);
  });
  it("fale zabierają skrzynie z kontenera, ale nie te, które gracz przestawił", () => {
    const { zone, goes } = cratesAshore({ seed: 7, storms: 1, stormed: 9, day: 9 })[0]!, start = game({ seed: 7, storms: 1, stormed: 9, day: 9, stormDay: 30, zone });
    const opened = gather(start, { id: CRATE_IDS.loot, kind: "shipBox", zone, at: { x: 1, z: 1, turn: 0 } }).state;
    expect(opened.stores.at(-1)!.washed).toBe(goes);
    expect(loadGame((() => { const disk = memoryStore(); saveGame(disk, opened); return disk; })())).toEqual(opened);
    const carried = setStore(opened, opened.stores.length - 1, { x: 9, z: 9, zone, turn: 0 }), pushed = shiftLoad(opened, { kind: "store", index: opened.stores.length - 1 }, { x: 9, z: 9 }, zone);
    const pass = (from: GameState) => { let state = from, gone = 0; while (state.day < goes) { const next = dawn(state); state = next.state; gone += eventsOf(next, "crateGone").length; } return { left: state.stores.length - start.stores.length, gone }; };
    expect(pass(opened)).toEqual({ left: 0, gone: 1 });
    for (const safe of [carried, pushed]) expect(pass(safe).left).toBe(1);
    // Zwykła skrzynia z wraku nie znika.
    expect(gather(start, { id: 5, kind: "shipBox", zone, at: { x: 1, z: 1, turn: 0 } }).state.stores.at(-1)!.washed).toBeUndefined();
  });
  it("ze strefy kontenera fale zabierają też rzeczy gracza, a wyniesione za linię zostają", () => {
    const { zone, goes } = cratesAshore({ seed: 7, storms: 1, stormed: 9, day: 9 })[0]!, spot = { x: 100, z: -40, turn: 0.7 };
    const p = (x: number, z: number) => ({ ...fromCrate(spot, { x, z }), zone, turn: 0 });
    const box = (at: ReturnType<typeof p>) => ({ kind: "chest" as const, items: [slot("wrench")], ...at }), laid = (at: ReturnType<typeof p>) => ({ itemId: "rope" as const, quantity: 2, x: at.x, z: at.z, y: 1, turn: 0, site: null });
    const start = noteCrate(game({ seed: 7, storms: 1, stormed: 9, day: 9, stormDay: 30, zone }), zone, spot);
    const inside = p(-2, 0.5), beside = p(0, CRATE.zone.wide - 0.2), away = p(0, CRATE.zone.wide + 0.4);
    let state: GameState = { ...start, stores: [box(inside), box(beside), box(away)], dropped: [laid(inside), laid(away)], buildings: [{ id: "rack", ...beside }, { id: "rack", ...away }] } as GameState;
    expect([inside, beside, away].map((one) => crateAround(state, one)?.goes)).toEqual([goes, goes, undefined]);
    expect(loadGame((() => { const disk = memoryStore(); saveGame(disk, state); return disk; })())).toEqual(state);
    let lost = 0;
    while (state.day < goes) { const next = dawn(state); if (next.state.day < goes) expect(next.state.stores).toHaveLength(3); lost += eventsOf(next, "crateGone").reduce((sum, one) => sum + one.lost, 0); state = next.state; }
    expect([state.stores.length, state.dropped.length, state.buildings.length, lost, state.ashore]).toEqual([1, 1, 1, 4, undefined]);
  });
  it("strefa obejmuje cały kontener razem z drzwiami, a cały ładunek leży w środku", () => {
    for (const part of [...crateParts, ...crateSpots]) expect(inTideZone({ x: 0, z: 0, turn: 0 }, part)).toBe(true);
    for (const one of crateSpots) expect(inCrate(one, -0.4)).toBe(true);
  });
  it.each([7, 42])("stoją na wolnym piasku, a po rzeczy trzeba wejść do środka (seed %i)", (seed) => {
    const { land, itemsOf } = worldOf(seed);
    for (const storms of [1, 2, 3]) for (const { zone } of cratesAshore({ seed, storms, stormed: 9, day: 9 })) {
      const fixed = itemsOf(zone), found = findsOn(land, zone, fixed, { storms, day: 9, stormed: 9 }), body = found.find(({ kind }) => kind === "seaCrate")!, name = `${storms}/${zone}`;
      expect(body, name).toBeDefined();
      expect(land.shoreAt(body.x, body.z)).toBeGreaterThan(4);
      const walker = createWalker(land, [...fixed, ...found]), loot = found.filter(({ inside }) => inside);
      expect(loot.length).toBe(CRATE.inside + 1);
      // Wejście drzwiami: prosto z plaży do środka.
      const walk = (from: { x: number; z: number }, to: { x: number; z: number }, on = walker) => { let p = fromCrate(body, from); const goal = fromCrate(body, to); for (let i = 0; i < 200 && Math.hypot(goal.x - p.x, goal.z - p.z) > 0.1; i++) p = on.step(p, { x: goal.x - p.x, z: goal.z - p.z }, 0.05); return toCrate(body, p); };
      expect(Math.abs(walk({ x: 8, z: 0 }, { x: 0.8, z: 0 }).x - 0.8), name).toBeLessThan(0.2);
      expect(walk({ x: 0, z: 3.4 }, { x: 0, z: 0 }).z, name).toBeGreaterThan(SEA_CRATE.wide / 2);
      for (const one of loot) {
        const local = toCrate(body, one), side = Math.sign(local.z) || 1;
        expect(walker.nearest(fromCrate(body, { x: local.x, z: side * (SEA_CRATE.wide / 2 + 0.6) }))?.id, name).not.toBe(one.id);
        expect(walker.nearest(fromCrate(body, { x: local.x + 0.7, z: local.z }))?.id, name).toBe(one.id);
      }
      // Po odkręceniu blachy zostaje dziura, przez którą da się przejść.
      const plate = found.find(({ kind, id }) => kind === "cratePlate" && idInZone(id) === CRATE_IDS.parts + crateBays.length + 2)!, gone = new Set([plate.id]);
      const open = createWalker(land, [...fixed, ...findsOn(land, zone, fixed, { storms, day: 9, stormed: 9 }, gone).filter(({ id }) => !gone.has(id) && id !== worldId(zone, -1))]);
      expect(walk({ x: crateBays[2]!, z: 3.4 }, { x: crateBays[2]!, z: 0.4 }, open).z, name).toBeLessThan(0.6);
    }
  });
});

describe("kontener i obóz gracza", () => {
  it.each([7, 42])("staje z dala od zabudowań, a kto już stoi, nie ucieka przed nową budowlą (seed %i)", (seed) => {
    const { land, itemsOf } = worldOf(seed);
    for (const storms of [1, 2, 3]) for (const { zone, goes } of cratesAshore({ seed, storms, stormed: 9, day: 9 })) {
      const now = { storms, day: 9, stormed: 9 }, look = (more: object = {}) => findsOn(land, zone, itemsOf(zone), { ...now, ...more }), crateIn = (list: ReturnType<typeof look>) => list.find(({ kind }) => kind === "seaCrate")!;
      const free = crateIn(look()), place = { x: free.x + 3, z: free.z, zone, turn: 0 };
      for (const camp of [{ buildings: [{ id: "campfire", ...place }] }, { stores: [{ kind: "chest", items: [], ...place }] }, { houses: [{ place }] }, { boats: [place] }]) {
        const moved = crateIn(look(camp));
        expect(moved, `${storms}/${zone}`).toBeDefined();
        expect(Math.hypot(moved.x - place.x, moved.z - place.z)).toBeGreaterThanOrEqual(CRATE.apart[0]);
      }
      const ashore = [{ zone, x: free.x, z: free.z, turn: free.turn, storm: storms, goes }];
      expect(look({ ashore, buildings: [{ id: "campfire", ...place }] })).toEqual(look());
    }
  });
});

describe("części przyczepione do wraków", () => {
  it.each([7, 42])("wiszą na burcie i da się do nich sięgnąć z ziemi (seed %i)", (seed) => {
    const { land, itemsOf } = worldOf(seed);
    for (const zone of [3, 5, 8, 9]) {
      const items = itemsOf(zone), walker = createWalker(land, items), hung = items.filter(({ kind }) => isAttached(kind));
      expect(hung.length).toBeGreaterThan(5);
      for (const one of hung) {
        // Podchodzi się na wprost, aż zatrzyma kadłub.
        const reached = [3.5, 2.8, 2.2, 1].some((away) => { let p = { x: one.x + Math.sin(one.turn) * away, z: one.z + Math.cos(one.turn) * away }; for (let i = 0; i < 120; i++) p = walker.step(p, { x: one.x - p.x, z: one.z - p.z }, 0.05); return walker.nearest(p)?.id === one.id; });
        expect(reached, `${zone} ${one.kind}`).toBe(true);
      }
    }
    expect(Object.values(hulkShapes).filter(({ parts }) => parts)).toHaveLength(3);
  });
  it("oddają złom, a blacha wymaga klucza", () => {
    const state = game({ inventory: [slot("wrench")] }), taken = gather(state, { id: CRATE_IDS.parts, kind: "cratePlate" }).state;
    expect(taken.inventory.find(({ id }) => id === "scrap")?.quantity).toBe(1);
    expect(eventsOf(gather(game({ inventory: [] }), { id: 5, kind: "crateDoor" }), "actionRejected")).toHaveLength(1);
  });
});
