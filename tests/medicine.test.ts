import { describe, expect, it } from "vitest";
import { consume, craft } from "../src/game/actions";
import { nextCastaway } from "../src/game/castaway";
import { AILMENTS } from "../src/game/data/balance";
import { isMedicine, items, type ItemId } from "../src/game/data/items";
import { wares } from "../src/game/data/market";
import { gatherNodes } from "../src/game/data/nodes";
import { recipes } from "../src/game/data/recipes";
import { zones } from "../src/game/data/zones";
import { sites } from "../src/game/data/sites";
import { damage, type DamageCause } from "../src/game/effects";
import { loadGame, saveGame } from "../src/game/save";
import type { GameState } from "../src/game/state";
import { countItem, passTime, takeTurn } from "../src/game/turn";
import { createInterior, furnish } from "../src/world/interior";
import { game, memoryStore, rejection } from "./helpers";
import { worldOf } from "./world";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity }), hit = (amount: number, cause: DamageCause, state = game()) => takeTurn(state, {}, (turn) => damage(turn, amount, cause));
const wait = (state: GameState, minutes: number) => { const turn = { state: structuredClone(state), events: [] }; passTime(turn, minutes, "sleep"); return turn; };
const use = (state: GameState, id: ItemId) => consume({ ...state, inventory: [slot(id)] }, id).state;

describe("rany", () => {
  it("krwawi się po mocnym ciosie, a jad zostaje po ukąszeniu", () => {
    expect(hit(AILMENTS.deep, "jaguar").state.ailments).toEqual({ bleeding: AILMENTS.lasts.bleeding });
    expect(hit(AILMENTS.deep - 1, "jaguar").state.ailments).toBeUndefined();
    expect(hit(10, "viper").state.ailments).toEqual({ venom: AILMENTS.lasts.venom });
    for (const cause of ["drowning", "storm", "eruption", "hunger"] as const) expect(hit(40, cause).state.ailments, cause).toBeUndefined();
  });
  it("rany zabierają zdrowie powoli, same mijają i nigdy nie zabijają", () => {
    const hurt = game({ ailments: { bleeding: 60 } }), half = wait(hurt, 30), done = wait(half.state, 40);
    expect([half.state.ailments, half.state.health]).toEqual([{ bleeding: 30 }, 100 - AILMENTS.perHour.bleeding / 2]);
    expect([done.state.ailments, done.state.health]).toEqual([undefined, 100 - AILMENTS.perHour.bleeding]);
    expect(done.events).toContainEqual({ type: "cured", kind: "bleeding" });
    for (const [health, left] of [[12, AILMENTS.floor], [6, 6]] as const) expect(wait(game({ health, ailments: { bleeding: 180, venom: 300 } }), 300).state).toMatchObject({ health: left, status: "playing" });
  });
  it("rany są w zapisie, a następny rozbitek jest zdrowy", () => {
    const store = memoryStore(), state = game({ ailments: { venom: 90 } });
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
    saveGame(store, { ...state, ailments: {} });
    expect(loadGame(store)).toBeNull();
    expect(nextCastaway({ ...state, status: "lost", heirs: 0 }, { zone: 0, x: 0, z: 0, turn: 0 }).ailments).toBeUndefined();
  });
});

