import { describe, expect, it } from "vitest";
import { constellationIds, constellations, type Star } from "../src/game/data/stars";
import { CLOCK } from "../src/game/data/balance";
import { chartOf, fromGalaxy, gazeAt, LATITUDE, skyTurn, starWay, turned } from "../src/world/heavens";

const named = (name: string): Star => constellationIds.flatMap((id) => constellations[id].stars as readonly Star[]).find((one) => one.name === name)!;
const times = Array.from({ length: 96 }, (_, i) => i * 15);

describe("niebo równikowe", () => {
  it("Gwiazda Polarna całą dobę wskazuje północ, nisko nad horyzontem", () => {
    for (const day of [1, 40, 200]) for (const minute of times) {
      const { x, y, z } = starWay(named("Gwiazda Polarna"), skyTurn(day, minute));
      expect(Math.abs(Math.atan2(x, -z))).toBeLessThan(0.02);
      expect(Math.asin(y)).toBeCloseTo(LATITUDE, 1);
    }
  });
  it("gwiazdy wschodzą na wschodzie, a pas Oriona dokładnie na wschodzie i zachodzie", () => {
    const belt = constellations.orion.stars[6]!;
    let rises = 0, sets = 0;
    for (let turn = 0; turn < Math.PI * 2; turn += 0.002) {
      const a = starWay(belt, turn), b = starWay(belt, turn + 0.002);
      if (a.y < 0 && b.y >= 0) { rises++; expect(a.x).toBeGreaterThan(0.99); }
      if (a.y >= 0 && b.y < 0) { sets++; expect(a.x).toBeLessThan(-0.99); }
    }
    expect([rises, sets]).toEqual([1, 1]);
  });
  it("Krzyż Południa góruje na południu, a dłuższe ramię patrzy w dół, ku południu", () => {
    const [top, bottom] = constellations.crux.stars, best = times.map((minute) => skyTurn(1, minute)).sort((a, b) => starWay(top!, b).y - starWay(top!, a).y)[0]!;
    const a = starWay(top!, best), b = starWay(bottom!, best);
    expect(a.z).toBeGreaterThan(0.9);
    expect(b.y).toBeLessThan(a.y);
    expect(b.y).toBeGreaterThan(0.1);
  });
  it("obrót całego nieba zgadza się z miejscem każdej gwiazdy", () => {
    for (const id of constellationIds) for (const star of constellations[id].stars) for (const turn of [0.4, 2.9, 5]) {
      const a = starWay(star, turn), b = turned(starWay(star, 0), turn);
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(1e-9);
    }
  });
  it("każdej nocy widać coś, co wskazuje północ, i coś, co wskazuje południe, a Orion świeci wieczorem", () => {
    const up = (id: keyof typeof constellations, day: number, minute: number) => constellations[id].stars.every((star) => starWay(star, skyTurn(day, minute)).y > 0.03);
    const night = times.filter((minute) => minute < CLOCK.dawn - 60 || minute > CLOCK.dusk + 60);
    for (let day = 1; day <= 60; day += 7) {
      expect(night.some((minute) => up("ursaMajor", day, minute) || up("cassiopeia", day, minute))).toBe(true);
      expect(night.some((minute) => up("crux", day, minute))).toBe(true);
    }
    expect(up("orion", 1, CLOCK.dusk + 80)).toBe(true);
  });
  it("rozpoznaje gwiazdozbiór, na który się patrzy, a pod horyzontem niczego", () => {
    const turn = skyTurn(1, CLOCK.dusk + 80);
    expect(gazeAt(starWay(constellations.orion.stars[6]!, turn), turn)).toBe("orion");
    expect(gazeAt({ x: 0, y: -1, z: 0 }, turn)).toBeNull();
  });
  it("kreski łączą istniejące gwiazdy, a każda wskazówka mieści się w dwóch zdaniach", () => {
    for (const id of constellationIds) {
      const { stars, lines, hint } = constellations[id];
      for (const [a, b] of lines) { expect(stars[a]).toBeDefined(); expect(stars[b]).toBeDefined(); expect(a).not.toBe(b); }
      expect(hint.length).toBeLessThan(110);
    }
  });
  it("środek Drogi Mlecznej leży w Strzelcu", () => {
    const { ra, dec } = fromGalaxy(0, 0);
    expect(ra).toBeCloseTo(17.76, 1);
    expect(dec).toBeCloseTo(-28.94, 0);
  });
  it("na obrazku w poradniku północ jest u góry, a wschód po lewej", () => {
    const orion = chartOf("orion"), cross = chartOf("crux");
    // Betelgeza leży na wschód od Bellatriks, a Rigel na południe od nich.
    expect(orion[0]!.x).toBeLessThan(orion[1]!.x);
    expect(orion[3]!.y).toBeGreaterThan(orion[1]!.y);
    expect(cross[1]!.y).toBeGreaterThan(cross[0]!.y);
  });
});
