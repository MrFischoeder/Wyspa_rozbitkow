import { describe, expect, it } from "vitest";
import { craft, gather, hold } from "../src/game/actions";
import { planCraft } from "../src/game/crafting";
import type { ItemId } from "../src/game/data/items";
import { LIGHT } from "../src/game/data/balance";
import { hitCreature } from "../src/game/fight";
import { crackShell, fireSource, isCold, KINDLE, kindling, lightHearth, lightTorch, type Kindling } from "../src/game/fire";
import type { GameState } from "../src/game/state";
import { loadGame, SAVE_KEY, saveGame } from "../src/game/save";
import { dropFinds, FINDS } from "../src/game/tides";
import { countItem, hasNearby } from "../src/game/turn";
import { findsOn } from "../src/world/finds";
import { createWalker } from "../src/world/walker";
import { eventsOf, game, memoryStore, rejection } from "./helpers";
import { worldOf } from "./world";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const holding = (bag: ReturnType<typeof slot>[], more: Partial<GameState> = {}) => game({ offhand: "torch", inventory: [slot("torch", 2), ...bag], ...more });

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
  const cold = (bag: ReturnType<typeof slot>[], more: Partial<GameState> = {}) => game({ inventory: bag, buildings: [{ id: "campfire", zone: 0, x: 1, z: 0, turn: 0, cold: true }], ...more });
  it("ognisko najpierw się układa, a pali się dopiero po rozpaleniu", () => {
    const { state } = craft(game({ inventory: [slot("stick", 7), slot("leaf"), slot("fish"), slot("sharpStick")] }), "campfire");
    expect(state.buildings).toMatchObject([{ id: "campfire", cold: true }]);
    expect([hasNearby(state, "campfire"), state.milestones.includes("fire"), rejection(craft(state, "cookedFish"))]).toEqual([false, game().milestones.includes("fire"), "needsCampfire"]);
    const lit = lightHearth(state, 0);
    expect(lit.events).toContainEqual({ type: "fireLit", source: "sticks" });
    expect([isCold(lit.state.buildings[0]!), countItem(lit.state, "leaf"), countItem(lit.state, "stick")]).toEqual([false, 0, 0]);
    expect(rejection(craft(lit.state, "cookedFish"))).toBeUndefined();
    expect(rejection(lightHearth(lit.state, 0))).toBe("notHere");
  });
  it("podpałką są liście, wióry, kora i hubka", () => {
    for (const [id, count] of Object.entries(kindling) as [Kindling, number][]) {
      expect(countItem(lightHearth(cold([slot(id, count), slot("matches")]), 0).state, id), id).toBe(0);
    }
    expect(rejection(lightHearth(cold([slot("matches")]), 0))).toBe("needsKindling");
    expect(rejection(lightHearth(cold([slot("shavings")]), 0))).toBe("needsFire");
    // Jedna porcja wiórów wystarczy i pod patyki, i na iskry.
    expect(rejection(lightHearth(cold([slot("shavings"), slot("fireSteel")]), 0))).toBeUndefined();
  });
  it("w burzy ogniska nie rozpali się patykami, ale zapałką tak", () => {
    const storm = { weather: "storm" as const };
    expect(rejection(lightHearth(cold([slot("shavings"), slot("stick", 4)], storm), 0))).toBe("tooWetForFire");
    expect(isCold(lightHearth(cold([slot("shavings"), slot("matches")], storm), 0).state.buildings[0]!)).toBe(false);
  });
  it("strugany patyk daje ostry patyk i wióry, także po drodze do pali", () => {
    const { state } = craft(game({ inventory: [slot("knife"), slot("stick")] }), "carveStick");
    expect([countItem(state, "sharpStick"), countItem(state, "shavings")]).toEqual([1, 3]);
  });
  it("zimne ognisko jest w zapisie, ale zimny warsztat już nie", () => {
    const store = memoryStore(), state = cold([]);
    saveGame(store, state);
    expect(loadGame(store)).toEqual(state);
    saveGame(store, { ...state, buildings: [{ ...state.buildings[0]!, id: "workshop" }] });
    expect(loadGame(store)).toBeNull();
  });
  it("suche liście ze starego zapisu stają się zwykłymi", () => {
    const store = memoryStore(), state = game({ inventory: [slot("leaf", 3)], stores: [{ kind: "chest", zone: 0, x: 3, z: 0, turn: 0, items: [slot("stone", 2)] }] });
    const old = JSON.parse(JSON.stringify(state)) as { inventory: { id: string; quantity: number }[]; stores: { items: { id: string; quantity: number }[] }[] };
    old.inventory.push({ id: "dryFrond", quantity: 4 });
    old.stores[0]!.items.push({ id: "dryFrond", quantity: 2 });
    store.setItem(SAVE_KEY, JSON.stringify({ version: 61, state: old }));
    const loaded = loadGame(store)!;
    expect(loaded.inventory).toEqual([slot("leaf", 7)]);
    expect(loaded.stores[0]!.items).toEqual([slot("stone", 2), slot("leaf", 2)]);
  });
  it("bez siekiery przycisk wybiera liść, a nie palmę obok", () => {
    const { land, itemsOf } = worldOf(7), items = [...itemsOf(0), ...findsOn(land, 0, itemsOf(0), { storms: 0, day: 1 })], walker = createWalker(land, items);
    for (const leaf of items.filter(({ kind }) => kind === "fallenFrond")) {
      const palm = items.filter(({ kind }) => kind === "palm").sort((a, b) => Math.hypot(a.x - leaf.x, a.z - leaf.z) - Math.hypot(b.x - leaf.x, b.z - leaf.z))[0]!, at = { x: (palm.x + leaf.x) / 2, z: (palm.z + leaf.z) / 2 };
      expect(walker.nearest(at, (kind) => kind !== "palm")?.kind).not.toBe("palm");
    }
    // Gdy nic innego nie ma w zasięgu, dalej wskazuje palmę.
    const lone = items.find((o) => o.kind === "palm" && !items.some((one) => one !== o && Math.hypot(one.x - o.x, one.z - o.z) < 5))!;
    expect(walker.nearest({ x: lone.x + lone.radius + 0.5, z: lone.z }, (kind) => kind !== "palm")?.kind).toBe("palm");
  });
  it("liście leżą pod stojącymi palmami i co kilka dni spadają nowe", () => {
    const { land, itemsOf } = worldOf(7), palms = itemsOf(0).filter(({ kind }) => kind === "palm"), on = (day: number, gone?: ReadonlySet<number>) => findsOn(land, 0, itemsOf(0), { storms: 0, day }, gone).filter(({ kind }) => kind === "fallenFrond");
    // Mniej więcej pod co trzecią palmą.
    expect(on(1).length / palms.length).toBeGreaterThan(0.25);
    expect(on(1).length / palms.length).toBeLessThan(0.35);
    for (const leaf of on(1)) expect(Math.min(...palms.map((o) => Math.hypot(o.x - leaf.x, o.z - leaf.z)))).toBeLessThan(4);
    const spots = (day: number) => on(day).map(({ x }) => x);
    const fresh = spots(2).filter((x) => !spots(1).includes(x)).length / on(2).length;
    expect(fresh).toBeGreaterThan(0.2);
    expect(fresh).toBeLessThan(0.35);
    // Ścięcie jednej palmy nie rusza liści pod innymi.
    const kept = on(1, new Set([palms[0]!.id])).map(({ x }) => x);
    expect(kept.every((x) => spots(1).includes(x))).toBe(true);
    expect(on(1, new Set(palms.map(({ id }) => id)))).toEqual([]);
    // Podniesiony liść wraca dopiero jako nowy, w innym miejscu.
    const state = structuredClone({ ...game(), day: 2, gathered: { 0: [FINDS.fronds + 1, FINDS.fronds + 2] } as Record<number, number[]> });
    dropFinds({ state, events: [] }, false);
    expect(state.gathered[0]).toEqual([FINDS.fronds + 1]);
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
    expect(hold(state, "shellBlade").state.hand).toBe("shellBlade");
  });
  it("w ręce starcza na jeden cios", () => {
    const { state, events } = hitCreature(game({ inventory: [slot("shellBlade")], hand: "shellBlade" }), { id: 1, kind: "wildBoar" });
    expect([countItem(state, "shellBlade"), state.hand]).toEqual([0, null]);
    expect(events).toContainEqual({ type: "toolBroke", itemId: "shellBlade" });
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

it("muszla trzymana w ręce rozbija się o skałę na ostrze, bez kamienia w plecaku", () => {
  const held = hold(game({ inventory: [slot("shell", 2)] }), "shell").state, { state } = crackShell(held);
  expect([countItem(state, "shell"), countItem(state, "shellBlade"), state.hand]).toEqual([1, 1, "shellBlade"]);
  expect(rejection(crackShell(game({ inventory: [slot("shell")] })))).toBe("missingItem");
  const { land, itemsOf } = worldOf(7), items = itemsOf(0), rock = items.find(({ kind }) => kind === "rock" || kind === "boulder")!, walker = createWalker(land, items);
  expect(walker.rockAt({ x: rock.x + rock.radius + 0.8, z: rock.z })).not.toBeNull();
  expect(walker.rockAt({ x: rock.x + 400, z: rock.z })).toBeNull();
});
