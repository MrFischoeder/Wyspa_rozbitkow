import { describe, expect, it } from "vitest";
import { craft, gather } from "../src/game/actions";
import { TOW } from "../src/game/data/balance";
import { hulks, steelAt } from "../src/game/data/hulks";
import { planCraft } from "../src/game/crafting";
import { recipes } from "../src/game/data/recipes";
import type { ItemId } from "../src/game/data/items";
import { zones, placeIslands } from "../src/game/data/zones";
import { weightOf } from "../src/game/hauling";
import { builtTraits } from "../src/game/raftPlan";
import { dismantleRaft, hitRock } from "../src/game/sailing";
import { loadGame, SAVE_KEY, SAVE_VERSION, saveGame } from "../src/game/save";
import type { GameState, Store } from "../src/game/state";
import { containersNearby } from "../src/game/turn";
import { castUp, hitch, segmentNearby, towedTraits, towLimit, unhitch } from "../src/game/towing";
import { boxFits } from "../src/world/hauling";
import { eventsOf, game, memoryStore, raftOf, rejection } from "./helpers";
import { worldOf } from "./world";
import { rollLayout } from "../src/game/layout";

// Wraki z drugiej połowy listy leżą tylko na większych wyspach.
placeIslands(rollLayout(7));

const girder = (x: number, z = 0): Store => ({ kind: "girder", zone: 0, x, z, turn: 0, items: [] });
const slot = (id: ItemId, quantity = 1) => ({ id, quantity }), here = { x: 0, z: 0 }, rope = slot("rope", 5);

