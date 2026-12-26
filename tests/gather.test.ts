import { describe, expect, it } from "vitest";
import { gather } from "../src/game/actions";
import { SLOTS } from "../src/game/data/balance";
import { newGame, type GameState } from "../src/game/state";
import { game, seeds, tools } from "./helpers";
import { worldOf } from "./world";
import { countItem } from "../src/game/turn";

const palm = { id: 5, kind: "palm" } as const, shell = { id: 6, kind: "shell" } as const;

describe("zbieranie rzeczy z mapy", () => {
  it("rąbanie męczy i daje drewno, a podnoszenie prawie nic", () => {
    const state = { ...newGame(1), hand: "axe" as const, inventory: tools }, chopped = gather(state, palm).state, picked = gather(state, shell).state;
    expect(chopped.minute).toBe(state.minute);
    expect(chopped.stamina).toBeLessThan(picked.stamina - 5);
    expect(chopped.dropped.filter(({ itemId }) => itemId === "trunk")).toHaveLength(1);
    expect(picked.minute).toBe(state.minute);
    expect(countItem(picked, "shell")).toBe(1);
    expect(state.gathered).toEqual({});
  });
  it("tej samej rzeczy nie da się zabrać dwa razy", () => {
    const { state } = gather({ ...newGame(1), hand: "axe", inventory: tools }, palm), again = gather(state, palm);
    expect(again.events).toEqual([{ type: "actionRejected", reason: "alreadyGathered" }]);
    expect(again.state).toBe(state);
  });
  it("bez siekiery nie ma pni, a ścięte drzewo leży na ziemi razem z gałęziami i liśćmi", () => {
    const bare = newGame(1), ready = { ...bare, hand: "axe" as const, inventory: tools }, tree = { id: 7, kind: "tree" } as const;
    expect(gather(bare, tree).events).toEqual([{ type: "actionRejected", reason: "needsAxe" }]);
    const lies = (state: GameState, id: string) => state.dropped.filter(({ itemId }) => itemId === id).reduce((sum, { quantity = 0 }) => sum + quantity, 0);
    expect(lies(gather(ready, tree).state, "branch")).toBeGreaterThan(0);
    expect(lies(gather(ready, palm).state, "leaf")).toBeGreaterThan(3);
    expect(lies(gather(ready, tree).state, "leaf") + lies(gather(ready, tree).state, "coconut")).toBe(0);
    // Nic nie trafia do plecaka, więc pełny plecak nie przeszkadza.
    const full = { ...bare, hand: "axe" as const, inventory: [...tools, ...Array.from({ length: SLOTS.pockets - 4 }, () => tools[1]!)] }, result = gather(full, tree);
    expect([lies(result.state, "trunk") >= 2, result.state.inventory.length]).toEqual([true, full.inventory.length]);
  });
  it("nóż daje +1 do lian i liści, a drugi taki sam nic nie dodaje (błąd 7)", () => {
    const base = newGame(1), knife = { id: "knife" as const, quantity: 1 };
    const vine = (count: number) => countItem(gather({ ...base, inventory: Array.from({ length: count }, () => knife) }, { id: 8, kind: "vine" }).state, "vine");
    expect([vine(1) - vine(0), vine(2) - vine(0)]).toEqual([1, 1]);
  });
  it("ryby biorą w połowie prób, a z wędką o 25 punktów częściej", () => {
    const rate = (rod: boolean) => seeds(3000).filter((rng) => {
      const state = { ...newGame(1), rng, inventory: rod ? [{ id: "fishingRod" as const, quantity: 1 }] : [] };
      const result = gather(state, { id: 9, kind: "fish" });
      expect(result.state.minute).toBe(state.minute);
      const caught = countItem(result.state, "fish") > 0;
      // Nieudany połów zostawia ławicę na miejscu.
      expect(result.state.gathered[0] ?? []).toEqual(caught ? [9] : []);
      return caught;
    }).length / 3000;
    expect(rate(false)).toBeCloseTo(0.5, 1);
    expect(rate(true)).toBeCloseTo(0.75, 1);
  });
  it("przy pełnym ekwipunku rzecz zostaje na mapie", () => {
    const full = { ...newGame(1), inventory: Array.from({ length: SLOTS.pockets }, () => ({ id: "knife" as const, quantity: 1 })) };
    const result = gather(full, shell);
    expect(result.events).toEqual([{ type: "actionRejected", reason: "inventoryFull" }]);
    expect(result.state.gathered).toEqual({});
  });
});

it("krzak daje gałązki gołymi rękami, ale nie zasłania ważniejszych rzeczy", () => {
  const { state } = gather(game(), { id: 3, kind: "bush" });
  expect(countItem(state, "stick")).toBeGreaterThanOrEqual(2);
  expect(state.regrowing).toHaveLength(1);
  const world = worldOf(1), walker = world.walkerOn(1), bushes = world.itemsOf(1).filter((o) => o.kind === "bush");
  expect(bushes.length).toBeGreaterThan(200);
  for (const bush of bushes.slice(0, 200)) { expect(walker.nearest(bush)?.kind).not.toBe("bush"); expect(walker.bushAt(bush)?.id).toBe(bush.id); }
});
