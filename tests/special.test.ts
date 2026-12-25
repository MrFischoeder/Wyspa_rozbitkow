import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { gather, craft, wait } from "../src/game/actions";
import { AGAVE, agaveZones, isAgaveSpot } from "../src/game/agave";
import { islands, placeIslands, SPECIAL, zones } from "../src/game/data/zones";
import { plant, plantable } from "../src/game/garden";
import { rollLayout } from "../src/game/layout";
import { loadGame, saveGame } from "../src/game/save";
import { newGame, type GameState } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { createLand } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";
import { findsOn } from "../src/world/finds";
import { eventsOf, game, memoryStore, rejection } from "./helpers";

const slot = (id: string, quantity = 1, wear?: number) => ({ id: id as "stick", quantity, ...(wear !== undefined && { wear }) });
const fresh = (state: GameState): GameState => ({ ...state, minute: 355, health: 100, hunger: 100, thirst: 100, stamina: 100, inventory: [slot("knife")], weather: "sunny" });
const dawn = (state: GameState) => wait(fresh(state), 10).state;
const standing = (state: GameState) => state.sprouts.filter(({ kind }) => kind === "agavePlant");

describe("surowce rozdzielone między wyspy", () => {
  beforeAll(() => placeIslands(rollLayout(7)));
  afterAll(() => placeIslands(null));
  it.each([7, 2024])("świat %i: rzadkie surowce są tylko na swoich wyspach, a przybory do szycia na pozostałych", (seed) => {
    const land = createLand(seed), counts = islands.map((): Record<string, number> => ({}));
    zones.forEach(({ island }, zone) => { for (const { kind } of scatterField(land, zone)) counts[island]![kind] = (counts[island]![kind] ?? 0) + 1; });
    const on = (kind: string) => counts.map((one) => one[kind] ?? 0), only = (kind: string, island: number, least: number) => on(kind).forEach((count, i) => (i === island ? expect(count, kind).toBeGreaterThanOrEqual(least) : expect(count, `${kind} ${i}`).toBe(0)));
    only("clayPit", SPECIAL.clay, 20);
    only("oilSeep", SPECIAL.oil, 6);
    only("obsidianRock", SPECIAL.obsidian, 5);
    only("oreVein", SPECIAL.ore, 20);
    const rubber = on("rubberTree");
    expect(rubber[SPECIAL.rubber]).toBeGreaterThan(rubber[0]! * 4);
    expect(rubber[0]).toBeGreaterThanOrEqual(4);
    expect(rubber.filter(Boolean)).toHaveLength(2);
    expect(on("agavePlant").every((count) => count === 0)).toBe(true);
    on("sewingBox").forEach((count, i) => (i === SPECIAL.agave ? expect(count).toBe(0) : expect(count, `przybory ${i}`).toBeGreaterThanOrEqual(2)));
    for (const kind of ["stickPile", "fiberPlant", "boulder"]) for (const count of on(kind)) expect(count, kind).toBeGreaterThan(10);
  }, 60_000);
  it("każde z 50 miejsc na agawę leży na suchej ziemi, a krzaki stoją daleko od siebie", () => {
    const land = createLand(7), all = agaveZones.flatMap((zone) => findsOn(land, zone, scatterField(land, zone), { storms: 0, day: 1, sprouts: Array.from({ length: AGAVE.spots }, (_, i) => ({ zone: agaveZones[i % agaveZones.length]!, id: 16_500 + i, kind: "agavePlant" as const })) })).filter(({ kind }) => kind === "agavePlant");
    expect(all).toHaveLength(AGAVE.spots);
    for (const o of all) { expect(land.heightAt(o.x, o.z)).toBeGreaterThan(0.3); expect(all.filter((p) => Math.hypot(p.x - o.x, p.z - o.z) < 5)).toHaveLength(1); }
  }, 60_000);
  it("zerwana agawa wraca w ciągu dwóch dni w innych miejscach i nigdy nie ma jej więcej", () => {
    let state: GameState = newGame(7);
    for (let round = 0; round < 6; round++) {
      const before = standing(state);
      expect(before).toHaveLength(AGAVE.stand);
      expect(new Set(before.map(({ id }) => id)).size).toBe(AGAVE.stand);
      expect(before.every(({ zone, id }) => isAgaveSpot(id) && agaveZones.includes(zone))).toBe(true);
      for (const { zone, id } of before) { const result = gather({ ...fresh(state), zone }, { id, kind: "agavePlant", zone }); expect(rejection(result)).toBeUndefined(); state = result.state; }
      expect(standing(state)).toHaveLength(0);
      for (let day = 0; day < 2; day++) state = dawn(state);
      if (round < 2) expect(standing(state).some(({ id }) => before.some((old) => old.id === id))).toBe(false);
    }
    const store = memoryStore();
    saveGame(store, state);
    expect(loadGame(store)?.sprouts).toEqual(state.sprouts);
  });
});

describe("szycie bez agawy", () => {
  it("zestaw do szycia zastępuje igłę przy jednym szyciu, a prawdziwa igła starcza na pięć", () => {
    const mine = [slot("knife"), slot("hide"), slot("thread")], kit = craft(game({ inventory: [...mine, slot("sewingKit", 2)] }), "hideCap");
    expect([countItem(kit.state, "hideCap"), countItem(kit.state, "sewingKit")]).toEqual([1, 1]);
    expect(eventsOf(kit, "toolBroke")).toEqual([{ type: "toolBroke", itemId: "sewingKit" }]);
    const both = craft(game({ inventory: [...mine, slot("sewingKit"), slot("needle")] }), "hideCap").state;
    expect(countItem(both, "sewingKit")).toBe(1);
    expect(both.inventory.find(({ id }) => id === "needle")?.wear).toBe(20);
    expect(countItem(craft(game({ inventory: [...mine, slot("needle", 1, 80)] }), "hideCap").state, "needle")).toBe(0);
  });
  it("w pudełku jest zestaw i nić, a agawy nie da się posadzić", () => {
    const { state } = gather(game({ inventory: [] }), { id: 1, kind: "sewingBox" });
    expect(countItem(state, "sewingKit")).toBeGreaterThan(0);
    expect(countItem(state, "thread")).toBeGreaterThan(1);
    const bed = game({ position: { x: 0, z: 0 }, inventory: [slot("agave")], buildings: [{ id: "bed", zone: 0, x: 1, z: 0, turn: 0 }] });
    expect(plantable(bed)).toEqual([]);
    expect(rejection(plant(bed, 0, "agave"))).toBe("missingItem");
  });
});
