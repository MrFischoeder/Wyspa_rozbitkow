import { describe, expect, it } from "vitest";
import { hold, wait } from "../src/game/actions";
import { items, type ItemId } from "../src/game/data/items";
import { SLOTS } from "../src/game/data/balance";
import { bagUsed, countItem, packed } from "../src/game/effects";
import { sufferBite } from "../src/game/fight";
import { sideOf } from "../src/game/hands";
import { loadGame, SAVE_VERSION } from "../src/game/save";
import { pickUp, readyShooter, shoot } from "../src/game/shooting";
import type { GameState } from "../src/game/state";
import { eventsOf, game, rejection } from "./helpers";

const slot = (id: ItemId, quantity = 1) => ({ id, quantity });
const load = (state: object, version = SAVE_VERSION) => loadGame({ getItem: () => JSON.stringify({ version, state }), setItem: () => {}, removeItem: () => {} });

describe("dwie ręce", () => {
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
