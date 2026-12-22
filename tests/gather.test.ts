import { describe, expect, it } from "vitest";
import { gather } from "../src/game/actions";
import { INVENTORY_SLOTS } from "../src/game/data/balance";
import { newGame } from "../src/game/state";
import { seeds } from "./helpers";
import { countItem } from "../src/game/turn";

const palm = { id: 5, kind: "palm" } as const, shell = { id: 6, kind: "shell" } as const;

describe("zbieranie rzeczy z mapy", () => {
  it("rąbanie kosztuje energię i daje drewno, a podnoszenie jest darmowe", () => {
    const state = newGame(1), chopped = gather(state, palm).state;
    expect(chopped.energy).toBe(state.energy - 1);
    expect(countItem(chopped, "wood")).toBeGreaterThanOrEqual(countItem(state, "wood") + 1);
    const picked = gather(state, shell).state;
    expect(picked.energy).toBe(state.energy);
    expect(countItem(picked, "shell")).toBe(1);
    expect(state.gathered).toEqual({});
  });
  it("tej samej rzeczy nie da się zabrać dwa razy", () => {
    const { state } = gather(newGame(1), palm), again = gather(state, palm);
    expect(again.events).toEqual([{ type: "actionRejected", reason: "alreadyGathered" }]);
    expect(again.state).toBe(state);
  });
  it("bez energii nie ma rąbania", () => {
    expect(gather({ ...newGame(1), energy: 0 }, palm).events).toEqual([{ type: "actionRejected", reason: "noEnergy" }]);
  });
  it("topór pomaga przy rąbaniu, ale nie przy podnoszeniu", () => {
    const base = newGame(1), withAxe = { ...base, inventory: [...base.inventory, { id: "axe" as const, quantity: 1 }] };
    const wood = (s: typeof base, node: Parameters<typeof gather>[1]) => countItem(gather(s, node).state, "wood");
    expect(wood(withAxe, palm)).toBe(wood(base, palm) + 1);
    expect(wood(withAxe, { id: 7, kind: "driftwood" })).toBe(wood(base, { id: 7, kind: "driftwood" }));
  });
  it("nóż daje +1 do lian i liści, a drugi taki sam nic nie dodaje (błąd 7)", () => {
    const base = newGame(1), knife = { id: "knife" as const, quantity: 1 };
    const rope = (count: number) => countItem(gather({ ...base, inventory: Array.from({ length: count }, () => knife) }, { id: 8, kind: "vine" }).state, "rope");
    expect([rope(0), rope(1), rope(2)]).toEqual([1, 2, 2]);
  });
  it("ryby biorą w połowie prób, a z wędką o 25 punktów częściej", () => {
    const rate = (rod: boolean) => seeds(3000).filter((rng) => {
      const state = { ...newGame(1), rng, inventory: rod ? [{ id: "fishingRod" as const, quantity: 1 }] : [] };
      const result = gather(state, { id: 9, kind: "fish" });
      expect(result.state.energy).toBe(3);
      const caught = countItem(result.state, "fish") > 0;
      // Nieudany połów zostawia ławicę na miejscu.
      expect(result.state.gathered[0] ?? []).toEqual(caught ? [9] : []);
      return caught;
    }).length / 3000;
    expect(rate(false)).toBeCloseTo(0.5, 1);
    expect(rate(true)).toBeCloseTo(0.75, 1);
  });
  it("przy pełnym ekwipunku rzecz zostaje na mapie", () => {
    const full = { ...newGame(1), inventory: Array.from({ length: INVENTORY_SLOTS }, () => ({ id: "knife" as const, quantity: 1 })) };
    const result = gather(full, shell);
    expect(result.events).toEqual([{ type: "actionRejected", reason: "inventoryFull" }]);
    expect(result.state.gathered).toEqual({});
  });
});
