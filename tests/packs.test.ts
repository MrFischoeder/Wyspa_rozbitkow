import { describe, expect, it } from "vitest";
import { craft, drop, gather } from "../src/game/actions";
import { SLOTS } from "../src/game/data/balance";
import { items, type ItemId } from "../src/game/data/items";
import { newGame } from "../src/game/state";
import { bagRoom, bagSlots, bagUsed, countItem, wornPack } from "../src/game/turn";
import { game, rejection } from "./helpers";
import { worldOf } from "./world";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity }), axes = (count: number) => Array.from({ length: count }, () => slot("axe"));
const packs = (Object.keys(items) as ItemId[]).filter((id) => items[id].carry);

describe("plecaki", () => {
  it("nowa gra zaczyna się bez plecaka, a każdy kolejny mieści więcej", () => {
    expect([wornPack(newGame(1)), bagSlots(newGame(1))]).toEqual([null, SLOTS.pockets]);
    const sizes = packs.map((id) => bagSlots(game({ inventory: [slot(id)] })) - SLOTS.pockets);
    expect(sizes).toEqual([4, 6, 8, 10, 14]);
    for (const id of packs) expect([wornPack(game({ inventory: [slot(id)] })), bagUsed(game({ inventory: [slot(id)] }))]).toEqual([id, 0]);
  });
  it("liczy się tylko największy plecak, a mniejszy zajmuje miejsce jak zwykła rzecz", () => {
    const state = game({ inventory: [slot("sack"), slot("hidePack"), slot("palmBasket")] });
    expect([wornPack(state), bagSlots(state), bagUsed(state)]).toEqual(["hidePack", SLOTS.pockets + 14, 2]);
  });
  it("większy plecak da się wziąć przy pełnych rękach, a mniejszego już nie", () => {
    const full = game({ inventory: [slot("palmBasket"), ...axes(SLOTS.pockets + 6)] });
    expect([bagRoom(full, "axe"), bagRoom(full, "sack"), bagRoom(full, "hidePack")]).toEqual([0, 0, 1]);
    expect(bagRoom(game({ inventory: axes(SLOTS.pockets) }), "sack")).toBe(1);
  });
  it("noszony plecak można odłożyć, gdy rzeczy zmieszczą się w mniejszym", () => {
    const over = game({ inventory: [slot("sack"), slot("hidePack"), ...axes(SLOTS.pockets + 5)] }), fits = game({ inventory: [slot("sack"), slot("hidePack"), ...axes(SLOTS.pockets + 4)] });
    expect(rejection(drop(over, "hidePack"))).toBe("backpackInUse");
    expect(wornPack(drop(fits, "hidePack").state)).toBe("sack");
  });
  it("worek powiększa się skórą, a duży plecak szyje się ze skór", () => {
    const tools = [slot("knife"), slot("needle")], big = craft(game({ inventory: [...tools, slot("sack"), slot("hide"), slot("thread", 2)] }), "bigSack").state;
    expect([countItem(big, "sack"), wornPack(big)]).toEqual([0, "bigSack"]);
    expect(wornPack(craft(game({ inventory: [...tools, slot("hide", 4), slot("thread", 4), slot("rope")] }), "hidePack").state)).toBe("hidePack");
    expect(wornPack(craft(game({ inventory: [slot("leaf", 6), slot("twine", 2)] }), "palmBasket").state)).toBe("palmBasket");
  });
  it.each([1, 7, 42])("obok rozbitego statku leży jeden worek, do którego da się dojść: świat %i", (seed) => {
    const { land, itemsOf, walkerOn } = worldOf(seed), zone = land.fields.findIndex(({ wreck }) => wreck !== null), items = itemsOf(zone), sacks = items.filter(({ kind }) => kind === "oldSack"), ship = items.find(({ kind }) => kind === "wreck")!;
    expect(sacks).toHaveLength(1);
    expect(Math.hypot(sacks[0]!.x - ship.x, sacks[0]!.z - ship.z)).toBeLessThan(11);
    expect(walkerOn(zone).nearest({ x: sacks[0]!.x, z: sacks[0]!.z })?.kind).toBe("oldSack");
    for (let other = 0; other < land.fields.length; other++) if (other !== zone) expect(itemsOf(other).some(({ kind }) => kind === "oldSack")).toBe(false);
    expect(wornPack(gather(game(), { id: sacks[0]!.id, kind: "oldSack" }).state)).toBe("sack");
  });
});
