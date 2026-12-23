import { describe, expect, it } from "vitest";
import { craft, gather } from "../src/game/actions";
import type { ItemId } from "../src/game/data/items";
import { sites } from "../src/game/data/sites";
import { zones } from "../src/game/data/zones";
import { createLand } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";
import { createInterior, furnish } from "../src/world/interior";
import { eventsOf, game, nearby, rejection } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });

describe("ropa i paliwo", () => {
  it("ropę nabiera się do naczynia, a rafineria robi z niej paliwo", () => {
    const seep = { id: 5, kind: "oilSeep", zone: 6 } as const;
    expect(rejection(gather(game({ zone: 6 }), seep))).toBe("needsPot");
    const { state, events } = gather(game({ zone: 6, inventory: [slot("pot")], milestones: [] }), seep);
    expect(state.inventory.find(({ id }) => id === "crude")!.quantity).toBeGreaterThanOrEqual(3);
    // Samo znalezisko niczego nie uczy.
    expect(eventsOf({ state, events }, "milestoneReached")).toEqual([]);
    const mine = [slot("crude", 3), slot("charcoal"), slot("canister", 2)];
    expect(rejection(craft(game({ inventory: mine }), "fuel"))).toBe("needsRefinery");
    const made = craft(game({ inventory: mine, buildings: [nearby("refinery")] }), "fuel").state;
    expect(made.inventory).toEqual([slot("fuel", 2)]);
  });
  it.each([7, 42])("seed %i: złoża są tylko tam, gdzie mówi mapa, a morze wyrzuca paliwo na każdy heks z brzegiem", (seed) => {
    const land = createLand(seed);
    zones.forEach(({ oil }, zone) => {
      const items = scatterField(land, zone), of = (kind: string) => items.filter((o) => o.kind === kind);
      expect(of("oilSeep").length, `ropa ${zone}`).toBe(oil ? 4 : 0);
      expect(of("washedCan").length + of("fuelDrum").length, `morze ${zone}`).toBe(zone === 1 ? 0 : 1);
      for (const o of [...of("oilSeep"), ...of("washedCan"), ...of("fuelDrum")]) expect(items.some((p) => p !== o && p.radius > 0 && Math.hypot(p.x - o.x, p.z - o.z) < p.radius + 1)).toBe(false);
    });
  }, 60_000);
  it("na dolnym poziomie bunkra stoją dwie beczki paliwa", () => {
    for (let seed = 1; seed <= 60; seed++) sites.forEach(({ kind }, site) => {
      const interior = createInterior(seed, site), drums = furnish(interior).filter((o) => o.kind === "fuelDrum");
      expect(drums.length, `seed ${seed}, miejsce ${site}`).toBe(kind === "bunker" ? 2 : 0);
      for (const o of drums) { expect(interior.isLow(o)).toBe(true); expect(interior.margin(o)).toBeGreaterThan(0.4); }
    });
  });
});
