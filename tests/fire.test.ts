import { describe, expect, it } from "vitest";
import { craft, gather } from "../src/game/actions";
import { planCraft } from "../src/game/crafting";
import { LIGHT } from "../src/game/data/balance";
import { items, type ItemId } from "../src/game/data/items";
import { fireSource, KINDLE, lightTorch } from "../src/game/fire";
import type { GameState } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { eventsOf, game, rejection } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const holding = (bag: ReturnType<typeof slot>[], more: Partial<GameState> = {}) => game({ hand: "torch", inventory: [slot("torch", 2), ...bag], ...more });

describe("rozpalanie ognia", () => {
  it("pochodnię zapala każde źródło ognia, a zużywa się tylko ono", () => {
    const cases = [[[slot("stick", 3)], "sticks", "stick", 1], [[slot("matches", 3)], "matches", "matches", 2], [[slot("fireSteel"), slot("tinder", 2)], "fireSteel", "tinder", 1], [[slot("lighter")], "lighter", "lighter", 1]] as const;
    for (const [bag, source, left, count] of cases) {
      const { state, events } = lightTorch(holding([...bag]));
      expect(events, source).toContainEqual({ type: "torchLit", left: 1, source });
      expect([state.light, countItem(state, "torch"), countItem(state, left)], source).toEqual([LIGHT.torch, 1, count]);
    }
    const camp = [{ id: "campfire" as const, zone: 0, x: 1, z: 0, turn: 0 }], byFire = lightTorch(holding([slot("matches")], { buildings: camp }));
    expect(eventsOf(byFire, "torchLit")[0]).toMatchObject({ source: "hearth" });
    expect(countItem(byFire.state, "matches")).toBe(1);
  });
  it("bez źródła ognia się nie zapali, a palącej się nie trzeba zapalać", () => {
    expect(rejection(lightTorch(holding([])))).toBe("needsFire");
    expect(rejection(lightTorch(holding([slot("fireSteel")])))).toBe("needsFire");
    expect(rejection(lightTorch(holding([slot("matches")], { light: 20 })))).toBe("missingItem");
    expect(rejection(lightTorch(holding([slot("matches")], { swimming: true })))).toBe("swimming");
  });
  it("patyki trwają najdłużej, a w burzy nie działają pod gołym niebem", () => {
    expect(Math.max(...Object.values(KINDLE.work))).toBe(KINDLE.work.sticks);
    const storm = { weather: "storm" as const };
    expect(rejection(lightTorch(holding([slot("stick", 5)], storm)))).toBe("tooWetForFire");
    expect(lightTorch(holding([slot("stick", 5)], { ...storm, site: 0 })).state.light).toBe(LIGHT.torch);
    expect(fireSource(holding([slot("stick", 5), slot("matches")], storm))).toBe("matches");
  });
  it("ognisko rozpala się patykami, które w nim spłoną, a w burzy zapałką", () => {
    const bag = [slot("stick", 4), slot("stone", 6), slot("leaf", 2)], dry = craft(game({ inventory: [...bag, slot("matches", 2)] }), "campfire");
    expect(dry.events).toContainEqual({ type: "fireLit", source: "sticks" });
    expect([dry.state.buildings.length, countItem(dry.state, "matches")]).toEqual([1, 2]);
    expect(rejection(craft(game({ weather: "storm", inventory: bag }), "campfire"))).toBe("tooWetForFire");
    expect(countItem(craft(game({ weather: "storm", inventory: [...bag, slot("matches", 2)] }), "campfire").state, "matches")).toBe(1);
  });
  it("zapalniczka starcza na 20 razy, a krzesiwo i hubkę robi się samemu", () => {
    let state = holding([slot("lighter")]);
    for (let i = 0; i < 20; i++) state = lightTorch({ ...state, light: 0, stamina: 100, inventory: [...state.inventory.filter(({ id }) => id !== "torch"), slot("torch")] }).state;
    expect(countItem(state, "lighter")).toBe(0);
    expect(countItem(craft(game({ inventory: [slot("scrap"), slot("stone")] }), "fireSteel").state, "fireSteel")).toBe(1);
    expect(countItem(craft(game({ inventory: [slot("bark"), slot("fiber")] }), "tinder").state, "tinder")).toBe(3);
  });
});

describe("ostrze z muszli", () => {
  it("rozbija się muszlę kamieniem, a kamień zostaje", () => {
    const { state } = craft(game({ inventory: [slot("shell"), slot("stone")] }), "shellBlade");
    expect([countItem(state, "shellBlade"), countItem(state, "stone"), countItem(state, "shell")]).toEqual([1, 1, 0]);
    expect(rejection(craft(game({ inventory: [slot("shell")] }), "shellBlade"))).toBe("missingTools");
    expect(items.shellBlade.hold).toBeUndefined();
  });
  it("zastępuje nóż przy zbieraniu i robieniu rzeczy, ale tylko raz", () => {
    const reeds = { id: 1, kind: "reedBed" as const }, cut = gather(game({ inventory: [slot("shellBlade", 2)] }), reeds);
    expect([countItem(cut.state, "shellBlade"), countItem(cut.state, "reed") > 0]).toEqual([1, true]);
    expect(rejection(gather(game({ inventory: [] }), reeds))).toBe("needsKnife");
    const fiber = craft(game({ inventory: [slot("shellBlade"), slot("agave", 2)] }), "agaveFiber");
    expect([countItem(fiber.state, "agaveFiber"), countItem(fiber.state, "shellBlade")]).toEqual([2, 0]);
    expect(planCraft(game({ inventory: [slot("agave", 2)] }), "agaveFiber").tools).toEqual(["knife"]);
  });
  it("prawdziwy nóż ma pierwszeństwo", () => {
    const { state } = gather(game({ inventory: [slot("shellBlade"), slot("knife")] }), { id: 1, kind: "reedBed" });
    expect(countItem(state, "shellBlade")).toBe(1);
    expect(state.inventory.find(({ id }) => id === "knife")!.wear).toBeGreaterThan(0);
  });
});
