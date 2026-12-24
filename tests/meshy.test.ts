import { expect, it } from "vitest";
import { Vector3 } from "three";
import { meshy, trianglesOf, type MeshyId } from "../src/models/meshy";
import { meshyData } from "../src/models/meshyData";
import { createFallenPalm, createFarPalm, createPalm, createPalmLeaf } from "../src/models/plants";
import { PALMS } from "../src/world/finds";

const ids = Object.keys(meshyData) as MeshyId[];

it.each(ids)("%s: model z Meshy jest mały, pokolorowany i bez błędnych liczb", (id) => {
  const geometry = meshy(id), position = geometry.getAttribute("position"), color = geometry.getAttribute("color");
  expect(trianglesOf(id)).toBeLessThanOrEqual(400);
  expect(meshyData[id].length).toBeLessThan(8000);
  expect(position.count).toBe(trianglesOf(id) * 3);
  expect(color.count).toBe(position.count);
  for (const attribute of [position, color, geometry.getAttribute("normal")]) expect([...attribute.array].every(Number.isFinite)).toBe(true);
  geometry.computeBoundingBox();
  const size = geometry.boundingBox!.getSize(new Vector3());
  expect(Math.max(size.x, size.y, size.z)).toBeCloseTo(1, 1);
});
it("palmy mieszczą się w budżecie, a pień kończy się tam, gdzie wiszą kokosy", () => {
  const triangles = (one: ReturnType<typeof createPalm>) => one.getAttribute("position").count / 3;
  for (const palm of PALMS) {
    expect(triangles(createPalm(palm))).toBeLessThanOrEqual(360);
    expect(triangles(createFarPalm(palm))).toBeLessThanOrEqual(20);
    // Czubek pnia bez liści.
    const stem = createPalm(palm).getAttribute("position"), top = Array.from({ length: trianglesOf("palmTrunk") * 3 }, (_, i) => new Vector3().fromBufferAttribute(stem, i)).filter(({ y }) => y > palm.height - 0.25);
    expect(top.length).toBeGreaterThan(5);
    expect(top.reduce((sum, { x }) => sum + x, 0) / top.length).toBeCloseTo(palm.bend, 0);
  }
  expect(triangles(createFallenPalm({ seed: 27 }))).toBeLessThanOrEqual(300);
  expect(triangles(createPalmLeaf())).toBeLessThanOrEqual(40);
});
