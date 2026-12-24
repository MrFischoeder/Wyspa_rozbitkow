import { describe, expect, it } from "vitest";
import { jump, walk } from "../src/game/actions";
import { CLOCK, JUMP, RUN, STAMINA } from "../src/game/data/balance";
import type { FieldItem } from "../src/world/fieldItems";
import { createWalker, WALK_SPEED } from "../src/world/walker";
import { game, rejection } from "./helpers";
import { worldOf } from "./world";

describe("bieg i skok", () => {
  it("bieg zabiera staminę i bardziej męczy, a chód ją oddaje", () => {
    const start = { ...game(), stamina: 60 }, ran = walk(start, 5, true).state, walked = walk(start, 5).state;
    expect(ran.stamina).toBeLessThan(60);
    expect(walked.stamina).toBeGreaterThan(60);
    expect(ran.hunger).toBeLessThan(walked.hunger);
    // Pełna stamina starcza na 20-30 sekund biegu, czyli ponad 100 metrów.
    const seconds = 100 / -STAMINA.perMinute.run / CLOCK.perSecond;
    expect(seconds).toBeGreaterThan(20);
    expect(seconds).toBeLessThan(30);
    expect(seconds * WALK_SPEED * RUN.pace).toBeGreaterThan(100);
  });
  it("skok kosztuje staminę, a z pniem, bez sił i na tratwie się nie skacze", () => {
    const start = game();
    expect(jump(start).state.stamina).toBe(start.stamina - JUMP.stamina);
    expect(jump(start).state.minute).toBe(start.minute);
    expect(rejection(jump({ ...start, stamina: JUMP.stamina - 1 }))).toBe("tooTired");
    expect(rejection(jump({ ...start, carrying: "trunk" }))).toBe("handsFull");
    expect(rejection(jump({ ...start, swimming: true }))).toBe("swimming");
  });

  const { land } = worldOf(7), empty = createWalker(land, []), spot = empty.arrival({ x: -700, z: 0 });
  const put = (kind: FieldItem["kind"], scale: number): FieldItem => ({ id: 1, kind, x: spot.x + 1.5, z: spot.z, y: land.heightAt(spot.x + 1.5, spot.z), scale, radius: 0.75 * scale, turn: 0 } as FieldItem);
  /** Idzie w stronę przeszkody przez sekundę na danej wysokości. */
  const pass = (item: FieldItem, lift: number) => {
    const walker = createWalker(land, [item]);
    let at = spot;
    for (let i = 0; i < 20; i++) at = walker.step(at, { x: 1, z: 0 }, 0.05, false, lift);
    return Math.hypot(at.x - spot.x, at.z - spot.z) > 1 && Math.abs(at.z - spot.z) < 0.05;
  };
  it("w skoku mija się niski głaz i zwalony pień, a drzewo i wielka skała dalej zatrzymują", () => {
    const peak = JUMP.speed ** 2 / 2 / JUMP.gravity;
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.3);
    expect(pass(put("fallenLog", 1), 0)).toBe(false);
    expect(pass(put("fallenLog", 1), peak)).toBe(true);
    expect(pass(put("boulder", 1), peak)).toBe(true);
    expect(pass(put("rock", 3), peak)).toBe(false);
    expect(pass(put("tree", 1), peak)).toBe(false);
  });
  it("niskiej skrzynki się nie obchodzi, a palisady i kraty się nie przeskoczy", () => {
    const walker = createWalker(land, []), block = { x: spot.x + 1.2, z: spot.z, radius: 0.5 };
    const over = (extra: object) => { walker.setBlocks([{ ...block, ...extra }]); let at = spot; for (let i = 0; i < 20; i++) at = walker.step(at, { x: 1, z: 0 }, 0.05, false, 1.1); return Math.abs(at.z - spot.z) < 0.05 && at.x - spot.x > 2; };
    expect(over({ store: true })).toBe(true);
    expect(over({ low: true })).toBe(false);
    expect(over({ bars: true })).toBe(false);
  });
});
