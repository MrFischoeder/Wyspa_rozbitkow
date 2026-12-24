import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it, test } from "vitest";
import { craft } from "../src/game/actions";
import { creatures } from "../src/game/data/creatures";
import { items, type ItemId } from "../src/game/data/items";
import { buildings, recipes, type RecipeId } from "../src/game/data/recipes";
import { stores } from "../src/game/data/stores";
import { kitOf, shelves, wholeShelf, type Ware } from "../src/game/data/workshop";
import { putReady, roomFor } from "../src/game/workshop";
import { freeSpot, roomOfThing, thingsAt } from "../src/world/showcase";
import type { GameState } from "../src/game/state";
import { game } from "./helpers";

const wares = shelves.flatMap((shelf) => shelf.wares.map(({ ware }) => ware));
const of = <Type extends Ware["type"]>(type: Type) => wares.filter((ware): ware is Extract<Ware, { type: Type }> => ware.type === type);
const at = { zone: 3, x: 0, y: 1, z: -8, turn: 0 };

describe("półki wersji deweloperskiej", () => {
  it("mają wszystkie budowle, pojemniki, przedmioty, receptury i stworzenia z lądu", () => {
    expect(of("building").map(({ id }) => id).sort()).toEqual(Object.keys(buildings).sort());
    expect(of("store").map(({ id }) => id).sort()).toEqual(Object.keys(stores).filter((id) => id !== "bundle").sort());
    expect(of("item").map(({ id }) => id).sort()).toEqual(Object.keys(items).sort());
    expect(of("kit").map(({ id }) => id).sort()).toEqual(Object.keys(recipes).sort());
    expect(of("creature").map(({ id }) => id).sort()).toEqual(Object.entries(creatures).filter(([, one]) => !one.swims).map(([id]) => id).sort());
  });
  it("każda rzecz ma nazwę, ikonę i miejsce", () => {
    for (const { wares: list } of shelves) for (const { icon, name, ware } of list) {
      expect(icon && name).toBeTruthy();
      expect(ware.type === "thing" ? roomOfThing(ware.kind) : roomFor(ware)).toBeGreaterThan(0);
    }
  });
  it("przedmioty z całej półki trafiają do skrzyń i nic nie ginie", () => {
    for (const shelf of shelves.filter(({ id }) => ["tools", "materials", "food"].includes(id))) {
      const state = wholeShelf(shelf).reduce<GameState>((now, { ware }) => putReady(now, ware, at), { ...game(), stores: [] });
      const got = [...state.stores.flatMap((one) => one.items.map(({ id }) => id)), ...state.dropped.map(({ itemId }) => itemId)];
      expect(got.sort()).toEqual(shelf.wares.map(({ ware }) => (ware as { id: ItemId }).id).sort());
      for (const one of state.stores) expect(one.items.length).toBeLessThanOrEqual(stores[one.kind].slots);
    }
  });
});

it("stawianie nie zmienia podanego stanu", () => {
  const state = game(), copy = structuredClone(state);
  for (const ware of wares) putReady(state, ware, at);
  expect(state).toEqual(copy);
});

test.each(Object.keys(recipes) as RecipeId[])("zestaw wystarcza do zrobienia: %s", (id) => {
  const start = game({ zone: 3 }), { result } = recipes[id];
  const state = putReady({ ...start, inventory: [], stores: [], buildings: [], position: { x: 0, z: -6.5 } }, { type: "kit", id }, at);
  for (const store of state.stores) expect(store.items.length).toBeLessThanOrEqual(stores[store.kind].slots);
  for (const { station } of [kitOf(id)]) if (station) expect(state.buildings.some((one) => one.id === station)).toBe(true);
  // Naczynia na płyny gracz bierze osobno: woda i paliwo potrzebują miejsca w plecaku.
  const { events } = craft({ ...state, inventory: [{ id: "canister", quantity: 1 }, { id: "bucket", quantity: 1 }], ...(result.kind === "building" && { buildings: state.buildings.filter((one) => one.id !== result.id) }) }, id, { x: 3, z: -4, turn: 0 });
  expect(events.filter((e) => e.type === "actionRejected")).toEqual([]);
});

describe("miejsca przed graczem", () => {
  it("pierwsza rzecz staje na wprost, a następne obok i dalej, bez nachodzenia", () => {
    const placed: { x: number; z: number }[] = [];
    for (let i = 0; i < 40; i++) {
      const p = freeSpot({ x: 0, z: 0 }, { x: 0, z: -1 }, 1, (o) => placed.every((one) => Math.hypot(one.x - o.x, one.z - o.z) > 2))!;
      expect(p.z).toBeLessThanOrEqual(-3);
      placed.push(p);
    }
    expect(Math.abs(placed[0]!.x)).toBe(0);
    expect(placed[0]!.z).toBe(-4);
  });
  it("nad wodą nie ma gdzie postawić", () => expect(freeSpot({ x: 0, z: 0 }, { x: 1, z: 0 }, 1, () => false)).toBeNull());
  it("liana i wąż wiszą na własnym drzewie", () => {
    let id = 0;
    for (const kind of ["vine", "treeSnake"] as const) expect(thingsAt(kind, { x: 5, z: 5 }, 0, () => id++, () => 2).map((one) => one.kind)).toEqual(["tree", kind]);
    expect(new Set([...thingsAt("palm", { x: 0, z: 0 }, 0, () => id++, () => 0), ...thingsAt("vine", { x: 0, z: 0 }, 0, () => id++, () => 0)].map((one) => one.id)).size).toBe(3);
  });
});

it("krótki adres prowadzi do wersji deweloperskiej", () => {
  expect(existsSync("public/warsztat/index.html")).toBe(true);
  expect(readFileSync("public/warsztat/index.html", "utf8")).toContain("url=../?warsztat");
});
