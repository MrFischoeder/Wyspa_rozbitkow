import { describe, expect, it } from "vitest";
import { items, type ItemId } from "../src/game/data/items";
import { recipes } from "../src/game/data/recipes";
import { edged, mends, UPKEEP } from "../src/game/data/upkeep";
import { hitCreature } from "../src/game/fight";
import { needsList } from "../src/game/parts";
import { bite, conditionOf, heldTool, hone, honeProblem, mend, mendProblem, wearsOut, worthMending } from "../src/game/upkeep";
import { countItem } from "../src/game/turn";
import type { InventorySlot } from "../src/game/state";
import { game, seeds } from "./helpers";

const ids = Object.keys(items) as ItemId[];
const bag = (...inventory: InventorySlot[]) => game({ inventory, position: { x: 0, z: 0 } });
const shop = (...inventory: InventorySlot[]) => ({ ...bag(...inventory), buildings: [{ id: "workshop" as const, zone: 0, x: 1, z: 0, turn: 0 }] });

describe("stan narzędzi i broni", () => {
  it("naprawia się tylko to, co się zużywa, i taniej, niż kosztuje nowa rzecz", () => {
    for (const id of [...edged, ...Object.keys(mends)] as ItemId[]) expect(wearsOut(id), id).toBe(true);
    for (const id of ids.filter(wearsOut)) if (id !== "needle") expect(mends[id], id).toBeDefined();
    for (const [id, needs] of Object.entries(mends)) {
      // Tych nie da się zrobić, tylko znaleźć.
      if (["lighter", "kevlar", "cuirass", "morion"].includes(id)) continue;
      const count = needsList(needs).reduce((sum, [, n]) => sum + n, 0), recipe = Object.values(recipes).find(({ result }) => result.kind === "item" && result.id === id)!;
      expect(count, id).toBeLessThan(needsList(recipe.requirements).reduce((sum, [, n]) => sum + n, 0));
    }
  });
  it("tępa broń bije słabiej, ale nigdy nie jest bezużyteczna", () => {
    expect(bite(300)).toBe(UPKEEP.keen);
    expect(bite(UPKEEP.full)).toBe(1);
    expect(bite(UPKEEP.dull)).toBe(1);
    expect(bite(1)).toBeGreaterThanOrEqual(UPKEEP.weakest);
    const hurt = (wear: number) => seeds(40).reduce((sum, rng) => sum + hitCreature({ ...bag({ id: "spear", quantity: 1, wear }), hand: "spear", rng }, { id: 0, kind: "wildBoar" }).state.hunted[0]![0]!.hurt, 0);
    expect(hurt(85) / hurt(0)).toBeCloseTo(bite(15), 1);
  });
  it("w ręce liczy się najbardziej zniszczona sztuka, a pochodnia nie ma stanu", () => {
    expect(heldTool({ ...bag({ id: "knife", quantity: 1, wear: 10 }, { id: "knife", quantity: 1, wear: 70 }), hand: "knife" })).toEqual({ id: "knife", condition: 30 });
    expect(heldTool({ ...bag({ id: "torch", quantity: 1 }), offhand: "torch" })).toBeNull();
    expect(heldTool(bag())).toBeNull();
  });
});

describe("ostrzenie i naprawa", () => {
  it("kamień ostrzy wszędzie, ale tylko do pewnego stanu", () => {
    const state = bag({ id: "axe", quantity: 1, wear: 90 }, { id: "stone", quantity: 3 });
    const once = hone(state, 0).state, twice = hone(once, 0).state;
    expect(conditionOf(once.inventory[0]!)).toBe(10 + UPKEEP.hone);
    expect(conditionOf(twice.inventory[0]!)).toBe(UPKEEP.honeTo);
    expect(countItem(twice, "stone")).toBe(1);
    expect(honeProblem(twice, 0)).toBe("notWorn");
    expect(hone(twice, 0).state).toBe(twice);
    expect(state.inventory[0]!.wear).toBe(90);
  });
  it("bez kamienia i bez ostrza nic z tego", () => {
    expect(honeProblem(bag({ id: "axe", quantity: 1, wear: 90 }), 0)).toBe("missingMaterials");
    expect(honeProblem(bag({ id: "hammer", quantity: 1, wear: 90 }, { id: "stone", quantity: 3 }), 0)).toBe("missingItem");
    expect(honeProblem(bag(), 4)).toBe("missingItem");
  });
  it("naprawa wymaga warsztatu i materiałów, a przywraca pełny stan", () => {
    const parts = [{ id: "stick" as const, quantity: 2 }, { id: "twine" as const, quantity: 2 }], worn = { id: "axe" as const, quantity: 1, wear: 50 };
    expect(mendProblem(bag(worn, ...parts), 0)).toBe("needsWorkshop");
    expect(mendProblem(shop(worn), 0)).toBe("missingMaterials");
    expect(mendProblem(shop({ ...worn, wear: 5 }, ...parts), 0)).toBe("notWorn");
    const { state, events } = mend(shop(worn, ...parts), 0);
    expect(state.inventory[0]!.wear).toBe(0);
    expect([countItem(state, "stick"), countItem(state, "twine")]).toEqual([1, 1]);
    expect(events).toContainEqual({ type: "toolMended", itemId: "axe", condition: 100, honed: false });
  });
  it("metalowe narzędzie naprawia się metalem i zostaje metalowe", () => {
    const { state } = mend(shop({ id: "axe", quantity: 1, wear: -120, make: "metal" }, { id: "metal", quantity: 1 }), 0);
    expect(conditionOf(state.inventory[0]!)).toBe(280);
    expect(worthMending({ id: "axe", quantity: 1, wear: -200 })).toBe(false);
  });
});
