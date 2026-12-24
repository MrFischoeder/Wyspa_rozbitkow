import { expect, it } from "vitest";
import { goalsOf, nextGoal } from "../src/game/goals";
import { newGame } from "../src/game/state";

it("cele prowadzą od noża do wezwania pomocy i odhaczają się same", () => {
  const fresh = newGame(7), place = { zone: 0, x: 0, z: 0, turn: 0 };
  expect(nextGoal(fresh)!.text).toBe("Zrób nóż.");
  expect(goalsOf(fresh).at(-1)!.text).toContain("Wezwij pomoc");
  expect(goalsOf(fresh).every(({ done }) => !done)).toBe(true);
  // Zrobiona siekiera nie zasłania ogniska, które gracz pominął.
  expect(nextGoal({ ...fresh, milestones: ["knife", "axe"] })!.text).toBe("Rozpal ognisko.");
  const all = goalsOf(fresh).length;
  const late = { ...fresh, milestones: ["knife", "fire", "axe", "hammer", "camp", "workshop", "kiln", "forge", "electrics"] as never, buildings: [{ id: "solar" as const, ...place }, { id: "radio" as const, ...place }] };
  expect(goalsOf(late).filter(({ done }) => done)).toHaveLength(all - 2);
  expect(nextGoal(late)!.text).toBe("Postaw maszt radiowy.");
  expect(nextGoal({ ...late, buildings: [...late.buildings, { id: "tower", ...place }], status: "won" })).toBeNull();
});
