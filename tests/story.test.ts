import { describe, expect, it } from "vitest";
import { gather } from "../src/game/actions";
import { nextCastaway } from "../src/game/castaway";
import type { NodeKind } from "../src/game/data/nodes";
import { insideKey, sites } from "../src/game/data/sites";
import { HEART, pageIds, pages, type PageId } from "../src/game/data/story";
import { isAtRest, readPage, returnHeart, truth } from "../src/game/journal";
import { loadGame, SAVE_KEY, saveGame } from "../src/game/save";
import type { GameState } from "../src/game/state";
import { createLand } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";
import { createInterior, furnish } from "../src/world/interior";
import { eventsOf, game, memoryStore, rejection, seeds } from "./helpers";

const lit = { offhand: "flashlight", charge: 500, inventory: [{ id: "flashlight", quantity: 1 }] } satisfies Partial<GameState>;
const at = (site: number, changes: Partial<GameState> = {}) => game({ site, zone: sites[site]!.zone, ...lit, ...changes });

describe("dziennik", () => {
  it("zapisuje kolejne strony z tego samego miejsca, w dowolnej kolejności znajdowania", () => {
    const first = gather(at(9), { id: 60, kind: "tablet" }), second = gather(first.state, { id: 59, kind: "tablet" });
    expect(second.state.journal).toEqual(["tablet3", "tablet4"]);
    expect(eventsOf(second, "pageFound")).toEqual([{ type: "pageFound", page: "tablet4" }]);
    expect(second.state.gathered[insideKey(9)]).toEqual([60, 59]);
    expect(second.state.inventory).toEqual(lit.inventory);
  });
  it("tablice czyta się dopiero z oboma słownikami, a listy z jednym", () => {
    const read = (journal: PageId[], id: PageId) => readPage({ journal }, id).language;
    expect([read([], "tablet1"), read(["helenaBook"], "tablet1"), read(["friarBook"], "tablet1"), read(["helenaBook", "friarBook"], "tablet1")]).toEqual(["signs", "signs", "spanish", "polish"]);
    expect([read([], "letter1"), read(["helenaBook"], "letter1"), read([], "report1")]).toEqual(["spanish", "polish", "polish"]);
    expect(readPage({ journal: [] }, "tablet1").text).not.toMatch(/\p{L}/u);
  });
  it("mówi, gdy oba słowniki są już razem", () => {
    const found = gather(at(8, { journal: ["helenaBook"] }), { id: 70, kind: "friarBook" });
    expect(eventsOf(found, "tabletsRead")).toHaveLength(1);
  });
  it("przechodzi na następnego rozbitka i do zapisu gry", () => {
    const state = game({ journal: ["report1"], heart: "carried", heirs: 0 }), store = memoryStore();
    expect(nextCastaway(state, { zone: 0, x: 0, z: 0, turn: 0 })).toMatchObject({ journal: ["report1"], heart: "carried" });
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
    const { journal: _, heart: _heart, ...old } = state;
    store.setItem(SAVE_KEY, JSON.stringify({ version: 38, state: old }));
    expect(loadGame(store)?.journal).toEqual([]);
    store.setItem(SAVE_KEY, JSON.stringify({ version: 39, state: { ...state, journal: ["nieznana"] } }));
    expect(loadGame(store)).toBeNull();
  });
});

describe("Serce Góry", () => {
  const safe = { id: 90, kind: "heartSafe" } as const;
  it("sejf otwiera tylko szyfr z rozkazu", () => {
    expect(rejection(gather(at(HEART.site), safe))).toBe("needsCode");
    expect(gather(at(HEART.site, { journal: ["report2"] }), safe).state.heart).toBe("carried");
  });
  it("oddane w kraterze usypia zmarłych, ale nie zwierzęta", () => {
    expect(rejection(returnHeart(game({ heart: "carried" })))).toBe("notHere");
    expect(rejection(returnHeart(game({ zone: HEART.zone })))).toBe("notHere");
    const { state } = returnHeart(game({ zone: HEART.zone, heart: "carried" }));
    expect(state.heart).toBe("returned");
    expect([isAtRest(state, "zombie"), isAtRest(state, "mummy"), isAtRest(state, "wildBoar"), isAtRest(game(), "zombie")]).toEqual([true, true, false, false]);
    expect(truth(state)).toContain("odpoczywają");
    expect(truth(game())).toBe("");
  });
});

describe("strony na mapie", () => {
  it.each(seeds(12))("w świecie %i każda leży tam, gdzie mówi opis", (seed) => {
    const land = createLand(seed);
    const wanted = (match: (id: PageId) => boolean) => pageIds.filter(match).map((id) => pages[id].kind as NodeKind).sort();
    for (const zone of new Set(pageIds.flatMap((id) => pages[id].zone ?? []))) expect(scatterField(land, zone).filter((o) => o.kind === "helenaCase" || o.kind === "fieldNotes" || o.kind === "stationLog").map((o) => o.kind), `heks ${zone}`).toEqual(wanted((id) => pages[id].zone === zone));
    sites.forEach((_, site) => {
      const interior = createInterior(seed, site), items = furnish(interior), tale = items.filter((o) => ["tablet", "friarBook", "letter", "report", "heartSafe"].includes(o.kind));
      expect(tale.map((o) => o.kind).sort(), `miejsce ${site}`).toEqual([...wanted((id) => pages[id].site === site), ...(site === HEART.site ? ["heartSafe"] : [])].sort());
      for (const o of tale) {
        for (const other of items) if (other !== o) expect(Math.hypot(o.x - other.x, o.z - other.z)).toBeGreaterThan(1.3);
        const page = pageIds.map((id) => pages[id]).filter((one) => one.site === site && one.kind === o.kind);
        if (o.kind === "heartSafe") expect(interior.isLow(o)).toBe(true);
        else if (interior.gates.length) expect(page.some((one) => (one.behind ?? null) === interior.vaultAt(o))).toBe(true);
      }
    });
  }, 60_000);
});
