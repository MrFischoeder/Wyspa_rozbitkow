import { describe, expect, it } from "vitest";
import { gather } from "../src/game/actions";
import { INVENTORY_SLOTS } from "../src/game/data/balance";
import { newGame } from "../src/game/state";
import { countItem } from "../src/game/turn";

const palm = { id: 5, kind: "palm" } as const, shell = { id: 6, kind: "shell" } as const;

describe("zbieranie rzeczy z mapy", () => {
  it("rąbanie kosztuje energię i daje drewno, a podnoszenie jest darmowe", () => {
    const state = newGame(1), chopped = gather(state, palm).state;
    expect(chopped.energy).toBe(state.energy - 1);
    expect(countItem(chopped, "wood")).toBeGreaterThanOrEqual(countItem(state, "wood") + 2);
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
  it("przy pełnym ekwipunku rzecz zostaje na mapie", () => {
    const full = { ...newGame(1), inventory: Array.from({ length: INVENTORY_SLOTS }, () => ({ id: "knife" as const, quantity: 1 })) };
    const result = gather(full, shell);
    expect(result.events).toEqual([{ type: "actionRejected", reason: "inventoryFull" }]);
    expect(result.state.gathered).toEqual({});
  });
});