describe("leki", () => {
  const sick = game({ health: 20, ailments: { bleeding: 100, venom: 100 } });
  it("każdy działa z inną siłą i pomaga na co innego", () => {
    const list = (Object.keys(items) as ItemId[]).filter(isMedicine);
    expect(new Set(list.map((id) => items[id].restores!.health)).size).toBe(list.length);
    expect(use(sick, "bandage")).toMatchObject({ health: 28, ailments: { venom: 100 } });
    expect(use(sick, "antidote")).toMatchObject({ health: 26, ailments: { bleeding: 100 } });
    expect(use(sick, "pills").ailments).toEqual({ bleeding: 100, venom: 100 });
    for (const id of ["medkit", "balm"] as const) expect(use(sick, id).ailments, id).toBeUndefined();
  });
  it("własne leki robi się z ziół, a mocniejsze przy ogniu", () => {
    const fire = [{ id: "fireRing" as const, zone: 0, x: 1, z: 0, turn: 0 }], make = (id: "poultice" | "salve" | "antidote" | "bandage", bag: ReturnType<typeof slot>[], buildings = fire) => craft(game({ inventory: bag, buildings }), id);
    expect(countItem(make("poultice", [slot("aloe", 2), slot("leaf"), slot("knife")]).state, "poultice")).toBe(1);
    expect(countItem(make("salve", [slot("aloe", 4), slot("resin"), slot("pot")]).state, "salve")).toBe(2);
    expect(countItem(make("antidote", [slot("guaco", 2), slot("water")]).state, "antidote")).toBe(1);
    for (const cloth of [slot("fiber", 3), slot("canvas")]) expect(countItem(make("bandage", [cloth, slot("knife")]).state, "bandage")).toBe(2);
    expect(rejection(make("antidote", [slot("guaco", 2), slot("water")], []))).toBe("needsCampfire");
  });
  it("najmocniejszy lek jest tylko w osadzie, a skrzynki z lekami w każdym bunkrze", () => {
    const best = (Object.keys(items) as ItemId[]).filter(isMedicine).sort((a, b) => items[b].restores!.health! - items[a].restores!.health!)[0]!;
    expect(best).toBe("balm");
    expect(wares.some(({ id }) => id === best)).toBe(true);
    expect(gatherNodes.firstAidBox.regrowDays).toBeUndefined();
    sites.forEach(({ kind }, site) => { const inside = createInterior(7, site); expect(furnish(inside).filter((o) => o.kind === "firstAidBox" && inside.levelAt(o) === 0).length, String(site)).toBe(kind === "bunker" ? 2 : 0); });
  });
  it("aloes rośnie w słońcu, a guako w dżungli", () => {
    const { itemsOf } = worldOf(7), of = (zone: number) => new Set(itemsOf(zone).map(({ kind }) => kind).filter((kind) => kind === "aloePlant" || kind === "guacoPlant"));
    expect([[...of(0)], [...of(1)]]).toEqual([["aloePlant"], ["guacoPlant"]]);
  });
});

describe("jagody, listki i grzyby", () => {
  const fires = (["campfire", "fireRing", "tripod"] as const).map((id, i) => ({ id, zone: 0, x: i, z: 1, turn: 0 }));
  it("trujące zostawiają zatrucie, które zabiera zdrowie i mija po naparze z mięty", () => {
    for (const id of ["darkBerries", "amanita"] as const) {
      const sick = use(game(), id);
      expect(sick.ailments, id).toEqual({ poison: AILMENTS.lasts.poison });
      expect(wait(sick, 60).state.health).toBe(100 - AILMENTS.perHour.poison);
      expect(use(sick, "mintTea").ailments).toBeUndefined();
      expect(use(sick, "bandage").ailments).toEqual(sick.ailments);
    }
    for (const id of ["redBerries", "bolete", "berries"] as const) expect(use(game(), id).ailments, id).toBeUndefined();
    expect(use(game({ health: 50 }), "redBerries")).toMatchObject({ health: 53, hearty: 60 });
  });
  it("z różnych zestawów powstają różne leki, a najsilniejszy pomaga na wszystko", () => {
    for (const id of ["herbBandage", "mintTea", "toadDrops", "strongBrew", "nightSalve", "elixir"] as const) {
      const needs = Object.entries(recipes[id].requirements).map(([item, count]) => slot(item as ItemId, count)), { state } = craft(game({ inventory: [...needs, slot("pot")], buildings: fires }), id);
      expect(countItem(state, id), id).toBe(1);
      for (const { id: used } of needs) expect(countItem(state, used), `${id}: ${used}`).toBe(0);
    }
    expect(use(game({ health: 20, ailments: { bleeding: 9, venom: 9, poison: 9 } }), "elixir")).toMatchObject({ health: 70 });
    expect(use(game({ ailments: { bleeding: 9, venom: 9, poison: 9 } }), "elixir").ailments).toBeUndefined();
  });
  it("na każdym terenie rośnie co innego i nigdzie nie ma pełnego zestawu", () => {
    const wild = ["redBerryBush", "wolfBerryBush", "mintPatch", "plantainPatch", "boleteRing", "amanitaRing"] as const, { itemsOf } = worldOf(7);
    const found = zones.map((_, zone) => wild.filter((kind) => itemsOf(zone).some((o) => o.kind === kind)));
    expect(new Set(found.flat()).size).toBe(wild.length);
    for (const one of found) expect(one.length).toBeLessThan(5);
    const home = zones.flatMap(({ island }, zone) => (island === 0 ? found[zone]! : []));
    expect(home).toEqual(expect.arrayContaining(["mintPatch", "plantainPatch", "redBerryBush", "wolfBerryBush"]));
  });
});
