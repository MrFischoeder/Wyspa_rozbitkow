import { describe, expect, it } from "vitest";
import { consume, enterWater, hold, paddle } from "../src/game/actions";
import { CLOCK, LIGHT, MAX_STAT } from "../src/game/data/balance";
import { boughsOf, TRUNK, VINE_ARM } from "../src/world/boughs";
import { createLand, WADE_DEPTH } from "../src/world/field";
import { hostOf, scatterField } from "../src/world/fieldItems";
import { createWalker, REACH, WALK_SPEED } from "../src/world/walker";
import { eventsOf, game, rejection, seeds, sleep } from "./helpers";

const land = createLand(7);

describe("pływanie z plaży", () => {
  it("z plaży można wypłynąć na głęboką wodę i wrócić", () => {
    const walker = createWalker(land, []), { start } = land.fields[0]!, angles = Array.from({ length: 32 }, (_, i) => (i * Math.PI) / 16);
    const shoreAt = (angle: number, away: number) => land.shoreAt(start.x + Math.sin(angle) * away, start.z + Math.cos(angle) * away);
    const out = angles.reduce((a, b) => (shoreAt(b, 90) < shoreAt(a, 90) ? b : a)), way = { x: Math.sin(out), z: Math.cos(out) };
    let p: { x: number; z: number } = start;
    for (let i = 0; i < 1600; i++) p = walker.step(p, way, 0.05);
    expect(land.heightAt(p.x, p.z)).toBeLessThan(WADE_DEPTH - 1);
    expect(Math.hypot(p.x - start.x, p.z - start.z)).toBeGreaterThan(80);
    const back = { x: -way.x, z: -way.z };
    for (let i = 0; i < 1600; i++) p = walker.step(p, back, 0.05);
    expect(land.heightAt(p.x, p.z)).toBeGreaterThan(0);
  });
  it("woda gasi pochodnię, ale zapasowe zostają", () => {
    const lit = game({ minute: CLOCK.dusk + 30, offhand: "torch", light: LIGHT.torch, inventory: [{ id: "torch", quantity: 2 }] }), wet = enterWater(lit, true);
    expect(wet.state).toMatchObject({ swimming: true, light: 0, offhand: "torch", inventory: [{ id: "torch", quantity: 2 }] });
    expect(eventsOf(wet, "torchSoaked")).toHaveLength(1);
    // W wodzie nowa się nie zapali, a na brzegu tak, gdy jest od czego.
    const swum = paddle(wet.state, 5, true).state;
    expect(swum.light).toBe(0);
    const ashore = enterWater(swum, false).state;
    expect(hold(ashore, "torch").state.light).toBe(0);
    expect(hold({ ...ashore, inventory: [...ashore.inventory, { id: "matches", quantity: 1 }] }, "torch").state).toMatchObject({ light: LIGHT.torch, inventory: [{ id: "torch", quantity: 1 }] });
  });
  it("sił starcza na okolice brzegu, a nie na drugą wyspę", () => {
    let state = enterWater(game(), true).state, minutes = 0;
    while (state.status === "playing") { state = { ...paddle(state, 1, true).state, weather: "sunny" }; minutes++; }
    const metres = (minutes / CLOCK.perSecond) * WALK_SPEED * 0.6;
    expect(metres).toBeGreaterThan(300);
    expect(metres).toBeLessThan(585);
  });
  it("bez sił gracz tonie, a w burzy męczy się szybciej", () => {
    const tired = paddle(game({ swimming: true, stamina: 0 }), 2, true);
    expect(eventsOf(tired, "damaged")).toEqual([{ type: "damaged", cause: "worn", amount: 6 }]);
    const spent = (weather: "sunny" | "storm") => MAX_STAT - paddle(game({ swimming: true, weather }), 10, true).state.stamina;
    expect(spent("storm")).toBeCloseTo(spent("sunny") * 2);
  });
  it("w wodzie nie da się spać, odpoczywać ani jeść, a zwierzęta nie atakują", () => {
    const state = game({ swimming: true, stamina: 40, inventory: [{ id: "coconut", quantity: 1 }] });
    for (const result of [sleep(state), consume(state, "coconut"), hold(state, null)]) expect(rejection(result)).toBe("swimming");
    for (const rng of seeds(60)) expect(eventsOf(paddle(game({ swimming: true, rng, zone: 1, minute: CLOCK.dusk + 10 }), 120, false), "attacked")).toEqual([]);
  });
});

describe("drzewa", () => {
  it("każde drzewo ma własny układ konarów, zawsze ten sam", () => {
    const shapes = new Set(seeds(300).map((id) => JSON.stringify(boughsOf(id))));
    expect(shapes.size).toBe(300);
    expect(boughsOf(12)).toEqual(boughsOf(12));
    for (const id of seeds(300)) for (const bough of boughsOf(id)) { expect(bough.height).toBeGreaterThan(TRUNK * 0.35); expect(bough.height).toBeLessThan(TRUNK * 0.9); }
  });
  it("liana zwisa z drzewa i da się jej dosięgnąć, a drzewo pod nią czeka na swoją kolej", () => {
    for (const zone of [1, 7]) {
      const items = scatterField(land, zone), vines = items.filter((o) => o.kind === "vine"), walker = createWalker(land, items);
      expect(vines.length).toBeGreaterThan(5);
      for (const vine of vines) {
        const tree = hostOf(vine, items)!;
        expect(Math.hypot(vine.x - tree.x, vine.z - tree.z)).toBeCloseTo(VINE_ARM * vine.scale, 3);
        expect(vine.y).toBeCloseTo(land.heightAt(vine.x, vine.z), 3);
        // Pień jest tam, gdzie sięga konar modelu: po stronie ujemnego z.
        expect(vine.x - Math.sin(vine.turn) * VINE_ARM * vine.scale).toBeCloseTo(tree.x, 3);
        const beside = { x: tree.x - Math.sin(vine.turn) * (tree.radius + 0.4), z: tree.z - Math.cos(vine.turn) * (tree.radius + 0.4) };
        if (walker.nearest(beside)?.kind !== "vine") expect(walker.nearest(beside)?.id).not.toBe(tree.id);
        walker.remove(vine.id);
        expect(items.some((o) => o.id !== tree.id && Math.hypot(o.x - beside.x, o.z - beside.z) < REACH) || walker.nearest(beside)?.id === tree.id).toBe(true);
      }
    }
  });
});
