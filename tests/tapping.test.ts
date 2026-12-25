import { describe, expect, it } from "vitest";
import { craft, gather } from "../src/game/actions";
import { TAP } from "../src/game/data/balance";
import type { ItemId } from "../src/game/data/items";
import { islands, placeIslands, zones } from "../src/game/data/zones";
import { rollLayout } from "../src/game/layout";
import { sapIn } from "../src/game/tapping";
import { countItem } from "../src/game/turn";
import type { GameState } from "../src/game/state";
import { createLand } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";
import { game, nearby, rejection } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const tree = { id: 7, kind: "rubberTree", zone: 0 } as const;
const later = (state: GameState, minutes: number): GameState => ({ ...state, day: state.day + Math.floor((state.minute + minutes) / 1440), minute: (state.minute + minutes) % 1440 });

describe("kauczuk", () => {
  it("nacięte drzewo z kubkiem daje sok z czasem, a drzewo i kubek zostają", () => {
    const start = game({ minute: 600, inventory: [slot("knife"), slot("coconutCup")] });
    expect(rejection(gather({ ...start, inventory: [slot("coconutCup")] }, tree))).toBe("needsKnife");
    expect(rejection(gather({ ...start, inventory: [slot("knife")] }, tree))).toBe("needsCup");
    const hung = gather(start, tree).state;
    expect([countItem(hung, "coconutCup"), sapIn(hung, 0, 7), hung.gathered[0] ?? []]).toEqual([0, 0, []]);
    expect(rejection(gather(later(hung, TAP.minutes - 60), tree))).toBe("sapSlow");
    expect(sapIn(later(hung, TAP.minutes * 2 + 5), 0, 7)).toBe(2);
    const full = later(hung, TAP.minutes * 30), taken = gather(full, tree).state;
    expect([countItem(taken, "latex"), sapIn(taken, 0, 7)]).toEqual([TAP.holds, 0]);
    expect(rejection(gather(taken, tree))).toBe("sapSlow");
  });
  it("sok gęstnieje nad ogniskiem na kauczuk, a kauczuk wypalony w ogniu to guma", () => {
    const raw = craft(game({ inventory: [slot("latex", 4), slot("stick", 2)], buildings: [nearby("campfire")] }), "rawRubber").state;
    expect(countItem(raw, "rawRubber")).toBe(1);
    const made = craft(game({ inventory: [slot("rawRubber")], buildings: [nearby("campfire")] }), "rubber").state;
    expect(countItem(made, "rubber")).toBe(1);
  });
  it("kauczukowce rosną na głównej wyspie", () => {
    for (const wide of [false, true]) {
      if (wide) placeIslands(rollLayout(7));
      const land = createLand(7), at = (kind: string) => new Set(zones.flatMap(({ island }, zone) => (scatterField(land, zone).filter((o) => o.kind === kind).length > 1 ? [islands[island]!.name] : [])));
      expect(at("rubberTree").has(islands[zones[0]!.island]!.name)).toBe(true);
    }
  }, 60_000);
});
