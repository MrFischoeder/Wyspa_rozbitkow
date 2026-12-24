import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { SKIN } from "../src/models/skin";

interface Gltf {
  meshes: { primitives: { indices: number; attributes: Record<string, number> }[] }[]; accessors: { count: number; min?: number[]; max?: number[] }[];
  skins: { joints: number[] }[]; nodes: { name?: string }[]; images: { mimeType: string; bufferView: number }[]; materials: unknown[];
  bufferViews: { byteOffset?: number; byteLength: number }[]; animations: { name: string; channels: { target: { node: number; path: string } }[] }[];
}
const file = readFileSync("src/assets/rozbitek.glb"), length = file.readUInt32LE(12), model = JSON.parse(file.toString("utf8", 20, 20 + length)) as Gltf, data = file.subarray(28 + length);

it("model rozbitka mieści się w limitach gry", () => {
  const parts = model.meshes.flatMap(({ primitives }) => primitives);
  expect(file.length).toBeLessThanOrEqual(SKIN.bytes);
  expect([parts.length, model.materials.length, model.skins.length, model.images.length]).toEqual([1, 1, 1, 1]);
  expect(model.accessors[parts[0]!.indices]!.count / 3).toBeLessThanOrEqual(SKIN.triangles);
  expect(model.skins[0]!.joints.length).toBeLessThanOrEqual(SKIN.bones);
  // Wymiary JPEG-a są w znaczniku SOF.
  const { byteOffset = 0, byteLength } = model.bufferViews[model.images[0]!.bufferView]!, image = data.subarray(byteOffset, byteOffset + byteLength);
  let at = 2;
  while (![0xc0, 0xc1, 0xc2].includes(image[at + 1]!)) at += 2 + image.readUInt16BE(at + 2);
  expect([image.readUInt16BE(at + 5), image.readUInt16BE(at + 7)]).toEqual([SKIN.texture, SKIN.texture]);
});
it("model stoi na ziemi, ma ludzki wzrost i wszystkie kości, których używa gra", () => {
  const { min, max } = model.accessors[model.meshes[0]!.primitives[0]!.attributes.POSITION!]!;
  expect(Math.abs(min![1]!)).toBeLessThan(0.02);
  expect(max![1]! - min![1]!).toBeCloseTo(SKIN.height, 1);
  const bones = model.skins[0]!.joints.map((one) => model.nodes[one]!.name!.replace("mixamorig:", ""));
  for (const side of ["Left", "Right"]) for (const part of ["Arm", "ForeArm", "UpLeg", "Leg", "Foot", "ToeBase", "Toe_End"]) expect(bones).toContain(side + part);
  expect(bones).toEqual(expect.arrayContaining(["Hips", "Spine", "Spine2", "Head"]));
  expect(model.animations.map(({ name }) => name).sort()).toEqual(["run", "walk"]);
});
