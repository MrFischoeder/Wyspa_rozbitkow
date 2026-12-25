import { describe, expect, it } from "vitest";
import { CANOE } from "../src/game/data/balance";
import { joinRafts } from "../src/game/coupling";
import { builtTraits, canoePlan, finished, isCanoe, raftPieces, raftProblem, seaworthy, tidyRaft, traitsOf, raftTemplates } from "../src/game/raftPlan";
import { buildRaft, changeRaft, dismantleRaft, embark, placeRaft, sail } from "../src/game/sailing";
import { loadGame, saveGame } from "../src/game/save";
import type { GameState, Raft } from "../src/game/state";
import { countItem, countOwned } from "../src/game/turn";
import { towLimit } from "../src/game/towing";
import { eventsOf, game, memoryStore, raftOf, rejection } from "./helpers";

const canoe = (changes: Partial<Raft> = {}): Raft => ({ ...finished(canoePlan), zone: 0, x: 0, z: 0, turn: 0, ...changes });
const beach = (changes: Partial<GameState> = {}): GameState => game({ position: { x: 0, z: 2 }, ...changes });

describe("dłubanka z pływakiem", () => {
  it("powstaje siekierą z dwóch pni, kijów, liny i wiosła", () => {
    const wood = [["stick", 5], ["rope", 1], ["plank", 1], ["axe", 1]] as const;
    let state = beach({ carrying: "trunk", dropped: [{ itemId: "trunk", quantity: 1, site: null, x: 1, y: 0, z: 1, turn: 0 }], inventory: wood.map(([id, quantity]) => ({ id, quantity })) });
    const zone = state.zone;
    state = placeRaft(state, canoePlan, { x: 0, z: 0, turn: 0 }).state;
    expect(state.boats).toHaveLength(1);
    expect(seaworthy(state.boats[0]!)).toBe(false);
    const made = buildRaft(state);
    expect(eventsOf(made, "raftPiecesBuilt")).toMatchObject([{ left: 0, floats: true, canoe: true }]);
    expect(made.state.boats[0]!.hull).toBe(CANOE.traits.hull);
    expect([countOwned(made.state, "trunk"), countItem(made.state, "rope"), made.state.zone]).toEqual([0, 0, zone]);
    expect(embark(made.state, { x: 0, z: 0 }).state.sailing).toBe(0);
    expect(dismantleRaft(made.state).state.boats).toHaveLength(0);
  });
  it("jest szybka i lekka, ale niczego nie holuje i nie łączy się z tratwą", () => {
    expect(traitsOf(canoePlan).speed).toBeGreaterThan(traitsOf(raftTemplates.small.plan).speed);
    expect(raftProblem(canoePlan)).toBeNull();
    expect(tidyRaft(canoePlan)).toEqual(canoePlan);
    expect(towLimit(canoe())).toBe(0);
    expect(builtTraits(canoe({ built: raftPieces(canoePlan).slice(0, 2).map(({ id }) => id) })).hull).toBe(0);
    const both = beach({ boats: [canoe(), raftOf("small", { x: 3 })], inventory: [{ id: "rope", quantity: 5 }, { id: "hammer", quantity: 1 }] });
    expect(rejection(joinRafts(both))).toBe("canoeAlone");
    expect(rejection(changeRaft(both, raftTemplates.small.plan))).toBe("badPlan");
  });
  it("w burzę w końcu wywraca się i zostawia gracza w wodzie obok łódki, a w pogodę nigdy", () => {
    const at = { x: 500, z: 500 }, voyage = (weather: GameState["weather"], boat: Raft) => {
      let state = game({ boats: [boat], sailing: 0, position: at, weather, health: 100 });
      for (let i = 0; i < 70 && state.sailing !== null; i++) state = sail({ ...state, hunger: 100, thirst: 100, minute: 600 }, 5, 0).state;
      return state;
    };
    const wet = voyage("storm", canoe({ hull: 9000 }));
    expect([wet.sailing, wet.swimming, wet.boats.length]).toEqual([null, true, 1]);
    expect(wet.boats[0]).toMatchObject(at);
    expect(embark(wet, at).state).toMatchObject({ sailing: 0, swimming: false });
    expect(voyage("sunny", canoe()).sailing).toBe(0);
    expect(voyage("storm", raftOf("small", { hull: 9000 })).swimming).toBe(false);
    expect(eventsOf(embark(beach({ boats: [canoe()], weather: "storm" }), at), "canoeWobbles")).toHaveLength(1);
  });
  it("zostaje w zapisie", () => {
    const state = beach({ boats: [canoe()] }), store = memoryStore();
    saveGame(store, state);
    expect(loadGame(store)?.boats.map(isCanoe)).toEqual([true]);
  });
});
