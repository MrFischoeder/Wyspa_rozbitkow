import { describe, expect, it } from "vitest";
import { craft, gather } from "../src/game/actions";
import { gatherNodes } from "../src/game/data/nodes";
import { hulks } from "../src/game/data/hulks";
import { countItem } from "../src/game/turn";
import { bearing, facingName, homeOf } from "../src/ui/compass";
import type { ItemId } from "../src/game/data/items";
import { game } from "./helpers";
import { worldOf } from "./world";
import { rollLayout } from "../src/game/layout";
import { placeIslands } from "../src/game/data/zones";

// Wraki z drugiej połowy listy leżą tylko na większych wyspach.
placeIslands(rollLayout(7));

const slot = (id: ItemId) => ({ id, quantity: 1 });

describe("kompas", () => {
  it("pokazuje strony świata tak samo jak podpowiedzi: północ to -z, a wschód to +x", () => {
    // Kamera patrzy w stronę (-sin, -cos) swojego kąta.
    for (const [yaw, name] of [[0, "północ"], [-Math.PI / 2, "wschód"], [Math.PI, "południe"], [-Math.PI, "południe"], [Math.PI / 2, "zachód"], [7 * Math.PI + Math.PI / 4, "południowy wschód"]] as const) expect(facingName(yaw), String(yaw)).toBe(name);
    expect([bearing(0, -5), bearing(5, 0)]).toEqual([0, Math.PI / 2]);
  });
  it("wskazuje najbliższy dach gracza", () => {
    const shelter = { id: "shelter" as const, zone: 0, x: 10, z: 0, turn: 0 };
    expect(homeOf(game(), { x: 0, z: 0 })).toBeNull();
    expect(homeOf(game({ buildings: [{ ...shelter, x: 90 }, shelter] }), { x: 0, z: 0 })).toBe(shelter);
  });
  it.each([1, 7, 42])("leży przy każdym wraku statku i samolotu: seed %i", (seed) => {
    const { itemsOf } = worldOf(seed);
    for (const zone of new Set(hulks.map((one) => one.zone))) expect(itemsOf(zone).filter(({ kind }) => kind === "compassCase").length, String(zone)).toBe(hulks.filter((one) => one.zone === zone && one.kind !== "container").length);
    expect(gatherNodes.compassCase.regrowDays).toBeUndefined();
    expect(countItem(gather(game({ inventory: [] }), { id: 1, kind: "compassCase" }).state, "compass")).toBe(1);
  });
  it("da się go zrobić przy kuźni", () => {
    const forge = { id: "forge" as const, zone: 0, x: 0, z: 0, turn: 0 };
    expect(countItem(craft(game({ position: { x: 0, z: 0 }, buildings: [forge], inventory: [slot("metal"), slot("needle"), slot("plank"), slot("pliers")] }), "compass").state, "compass")).toBe(1);
  });
});
