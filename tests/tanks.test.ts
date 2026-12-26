import { describe, expect, it } from "vitest";
import { airIn, airText, nextTank, sortTanks } from "../src/game/air";
import { drop, gather } from "../src/game/actions";
import { DIVE, POWER } from "../src/game/data/balance";
import { DIVERS } from "../src/game/data/hulks";
import { loadGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import type { Building, InventorySlot } from "../src/game/state";
import { putAway, takeOut } from "../src/game/storage";
import { fillTanks } from "../src/game/tanks";
import { placeIslands, zones } from "../src/game/data/zones";
import { rollLayout } from "../src/game/layout";
import { eventsOf, game, memoryStore, rejection } from "./helpers";
import { worldOf } from "./world";

const tank = (wear?: number): InventorySlot => ({ id: "airTank", quantity: 1, ...(wear !== undefined && { wear }) });
const at = { x: 0, z: 0, zone: 0, turn: 0 }, compressor: Building = { id: "compressor", ...at };
const airs = (list: readonly InventorySlot[]) => list.filter(({ id }) => id === "airTank").map((one) => Math.round(airIn(one)));

describe("butle i sprężarka", () => {
  it("najpierw schodzi powietrze z napoczętej butli", () => {
    const list = [tank(), tank(100), tank(60), tank(30)];
    expect(airIn(nextTank(list)!)).toBe(DIVE.tank * 0.4);
    expect(airText(list)).toBe(`${DIVE.tank} s, ${DIVE.tank * 0.7} s, ${DIVE.tank * 0.4} s, pusta`);
    sortTanks(list, "empty");
    expect(airs(list)).toEqual([0, 0.4, 0.7, 1].map((part) => part * DIVE.tank));
  });
  it("znaleziona butla rzadko jest pełna, ale nigdy pusta", () => {
    const found = Array.from({ length: 60 }, (_, i) => airs(gather(game({ rng: i * 7919 + 3 }), { id: 5, kind: "airRack" }).state.inventory)[0]!);
    expect(Math.min(...found)).toBeGreaterThanOrEqual(DIVE.found.left[0]);
    const full = found.filter((air) => air === DIVE.tank).length;
    expect(full).toBeGreaterThan(5);
    expect(full).toBeLessThan(30);
  });
  it("ze skrzyni bierze się pełną butlę, a odkłada pustą", () => {
    const state = game({ position: { x: 0, z: 0 }, inventory: [tank(50), tank(100)], stores: [{ kind: "chest", items: [tank(80), tank()], ...at }] }), ref = { kind: "store" as const, index: 0 };
    expect(airs(takeOut(state, ref, "airTank", 1).state.inventory)).toContain(DIVE.tank);
    const put = putAway(state, ref, "airTank", 1).state;
    expect(airs(put.inventory)).toEqual([DIVE.tank / 2]);
    expect(airs(put.stores[0]!.items)).toContain(0);
    expect(drop(state, "airTank").state.dropped[0]).toMatchObject({ itemId: "airTank", wear: 100 });
  });
  it("sprężarka napełnia prądem butle przy graczu i w skrzyni obok", () => {
    const state = game({ position: { x: 0, z: 0 }, inventory: [tank(100), tank(50)], buildings: [compressor, { id: "solar", ...at, x: 3, power: 60 }], stores: [{ kind: "chest", items: [tank(50)], ...at }] });
    const done = fillTanks(state, 0);
    expect(airs([...done.state.inventory, ...done.state.stores[0]!.items])).toEqual([DIVE.tank, DIVE.tank, DIVE.tank]);
    expect(done.state.buildings[1]!.power).toBeCloseTo(60 - POWER.compressor * 2, 0);
    expect(eventsOf(done, "tanksFilled")).toMatchObject([{ count: 3, by: "power" }]);
    expect(rejection(fillTanks(done.state, 0))).toBe("tanksFull");
  });
  it("bez prądu wystarczy kanister paliwa, a bez jednego i drugiego nic", () => {
    const state = game({ position: { x: 0, z: 0 }, inventory: [tank(100), { id: "fuel", quantity: 1 }], buildings: [compressor] }), done = fillTanks(state, 0).state;
    expect(airs(done.inventory)).toEqual([DIVE.tank]);
    expect(done.inventory.some(({ id }) => id === "fuel")).toBe(false);
    expect(done.inventory.some(({ id }) => id === "canister")).toBe(true);
    expect(rejection(fillTanks({ ...state, inventory: [tank(100)] }, 0))).toBe("compressorDry");
    expect(rejection(fillTanks({ ...state, inventory: [] }, 0))).toBe("noTanks");
  });
  it("dawny zapis ze stosem butli i nowy z pustą butlą wczytują się poprawnie", () => {
    const load = (version: number, state: unknown) => { const disk = memoryStore(); disk.setItem(SAVE_KEY, JSON.stringify({ version, state })); return loadGame(disk); };
    const chest = { kind: "chest" as const, ...at };
    const old = load(65, game({ inventory: [{ id: "airTank", quantity: 2 }], stores: [{ ...chest, items: [{ id: "airTank", quantity: 3 }] }] }));
    expect(old?.inventory).toEqual([tank(), tank()]);
    expect(old?.stores[0]!.items).toHaveLength(3);
    const state = game({ inventory: [tank(100), tank(37.5)] });
    expect(load(SAVE_VERSION, state)).toEqual(state);
  });
  it.each([1, 7, 42])("sprężarki leżą przy statkach, w małym i dużym świecie (seed %i)", (seed) => {
    const count = (world: number) => { const { itemsOf } = worldOf(world); return DIVERS.map((zone) => (zone < zones.length ? itemsOf(zone).filter(({ kind }) => kind === "wreckCompressor").length : 0)); };
    expect(count(seed).slice(0, 3)).toEqual([1, 1, 1]);
    placeIslands(rollLayout(seed + 500));
    try { expect(count(seed + 500).reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(4); } finally { placeIslands(null); }
  }, 60_000);
});
