import { describe, expect, it } from "vitest";
import { nextCastaway } from "../src/game/castaway";
import { consume, drop, hold, sling, wait } from "../src/game/actions";
import { items, type ItemId } from "../src/game/data/items";
import { SLOTS } from "../src/game/data/balance";
import { bagUsed, countIn, countItem, holdable, packed, slungOf } from "../src/game/effects";
import { sufferBite } from "../src/game/fight";
import { fits, sideOf, slings } from "../src/game/hands";
import { loadGame, SAVE_VERSION } from "../src/game/save";
import { pickUp, readyShooter, shoot } from "../src/game/shooting";
import type { GameState } from "../src/game/state";
import { createHandheld } from "../src/models/handheld";
import { eventsOf, game, rejection } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const load = (state: object, version = SAVE_VERSION) => loadGame({ getItem: () => JSON.stringify({ version, state }), setItem: () => {}, removeItem: () => {} });

describe("plecy", () => {
  const state = game({ inventory: [slot("axe"), slot("bow"), slot("needle"), slot("mango")] });
  it("duże narzędzie wisi na plecach i nie zajmuje plecaka, a drobiazgi i jedzenie tam nie pasują", () => {
    const hung = sling(state, 0).state;
    expect(slungOf(hung)?.id).toBe("axe");
    expect([bagUsed(state), bagUsed(hung)]).toEqual([4, 3]);
    expect(countItem(hung, "axe")).toBe(1);
    expect(packed(hung).some(({ id }) => id === "axe")).toBe(false);
    for (const index of [2, 3]) expect(rejection(sling(state, index))).toBe("cantSling");
    expect(rejection(sling(state, null))).toBe("missingItem");
    // Miejsce jest jedno: druga rzecz zastępuje pierwszą.
    const other = sling(hung, 1).state;
    expect([slungOf(other)?.id, bagUsed(other), other.inventory.filter(({ back }) => back).length]).toEqual(["bow", 3, 1]);
    expect(slungOf(sling(other, null).state)).toBeNull();
    expect(slungOf(load(hung)!)?.id).toBe("axe");
    for (const id of Object.keys(items) as ItemId[]) if (slings(id)) expect(holdable(id) && items[id].stack === 1, id).toBe(true);
  });
  it("rzecz z pleców zamienia się miejscem z dużą bronią w ręce", () => {
    const ready = hold(sling(state, 0).state, "bow").state;
    expect([ready.hand, slungOf(ready)?.id]).toEqual(["bow", "axe"]);
    const swapped = hold(ready, "axe").state;
    expect([swapped.hand, slungOf(swapped)?.id, bagUsed(swapped)]).toEqual(["axe", "bow", 2]);
    // Rzecz z ręki można powiesić, a wtedy ręka jest pusta.
    const free = sling(ready, 1).state;
    expect([free.hand, slungOf(free)?.id]).toEqual([null, "bow"]);
  });
  it("z dwóch takich samych narzędzi jedno jest w ręce, a drugie na plecach, i zużywa się to z ręki", () => {
    const two = game({ inventory: [{ id: "axe", quantity: 1, wear: 50 }, { id: "axe", quantity: 1, wear: 10 }] });
    const both = sling(hold(two, "axe").state, 1).state;
    expect([both.hand, slungOf(both)?.wear, bagUsed(both)]).toEqual(["axe", 10, 0]);
    const turned = hold(both, "axe", "right", undefined, true).state;
    expect([turned.hand, slungOf(turned)?.wear]).toEqual(["axe", 50]);
    expect(hold(sling(two, 0).state, "axe").state.inventory.find(({ back }) => back)?.wear).toBe(50);
  });
  it("odłożona, wyrzucona i odziedziczona rzecz nie wisi już na plecach", () => {
    expect(slungOf(drop(sling(state, 0).state, "axe", { x: 0, y: 0, z: 0 }).state)).toBeNull();
    const next = nextCastaway(sling(state, 0).state, { zone: 0, x: 0, z: 0, turn: 0 });
    expect(next.stores.at(-1)!.items.some(({ back }) => back)).toBe(false);
  });
});

