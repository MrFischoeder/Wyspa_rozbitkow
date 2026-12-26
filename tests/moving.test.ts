import { describe, expect, it } from "vitest";
import { recipes, type BuildingId } from "../src/game/data/recipes";
import { breakDown, canFold, foldUp, foldWork, setUp } from "../src/game/moving";
import type { Building } from "../src/game/state";
import { eventsOf, game, rejection } from "./helpers";
import { createWalker } from "../src/world/walker";
import { worldOf } from "./world";

const rack = { id: "rack", zone: 0, x: 3, z: 0, turn: 0, hides: { count: 2, dried: 1 } } as Building, collector = { id: "collector", zone: 0, x: -3, z: 0, turn: 0, water: 4 } as Building;

describe("przenoszenie budowli", () => {
  it("złożona rzecz zostaje w zapisie na starym miejscu, dopóki nie stanie w nowym", () => {
    const state = game({ hand: "hammer", buildings: [rack, collector] }), packed = foldUp(state, 0);
    expect(eventsOf(packed, "buildingFolded")).toHaveLength(1);
    expect(packed.state.buildings).toEqual([rack, collector]);
    const moved = setUp(packed.state, 0, { x: 20, z: 5, turn: 1 });
    expect(moved.state.buildings).toEqual([{ ...rack, x: 20, z: 5, turn: 1 }, collector]);
    expect(setUp(state, 1, { x: 9, z: 9, turn: 0 }).state.buildings[1]!.water).toBe(4);
    expect(state.buildings[0]).toEqual(rack);
  });
  it("przeniesienie kosztuje mniej pracy niż budowa i żadnych materiałów", () => {
    for (const id of ["rack", "collector", "workshop"] as BuildingId[]) expect(foldWork(id) * 2).toBeLessThan(recipes[id].work);
    expect(setUp(game({ hand: "hammer", buildings: [rack], inventory: [] }), 0, { x: 5, z: 5, turn: 0 }).state.inventory).toEqual([]);
  });
  it("studni, pieca i wieży nie da się złożyć, a ognia dopóki się pali", () => {
    for (const id of ["dugWell", "well", "oven", "watchtower", "pier", "tower"] as BuildingId[]) expect(canFold(id)).toBe(false);
    for (const id of ["rack", "collector", "shelter", "workshop", "loom", "solar"] as BuildingId[]) expect(canFold(id)).toBe(true);
    const fire = { id: "campfire", zone: 0, x: 2, z: 0, turn: 0 } as Building;
    expect(rejection(foldUp(game({ hand: "hammer", buildings: [fire] }), 0))).toBe("stillBurning");
    expect(rejection(foldUp(game({ hand: "hammer", buildings: [{ ...fire, cold: true }] }), 0))).toBeUndefined();
    expect(rejection(foldUp(game(), 0))).toBe("notHere");
  });
});

it("wszystko składa się tylko z młotkiem w ręce", () => {
  const fold = (id: BuildingId, hand: "hammer" | "axe" | null) => rejection(foldUp(game({ buildings: [{ id, zone: 0, x: 2, z: 0, turn: 0 } as Building], inventory: [{ id: "hammer", quantity: 1 }, { id: "axe", quantity: 1 }], hand }), 0));
  for (const id of ["spikes", "palisade", "gate", "rack", "workshop"] as BuildingId[]) {
    expect(fold(id, "hammer")).toBeUndefined();
    for (const hand of [null, "axe"] as const) expect(fold(id, hand)).toBe("missingTools");
  }
});

describe("łom", () => {
  const near = (id: BuildingId, more: Partial<Building> = {}) => ({ id, zone: 0, x: 2, z: 0, turn: 0, ...more }) as Building;
  const at = (thing: Building, hand: "crowbar" | "hammer" | null = "crowbar") => game({ buildings: [thing], inventory: [{ id: "hammer", quantity: 1 }, { id: "crowbar", quantity: 1 }], hand });
  it("rozbiera budowlę i oddaje połowę materiałów", () => {
    const done = breakDown(at(near("workshop")), 0);
    expect(done.state.buildings).toEqual([]);
    const taken = eventsOf(done, "buildingTaken")[0]!;
    for (const { id, quantity } of taken.returned) { expect(quantity).toBe(Math.floor(recipes.workshop.requirements[id]! / 2)); expect(done.state.inventory.find((one) => one.id === id)?.quantity).toBe(quantity); }
    expect(taken.returned.length).toBeGreaterThan(0);
    expect(done.state.inventory.find(({ id }) => id === "crowbar")!.wear).toBeGreaterThan(0);
  });
  it("bez łomu w ręce nie rozbierze nic, a młotek tylko składa", () => {
    for (const hand of ["hammer", null] as const) expect(rejection(breakDown(at(near("workshop"), hand), 0))).toBe("missingTools");
    expect(rejection(foldUp(at(near("workshop")), 0))).toBe("missingTools");
  });
  it("nie rusza ognia, który się pali, pełnego stojaka, dołów ani masztu", () => {
    expect(rejection(breakDown(at(near("campfire")), 0))).toBe("stillBurning");
    expect(rejection(breakDown(at(near("rack", { hides: { count: 1, dried: 0 } })), 0))).toBe("storeNotEmpty");
    for (const id of ["waterHole", "dugWell", "pit", "tower"] as BuildingId[]) expect(rejection(breakDown(at(near(id)), 0))).toBe("missingTools");
  });
});

it("cień mówi, dlaczego budowla nie stanie, a wolne miejsce jest wolne także dla dawnego sposobu", () => {
  const { land } = worldOf(0), walker = createWalker(land, []), from = { x: 0, z: 0 }, spot = walker.clearSpot(from, { x: 0, z: 1 }, 1)!;
  expect(walker.spotProblem(spot, 1)).toBeNull();
  walker.setBlocks([{ x: spot.x, z: spot.z, radius: 0.9 }]);
  expect(walker.spotProblem(spot, 1)).toBe("building");
  walker.setBlocks([]);
  expect(walker.spotProblem({ x: -5000, z: 0 }, 1)).not.toBeNull();
  expect(land.heightAt(spot.x, spot.z)).toBeGreaterThan(0.1);
});
