import { describe, expect, it } from "vitest";
import { consume, hold, wait } from "../src/game/actions";
import { items, type ItemId } from "../src/game/data/items";
import { SLOTS } from "../src/game/data/balance";
import { bagUsed, countIn, countItem, holdable, packed } from "../src/game/effects";
import { sufferBite } from "../src/game/fight";
import { fits, sideOf } from "../src/game/hands";
import { loadGame, SAVE_VERSION } from "../src/game/save";
import { pickUp, readyShooter, shoot } from "../src/game/shooting";
import type { GameState } from "../src/game/state";
import { createHandheld } from "../src/models/handheld";
import { eventsOf, game, rejection } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const load = (state: object, version = SAVE_VERSION) => loadGame({ getItem: () => JSON.stringify({ version, state }), setItem: () => {}, removeItem: () => {} });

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
    const state = game({ inventory: [slot("coconut", 2), slot("stick", 3), slot("mango"), slot("water"), slot("sack")] });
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
    for (const id of ["water", "sack"] as const) expect(rejection(hold(state, id))).toBe("cantHold");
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
