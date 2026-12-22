import { describe, expect, it } from "vitest";
import { enterZone } from "../src/game/actions";
import { sleep } from "../src/game/night";
import { loadGame, SAVE_KEY, SAVE_VERSION, saveGame, startNewGame, type SaveStore } from "../src/game/save";
import { piecesOf, templates } from "../src/game/plan";
import { zoneCenter } from "../src/game/data/zones";
import { game, nearby } from "./helpers";

function memoryStore(): SaveStore {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe("zapis", () => {
  it("odtwarza grę co do joty, razem z losowością", () => {
    const store = memoryStore();
    const state = enterZone(game({ buildings: [nearby("campfire")], yards: [{ boat: "proa", place: { zone: 0, x: 1, z: 2.5, turn: 0.3 }, stored: { wood: 3 } }], boats: [{ id: "raft", hull: 41.5, food: 0, zone: 0, x: 9, z: 2, turn: 1 }] }), 1).state;
    expect(saveGame(store, state)).toBe(true);
    const loaded = loadGame(store);
    expect(loaded).toEqual(state);
    expect(sleep(loaded!)).toEqual(sleep(state));
  });
  it("wczytanie nie losuje pogody i nie dolewa wody (błąd 5)", () => {
    const store = memoryStore();
    saveGame(store, game({ weather: "rain", thirst: 40 }));
    for (let i = 0; i < 5; i++) {
      const loaded = loadGame(store)!;
      expect(loaded).toMatchObject({ weather: "rain", thirst: 40 });
      saveGame(store, loaded);
    }
  });
  it("nowa gra zaczyna od dnia 1 także po zamknięciu strony (błąd 1)", () => {
    const store = memoryStore();
    let current = game({ day: 9 });
    saveGame(store, current);
    current = startNewGame(store, 5);
    expect(loadGame(store)?.day).toBe(1);
    saveGame(store, current); // zapis przy zamykaniu strony
    expect(loadGame(store)?.day).toBe(1);
  });
  it.each(["won", "lost"] as const)("po zakończeniu gry (%s) zapis znika i nie wraca (błąd 1)", (status) => {
    const store = memoryStore();
    saveGame(store, game());
    saveGame(store, game({ status }));
    expect(loadGame(store)).toBeNull();
    expect(store.getItem(SAVE_KEY)).toBeNull();
  });
  /** Ten sam stan po przeniesieniu na jedną mapę: `game()` stawia gracza na środku heksu. */
  const moved = <T extends { zone: number; x: number; z: number }>(place: T): T => ({ ...place, x: place.x + zoneCenter(place.zone).x, z: place.z + zoneCenter(place.zone).z });
  const home = { position: zoneCenter(0) };
  /** Stan w kształcie sprzed archipelagu: siedem heksów i jedna tratwa. */
  const old = (changes: Record<string, unknown>) => {
    const { sailing: _, boats: _boats, yards: _yards, energy: _energy, houses: _houses, dive: _dive, air: _air, ...state } = JSON.parse(JSON.stringify(game({ day: 4 }))) as Record<string, unknown>;
    return { ...state, discovered: [true, true, false, false, false, false, false], raft: { wood: 0, rope: 0, tar: 0, food: 0, place: null }, ...changes };
  };
  const load = (version: number, state: unknown) => {
    const store = memoryStore();
    store.setItem(SAVE_KEY, JSON.stringify({ version, state }));
    return loadGame(store);
  };
  const place = { zone: 0, x: 4, z: 1, turn: 1 }, discovered = [true, true, ...Array.from({ length: 15 }, () => false)];
  it("gra z najstarszej obsługiwanej wersji nie przepada", () => {
    const { regrowing: _, site: _site, light: _light, ...rest } = old({ gathered: { 0: [5, 9] }, buildings: [nearby("shelter")], raft: { wood: 0, rope: 0, place: null } }) as Record<string, unknown>;
    expect(load(5, rest)).toEqual(game({ ...home, day: 4, discovered, buildings: [moved(nearby("shelter"))] }));
  });
  it("dawna tratwa staje się nową, a nadmiar materiałów i zapas wracają do gracza", () => {
    const loaded = load(7, old({ raft: { wood: 20, rope: 5, tar: 4, food: 100, place }, inventory: [{ id: "wood", quantity: 1 }] }));
    expect(loaded).toEqual(game({ ...home, day: 4, discovered, boats: [{ ...moved(place), id: "raft", hull: 60, food: 0 }], inventory: [{ id: "wood", quantity: 7 }, { id: "rope", quantity: 2 }, { id: "tar", quantity: 4 }, { id: "coconut", quantity: 4 }] }));
  });
  it("niedokończona tratwa zostaje w budowie", () => {
    expect(load(6, old({ raft: { wood: 6, rope: 0, food: 0, place } }))).toMatchObject({ boats: [], yards: [{ boat: "raft", place: moved(place), stored: { wood: 6 } }] });
  });
  it("zapis z ruin, które przeniosły się na inną wyspę, budzi gracza na heksie", () => {
    expect(load(7, old({ zone: 1, site: 1, light: 20 }))).toMatchObject({ zone: 1, site: null, position: null });
    expect(load(7, old({ zone: 1, site: 2, light: 20, gathered: { 0: [4], 102: [3] } }))).toMatchObject({ site: 2, gathered: { 102: [3] } });
  });
  it("można zapisać grę na pełnym morzu", () => {
    const store = memoryStore(), boats = [{ ...place, id: "canoe" as const, hull: 12.7, food: 0 }], state = game({ sailing: 0, boats, position: { x: 900, z: -870 } });
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
    saveGame(store, game({ sailing: 1, boats }));
    expect(loadGame(store)).toBeNull();
  });
  it("zapis z pełnego morza sprzed nurkowania działa dalej", () => {
    const { dive: _, air: _air, ...before } = JSON.parse(JSON.stringify(game({ sailing: 0, boats: [{ ...place, id: "canoe", hull: 9, food: 0 }], gathered: { 3: [1] } }))) as Record<string, unknown>;
    expect(load(8, before)).toEqual({ ...before, dive: null, air: 0, position: null, gathered: {}, boats: [{ ...moved(place), id: "canoe", hull: 9, food: 0 }] });
    expect(load(9, before)).toBeNull();
  });
  it("zapis sprzed energii zaczyna wypoczęty, a zapis z nocy budzi się o tej samej godzinie", () => {
    const { energy: _, ...before } = JSON.parse(JSON.stringify(game({ minute: 1200, day: 6 }))) as Record<string, unknown>;
    expect(load(9, before)).toEqual({ ...before, ...home, energy: 100 });
    expect(load(9, { ...before, minute: 1440 })).toMatchObject({ minute: 0, day: 6 });
    expect(load(10, before)).toBeNull();
  });
  it("zapis sprzed domów działa dalej, a dom z graczem na piętrze zapisuje się w całości", () => {
    const { houses: _, ...before } = JSON.parse(JSON.stringify(game({ day: 6 }))) as Record<string, unknown>;
    expect(load(10, before)).toEqual({ ...before, ...home, houses: [] });
    expect(load(11, before)).toBeNull();
    expect(load(12, before)).toBeNull();
    const { plan } = templates[2]!, house = { place: { zone: 0, x: 4, z: 1.5, turn: 0.3 }, plan, built: piecesOf(plan).slice(0, 9).map(({ id }) => id) };
    const state = game({ houses: [house], position: { x: 5, z: 2, level: 1 } }), store = memoryStore();
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
    for (const broken of [{ built: ["roof0:99"] }, { built: [house.built[0], house.built[0]] }, { plan: { ...plan, rooms: [[1], [2]] } }, { plan: { ...plan, stairs: null } }, { plan: { ...plan, edges: [{ x: "wall" }, {}] } }, { place: { zone: 40, x: 0, z: 0, turn: 0 } }]) {
      expect(load(12, { ...state, houses: [{ ...house, ...broken }] })).toBeNull();
    }
  });
  it("zapis sprzed jednej mapy: wszystko stoi w tym samym miejscu wyspy, a zerwane rzeczy na heksach odrastają", () => {
    const { plan } = templates[0]!, there = { zone: 8, x: -30, z: 12, turn: 1 }, built = piecesOf(plan).map(({ id }) => id);
    const before = JSON.parse(JSON.stringify(game({ zone: 8, position: { x: 5, z: -7 }, houses: [{ place: there, plan, built }], boats: [{ ...there, id: "canoe", hull: 20, food: 0 }], gathered: { 0: [4], 8: [1], 101: [2], 203: [5] }, regrowing: [{ zone: 8, id: 1, day: 9 }] }))) as Record<string, unknown>;
    const center = zoneCenter(8);
    expect(load(11, before)).toEqual({ ...before, position: { x: center.x + 5, z: center.z - 7 }, houses: [{ place: moved(there), plan, built }], boats: [{ ...moved(there), id: "canoe", hull: 20, food: 0 }], gathered: { 101: [2], 203: [5] }, regrowing: [] });
    // Z morza i spod wody gracz wraca na łódź, a jej miejsce wskaże świat.
    const dive = { wreck: 1, y: -3, breath: 20, from: { x: 1, z: 2 } };
    expect(load(11, { ...before, sailing: 0, dive })).toMatchObject({ sailing: 0, dive: null, position: null });
    expect(load(11, { ...before, zone: 0, site: 0, light: 5 })).toMatchObject({ site: 0, position: { x: 5, z: -7 } });
  });
  it("można zapisać grę pod wodą", () => {
    const boats = [{ ...place, id: "raft" as const, hull: 30, food: 0 }], dive = { wreck: 3, y: -8.25, breath: 12.4, from: { x: 500, z: 20 } };
    const state = game({ sailing: 0, boats, dive, air: 31, gathered: { 203: [0, 2] }, position: { x: -4, z: -9 } }), store = memoryStore();
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
    for (const broken of [{ ...state, sailing: null }, { ...state, dive: { ...dive, wreck: 99 } }, { ...state, dive: { ...dive, from: null } }, { ...state, air: 900 }]) {
      saveGame(store, broken as typeof state);
      expect(loadGame(store)).toBeNull();
    }
  });
  it("można zapisać grę w środku jaskini", () => {
    const store = memoryStore(), state = game({ site: 0, light: 33.5, gathered: { 100: [2, 5] } });
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
    // Jaskinia z innego heksu to uszkodzony zapis.
    saveGame(store, game({ site: 1 }));
    expect(loadGame(store)).toBeNull();
  });
  it("obcy, stary albo uszkodzony zapis nie wywala gry", () => {
    const store = memoryStore();
    const good = JSON.parse(JSON.stringify(game())) as Record<string, unknown>;
    const broken: unknown[] = [
      null, 5, "tekst", [], {},
      { version: SAVE_VERSION },
      { version: SAVE_VERSION + 1, state: good },
      { version: SAVE_VERSION, state: { ...good, zone: 17 } },
      { version: SAVE_VERSION, state: { ...good, minute: null } },
      { version: SAVE_VERSION, state: { ...good, health: null } },
      { version: SAVE_VERSION, state: { ...good, weather: "toString" } },
      { version: SAVE_VERSION, state: { ...good, inventory: [{ id: "laser", quantity: 1 }] } },
      { version: SAVE_VERSION, state: { ...good, boats: undefined } },
      { version: 5, state: null },
      { version: 4, state: good },
      { version: 7, state: good },
      { version: SAVE_VERSION, state: { ...good, boats: [{ id: "ponton", hull: 1, food: 0, zone: 0, x: 0, z: 0, turn: 0 }] } },
      { version: SAVE_VERSION, state: { ...good, yards: [{ boat: "raft", stored: { wood: 99 }, place: { zone: 0, x: 0, z: 0, turn: 0 } }] } },
      { version: SAVE_VERSION, state: { ...good, position: { x: "1", z: 0 } } },
      { version: SAVE_VERSION, state: { ...good, buildings: [{ id: "zamek", zone: 0, x: 0, z: 0, turn: 0 }] } },
      { version: SAVE_VERSION, state: { ...good, yards: [{ boat: "raft", stored: { wood: 1 }, place: { zone: 19, x: 0, z: 0, turn: 0 } }] } },
    ];
    for (const data of broken) {
      store.setItem(SAVE_KEY, JSON.stringify(data));
      expect(loadGame(store)).toBeNull();
    }
    store.setItem(SAVE_KEY, "{uszkodzony");
    expect(loadGame(store)).toBeNull();
  });
  it("brak miejsca lub dostępu do pamięci nie wywala gry", () => {
    const fail = () => { throw new Error("brak dostępu"); };
    const store: SaveStore = { getItem: fail, setItem: fail, removeItem: fail };
    expect(saveGame(store, game())).toBe(false);
    expect(loadGame(store)).toBeNull();
    expect(startNewGame(store, 1).day).toBe(1);
  });
});
