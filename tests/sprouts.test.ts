import { expect, it } from "vitest";
import { gather, wait } from "../src/game/actions";
import { gatherNodes, type NodeKind } from "../src/game/data/nodes";
import { loadGame, SAVE_KEY, SAVE_VERSION, saveGame } from "../src/game/save";
import type { GameState } from "../src/game/state";
import { FINDS, isYoung, SPROUTS } from "../src/game/tides";
import { idInZone, worldId } from "../src/world/fieldItems";
import { findsOn } from "../src/world/finds";
import { hostOf } from "../src/world/fieldItems";
import { eventsOf, game, memoryStore, rejection } from "./helpers";
import { worldOf } from "./world";

const ZONE = 1, { land, itemsOf } = worldOf(7), fixed = itemsOf(ZONE), knife = { id: "knife" as const, quantity: 1 };
const fresh = (state: GameState): GameState => ({ ...state, minute: 355, health: 100, hunger: 100, thirst: 100, stamina: 100, hand: null, inventory: [knife], weather: "sunny" });
const dawn = (state: GameState) => wait(fresh(state), 10).state;
/** Wszystko, co teraz rośnie na heksie. */
const growing = (state: GameState, kind: NodeKind, ZONE = 1, fixed = itemsOf(ZONE)) => { const gone = new Set((state.gathered[ZONE] ?? []).map((id) => worldId(ZONE, id))); return [...fixed, ...findsOn(land, ZONE, fixed, state, gone)].filter((o) => o.kind === kind && !gone.has(o.id)); };

it.each(["vine", "bambooClump", "agavePlant"] as const)("%s po ścięciu wyrasta gdzie indziej i nigdy nie ma ich więcej niż na początku", (kind) => {
  // Agawa nie rośnie w dżungli.
  const ZONE = kind === "agavePlant" ? 3 : 1, fixed = itemsOf(ZONE);
  let state = game({ zone: ZONE, inventory: [knife] });
  const start = growing(state, kind, ZONE), most = start.length;
  for (const plant of start) {
    const result = gather(fresh(state), { id: idInZone(plant.id), kind, zone: ZONE });
    expect(eventsOf(result, "itemFound")[0]).toMatchObject({ roams: true });
    state = result.state;
  }
  expect(growing(state, kind, ZONE)).toEqual([]);
  const { regrowDays } = gatherNodes[kind];
  for (let day = 1; day < regrowDays!; day++) state = dawn(state);
  expect(growing(state, kind, ZONE)).toEqual([]);
  for (let day = 0; day <= SPROUTS.late; day++) state = dawn(state);
  const next = growing(state, kind, ZONE);
  expect(next.length).toBeGreaterThan(most * 0.8);
  // Nikt tu nie zagląda przez miesiąc, a roślin nie przybywa i żadna się nie przenosi.
  for (let day = 0; day < 30; day++) state = dawn(state);
  expect(growing(state, kind, ZONE).map(({ id, x, z }) => [id, x, z])).toEqual(next.map(({ id, x, z }) => [id, x, z]));
  expect(next.length).toBeLessThanOrEqual(most);
  const moved = next.filter((o) => start.every((old) => Math.hypot(o.x - old.x, o.z - old.z) > 3));
  expect(moved.length).toBeGreaterThan(next.length * 0.8);
  if (kind === "vine") for (const o of next) expect(hostOf(o, fixed), "liana wisi na drzewie").not.toBeNull();
  // Nową też można ściąć, a jej następczyni ma inny numer.
  const cut = gather(fresh(state), { id: idInZone(next[0]!.id), kind, zone: ZONE });
  expect(rejection(cut)).toBeUndefined();
  expect(growing(cut.state, kind, ZONE)).toHaveLength(next.length - 1);
  expect(rejection(gather(fresh(cut.state), { id: idInZone(next[0]!.id), kind, zone: ZONE }))).toBe("alreadyGathered");
});
it("bez drzew nie ma lian, a drzewa i skały nigdy nie wracają", () => {
  const sprouts = [0, 1, 2].map((n) => ({ zone: ZONE, id: FINDS.sprouts + n, kind: "vine" as const })), trees = new Set(fixed.filter((o) => o.kind === "tree").map(({ id }) => id));
  expect(findsOn(land, ZONE, fixed, { storms: 0, day: 1, sprouts }).filter((o) => o.kind === "vine")).toHaveLength(3);
  expect(findsOn(land, ZONE, fixed, { storms: 0, day: 1, sprouts }, trees).filter((o) => o.kind === "vine")).toEqual([]);
  for (const kind of ["tree", "palm", "mahogany", "acacia", "mangrove", "copal", "boulder"] as const) expect([gatherNodes[kind].regrowDays, gatherNodes[kind].roams], kind).toEqual([undefined, undefined]);
});
it("nowe rośliny są w zapisie, a stara gra zaczyna bez nich", () => {
  const store = memoryStore(), state = game({ sprouted: 1, sprouts: [{ zone: ZONE, id: FINDS.sprouts, kind: "vine" }], regrowing: [{ zone: ZONE, id: 4, day: 9, kind: "bambooClump" }] });
  saveGame(store, state);
  expect(loadGame(store)).toEqual(state);
  store.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state: { ...state, sprouts: [{ zone: ZONE, id: 5, kind: "vine" }] } }));
  expect(loadGame(store)).toBeNull();
  const { sprouts: _, sprouted: __, ...old } = state;
  store.setItem(SAVE_KEY, JSON.stringify({ version: 52, state: { ...old, regrowing: [] } }));
  expect(loadGame(store)).toMatchObject({ sprouts: [], sprouted: 0 });
});

it.each(["bush", "berryBush"] as const)("%s po połamaniu rośnie od nowa gdzie indziej: mały, większy i po tygodniu pełny", (kind) => {
  const old = growing(game({ zone: ZONE }), kind)[0]!;
  let state = gather(fresh(game({ zone: ZONE })), { id: idInZone(old.id), kind, zone: ZONE }).state;
  const seen: [number, number][] = [], mine = () => findsOn(land, ZONE, fixed, state).find((o) => o.kind === kind);
  for (let day = 1; day <= 8; day++) {
    state = dawn(state);
    const now = mine();
    if (now) seen.push([day, now.scale]);
    if (day === 4) {
      // Młody krzak da się połamać, ale nic z niego nie ma, a rośnie następny.
      const broken = gather(fresh(state), { id: idInZone(now!.id), kind, zone: ZONE });
      expect([isYoung(state, ZONE, idInZone(now!.id)), eventsOf(broken, "itemFound"), eventsOf(broken, "sproutBroken").length]).toEqual([true, [], 1]);
      expect([broken.state.sprouts, broken.state.regrowing.at(-1)!.full]).toEqual([[], state.day + 7]);
    }
  }
  const full = mine()!, at = (day: number) => seen.find(([when]) => when === day)![1] / full.scale;
  expect([2, 3]).toContain(seen[0]![0]);
  expect([at(3), at(5), at(7)].map((part) => Math.round(part * 100))).toEqual([38, 68, 100]);
  expect(Math.hypot(full.x - old.x, full.z - old.z)).toBeGreaterThan(3);
  expect(eventsOf(gather(fresh(state), { id: idInZone(full.id), kind, zone: ZONE }), "itemFound")).toHaveLength(1);
  const store = memoryStore();
  saveGame(store, state);
  expect(loadGame(store)?.sprouts).toEqual(state.sprouts);
});
