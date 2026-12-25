import { describe, expect, it } from "vitest";
import { BOX_FIRST, createLids, gaze } from "../src/world/boxes";
import { closedModels, openModels, storeModels } from "../src/models/stores";

const me = { x: 0, z: 0 }, north = { x: 0, z: -1 };
describe("wskazywanie skrzyń", () => {
  it("z dwóch skrzyń obok siebie wybiera tę, na którą gracz patrzy", () => {
    const left = { x: -0.6, z: -1.3, radius: 0.6 }, right = { x: 0.6, z: -1.3, radius: 0.6 };
    expect(gaze(me, { x: -0.5, z: -1 }, left)).toBeLessThan(gaze(me, { x: -0.5, z: -1 }, right));
    expect(gaze(me, { x: 0.5, z: -1 }, right)).toBeLessThan(gaze(me, { x: 0.5, z: -1 }, left));
  });
  it("skrzynia na wprost wygrywa z bliższym drzewem z boku", () => {
    expect(gaze(me, north, { x: 0, z: -1.7, radius: 0.6 }) - BOX_FIRST).toBeLessThan(gaze(me, north, { x: 1, z: 0, radius: 0.4 }));
  });
  it("drzewo na wprost wygrywa ze skrzynią za plecami", () => {
    expect(gaze(me, north, { x: 0, z: -1.2, radius: 0.4 })).toBeLessThan(gaze(me, north, { x: 0, z: 1.2, radius: 0.6 }) - BOX_FIRST);
  });
});
describe("wieka skrzyń", () => {
  it("skrzynia zamyka się po trzech minutach bez gracza", () => {
    const lids = createLids(), box = { x: 4, z: 5 };
    expect(lids.open(box, 0)).toBe(true);
    expect(lids.open(box, 10)).toBe(false);
    expect(lids.update(200_000, [box])).toBe(false);
    expect(lids.update(300_000, [])).toBe(false);
    expect(lids.isOpen(box)).toBe(true);
    expect(lids.update(380_001, [])).toBe(true);
    expect(lids.isOpen(box)).toBe(false);
  });
  it("przestawiona skrzynia jest zamknięta", () => {
    const lids = createLids();
    lids.open({ x: 4, z: 5 }, 0);
    expect(lids.isOpen({ x: 5, z: 5 })).toBe(false);
  });
  it("otwarta skrzynia wygląda inaczej niż zamknięta i jest wyższa", () => {
    const tall = (make: () => ReturnType<(typeof storeModels)["chest"]>) => { const shape = make(); shape.computeBoundingBox(); return shape.boundingBox!.max.y; };
    for (const [kind, open] of Object.entries(openModels)) expect(tall(open), kind).toBeGreaterThan(tall(closedModels[kind as keyof typeof openModels]!) + 0.1);
  });
});
