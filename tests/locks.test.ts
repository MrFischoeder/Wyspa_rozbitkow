import { describe, expect, it } from "vitest";
import { gather } from "../src/game/actions";
import type { LockId } from "../src/game/data/locks";
import { sites } from "../src/game/data/sites";
import { hasKey, isUnlocked, unlock } from "../src/game/locks";
import type { Point } from "../src/world/hex";
import { barsOf, createInterior, furnish, type Interior } from "../src/world/interior";
import { createWalker, isNode, type Walker } from "../src/world/walker";
import { game } from "./helpers";

const forts = sites.flatMap(({ kind }, site) => (kind === "fort" ? [site] : []));

/** Miejsca, do których da się dojść ze schodów. */
function reach(interior: Interior, walker: Walker): Point[] {
  const seen = new Set<string>(), key = (p: Point) => `${Math.round(p.x * 1.4)},${Math.round(p.z * 1.4)}`, queue: Point[] = [interior.start];
  for (const at of queue) for (let n = 0; n < 8; n++) {
    let p = at;
    for (let k = 0; k < 5; k++) p = walker.step(p, { x: Math.sin((n * Math.PI) / 4), z: Math.cos((n * Math.PI) / 4) }, 0.05);
    if (seen.has(key(p)) || interior.fromDoor(p) < 1) continue;
    seen.add(key(p));
    queue.push(p);
  }
  return queue;
}

describe.each([1, 2, 7, 42].flatMap((seed) => forts.map((site) => [seed, site] as const)))("lochy: seed %i, fort %i", (seed, site) => {
  const interior = createInterior(seed, site), items = furnish(interior), walker = createWalker(interior, items);
  const stage = (opened: readonly LockId[]) => { walker.setBlocks(interior.gates.filter(({ lock }) => lock === null || !opened.includes(lock)).flatMap(barsOf)); return reach(interior, walker); };
  /** Z którego miejsca da się sięgnąć po rzecz. Sprawdzamy tylko te w pobliżu, bo z dalszych i tak się nie sięgnie. */
  const reachable = (spots: Point[], o: Point & { id: number }) => spots.some((p) => Math.hypot(p.x - o.x, p.z - o.z) < 3.5 && walker.nearest(p)?.id === o.id);
  const takes = (spots: Point[], kind: string) => items.filter((o) => o.kind === kind).some((o) => reachable(spots, o));

  it("każdą bramę otwiera klucz, do którego da się dojść wcześniej, a na końcu dostępne jest wszystko", () => {
    const first = stage([]), second = stage([0]), last = stage([0, 1]);
    expect(first.every((p) => interior.vaultAt(p) === null)).toBe(true);
    expect([takes(first, "ironKey"), takes(first, "captainKey"), takes(first, "strongbox")]).toEqual([true, false, false]);
    stage([0]);
    expect(second.some((p) => interior.vaultAt(p) === 1)).toBe(false);
    expect([takes(second, "captainKey"), takes(second, "strongbox")]).toEqual([true, false]);
    stage([0, 1]);
    for (const o of items.filter(isNode)) expect(reachable(last, o), `${o.kind} ${o.id}`).toBe(true);
  }, 30_000);
});

it("w każdym świecie fort ma obie bramy i oba klucze we właściwych częściach", () => {
  for (let seed = 1; seed <= 150; seed++) for (const site of forts) {
    const interior = createInterior(seed, site), items = furnish(interior), at = (kind: string) => interior.vaultAt(items.find((o) => o.kind === kind)!);
    expect(interior.gates.flatMap(({ lock }) => lock ?? []).sort(), `seed ${seed}`).toEqual([0, 1]);
    expect([at("ironKey"), at("captainKey"), at("strongbox")], `seed ${seed}, fort ${site}`).toEqual([null, 0, 1]);
    expect(interior.vaultAt(interior.start)).toBeNull();
    // Bramę do bliższej części widać z części otwartej: nie stoi tylko między dwiema zamkniętymi.
    const sides = (lock: LockId) => { const gate = interior.gates.find((o) => o.lock === lock)!, x = Math.sin(gate.turn), z = Math.cos(gate.turn); return [1, -1].map((s) => interior.vaultAt({ x: gate.x + x * s, z: gate.z + z * s })); };
    expect(sides(0).sort(), `seed ${seed}`).toEqual([0, null].sort());
    expect(sides(1)).toContain(1);
  }
});

describe("klucz i zamek", () => {
  const inside = game({ zone: 12, site: 4, light: 60, offhand: "torch", inventory: [] });
  it("bez klucza brama się nie otworzy, a od środka wystarczy rygiel", () => {
    expect(unlock(inside, 0, false).events).toEqual([{ type: "actionRejected", reason: "needsKey" }]);
    expect(isUnlocked(unlock(inside, 0, true).state, 0)).toBe(true);
  });
  it("klucz nie zajmuje miejsca w plecaku i pasuje tylko do swojej bramy", () => {
    const { state, events } = gather(inside, { id: 40, kind: "ironKey" });
    expect(events).toContainEqual({ type: "keyFound", lock: 0 });
    expect([hasKey(state, 0), hasKey(state, 1), state.inventory.length]).toEqual([true, false, 0]);
    expect(isUnlocked(unlock(state, 0, false).state, 0)).toBe(true);
    expect(unlock(state, 1, false).events).toEqual([{ type: "actionRejected", reason: "needsKey" }]);
    // Klucz z jednego fortu nie działa w drugim.
    expect(hasKey({ ...state, site: 8 }, 0)).toBe(false);
  });
});
