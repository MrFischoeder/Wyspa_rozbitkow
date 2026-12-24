import { describe, expect, it } from "vitest";
import { conditionOf, isArmour, protection } from "../src/game/armour";
import { paddle } from "../src/game/actions";
import { nextCastaway } from "../src/game/castaway";
import { items, type ItemId } from "../src/game/data/items";
import { putOn, takeOff } from "../src/game/dressing";
import { damage, type DamageCause } from "../src/game/effects";
import { hitCreature, sufferBite } from "../src/game/fight";
import { loadGame, saveGame } from "../src/game/save";
import type { Worn } from "../src/game/state";
import { bagUsed, countItem, takeTurn } from "../src/game/turn";
import { game, memoryStore, rejection, seeds } from "./helpers";

const full: Worn = { body: { id: "plateArmor", quantity: 1 }, head: { id: "helmet", quantity: 1 } };
const hurt = (worn: Worn | undefined, amount: number, cause: DamageCause) => { const { state, events } = takeTurn(game(worn ? { worn } : {}), {}, (turn) => damage(turn, amount, cause)); return { lost: 100 - state.health, state, events }; };

describe("pancerz", () => {
  it("zakłada się go i zdejmuje, a na sobie nie zajmuje miejsca", () => {
    const start = game({ inventory: [{ id: "stone", quantity: 2 }, { id: "barkArmor", quantity: 1, wear: 20 }, { id: "hideArmor", quantity: 1 }] });
    const one = putOn(start, 1).state, two = putOn(one, 1).state;
    expect(bagUsed(one)).toBe(bagUsed(start) - 1);
    expect(one.worn).toEqual({ body: { id: "barkArmor", quantity: 1, wear: 20 } });
    // Drugi pancerz na tułów zamienia się miejscem z pierwszym.
    expect(two.worn).toEqual({ body: { id: "hideArmor", quantity: 1 } });
    expect(two.inventory).toContainEqual({ id: "barkArmor", quantity: 1, wear: 20 });
    const off = takeOff(two, "body").state;
    expect([off.worn, countItem(off, "hideArmor")]).toEqual([undefined, 1]);
    expect(rejection(putOn(start, 0))).toBe("missingItem");
    expect(rejection(takeOff(off, "head"))).toBe("missingItem");
  });
  it("nie da się go zdjąć do pełnego plecaka", () => {
    expect(rejection(takeOff(game({ worn: full, inventory: Array.from({ length: 12 }, () => ({ id: "axe" as const, quantity: 1 })) }), "body"))).toBe("inventoryFull");
  });
  it("zmniejsza rany od ciosów, ale nie od wody, głodu i burzy", () => {
    expect(hurt(full, 50, "jaguar").lost).toBe(Math.round(50 * (1 - protection({ worn: full }) / 100)));
    for (const cause of ["drowning", "hunger", "storm", "worn"] as const) expect(hurt(full, 20, cause).lost, cause).toBe(20);
    expect(hurt(full, 1, "bat").lost).toBe(1);
    // Nawet najlepszy komplet zostawia co najmniej połowę rany.
    expect(protection({ worn: full })).toBeLessThanOrEqual(50);
  });
  it("zużywa się od ciosów, słabnie i w końcu pęka", () => {
    const worn = (wear: number): Worn => ({ body: { id: "hideArmor", quantity: 1, wear } });
    const once = hurt(worn(0), 10, "wildBoar").state.worn!.body!;
    expect(conditionOf(once)).toBe(100 - items.hideArmor.guard!.wear);
    expect(protection({ worn: worn(90) })).toBeLessThan(protection({ worn: worn(0) }));
    expect(hurt(worn(78), 10, "wildBoar").events).toContainEqual({ type: "toolWorn", itemId: "hideArmor" });
    const last = hurt(worn(98), 10, "wildBoar");
    expect(last.state.worn).toBeUndefined();
    expect(last.events).toContainEqual({ type: "toolBroke", itemId: "hideArmor" });
    expect(hurt(worn(0), 10, "storm").state.worn!.body!.wear ?? 0).toBe(0);
  });
  it("ugryzienie rani w nim słabiej niż bez niego", () => {
    const lost = (worn?: Worn) => seeds(30).reduce((sum, rng) => sum + 100 - sufferBite(game({ rng, ...(worn && { worn }) }), "jaguar").state.health, 0);
    expect(lost(full)).toBeLessThan(lost() * 0.6);
  });
  it("blacha męczy pływaka, a skóra nie", () => {
    const left = (worn?: Worn) => paddle(game({ swimming: true, stamina: 90, ...(worn && { worn }) }), 5, true).state.stamina;
    expect(left(full)).toBeLessThan(left());
    expect(left({ body: { id: "hideArmor", quantity: 1 } })).toBe(left());
  });
  it("tusza zostaje po jaguarze, a pancerz po poprzednim rozbitku", () => {
    expect(hitCreature(game({ hand: "spear", inventory: [{ id: "spear", quantity: 1 }], hunted: { 0: [{ id: 3, hurt: 84, day: 1 }] } }), { id: 3, kind: "jaguar" }).state.dropped[0]!.itemId).toBe("jaguarCarcass");
    const next = nextCastaway(game({ heirs: 0, worn: full, inventory: [] }), { zone: 0, x: 2, z: 0, turn: 0 });
    expect(next.worn).toBeUndefined();
    expect(next.stores[0]!.items.map(({ id }) => id)).toEqual(["plateArmor", "helmet"]);
  });
  it("zapis pamięta, co gracz ma na sobie, i odrzuca bzdury", () => {
    const disk = memoryStore(), state = game({ worn: full });
    saveGame(disk, state);
    expect(loadGame(disk)).toEqual(state);
    saveGame(disk, { ...state, worn: { head: { id: "plateArmor", quantity: 1 } } });
    expect(loadGame(disk)).toBeNull();
    expect((Object.keys(items) as ItemId[]).filter(isArmour)).toHaveLength(12);
  });
});
