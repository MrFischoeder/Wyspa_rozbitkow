import { describe, expect, it } from "vitest";
import { bleeds, creatures, type CreatureId } from "../src/game/data/creatures";
import { BLOOD, createBlood, type Bleeder } from "../src/world/blood";

const flat = () => 0, half = () => 0.5;
const hurt = (x: number, speed: number, size = 1): Bleeder => ({ id: "a", x, z: 0, y: 0, wound: 1, size, speed });

describe("krew", () => {
  it("idący ranny zostawia ślad, po którym da się dojść aż do niego", () => {
    const blood = createBlood(half);
    for (let i = 0; i <= 200; i++) blood.update(0.1, [hurt(i * 0.2, 2)], flat);
    const steps = blood.stains.map(({ x }) => x).sort((a, b) => a - b);
    expect(steps.at(-1)! - steps[0]!).toBeGreaterThan(36);
    for (let i = 1; i < steps.length; i++) expect(steps[i]! - steps[i - 1]!).toBeLessThan(BLOOD.step * 1.5);
  });
  it("pod stojącym rośnie jedna kałuża, a u większego jest większa", () => {
    const size = (body: number, seconds: number) => { const blood = createBlood(half); for (let i = 0; i < seconds * 10; i++) blood.update(0.1, [hurt(0, 0, body)], flat); return Math.max(...blood.stains.map((one) => one.size)); };
    expect(size(1, 10)).toBeGreaterThan(size(1, 3));
    expect(size(1, 100)).toBeCloseTo(BLOOD.pool[1], 2);
    expect(size(2, 100)).toBeGreaterThan(size(1, 100));
  });
  it("ślady znikają z czasem, w deszczu szybciej, i nigdy nie ma ich za dużo", () => {
    const left = (wet: boolean) => { const blood = createBlood(half); for (let i = 0; i < 40; i++) blood.update(0.1, [hurt(i, 5)], flat); const before = blood.stains.length; expect(before).toBeGreaterThan(5); for (let i = 0; i < 100; i++) blood.update(1, [], flat, wet); return blood.stains.length; };
    expect(left(true)).toBe(0);
    expect(left(false)).toBeGreaterThan(5);
    const blood = createBlood(half);
    for (let i = 0; i < 2000; i++) blood.update(0.05, [hurt(i * 2, 9)], flat);
    expect(blood.stains.length).toBeLessThanOrEqual(BLOOD.most);
  });
  it("na wodzie nie ma śladów", () => {
    const blood = createBlood(half);
    for (let i = 0; i < 200; i++) blood.update(0.1, [hurt(i * 0.2, 2)], () => null);
    expect(blood.stains).toEqual([]);
    expect(blood.drops.length).toBeLessThan(10);
  });
  it("krwawią zwierzęta i ludzie, a nie szkielety i mumie", () => {
    expect((["wildBoar", "capybara", "cannibal"] as const).every(bleeds)).toBe(true);
    expect((["skeleton", "mummy", "crab", "dolphin"] as const).some(bleeds)).toBe(false);
    for (const id of Object.keys(creatures) as CreatureId[]) if (creatures[id].child) expect(bleeds(id)).toBe(false);
  });
});
