import { expect, it } from "vitest";
import { nextCastaway } from "../src/game/castaway";
import { CLOCK, START } from "../src/game/data/balance";
import { damage } from "../src/game/effects";
import { loadGame, saveGame } from "../src/game/save";
import { dismantleStore, takeOut } from "../src/game/storage";
import { takeTurn } from "../src/game/turn";
import { game, memoryStore, nearby, raftOf, rejection } from "./helpers";

const spot = { zone: 0, x: 2, z: 0, turn: 0 };
const die = (changes: Parameters<typeof game>[0]) => takeTurn(game(changes), { work: 0 }, (turn) => damage(turn, 500, "animal")).state;

it("po śmierci budzi się następny rozbitek, a obóz, mapa i receptury zostają", () => {
  const before = { heirs: 0, day: 6, minute: 1300, buildings: [nearby("forge")], inventory: [{ id: "axe", quantity: 1, wear: 30 }] as const, hand: "axe", hearty: 60 };
  const dead = die(before as never), next = nextCastaway(dead, spot);
  expect(dead.status).toBe("lost");
  expect(next).toMatchObject({ status: "playing", heirs: 1, day: 7, minute: CLOCK.dawn, zone: START.zone, position: null, hand: null, health: 100, inventory: START.items });
  expect([next.buildings, next.discovered, next.milestones]).toEqual([dead.buildings, dead.discovered, dead.milestones]);
  expect(next.hearty).toBeUndefined();
  // Plecak poprzednika da się opróżnić i znika.
  expect(next.stores).toEqual([{ kind: "bundle", items: [{ id: "axe", quantity: 1, wear: 30 }], ...spot }]);
  const here = { ...next, position: { x: 2, z: 0.5 } };
  expect(rejection(dismantleStore(here, 0))).toBe("storeNotEmpty");
  const taken = takeOut(here, { kind: "store", index: 0 }, "axe", 1).state;
  expect(taken.inventory).toContainEqual({ id: "axe", quantity: 1, wear: 30 });
  expect(dismantleStore(taken, 0).state.stores).toEqual([]);
});
it("śmierć na morzu zostawia tratwę, a zapis następnego rozbitka da się wczytać", () => {
  const next = nextCastaway(die({ heirs: 2, sailing: 0, boats: [raftOf("home")], position: { x: 40, z: 0 }, inventory: [] }), spot), disk = memoryStore();
  expect([next.sailing, next.boats.length, next.stores.length, next.heirs]).toEqual([null, 1, 0, 3]);
  expect(saveGame(disk, next)).toBe(true);
  expect(loadGame(disk)).toEqual(next);
});
