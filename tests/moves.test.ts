import { expect, it } from "vitest";
import { items } from "../src/game/data/items";
import { aimingWith, carrying, withLeft, striking, tinkering, working, type Move } from "../src/models/moves";

const length = (v: readonly number[]) => Math.hypot(...v), held = Object.entries(items).filter(([, one]) => "hold" in one && one.hold).map(([id]) => id);
/** Bark jest na wysokości 1,55 i 0,23 od środka, a ręka z dłonią ma nie więcej niż 0,65. */
const reachable = ({ grip, free, hand, twist = 0, drop = 0 }: Move) => [[grip, hand === 0 ? -1 : 1], [free, hand === 0 ? 1 : -1]].every(([at, side]) => {
  if (!at) return true;
  const [x, y, z] = at as readonly [number, number, number], s = side as number;
  return Math.hypot(x - s * 0.23 * Math.cos(twist), y - 1.5 + drop, z + s * 0.23 * Math.sin(twist)) < 1.05;
});

it("każdą rzecz do ręki niesie się w swój sposób", () => {
  expect(held.length).toBeGreaterThan(8);
  for (const id of held) for (const [going, hurry] of [[0, 0], [1, 0], [1, 1]] as const) {
    const move = carrying(id, going, hurry);
    expect(move, id).not.toBeNull();
    expect(length(move!.shaft!), id).toBeGreaterThan(0.5);
    expect(reachable(move!), id).toBe(true);
  }
  // Owoc i każdy inny drobiazg leżą w dłoni jak kamień, a w lewej ręce po drugiej stronie ciała.
  expect(carrying("coconut", 1, 1)).toEqual(carrying("stone", 1, 1));
  expect(withLeft(null, "coconut", 0, 0)!.left!.grip[0]).toBeCloseTo(-carrying("coconut", 0, 0)!.grip![0]);
});
it("ciosy i praca nie mają przeskoków i nie wyciągają rąk za daleko", () => {
  const tracks = [...[null, "axe", "knife", "spear", "sledge", "stick", "obsidianClub"].map((id) => (t: number) => striking(id, t)), ...(["axe", "split", "hammer", "saw", "pickaxe", "sledge", "shovel"] as const).map((job) => (t: number) => working(job, t)), (t: number) => tinkering(t), (t: number) => aimingWith("bow", t, 0.2, true), (t: number) => aimingWith("spear", t, 0, false)];
  for (const track of tracks) for (let i = 0; i < 100; i++) {
    const a = track(i / 100), b = track((i + 1) / 100);
    expect(reachable(a)).toBe(true);
    expect(length([0, 1, 2].map((n) => a.grip![n]! - b.grip![n]!))).toBeLessThan(0.2);
  }
  expect(working("axe", 0).grip).toEqual(working("axe", 1).grip);
});
