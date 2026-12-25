import { describe, expect, it } from "vitest";
import { consume, craft, gather } from "../src/game/actions";
import { vessels } from "../src/game/data/liquids";
import { zones } from "../src/game/data/zones";
import { countItem, waterRoom } from "../src/game/effects";
import { eventsOf, game, rejection } from "./helpers";
import { worldOf } from "./world";

const slot = (id: Parameters<typeof countItem>[1], quantity = 1) => ({ id, quantity });

describe("tykwy", () => {
  it("rosną w każdej dżungli, a nigdzie indziej", () => {
    const { itemsOf } = worldOf(7);
    zones.forEach(({ biome }, zone) => {
      const found = itemsOf(zone).filter(({ kind }) => kind === "gourdVine").length;
      if (biome === "jungle") expect(found, `heks ${zone}`).toBeGreaterThan(1); else expect(found, `heks ${zone}`).toBe(0);
    });
  });
  it("zjedzona tykwa zostawia naczynie na wodę, ale najwyżej trzy", () => {
    const picked = gather(game({ zone: 1, inventory: [] }), { id: 5, kind: "gourdVine", zone: 1 }).state;
    expect(countItem(picked, "gourd")).toBeGreaterThan(0);
    let state = game({ hunger: 20, inventory: [slot("gourd", 5)] });
    for (let i = 0; i < 5; i++) state = consume(state, "gourd").state;
    expect([countItem(state, "gourd"), countItem(state, "gourdFlask"), waterRoom(state)]).toEqual([0, 3, 3 * vessels.gourdFlask!]);
    expect(state.hunger).toBeGreaterThan(20);
  });
});

describe("skórzany worek na wodę", () => {
  it("szyje się go ze skóry igłą i nitką", () => {
    expect(rejection(craft(game({ inventory: [slot("hide"), slot("thread", 2)] }), "waterskin"))).toBeDefined();
    const made = craft(game({ inventory: [slot("hide"), slot("thread", 2), slot("needle")] }), "waterskin").state;
    expect([countItem(made, "waterskin"), waterRoom(made)]).toEqual([1, vessels.waterskin]);
  });
  it.each([["resin", 2, 0], ["tar", 1, 1], ["rawRubber", 1, 2]] as const)("uszczelniony (%s) mieści dwa razy więcej, a woda z niego nie ginie", (id, count, set) => {
    const done = craft(game({ inventory: [slot("waterskin"), slot("water", 3), slot(id, count)] }), "sealedSkin", undefined, 1, set);
    expect(eventsOf(done, "actionRejected")).toEqual([]);
    expect([countItem(done.state, "waterskin"), countItem(done.state, "sealedSkin"), countItem(done.state, "water"), waterRoom(done.state)]).toEqual([0, 1, 3, 3]);
    expect(vessels.sealedSkin).toBe(vessels.waterskin! * 2);
  });
});
