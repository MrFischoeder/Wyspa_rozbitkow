import { describe, expect, it } from "vitest";
import { createRng, nextRandom } from "../src/game/rng";

const take = (seed: number, count: number) => {
  const rng = createRng(seed);
  return Array.from({ length: count }, rng);
};

describe("generator losowy", () => {
  it("dla tego samego seeda daje ten sam ciąg", () => {
    expect(take(42, 20)).toEqual(take(42, 20));
  });
  it("dla innego seeda daje inny ciąg", () => {
    expect(take(42, 5)).not.toEqual(take(43, 5));
  });
  it("trzyma się zakresu [0, 1) i rozkłada wartości równomiernie", () => {
    const values = take(1, 10_000);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
    expect(values.reduce((a, b) => a + b, 0) / values.length).toBeCloseTo(0.5, 1);
  });
  it("da się wznowić z zapisanego stanu", () => {
    const first = nextRandom(9);
    const resumed = nextRandom(JSON.parse(JSON.stringify(first.state)) as number);
    expect(resumed.value).toBe(take(9, 2)[1]);
  });
});
