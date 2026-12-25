import { canoePlan } from "../src/game/raftPlan";
import { describe, expect, it } from "vitest";
import { couple, joinRafts, partnerOf, walkable, walkDeck } from "../src/game/coupling";
import type { ItemId } from "../src/game/data/items";
import { cellUnderDeck, column, COLS, deckAt, deckCenter, deckSpots, builtPlan, helmCell, PAGE, raftPieces, raftProblem, rowOf, ROWS, tidyRaft, traitsOf } from "../src/game/raftPlan";
import { loadGame, saveGame } from "../src/game/save";
import { fromPlan } from "../src/game/plan";
import { landShot, readyShooter, shoot } from "../src/game/shooting";
import { countItem } from "../src/game/turn";
import { eventsOf, game, memoryStore, raftOf, rejection } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity }), bag = [slot("rope", 3), slot("hammer")];
const base = { zone: 0, x: 0, z: 0, turn: 0.5 };
/** Tratwa obok pierwszej: `aside` w metrach w bok, a `along` w stronę dziobu. */
const beside = (aside: number, along = 0, turn = 0.5) => ({ zone: 0, ...fromPlan(base, { x: aside, z: along }), turn });

describe("siatka planu", () => {
  it("pola z pięciu dawnych kolumn mają te same numery co zawsze", () => {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < PAGE; c++) expect(deckAt(c, r)).toBe(r * 5 + c);
    const all = Array.from({ length: COLS * ROWS }, (_, cell) => cell);
    for (const cell of all) expect(deckAt(column(cell), rowOf(cell))).toBe(cell);
    expect(deckAt(COLS, 0)).toBe(-1);
  });
});

describe("łączenie tratw", () => {
  it.each([[4.5, 0], [-4.5, 0], [6, 1.6], [-6, -3.2]])("druga staje przy tej burcie, przy której leżała (%f, %f)", (aside, along) => {
    const first = raftOf("home", base), second = raftOf("home", beside(aside, along)), made = couple(first, second)!;
    expect(made.raft.plan.deck).toHaveLength(18);
    expect(raftProblem(made.raft.plan)).toBeNull();
    expect(tidyRaft(made.raft.plan)).toEqual(made.raft.plan);
    // Pierwsza nie rusza się z miejsca: każde jej pole dalej leży tam, gdzie leżało.
    const spots = deckSpots(made.raft.plan, made.raft), near = (p: { x: number; z: number }) => spots.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 0.01);
    for (const p of deckSpots(first.plan, first)) expect(near(p)).toBe(true);
    const middle = { x: spots.reduce((sum, p) => sum + p.x, 0) / 18, z: spots.reduce((sum, p) => sum + p.z, 0) / 18 };
    expect((middle.x - first.x) * (second.x - first.x) + (middle.z - first.z) * (second.z - first.z)).toBeGreaterThan(0);
  });
  it("kosztuje dwie liny, sumuje kadłub i ładunek, a wiosła ze środka wracają jako materiały", () => {
    const first = raftOf("home", { ...base, food: 100 }), second = raftOf("home", { ...beside(4.8), hull: 50, food: 60 });
    const state = game({ position: { x: 0, z: -3 }, inventory: bag, boats: [first, second] }), index = partnerOf(state, 0), result = joinRafts(state);
    expect(index).toBe(1);
    expect(result.state.boats).toHaveLength(1);
    const [raft] = result.state.boats;
    expect(raft).toMatchObject({ hull: first.hull + 50, food: 160 });
    expect(raft!.built.filter((id) => id.startsWith("oar"))).toHaveLength(2);
    expect(raftPieces(raft!.plan).map(({ id }) => id).sort()).toEqual([...raft!.built].sort());
    expect(eventsOf(result, "raftsJoined")).toEqual([{ type: "raftsJoined", deck: 18 }]);
    expect(countItem(result.state, "rope")).toBe(1);
    expect(countItem(result.state, "plank")).toBe(2);
    const disk = memoryStore();
    saveGame(disk, result.state);
    expect(loadGame(disk)?.boats).toEqual(result.state.boats);
  });
  it("odmawia, gdy brakuje liny, młotka, drugiej tratwy albo miejsca w planie", () => {
    const boats = [raftOf("home", base), raftOf("home", beside(4.8))], state = game({ position: { x: 0, z: -3 }, inventory: bag, boats });
    expect(rejection(joinRafts({ ...state, inventory: [slot("hammer")] }))).toBe("needsRope");
    expect(rejection(joinRafts({ ...state, inventory: [slot("rope", 3)] }))).toBe("needsHammer");
    expect(rejection(joinRafts({ ...state, boats: [boats[0]!, raftOf("home", beside(30))] }))).toBe("farFromBoat");
    const once = couple(boats[0]!, boats[1]!)!.raft, twice = couple(once, raftOf("home", beside(9)))!.raft;
    expect(twice.plan.deck).toHaveLength(27);
    expect(couple(twice, raftOf("home", beside(12)))).toBeNull();
  });
  it("holowane segmenty zostają przy połączonej tratwie, o ile je uciągnie", () => {
    const state = game({ position: { x: 0, z: -3 }, inventory: bag, boats: [{ ...raftOf("home", base), tow: 1 }, { ...raftOf("home", beside(4.8)), tow: 1 }] });
    expect(joinRafts(state).state.boats[0]!.tow).toBe(2);
    expect(rejection(joinRafts({ ...state, boats: [{ ...state.boats[0]!, tow: 2 }, state.boats[1]!] }))).toBe("towFull");
  });
  it("połączona tratwa dalej pływa z rozsądną prędkością", () => {
    const { raft } = couple(raftOf("home", base), raftOf("home", beside(4.8)))!, one = traitsOf(raftOf("home", base).plan), both = traitsOf(raft.plan);
    expect(both.speed).toBeGreaterThan(one.speed * 0.8);
    expect(both.hull).toBe(one.hull * 2);
    expect(both.turning).toBeGreaterThan(0.4);
  });
});