describe("dwie ręce", () => {
  it("pochodnia mieści się w dłoni z łukiem, w dowolnej kolejności, a kusza i tarcza dalej zajmują obie", () => {
    const state = game({ inventory: [slot("bow"), slot("crossbow"), slot("torch"), slot("woodShield")] });
    expect(hold(hold(state, "torch").state, "bow").state).toMatchObject({ hand: "bow", offhand: "torch" });
    const lit = hold(hold(state, "bow").state, "torch").state;
    expect(lit).toMatchObject({ hand: "bow", offhand: "torch" });
    expect(load(lit)).toMatchObject({ hand: "bow", offhand: "torch" });
    expect(hold(lit, "woodShield").state).toMatchObject({ hand: null, offhand: "woodShield" });
    expect(hold(lit, "crossbow").state).toMatchObject({ hand: "crossbow", offhand: null });
  });
  it("każdą rzecz poza wodą, plecakiem i ciężarami da się trzymać, a jedzenie i materiały w dowolnej ręce", () => {
    const state = game({ inventory: [slot("coconut", 2), slot("stick", 3), slot("mango"), slot("water"), slot("hidePack")] });
    const both = hold(hold(state, "coconut", "left").state, "stick", "right").state;
    expect(both).toMatchObject({ hand: "stick", offhand: "coconut" });
    expect(countIn(packed(both), "coconut")).toBe(1);
    // Jedyna sztuka przechodzi z ręki do ręki, a z dwóch każda ręka ma swoją.
    expect(hold(hold(state, "mango").state, "mango", "left").state).toMatchObject({ hand: null, offhand: "mango" });
    const twins = hold(hold(state, "coconut").state, "coconut", "left").state;
    expect(twins).toMatchObject({ hand: "coconut", offhand: "coconut" });
    expect(countIn(packed(twins), "coconut")).toBe(0);
    expect(load(twins)).toMatchObject({ hand: "coconut", offhand: "coconut" });
    expect(consume(twins, "coconut").state).toMatchObject({ hand: "coconut", offhand: null });
    for (const id of ["water", "hidePack"] as const) expect(rejection(hold(state, id))).toBe("cantHold");
    for (const id of Object.keys(items) as ItemId[]) if (holdable(id)) {
      expect(fits(id, sideOf(id)), id).toBe(true);
      expect(createHandheld(id, items[id].category === "food").getAttribute("position").count, id).toBeGreaterThan(8);
    }
  });

  it("broń idzie do prawej, a światło i tarcza do lewej", () => {
    let state: GameState = game({ inventory: [slot("axe"), slot("knife"), slot("woodShield"), slot("torch", 2)] });
    for (const id of ["axe", "woodShield"] as const) state = hold(state, id).state;
    expect(state).toMatchObject({ hand: "axe", offhand: "woodShield" });
    // Druga broń zamienia się z pierwszą, a pochodnia z tarczą.
    for (const id of ["knife", "torch"] as const) state = hold(state, id).state;
    expect(state).toMatchObject({ hand: "knife", offhand: "torch" });
    expect(rejection(hold(state, "axe", "left"))).toBe("wrongHand");
    expect(rejection(hold(state, "torch", "right"))).toBe("wrongHand");
    expect(hold(state, null, "left").state).toMatchObject({ hand: "knife", offhand: null });
    expect(sideOf("shell")).toBe("right");
  });

  it("broń oburęczna opróżnia drugą rękę", () => {
    const state = hold(hold(game({ inventory: [slot("bow"), slot("woodShield")] }), "woodShield").state, "bow").state;
    expect(state).toMatchObject({ hand: "bow", offhand: null });
    expect(hold(state, "woodShield").state).toMatchObject({ hand: null, offhand: "woodShield" });
  });

  it("rzecz w ręce zwalnia miejsce w plecaku, a wraca tylko wtedy, gdy się zmieści", () => {
    const full = game({ inventory: [slot("axe"), slot("woodShield"), ...Array.from({ length: SLOTS.pockets - 2 }, () => slot("knife"))] });
    expect(bagUsed(full)).toBe(SLOTS.pockets);
    const armed = hold(hold(full, "axe").state, "woodShield").state;
    expect(bagUsed(armed)).toBe(SLOTS.pockets - 2);
    expect(packed(armed).some(({ id }) => id === "axe" || id === "woodShield")).toBe(false);
    expect(countItem(armed, "axe")).toBe(1);
    const stuffed = { ...armed, inventory: [...armed.inventory, slot("knife"), slot("knife")] };
    expect(rejection(hold(stuffed, null))).toBe("inventoryFull");
    // Zamiana jednej rzeczy na drugą nie potrzebuje wolnego miejsca.
    expect(hold(stuffed, "knife").state.hand).toBe("knife");
  });

  it("tarcza osłabia cios i się niszczy", () => {
    let bare = 0, covered = 0;
    for (let rng = 1; rng < 40; rng++) {
      const state = game({ rng, inventory: [slot("woodShield")] });
      bare += 100 - sufferBite(state, "jaguar").state.health;
      const hit = sufferBite({ ...state, offhand: "woodShield" }, "jaguar").state;
      covered += 100 - hit.health;
      expect(hit.inventory[0]!.wear).toBe(items.woodShield.wear!.hit);
    }
    expect(covered / bare).toBeGreaterThan(0.45);
    expect(covered / bare).toBeLessThan(0.65);
    expect(sufferBite(game({ offhand: "woodShield", inventory: [{ ...slot("woodShield"), wear: 98 }] }), "jaguar").state).toMatchObject({ offhand: null, inventory: [] });
  });

  it("pochodnia pali się w lewej ręce także wtedy, gdy prawa trzyma siekierę, a rzuca się nią z pustą prawą", () => {
    const lit = game({ site: 0, light: 30, hand: "axe", offhand: "torch", inventory: [slot("axe")] });
    expect(wait(lit, 10).state.light).toBe(20);
    expect(readyShooter(lit)).toBeNull();
    const thrown = shoot({ ...lit, hand: null });
    expect(eventsOf(thrown, "shot")[0]).toMatchObject({ itemId: "torch" });
    expect(thrown.state.offhand).toBeNull();
  });

  it("rzucona włócznia wraca do pustej ręki mimo pełnego plecaka", () => {
    const inventory = Array.from({ length: SLOTS.pockets }, () => slot("knife")), state = game({ inventory, dropped: [{ itemId: "spear", site: null, x: 0, y: 0, z: 0 }] });
    expect(pickUp(state, 0).state.hand).toBe("spear");
    expect(rejection(pickUp({ ...state, hand: "knife", inventory: [...inventory, slot("knife")] }, 0))).toBe("inventoryFull");
  });

  it("w starym zapisie światło przechodzi do lewej ręki", () => {
    const { offhand: _gone, ...old } = game({ hand: "torch" as ItemId, light: 20 });
    expect(load(old, 62)).toMatchObject({ hand: null, offhand: "torch" });
    expect(load({ ...old, hand: "axe", inventory: [slot("axe")] }, 62)).toMatchObject({ hand: "axe", offhand: null });
    expect(load(game({ hand: "torch", light: 20 }))).toBeNull();
    expect(load(game({ offhand: "axe", inventory: [slot("axe")] }))).toBeNull();
  });
});
