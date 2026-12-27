import { expect, it } from "vitest";
import { gather } from "../src/game/actions";
import { nesting } from "../src/game/data/creatures";
import { insideKey, sites } from "../src/game/data/sites";
import { hasHint } from "../src/game/locks";
import { spawnInside } from "../src/world/creatures";
import { createInterior, furnish, nestOf, TILE, treasuresOf } from "../src/world/interior";
import { game } from "./helpers";

it("w każdym podziemiu jest jedno gniazdo, z dala od wejścia, a przy nim jego mieszkańcy", () => {
  for (let seed = 1; seed <= 60; seed++) sites.forEach(({ kind }, site) => {
    const interior = createInterior(seed, site), all = furnish(interior), items = all.filter((o) => interior.levelAt(o) === 0), nest = nestOf(items)!, name = `seed ${seed}, miejsce ${site}`;
    expect(nest, name).toBeDefined();
    expect(items.filter((o) => o.kind === "nest").length, name).toBe(kind === "fort" ? 0 : 1);
    expect(interior.depth(nest), name).toBeGreaterThanOrEqual(5 * TILE);
    expect(interior.margin(nest), name).toBeGreaterThan(1);
    expect(items.every((o) => o === nest || o.kind === "stalactite" || (o.kind === "caveRock" && o.radius === 0) || Math.hypot(o.x - nest.x, o.z - nest.z) > nest.radius + o.radius), name).toBe(true);
    const near = spawnInside(interior).filter((o) => interior.levelAt(o) === 0 && o.kind === nesting[kind].kind && Math.hypot(o.x - nest.x, o.z - nest.z) < 2);
    expect(near.length, name).toBe(site === 0 ? 1 : nesting[kind].count);
    for (const o of near) expect(interior.margin(o), name).toBeGreaterThan(0.4);
    // Jest dokąd prowadzić.
    expect(treasuresOf(interior, items).length, name).toBe(kind === "bunker" ? 2 : 1);
  });
});
it("wskazówka z gniazda zostaje w tych podziemiach i nie zajmuje miejsca w plecaku", () => {
  const { state, events } = gather(game({ zone: 10, site: 1, light: 60, offhand: "torch", inventory: [] }), { id: 30, kind: "nest" });
  expect(events).toContainEqual({ type: "hintFound" });
  expect([hasHint(state), hasHint({ ...state, site: 9 }), state.inventory.length]).toEqual([true, false, 0]);
  expect(state.gathered[insideKey(1)]).toContain(30);
});