describe("chodzenie po pokładzie", () => {
  it("mała tratwa jest za ciasna, a po większych da się chodzić", () => {
    expect(walkable(raftOf("small", base))).toBe(false);
    for (const kind of ["home", "big"] as const) expect(walkable(raftOf(kind, base))).toBe(true);
  });
  it.each(["home", "big"] as const)("nie da się wypaść za burtę ani wejść w kajutę (%s)", (kind) => {
    const raft = raftOf(kind, base), { deck, tops } = builtPlan(raft), start = deckCenter(raft.plan, helmCell(raft.plan)), seen = new Set<number>();
    for (let a = 0; a < 60; a++) {
      let p = start;
      for (let i = 0; i < 400; i++) {
        p = walkDeck(raft, p, Math.sin(a * 0.7 + i / 23) * 0.08, Math.cos(a * 0.7 + i / 23) * 0.08);
        expect(deck).toContain(cellUnderDeck(raft.plan, p));
        for (const [cell, top] of Object.entries(tops)) if (top === "cabin") { const o = deckCenter(raft.plan, Number(cell)); expect(Math.hypot(p.x - o.x, p.z - o.z)).toBeGreaterThan(0.7); }
        seen.add(cellUnderDeck(raft.plan, p));
      }
    }
    // Obejść da się większą część pokładu.
    expect(seen.size).toBeGreaterThan(deck.length / 2);
  });
});

describe("rzucanie z pokładu", () => {
  const armed = (kind: "small" | "home") => game({ sailing: 0, position: { x: 900, z: 400 }, hand: "spear", inventory: [slot("spear")], boats: [raftOf(kind)] });
  it("z dużej tratwy włócznia jest na lince, więc po rzucie wraca i trochę się zużywa", () => {
    const state = armed("home"), thrown = shoot(state);
    expect(readyShooter(state)).not.toBeNull();
    expect(eventsOf(thrown, "shot")).toEqual([{ type: "shot", itemId: "spear" }]);
    expect(countItem(thrown.state, "spear")).toBe(1);
    const back = landShot(thrown.state, { itemId: "spear", site: null, x: 905, y: 0, z: 400 }, { lost: true }).state;
    expect(back.dropped).toEqual([]);
    expect(back.inventory).toEqual([{ id: "spear", quantity: 1, wear: 1 }]);
  });
  it("rzuca się z każdej tratwy, tylko w dłubance się siedzi", () => {
    const small = armed("small"), canoe = { ...small, boats: small.boats.map((boat) => ({ ...boat, plan: canoePlan })) };
    expect(readyShooter(small)).not.toBeNull();
    expect(readyShooter(canoe)).toBeNull();
    expect(rejection(shoot(canoe))).toBe("atSea");
  });
});
