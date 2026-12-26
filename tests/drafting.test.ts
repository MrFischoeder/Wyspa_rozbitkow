import { describe, expect, it } from "vitest";
import { DESIGN } from "../src/game/data/balance";
import { buildings, recipes } from "../src/game/data/recipes";
import { canDesign, changePlan, demolishHouse } from "../src/game/house";
import { templates } from "../src/game/plan";
import { finished, raftTemplates } from "../src/game/raftPlan";
import { changeRaft } from "../src/game/sailing";
import { search } from "../src/ui/search";
import { game, rejection } from "./helpers";

const desk = { id: "drafting" as const, zone: 0, x: 1, z: 1, turn: 0 }, position = { x: 0, z: 0 };
const house = (x: number) => ({ place: { zone: 0, x, z: 0, turn: 0 }, plan: templates[0]!.plan, built: [] });
const raft = (x: number) => ({ ...finished(raftTemplates.small.plan), zone: 0, x, z: 0, turn: 0 });

describe("stół projektowy", () => {
  it("to zwykłe stanowisko z desek i patyków", () => {
    expect(buildings.drafting.name).toBe("Stół projektowy");
    expect(recipes.drafting).toMatchObject({ category: "stations", tools: ["hammer"] });
  });
  it("przy stole zmienia się plan domu, który stoi dalej", () => {
    const far = { position, houses: [house(60)] };
    expect(rejection(changePlan(game(far), 0, templates[1]!.plan))).toBe("farFromHouse");
    expect(changePlan(game({ ...far, buildings: [desk] }), 0, templates[1]!.plan).events).toContainEqual({ type: "housePlanned" });
    // Rozbiera się dalej tylko dom, przy którym się stoi.
    expect(rejection(demolishHouse(game({ ...far, buildings: [desk] }), 0))).toBe("farFromHouse");
  });
  it("tak samo z tratwą, o numerze wybranym przy stole", () => {
    const far = { position, boats: [raft(50), raft(80)] };
    expect(rejection(changeRaft(game(far), raftTemplates.home.plan, 1))).toBe("farFromBoat");
    const { state } = changeRaft(game({ ...far, buildings: [desk] }), raftTemplates.home.plan, 1);
    expect(state.boats[1]!.plan.deck).toEqual(raftTemplates.home.plan.deck);
    expect(state.boats[0]!.plan.deck).toEqual(raftTemplates.small.plan.deck);
  });
  it("nie sięga dalej niż jego zasięg", () => {
    const state = game({ position, buildings: [desk] });
    expect(canDesign(state, { x: DESIGN.reach - 1, z: 0 })).toBe(true);
    expect(canDesign(state, { x: DESIGN.reach + 1, z: 0 })).toBe(false);
  });
  it("szukanie domu, tratwy i projektu prowadzi do stołu", () => {
    for (const word of ["projekt", "tratwa", "dom"]) { const found = search(word, () => true)!; expect([...found.exact, ...found.parts]).toContain("drafting"); }
  });
});
