import { describe, expect, it } from "vitest";
import { drop, hold } from "../src/game/actions";
import { items, type ItemId } from "../src/game/data/items";
import { bagSlots, bagUsed, countItem, packed, useTool } from "../src/game/effects";
import { loadGame, saveGame } from "../src/game/save";
import type { GameState, InventorySlot } from "../src/game/state";
import { joinPile, splittable, putAway, splitPile, takeOut } from "../src/game/storage";
import { heldTool } from "../src/game/upkeep";
import { piles } from "../src/ui/piles";
import { game, memoryStore } from "./helpers";

const withThings = (inventory: InventorySlot[], more: Partial<GameState> = {}) => ({ ...game(), position: { x: 0, z: 0 }, hand: null, offhand: null, inventory, stores: [{ kind: "chest" as const, items: [], zone: 0, x: 1, z: 0, turn: 0 }], ...more }) as GameState;
const box = { kind: "store", index: 0 } as const;
const counts = (state: GameState) => piles(state.inventory).map(({ id, count, apart }) => `${id}:${count}${apart ? "*" : ""}`);

describe("rozdzielanie stosów", () => {
  it("wydziela sztuki do osobnego okienka, które zajmuje miejsce, a nowe rzeczy się do niego nie dokładają", () => {
    const all = withThings([{ id: "stone", quantity: 5 }]), two = splitPile(all, "stone", 2).state;
    expect(counts(two)).toEqual(["stone:3", "stone:2*"]);
    expect(bagUsed(two)).toBe(bagUsed(all) + 1);
    const taken = takeOut({ ...two, stores: [{ ...two.stores[0]!, items: [{ id: "stone", quantity: 1 }] }] }, box, "stone", 1).state;
    expect(counts(taken)).toEqual(["stone:4", "stone:2*"]);
    expect(countItem(taken, "stone")).toBe(6);
  });
  it("dzieli stos na pojedyncze sztuki, dopóki jest miejsce, i odkłada je z powrotem", () => {
    const each = splitPile(withThings([{ id: "stone", quantity: 5 }]), "stone", 1, { each: true }).state;
    expect(counts(each)).toEqual(["stone:1*", "stone:1*", "stone:1*", "stone:1*", "stone:1*"]);
    expect(new Set(each.inventory.map(({ apart }) => apart)).size).toBe(5);
    let back = each;
    for (const { apart } of each.inventory) back = joinPile(back, "stone", apart!).state;
    expect(counts(back)).toEqual(["stone:5"]);
  });
  it("gdy miejsca starcza tylko na jedno nowe okienko, reszta zostaje na stosie", () => {
    const others = (Object.keys(items) as ItemId[]).filter((id) => splittable(id) && id !== "stone").slice(0, bagSlots(withThings([])) - 2);
    const full = withThings([{ id: "stone", quantity: 5 }, ...others.map((id) => ({ id, quantity: 1 }))]), some = splitPile(full, "stone", 1, { each: true }).state;
    expect(bagUsed(some)).toBe(bagSlots(some));
    expect(counts(some).filter((one) => one.startsWith("stone"))).toEqual(["stone:4", "stone:1*"]);
    expect(splitPile(some, "stone", 1).events).toContainEqual({ type: "actionRejected", reason: "inventoryFull" });
  });
  it("uszkodzone narzędzie można wydzielić, wyrzucić albo wziąć do ręki zamiast innych", () => {
    const three = withThings([{ id: "knife", quantity: 1, wear: 10 }, { id: "knife", quantity: 1, wear: 80 }, { id: "knife", quantity: 1 }]);
    expect(heldTool(hold(three, "knife").state)!.condition).toBe(20);
    const own = splitPile(three, "knife", 1, { index: 0 }).state, { apart } = own.inventory.find((one) => one.apart)!;
    const held = hold(own, "knife", "right", apart).state;
    expect(heldTool(held)!.condition).toBe(90);
    expect(packed(held).map(({ wear }) => wear)).toEqual([80, undefined]);
    const turn = { state: structuredClone(held), events: [] };
    useTool(turn, "knife", 5);
    expect(turn.state.inventory.map(({ wear }) => wear)).toEqual([15, 80, undefined]);
    // Wyrzuca się dokładnie wskazaną sztukę.
    expect(drop(three, "knife", undefined, 1, false, { index: 1 }).state.inventory.map(({ wear }) => wear)).toEqual([10, undefined]);
    expect(drop(own, "knife", undefined, 1, false, { apart }).state.inventory.map(({ wear }) => wear)).toEqual([80, undefined]);
  });
  it("osobne okienko zostaje osobne w skrzyni i w zapisie", () => {
    const two = splitPile(withThings([{ id: "stone", quantity: 5 }]), "stone", 2).state, { apart } = two.inventory.find((one) => one.apart)!;
    const away = putAway(putAway(two, box, "stone", 3).state, box, "stone", 2, false, apart).state;
    expect(piles(away.stores[0]!.items).map(({ count, apart: own }) => [count, Boolean(own)])).toEqual([[3, false], [2, true]]);
    const back = takeOut(away, box, "stone", 2, false, away.stores[0]!.items.find((one) => one.apart)!.apart).state;
    expect(counts(back)).toEqual(["stone:2*"]);
    const store = memoryStore();
    saveGame(store, back);
    expect(loadGame(store)!.inventory).toEqual(back.inventory);
  });
  it("starsze jedzenie idzie do osobnego okienka pierwsze, a naczyń z wodą się nie dzieli", () => {
    const food = splitPile(withThings([{ id: "berries", quantity: 5, old: 2 }]), "berries", 2).state;
    expect(food.inventory.map(({ quantity, old }) => [quantity, old])).toEqual([[3, undefined], [2, 2]]);
    expect(splitPile(withThings([{ id: "bottle", quantity: 3 }]), "bottle", 1).events[0]).toMatchObject({ type: "actionRejected" });
  });
});
