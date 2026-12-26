import { describe, expect, it } from "vitest";
import { WIND, windAngle, windAt } from "../src/world/wind";
import { galeAt } from "../src/world/ocean";

describe("wiatr", () => {
  it("wieje zawsze, a w burzę najmocniej", () => {
    for (let t = 0; t < 900; t += 1.7) {
      const calm = windAt(t, 0), storm = windAt(t, 1);
      expect(calm.power).toBe(WIND.calm);
      expect(storm.power).toBeGreaterThan(calm.power * 2);
      expect(calm.gust).toBeGreaterThanOrEqual(0);
      expect(calm.gust).toBeLessThanOrEqual(1);
      expect(Math.hypot(calm.way.x, calm.way.z)).toBeCloseTo(1);
    }
  });
  it("skręca powoli i znosi tratwę w tę samą stronę, w którą chylą się drzewa", () => {
    for (let t = 0; t < 900; t += 1.7) {
      expect(Math.abs(windAngle(t + 1) - windAngle(t))).toBeLessThan(0.06);
      const { way } = windAt(t, 1), gale = galeAt(t);
      expect(way.x * gale.z - way.z * gale.x).toBeCloseTo(0);
      expect(way.x * gale.x + way.z * gale.z).toBeGreaterThan(0);
    }
  });
});
