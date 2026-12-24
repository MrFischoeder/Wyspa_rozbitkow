import { describe, expect, it } from "vitest";
import { createLand } from "../src/world/field";
import { ladderFoot, onDeck, TOWER, towerBeside, towerUnder } from "../src/world/tower";
import { createWalker } from "../src/world/walker";

const land = createLand(7), walker = createWalker(land, []), base = walker.arrival(land.fields[1]!.center), tower = { ...base, turn: 0.7 };
walker.setTowers([tower]);
walker.setBlocks([{ x: tower.x, z: tower.z, radius: 1.3 }]);

describe("wieża strażnicza", () => {
  it("wchodzi się na nią tylko od strony drabiny", () => {
    const foot = ladderFoot(tower);
    expect(towerBeside([tower], foot)).toBe(tower);
    expect(towerBeside([tower], { x: 2 * tower.x - foot.x, z: 2 * tower.z - foot.z })).toBeNull();
    expect(towerBeside([tower], { ...foot, level: 1 })).toBeNull();
  });
  it("na podeście stoi się wysoko, a barierka nie pozwala spaść", () => {
    for (let i = 0; i < 12; i++) {
      const way = { x: Math.sin(i * 0.52), z: Math.cos(i * 0.52) };
      let p = onDeck(tower, tower);
      for (let n = 0; n < 60; n++) p = walker.step(p, way, 0.05);
      expect(towerUnder([tower], p)).toBe(tower);
      expect(walker.footing(p)).toBeCloseTo(land.heightAt(tower.x, tower.z) + TOWER.deck);
      expect(Math.hypot(p.x - tower.x, p.z - tower.z)).toBeGreaterThan(TOWER.rail - 0.05);
    }
    expect(walker.footing(tower)).toBeCloseTo(land.heightAt(tower.x, tower.z));
  });
  it("gdy wieża runie, gracz ląduje na ziemi", () => {
    const alone = createWalker(land, []), p = alone.step(onDeck(tower, tower), { x: 1, z: 0 }, 0.05);
    expect(p.level).toBeUndefined();
    expect(alone.footing(p)).toBeCloseTo(land.heightAt(p.x, p.z));
  });
});
