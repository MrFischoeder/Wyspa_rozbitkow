import { describe, expect, it } from "vitest";
import { createRng } from "../src/game/rng";
import { scatterFrom, track, tumbles, type Around, type Tumbler } from "../src/world/tumble";

const flat: Around = { ground: () => 0, solid: () => false };
const thrown = (changes: Partial<Tumbler> = {}): Tumbler => ({ itemId: "stone", x: 0, y: 1.5, z: 0, vx: 0, vy: 2, vz: 8, roll: 0, time: 0, ...changes });
const last = <T>(list: readonly T[]) => list[list.length - 1]!;

describe("fizyka rzucania", () => {
  it("kamień odbija się coraz niżej, toczy i zatrzymuje na ziemi", () => {
    const path = track(thrown(), flat), tops = path.filter((one, i) => i > 0 && i < path.length - 1 && one.y > path[i - 1]!.y && one.y >= path[i + 1]!.y).map(({ y }) => y);
    expect(tops.length).toBeGreaterThanOrEqual(2);
    expect(tops[1]!).toBeLessThan(tops[0]! * 0.5);
    expect(last(path)).toMatchObject({ y: 0, x: 0 });
    expect(last(path).z).toBeGreaterThan(6);
    expect(last(path).z).toBeLessThan(15);
    expect(path.length).toBeLessThan(200);
  });
  it("kokos toczy się dalej niż kamień, a patyk krócej", () => {
    const [stone, nut, stick] = (["stone", "coconut", "stick"] as const).map((itemId) => last(track(thrown({ itemId }), flat)).z);
    expect(nut!).toBeGreaterThan(stone!);
    expect(stick!).toBeLessThan(stone!);
  });
  it("na zboczu stacza się w dół, a od pnia się odbija", () => {
    const slope: Around = { ground: (x) => x * 0.6, solid: () => false }, end = last(track(thrown({ itemId: "coconut", vz: 0, vy: 0, x: 5, y: 5 }), slope));
    expect(end.x).toBeLessThan(4);
    const trunk: Around = { ground: () => 0, solid: (x, _, z) => Math.hypot(x, z - 4) < 0.5 }, back = track(thrown(), trunk);
    for (const one of back) expect(Math.hypot(one.x, one.z - 4)).toBeGreaterThanOrEqual(0.5);
    expect(last(back).z).toBeLessThan(4);
  });
  it("odłamki głazu lądują wokół niego, każdy gdzie indziej i zawsze tak samo", () => {
    const list = Array.from({ length: 10 }, () => "stone" as const), ends = () => scatterFrom({ x: 3, y: 0.8, z: 3 }, list, createRng(5)).map((one) => last(track(one, flat)));
    expect(ends()).toEqual(ends());
    for (const [i, one] of ends().entries()) {
      expect(Math.hypot(one.x - 3, one.z - 3)).toBeLessThan(6);
      expect(ends().slice(0, i).every((other) => Math.hypot(one.x - other.x, one.z - other.z) > 0.1)).toBe(true);
    }
  });
  it("strzały i włócznie się wbijają, a kamienie i patyki turlają", () => {
    expect((["arrow", "bolt", "spear", "harpoon"] as const).some(tumbles)).toBe(false);
    expect((["stone", "stick", "torch", "coconut"] as const).every(tumbles)).toBe(true);
  });
});
