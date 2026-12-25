import { expect, it } from "vitest";
import { CLOCK, MOON } from "../src/game/data/balance";
import { moonAge, moonLit, moonName, nextFullMoon } from "../src/game/moon";
import { Color } from "three";
import { daylightAt, pathAt, type Daylight } from "../src/world/daylight";

const at = (minute: number, day: number): Daylight => { const light = { sky: new Color(), sun: new Color(), sunPower: 0, ambient: 0, dark: 0, turn: 0, direction: { x: 0, y: 1, z: 0 }, sunAt: { x: 0, y: 1, z: 0 }, moonAt: { x: 0, y: 1, z: 0 }, moonAge: 0 }; daylightAt(minute, day, light); return light; };
const full = nextFullMoon(1), dark = [...Array(MOON.days).keys()].map((n) => n + 1).sort((a, b) => moonLit(moonAge(a)) - moonLit(moonAge(b)))[0]!;

it("księżyc przechodzi wszystkie fazy i wraca do pierwszej", () => {
  expect(moonAge(1 + MOON.days)).toBeCloseTo(moonAge(1));
  expect(new Set([...Array(MOON.days * 4).keys()].map((n) => moonName(moonAge(1 + Math.floor(n / 4), (n % 4) * 360)))).size).toBe(8);
  expect(moonLit(0)).toBe(0);
  expect(moonLit(0.5)).toBe(1);
  expect(moonLit(moonAge(full))).toBeGreaterThan(0.95);
  expect(moonLit(moonAge(dark))).toBeLessThan(0.05);
  // O północy faza się nie zacina.
  expect(moonAge(5, 0) - moonAge(4, 1439)).toBeCloseTo(1 / (MOON.days * 1440), 6);
});
it("słońce jest nad horyzontem w dzień, a pod nim w nocy, i nigdzie nie przeskakuje", () => {
  expect(pathAt(CLOCK.dawn).y).toBeGreaterThan(0);
  expect(pathAt(13 * 60).y).toBeGreaterThan(0.8);
  expect(pathAt(CLOCK.dusk + 30).y).toBeLessThan(0);
  expect(pathAt(0).y).toBeLessThan(-0.5);
  for (let m = 0; m < 1440; m++) { const a = pathAt(m), b = pathAt(m + 1); expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.02); }
});
it("pełnia wschodzi o zmroku i oświetla noc, a w nów widać tylko tyle, żeby dało się chodzić", () => {
  const bright = at(0, full), black = at(0, dark);
  expect(bright.moonAt.y).toBeGreaterThan(0.5);
  expect(bright.sunPower).toBeGreaterThan(0.6);
  expect(black.sunPower).toBeLessThan(0.05);
  expect(black.ambient).toBeGreaterThan(bright.ambient);
  for (let day = 1; day <= MOON.days; day++) for (let m = 0; m < 1440; m += 5) {
    const light = at(m, day), lamp = light.sunPower > 0 && light.dark < 0.36 && m > CLOCK.dawn && m < CLOCK.dusk ? light.sunAt : light.moonAt;
    // Cień pada od tego, co widać na niebie.
    if (light.sunPower > 0.05 && light.direction.y > 0.25) expect(Math.hypot(light.direction.x - lamp.x, light.direction.z - lamp.z)).toBeLessThan(0.001);
    expect(light.sunPower).toBeGreaterThanOrEqual(0);
    expect(light.ambient).toBeGreaterThan(0.29);
  }
});
