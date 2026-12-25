import type { HousePlan } from "../src/game/state";
import { describe, expect, it } from "vitest";
import { enterZone } from "../src/game/actions";
import { insideKey } from "../src/game/data/sites";
import { loadGame, SAVE_KEY, SAVE_VERSION, saveGame, startNewGame, type SaveStore } from "../src/game/save";
import { piecesOf, templates } from "../src/game/plan";
import { everyZone, zoneCenter } from "../src/game/data/zones";
import { finished, raftTemplates, traitsOf } from "../src/game/raftPlan";
import { memoryStore, game as fresh, nearby, raftOf, sleep } from "./helpers";

/** Dawne zapisy nie znały siatki craftingu, więc po wczytaniu żadna rzecz nie jest jeszcze ułożona. */
const game: typeof fresh = (changes = {}) => fresh({ mastered: [], ...changes });

/** Plan domu w takim kształcie, jaki miał, gdy były tylko dwa poziomy. */
const twoLevels = ({ rooms, edges, stairs }: HousePlan) => ({ rooms: rooms.slice(0, 2), edges: edges.slice(0, 2), stairs: stairs[0] });

describe("zapis", () => {
  it("odtwarza grę co do joty, razem z losowością", () => {
    const store = memoryStore();
    const state = enterZone(game({ buildings: [nearby("campfire")], boats: [raftOf("home", { hull: 41.5, x: 9, z: 2, turn: 1 }), raftOf("big", { built: ["deck:28"], hull: 15 })] }), 1).state;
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
    const { sailing: _, boats: _boats, stamina: _stamina, houses: _houses, dive: _dive, air: _air, ...state } = JSON.parse(JSON.stringify(game({ day: 4 }))) as Record<string, unknown>;
    return { ...state, yards: [], discovered: [true, true, false, false, false, false, false], raft: { wood: 0, rope: 0, tar: 0, food: 0, place: null }, ...changes };
  };
  const load = (version: number, state: unknown) => {
    const store = memoryStore();
    store.setItem(SAVE_KEY, JSON.stringify({ version, state }));
    return loadGame(store);
  };
  const place = { zone: 0, x: 4, z: 1, turn: 1 }, discovered = [true, true, ...Array.from({ length: everyZone.length - 2 }, () => false)];
  it("gra z najstarszej obsługiwanej wersji nie przepada", () => {
    const { regrowing: _, site: _site, light: _light, ...rest } = old({ gathered: { 0: [5, 9] }, buildings: [nearby("shelter")], raft: { wood: 0, rope: 0, place: null } }) as Record<string, unknown>;
    expect(load(5, rest)).toEqual(game({ ...home, day: 4, discovered, buildings: [moved(nearby("shelter"))] }));
  });
  it("dawna tratwa staje się nową, a nadmiar materiałów i zapas wracają do gracza", () => {
    const loaded = load(7, old({ raft: { wood: 20, rope: 5, tar: 4, food: 100, place }, inventory: [{ id: "wood", quantity: 1 }] }));
    expect(loaded).toEqual(game({ ...home, day: 4, discovered, boats: [raftOf("small", moved(place))], inventory: [{ id: "wood", quantity: 7 }, { id: "rope", quantity: 2 }, { id: "tar", quantity: 4 }, { id: "coconut", quantity: 4 }] }));
  });
  it("materiały z niedokończonej tratwy idą w nowe części, a reszta wraca", () => {
    const loaded = load(6, old({ raft: { wood: 7, rope: 2, food: 0, place }, inventory: [] }))!;
    expect(loaded).toMatchObject({ boats: [{ ...moved(place), plan: raftTemplates.small.plan, hull: 30 }], inventory: [] });
    // Zostaje jedna sztuka drewna, czyli wiosło na gotowym pokładzie albo zwrot.
    expect(loaded.boats[0]!.built.filter((id) => id.startsWith("deck"))).toHaveLength(2);
    expect(load(6, old({ raft: { wood: 6, rope: 0, food: 0, place }, inventory: [] }))).toMatchObject({ boats: [{ built: [], hull: 0 }], inventory: [{ id: "wood", quantity: 6 }] });
  });
  it("pojemniki i ładunek tratwy zapisują się w całości, a starszy zapis dostaje puste", () => {
    const { stores: _, ...before } = JSON.parse(JSON.stringify(game({ inventory: [{ id: "wood", quantity: 400 }] }))) as Record<string, unknown>, { cargo: _cargo, ...raft } = raftOf();
    expect(load(13, { ...before, boats: [raft] })).toEqual({ ...before, stores: [], boats: [raftOf()] });
    const chest = { kind: "chest" as const, zone: 0, x: 2, z: 3, turn: 1, level: 1 as const, items: [{ id: "wood" as const, quantity: 160 }] }, state = game({ stores: [chest], boats: [raftOf("big", { cargo: [{ id: "gold", quantity: 70 }] })] }), store = memoryStore();
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
    for (const broken of [{ kind: "szafa" }, { items: [{ id: "wood", quantity: 161 }] }, { items: [{ id: "laser", quantity: 1 }] }, { items: [{ id: "wood", quantity: 0 }] }, { items: undefined }, { zone: 50 }]) expect(load(SAVE_VERSION, { ...state, stores: [{ ...chest, ...broken }] })).toBeNull();
    expect(load(SAVE_VERSION, { ...state, boats: [raftOf("small", { cargo: [{ id: "wood", quantity: 1 }] })] })).toBeNull();
  });
  it("dawne łodzie stają się tratwami, a kuter nadal dopłynie do domu", () => {
    const before = { ...(JSON.parse(JSON.stringify(game({ sailing: 3, inventory: [] }))) as Record<string, unknown>), yards: [{ boat: "cutter", place, stored: { hardwood: 5, rope: 2, tar: 1 } }], boats: (["raft", "canoe", "proa", "cutter"] as const).map((id, i) => ({ ...place, id, hull: [30, 45, 70, 80][i], food: id === "cutter" ? 200 : 0 })) };
    const loaded = load(12, before)!, { hull } = finished(raftTemplates.home.plan);
    expect(loaded.boats).toHaveLength(5);
    expect(loaded.boats[0]).toEqual(raftOf("small", { ...place, hull: 30 }));
    for (const i of [1, 2]) expect(loaded.boats[i]!.hull).toBe(traitsOf(loaded.boats[i]!.plan).hull);
    expect(loaded.boats[3]).toEqual(raftOf("home", { ...place, hull: hull / 2, food: 200 }));
    expect(loaded.boats[4]).toMatchObject({ plan: raftTemplates.home.plan, built: [], hull: 0 });
    expect(loaded.inventory).toEqual([{ id: "hardwood", quantity: 5 }, { id: "rope", quantity: 2 }, { id: "tar", quantity: 1 }]);
    expect(load(12, { ...before, boats: [{ ...place, id: "ponton", hull: 1, food: 0 }] })).toBeNull();
  });
  it("zapis z ruin, które przeniosły się na inną wyspę, budzi gracza na heksie", () => {
    expect(load(7, old({ zone: 1, site: 1, light: 20 }))).toMatchObject({ zone: 1, site: null, position: null });
    expect(load(7, old({ zone: 1, site: 2, light: 20, gathered: { 0: [4], 102: [3] } }))).toMatchObject({ site: 2, gathered: { 102: [3] } });
  });
  it("można zapisać grę na pełnym morzu", () => {
    const store = memoryStore(), boats = [raftOf("small", { ...place, hull: 12.7 })], state = game({ sailing: 0, boats, position: { x: 900, z: -870 } });
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
    saveGame(store, game({ sailing: 1, boats }));
    expect(loadGame(store)).toBeNull();
    // Niedokończoną tratwą nie da się być na morzu.
    saveGame(store, game({ sailing: 0, boats: [{ ...boats[0]!, built: ["deck:16"], hull: 10 }] }));
    expect(loadGame(store)).toBeNull();
  });
  it("zapis z pełnego morza sprzed nurkowania działa dalej", () => {
    const { dive: _, air: _air, ...now } = JSON.parse(JSON.stringify(game({ sailing: 0, gathered: { 3: [1] } }))) as Record<string, unknown>, before = { ...now, yards: [], boats: [{ ...place, id: "raft", hull: 9, food: 0 }] };
    expect(load(8, before)).toEqual({ ...now, dive: null, air: 0, position: null, gathered: {}, boats: [raftOf("small", { ...moved(place), hull: 9 })] });
    expect(load(9, before)).toBeNull();
  });
  it("zapis sprzed energii zaczyna wypoczęty, a zapis z nocy budzi się o tej samej godzinie", () => {
    const { stamina: _, ...now } = JSON.parse(JSON.stringify(game({ minute: 1200, day: 6 }))) as Record<string, unknown>, before = { ...now, yards: [] };
    expect(load(9, before)).toEqual({ ...now, ...home, stamina: 100 });
    expect(load(9, { ...before, minute: 1440 })).toMatchObject({ minute: 0, day: 6 });
    expect(load(10, before)).not.toBeNull();
  });
  it("zapis sprzed domów działa dalej, a dom z graczem na piętrze zapisuje się w całości", () => {
    const { houses: _, ...now } = JSON.parse(JSON.stringify(game({ day: 6 }))) as Record<string, unknown>, before = { ...now, yards: [] };
    expect(load(10, before)).toEqual({ ...now, ...home, houses: [] });
    expect(load(11, before)).toBeNull();
    expect(load(12, before)).toBeNull();
    const { plan } = templates[2]!, house = { place: { zone: 0, x: 4, z: 1.5, turn: 0.3 }, plan, built: piecesOf(plan).slice(0, 9).map(({ id }) => id) };
    const state = game({ houses: [house], position: { x: 5, z: 2, level: 1 } }), store = memoryStore();
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
    for (const broken of [{ built: ["roof0:99"] }, { built: [house.built[0], house.built[0]] }, { plan: { ...plan, rooms: [[1], [2]] } }, { plan: { ...plan, stairs: null } }, { plan: { ...plan, edges: [{ x: "wall" }, {}] } }, { place: { zone: 50, x: 0, z: 0, turn: 0 } }]) {
      expect(load(SAVE_VERSION, { ...state, houses: [{ ...house, ...broken }] })).toBeNull();
    }
  });
  it("piętrowy dom ze starego zapisu stoi dalej, ze schodami i skrzynią na piętrze", () => {
    const { plan } = templates[2]!, house = { place: { zone: 0, x: 4, z: 1.5, turn: 0.3 }, plan, built: piecesOf(plan).map(({ id }) => id) }, state = JSON.parse(JSON.stringify(game({ houses: [house], position: { x: 5, z: 2, level: 1 } }))) as Record<string, unknown>;
    expect(load(35, { ...state, houses: [{ ...house, plan: twoLevels(plan) }] })).toEqual(state);
  });
  it("zapis sprzed jednej mapy: wszystko stoi w tym samym miejscu wyspy, a zerwane rzeczy na heksach odrastają", () => {
    const { plan } = templates[0]!, there = { zone: 8, x: -30, z: 12, turn: 1 }, built = piecesOf(plan).map(({ id }) => id);
    const now = JSON.parse(JSON.stringify(game({ zone: 8, position: { x: 5, z: -7 }, houses: [{ place: there, plan, built }], gathered: { 0: [4], 8: [1], 101: [2], 203: [5] }, regrowing: [{ zone: 8, id: 1, day: 9 }] }))) as Record<string, unknown>, before = { ...now, houses: [{ place: there, plan: twoLevels(plan), built }], yards: [], boats: [{ ...there, id: "raft", hull: 20, food: 0 }] };
    const center = zoneCenter(8);
    expect(load(11, before)).toEqual({ ...now, position: { x: center.x + 5, z: center.z - 7 }, houses: [{ place: moved(there), plan, built }], boats: [raftOf("small", { ...moved(there), hull: 20 })], gathered: { 101: [2], 203: [5] }, regrowing: [] });
    // Z morza i spod wody gracz wraca na łódź, a jej miejsce wskaże świat.
    const dive = { wreck: 1, y: -3, breath: 20, from: { x: 1, z: 2 } };
    expect(load(11, { ...before, sailing: 0, dive })).toMatchObject({ sailing: 0, dive: null, position: null });
    expect(load(11, { ...before, zone: 0, site: 0, light: 5 })).toMatchObject({ site: 0, position: { x: 5, z: -7 } });
  });
  it("nurek z dawnego zapisu trafia na swoje miejsce na mapie, a jego tratwa czeka obok na kotwicy", () => {
    const boats = [raftOf("small", { ...place, hull: 30 })], now = game({ sailing: 0, boats, position: { x: -4, z: -9 } }), old = { ...now, dive: { wreck: 3, y: -8, breath: 12, from: { x: 500, z: 20 } } };
    expect(load(66, old)).toMatchObject({ sailing: null, swimming: true, position: { x: 496, z: 11 }, dive: { wreck: 3, y: -8, breath: 12 }, boats: [{ x: 500, z: 20, hull: 30 }] });
    expect(load(66, old)!.dive).not.toHaveProperty("from");
    expect(load(66, { ...old, sailing: null, swimming: true, boats: [] })).toMatchObject({ swimming: true, position: { x: 496, z: 11 } });
  });
  it("można zapisać grę pod wodą", () => {
    const boats = [raftOf("small", { ...place, hull: 30 })], dive = { wreck: 3, y: -8.25, breath: 12.4 };
    const state = game({ swimming: true, boats, dive, air: 31, gathered: { 203: [0, 2] }, position: { x: -4, z: -9 } }), store = memoryStore();
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
    for (const broken of [{ ...state, swimming: false }, { ...state, dive: { ...dive, wreck: 99 } }, { ...state, position: null }, { ...state, air: 900 }]) {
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
  it("włókno agawy łączy się ze zwykłym, a części skrobaka oddają drewno", () => {
    const { mastered: _, ...rest } = game() as unknown as Record<string, unknown>;
    const back = load(64, { ...rest, mastered: ["thread", "agaveFiber", "roller", "crank"], inventory: [{ id: "fiber", quantity: 3 }, { id: "agaveFiber", quantity: 4 }, { id: "roller", quantity: 1 }, { id: "crank", quantity: 2 }] })!;
    expect(back.inventory).toEqual([{ id: "fiber", quantity: 7 }, { id: "wood", quantity: 1 }, { id: "stick", quantity: 2 }]);
    expect(back.mastered).toEqual(["thread", "agaveFiber"]);
  });
  it("obcy, stary albo uszkodzony zapis nie wywala gry", () => {
    const store = memoryStore();
    const good = JSON.parse(JSON.stringify(game())) as Record<string, unknown>;
    const broken: unknown[] = [
      null, 5, "tekst", [], {},
      { version: SAVE_VERSION },
      { version: SAVE_VERSION + 1, state: good },
      { version: SAVE_VERSION, state: { ...good, zone: everyZone.length } },
      { version: SAVE_VERSION, state: { ...good, minute: null } },
      { version: SAVE_VERSION, state: { ...good, health: null } },
      { version: SAVE_VERSION, state: { ...good, weather: "toString" } },
      { version: SAVE_VERSION, state: { ...good, inventory: [{ id: "laser", quantity: 1 }] } },
      { version: SAVE_VERSION, state: { ...good, boats: undefined } },
      { version: 5, state: null },
      { version: 4, state: good },
      { version: 7, state: good },
      { version: SAVE_VERSION, state: { ...good, boats: [{ id: "ponton", hull: 1, food: 0, zone: 0, x: 0, z: 0, turn: 0 }] } },
      ...[{ hull: 61 }, { built: ["deck:0"] }, { built: ["oar:16", "oar:16"] }, { food: -1 }, { zone: everyZone.length }, { plan: { ...raftTemplates.small.plan, tops: { 16: "armata" } } }, { plan: { deck: [1, 2], strong: [], tops: {} } }, { plan: { ...raftTemplates.small.plan, strong: [0] } }, { plan: null }].map((changes) => ({ version: SAVE_VERSION, state: { ...good, boats: [{ ...raftOf(), ...changes }] } })),
      { version: SAVE_VERSION, state: { ...good, position: { x: "1", z: 0 } } },
      { version: SAVE_VERSION, state: { ...good, buildings: [{ id: "zamek", zone: 0, x: 0, z: 0, turn: 0 }] } },
    ];
    for (const data of broken) {
      store.setItem(SAVE_KEY, JSON.stringify(data));
      expect(loadGame(store)).toBeNull();
    }
    store.setItem(SAVE_KEY, "{uszkodzony");
    expect(loadGame(store)).toBeNull();
  });
  it("zapis sprzed widocznego snu dostaje spokojną noc", () => {
    const { bitten: _bitten, ...before } = game({ minute: 1300 });
    expect(loadGame({ ...memoryStore(), getItem: () => JSON.stringify({ version: 16, state: before }) })).toEqual(game({ minute: 1300 }));
  });
  it("ze starego zapisu do ręki trafia to, co dotąd działało samo", () => {
    const { hand: _hand, swimming: _swimming, ...before } = game({ light: 12, inventory: [{ id: "spear", quantity: 1 }] });
    const load = (state: object) => loadGame({ ...memoryStore(), getItem: () => JSON.stringify({ version: 14, state }) });
    expect(load(before)).toMatchObject({ offhand: "torch", light: 12, swimming: false });
    expect(load({ ...before, light: 0 })?.hand).toBe("spear");
    expect(load({ ...before, inventory: [{ id: "flashlight", quantity: 1 }] })?.offhand).toBe("flashlight");
    expect(load({ ...before, light: 0, inventory: [] })?.hand).toBeNull();
    // Rzecz, której gracz nie ma, psuje zapis nowej wersji.
    expect(loadGame({ ...memoryStore(), getItem: () => JSON.stringify({ version: SAVE_VERSION, state: game({ hand: "spear", inventory: [] }) }) })).toBeNull();
  });
  it("na heksach zebrane rzeczy ze starego zapisu wracają, a we wnętrzach nie", () => {
    const before = game({ gathered: { 0: [3], 12: [5, 6], [insideKey(4)]: [1] }, regrowing: [{ zone: 0, id: 3, day: 9 }, { zone: 12, id: 5, day: 9 }] });
    const load = (version: number) => loadGame({ ...memoryStore(), getItem: () => JSON.stringify({ version, state: before }) });
    expect(load(15)).toMatchObject({ gathered: { [insideKey(4)]: [1] }, regrowing: [] });
    expect(load(15)?.gathered[12]).toBeUndefined();
    expect(load(SAVE_VERSION)?.gathered[12]).toEqual([5, 6]);
  });
  it("po przebudowie bunkrów wracają rzeczy tylko z ich heksów", () => {
    const state = game({ gathered: { 0: [3], 14: [5], 15: [6], [insideKey(3)]: [1] }, regrowing: [{ zone: 0, id: 3, day: 9 }, { zone: 14, id: 5, day: 9 }] });
    const loaded = loadGame({ ...memoryStore(), getItem: () => JSON.stringify({ version: 36, state }) });
    expect(loaded?.gathered).toEqual({ 0: [3], [insideKey(3)]: [1] });
    expect(loaded?.regrowing).toEqual([{ zone: 0, id: 3, day: 9 }]);
  });
  it("brak miejsca lub dostępu do pamięci nie wywala gry", () => {
    const fail = () => { throw new Error("brak dostępu"); };
    const store: SaveStore = { getItem: fail, setItem: fail, removeItem: fail };
    expect(saveGame(store, game())).toBe(false);
    expect(loadGame(store)).toBeNull();
    expect(startNewGame(store, 1).day).toBe(1);
  });
});