describe("segmenty masztu", () => {
  it("odkręca się je kluczem, zostają na ziemi i nie wchodzą do plecaka", () => {
    const node = { id: 9, kind: "mastPart" as const, at: { x: 3, z: 4, turn: 1 } };
    expect(rejection(gather(game(), node))).toBe("needsWrench");
    const { state } = gather(game({ position: here, inventory: [slot("wrench")] }), node);
    expect(state.stores).toEqual([{ kind: "girder", zone: 0, x: 3, z: 4, turn: 1, items: [] }]);
    expect(state.gathered[0]).toEqual([9]);
    expect(containersNearby(state)).toEqual([]);
    expect(weightOf(state, { kind: "store", index: 0 })).toBeGreaterThan(weightOf(game({ stores: [{ ...girder(0), kind: "chest" }] }), { kind: "store", index: 0 })!);
  });
  it("tratwa ciągnie jeden albo dwa, płynie wtedy wolniej, a segment da się odwiązać", () => {
    const start = game({ position: here, inventory: [rope], boats: [raftOf("small", { x: 2, z: 0 })], stores: [girder(1), girder(2)] });
    expect(segmentNearby(start)).toBe(0);
    const tied = hitch(start).state, raft = tied.boats[0]!;
    expect(raft.tow).toBe(1);
    expect(tied.stores).toHaveLength(1);
    expect(towedTraits(raft).speed).toBeCloseTo(builtTraits(raft).speed * TOW.speed);
    expect(rejection(hitch(tied))).toBe("towFull");
    expect(towLimit(raftOf("big"))).toBe(2);
    expect(rejection(dismantleRaft(tied))).toBe("stillTowing");
    expect(rejection(hitch({ ...start, inventory: [] }))).toBe("needsRope");
    expect(rejection(hitch({ ...start, stores: [girder(40)] }))).toBe("missingItem");
    const free = unhitch(tied, { x: 5, z: 1, turn: 0 }).state;
    expect(free.boats[0]!.tow).toBeUndefined();
    expect(free.stores).toHaveLength(2);
    expect(free.inventory).toEqual([rope]);
    expect(rejection(unhitch(free))).toBe("missingItem");
  });
  it("po zatonięciu tratwy segment nie przepada", () => {
    const sunk = hitRock(game({ sailing: 0, position: here, boats: [raftOf("small", { hull: 1, tow: 1 })] }), 50, 0);
    expect(eventsOf(sunk, "boatSunk")).toHaveLength(1);
    expect(sunk.state.adrift).toBe(1);
    const back = castUp({ ...sunk.state, position: here }, { x: 7, z: 7, turn: 0 });
    expect(back.adrift).toBeUndefined();
    expect(back.stores).toEqual([{ ...girder(7, 7), zone: 0 }]);
    expect(castUp(back)).toBe(back);
  });
  it("maszt wymaga trzech segmentów obok i zużywa je", () => {
    const { requirements, tools, girders } = recipes.tower, bag = [...Object.entries(requirements), ...tools!.map((id) => [id, 1])].map(([id, count]) => slot(id as "wire", count as number));
    const at = (stores: Store[]) => craft(game({ position: here, inventory: bag, stores }), "tower", { x: 4, z: 4, turn: 0 });
    expect(girders).toBe(3);
    expect(rejection(at([girder(1), girder(2), girder(40)]))).toBe("needsGirders");
    const built = at([girder(1), { ...girder(2), kind: "chest" }, girder(2), girder(3), girder(4)]).state;
    expect(built.buildings.map(({ id }) => id)).toEqual(["tower"]);
    expect(built.stores.map(({ kind, x }) => [kind, x])).toEqual([["chest", 2], ["girder", 4]]);
  });
  it("zapis pamięta holowane i wyrzucone segmenty", () => {
    const state = game({ inventory: [], stores: [girder(3)], boats: [raftOf("big", { tow: 2 })], adrift: 1 }), disk = memoryStore();
    saveGame(disk, state);
    expect(loadGame(disk)).toEqual(state);
    disk.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state: { ...state, boats: [raftOf("big", { tow: 5 })] } }));
    expect(loadGame(disk)).toBeNull();
  });
  it("segment da się pociąć w kuźni na metal, ale samo dorabianie metalu nigdy go nie rusza", () => {
    const own = game({ inventory: [slot("charcoal", 9), slot("saw"), slot("hammer")], stores: [girder(1), girder(2)], buildings: [{ id: "forge", zone: 0, x: 1, z: 1 }, { id: "kiln", zone: 0, x: -1, z: 1 }] as GameState["buildings"] });
    const { state } = craft(own, "girderSteel");
    expect(state.stores).toHaveLength(1);
    expect(state.inventory.find(({ id }) => id === "metal")?.quantity).toBe(recipes.girderSteel.count);
    expect(rejection(craft({ ...own, stores: [] }, "girderSteel"))).toBe("needsGirders");
    expect(planCraft(own, "sheet").missing).not.toEqual({});
  });
  it("jest ich więcej, niż trzeba, tylko na innych wyspach, i z każdego miejsca da się je dopchać do morza", () => {
    expect(hulks.reduce((sum, hulk) => sum + steelAt(hulk), 0)).toBeGreaterThanOrEqual(recipes.tower.girders! * 3);
    for (const seed of [7, 42]) for (const zone of zones.keys()) {
      const { land, itemsOf, walkerOn } = worldOf(seed), walker = walkerOn(zone), parts = itemsOf(zone).filter(({ kind }) => kind === "mastPart");
      expect(parts).toHaveLength(hulks.filter((hulk) => hulk.zone === zone).reduce((sum, hulk) => sum + steelAt(hulk), 0));
      if (parts.length) expect(zones[zone]!.island).toBeGreaterThan(0);
      for (const part of parts) {
        walker.remove(part.id);
        const seen = new Set(["0,0"]);
        let edge = [{ i: 0, j: 0 }], reached = false;
        for (let steps = 0; steps < 200 && edge.length && !reached; steps++) edge = edge.flatMap(({ i, j }) => {
          const from = { x: part.x + i * 0.5, z: part.z + j * 0.5 };
          reached ||= land.shoreAt(from.x, from.z) < 4;
          return reached ? [] : [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([a, b]) => {
            const next = { i: i + a!, j: j + b! }, key = `${next.i},${next.j}`;
            if (seen.has(key) || !boxFits(land, walker, from, { x: part.x + next.i * 0.5, z: part.z + next.j * 0.5 }, 0.8)) return [];
            seen.add(key);
            return [next];
          });
        });
        expect(reached, `seed ${seed}, heks ${zone}, ${Math.round(land.shoreAt(part.x, part.z))} m do wody`).toBe(true);
      }
    }
  }, 90_000);
});
