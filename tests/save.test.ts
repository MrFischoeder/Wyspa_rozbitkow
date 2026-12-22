import { describe, expect, it } from "vitest";
import { move } from "../src/game/actions";
import { endDay } from "../src/game/night";
import { loadGame, SAVE_KEY, SAVE_VERSION, saveGame, startNewGame, type SaveStore } from "../src/game/save";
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
    const state = move(game({ buildings: [nearby("campfire")], raft: { wood: 3, rope: 0, tar: 0, food: 25, place: { zone: 0, x: 1, z: 2.5, turn: 0.3 } } }), 1).state;
    expect(saveGame(store, state)).toBe(true);
    const loaded = loadGame(store);
    expect(loaded).toEqual(state);
    expect(endDay(loaded!)).toEqual(endDay(state));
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
  it("gra zapisana w poprzedniej wersji nie przepada", () => {
    const store = memoryStore();
    const { regrowing: _, site: _site, light: _light, raft: { food: __, tar: _tar, ...raft }, ...old } = game({ day: 4, gathered: { 0: [5, 9] }, buildings: [nearby("shelter")] });
    store.setItem(SAVE_KEY, JSON.stringify({ version: 5, state: { ...old, raft } }));
    expect(loadGame(store)).toEqual(game({ day: 4, buildings: [nearby("shelter")] }));
  });
  it("gra z wersji 0.9 zachowuje zapas jedzenia na tratwie i dostaje pustą beczkę na smołę", () => {
    const store = memoryStore();
    const { site: _site, light: _light, raft: { tar: _tar, ...raft }, ...old } = game({ raft: { wood: 20, rope: 5, tar: 0, food: 100, place: null }, gathered: { 0: [3] }, regrowing: [{ zone: 0, id: 3, day: 5 }] });
    store.setItem(SAVE_KEY, JSON.stringify({ version: 6, state: { ...old, raft } }));
    expect(loadGame(store)).toEqual(game({ raft: { wood: 20, rope: 5, tar: 0, food: 100, place: null } }));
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
      { version: SAVE_VERSION, state: { ...good, zone: 7 } },
      { version: SAVE_VERSION, state: { ...good, minute: null } },
      { version: SAVE_VERSION, state: { ...good, health: null } },
      { version: SAVE_VERSION, state: { ...good, weather: "toString" } },
      { version: SAVE_VERSION, state: { ...good, inventory: [{ id: "laser", quantity: 1 }] } },
      { version: SAVE_VERSION, state: { ...good, raft: undefined } },
      { version: 5, state: null },
      { version: 4, state: good },
      { version: SAVE_VERSION, state: { ...good, position: { x: "1", z: 0 } } },
      { version: SAVE_VERSION, state: { ...good, buildings: [{ id: "zamek", zone: 0, x: 0, z: 0, turn: 0 }] } },
      { version: SAVE_VERSION, state: { ...good, raft: { wood: 1, rope: 0, tar: 0, food: 0, place: { zone: 9, x: 0, z: 0, turn: 0 } } } },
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
