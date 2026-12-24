import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { isLook, lookIds } from "../src/game/data/looks";
import { nextCastaway } from "../src/game/castaway";
import { loadGame, SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import { newGame } from "../src/game/state";
import { bodyOf, builds, createCollar, createHead, isNewLook } from "../src/models/looks";
import { SKIN } from "../src/models/skin";

interface Gltf {
  meshes: { primitives: { indices: number; attributes: Record<string, number> }[] }[]; accessors: { count: number; min?: number[]; max?: number[] }[];
  skins: { joints: number[] }[]; nodes: { name?: string }[]; images: { mimeType: string; bufferView: number }[]; materials: unknown[];
  bufferViews: { byteOffset?: number; byteLength: number }[]; animations: { name: string; channels: { target: { node: number; path: string } }[] }[];
}
const bodies = [["man", "rozbitek", 512], ["woman", "rozbitka", 1024]] as const;
const read = (name: string) => { const file = readFileSync(`src/assets/${name}.glb`), length = file.readUInt32LE(12); return { file, model: JSON.parse(file.toString("utf8", 20, 20 + length)) as Gltf, data: file.subarray(28 + length) }; };

it.each(bodies)("model (%s) mieści się w limitach gry", (_, name, texture) => {
  const { file, model, data } = read(name);
  const parts = model.meshes.flatMap(({ primitives }) => primitives);
  expect(file.length).toBeLessThanOrEqual(SKIN.bytes);
  expect([parts.length, model.materials.length, model.skins.length, model.images.length]).toEqual([1, 1, 1, 1]);
  expect(model.accessors[parts[0]!.indices]!.count / 3).toBeLessThanOrEqual(SKIN.triangles);
  expect(model.skins[0]!.joints.length).toBeLessThanOrEqual(SKIN.bones);
  // Wymiary JPEG-a są w znaczniku SOF.
  const { byteOffset = 0, byteLength } = model.bufferViews[model.images[0]!.bufferView]!, image = data.subarray(byteOffset, byteOffset + byteLength);
  let at = 2;
  while (![0xc0, 0xc1, 0xc2].includes(image[at + 1]!)) at += 2 + image.readUInt16BE(at + 2);
  expect([image.readUInt16BE(at + 5), image.readUInt16BE(at + 7)]).toEqual([texture, texture]);
});
it("każdy model stoi na ziemi, ma ludzki wzrost i wszystkie kości, których używa gra", () => {
  for (const [, name] of bodies) {
  const { model } = read(name);
  const { min, max } = model.accessors[model.meshes[0]!.primitives[0]!.attributes.POSITION!]!;
  expect(Math.abs(min![1]!)).toBeLessThan(0.02);
  expect(max![1]! - min![1]!).toBeCloseTo(SKIN.height, 1);
  const bones = model.skins[0]!.joints.map((one) => model.nodes[one]!.name!.replace("mixamorig:", ""));
  for (const side of ["Left", "Right"]) for (const part of ["Arm", "ForeArm", "UpLeg", "Leg", "Foot", "ToeBase", "Toe_End"]) expect(bones).toContain(side + part);
  expect(bones).toEqual(expect.arrayContaining(["Hips", "Spine", "Spine2", "Head"]));
  expect(model.animations.map(({ name }) => name).sort()).toEqual(["run", "walk"]);
  }
});
it("zastępcze głowy są lekkie, a każda postać ma swoje ciało", () => {
  for (const id of lookIds) {
    expect(builds[bodyOf(id)].size).toBeLessThanOrEqual(1);
    if (!isNewLook(id)) continue;
    for (const shape of [createHead(id), createCollar(id)]) {
      expect(shape.getAttribute("position").count / 3).toBeLessThan(2000);
      expect([...shape.getAttribute("position").array].every(Number.isFinite)).toBe(true);
    }
  }
});
it("wybór postaci trafia do zapisu, a po śmierci wybiera się od nowa", () => {
  const load = (state: object) => loadGame({ getItem: (key: string) => (key === SAVE_KEY ? JSON.stringify({ version: SAVE_VERSION, state }) : null), setItem() {}, removeItem() {} });
  expect(load({ ...newGame(7), look: "curly" })?.look).toBe("curly");
  expect(load(newGame(7))?.look).toBeUndefined();
  expect(load({ ...newGame(7), look: "toString" })).toBeNull();
  expect(isLook("toString")).toBe(false);
  expect(nextCastaway({ ...newGame(7), heirs: 0, look: "curly" }, { zone: 0, x: 0, z: 0, turn: 0 }).look).toBeUndefined();
});
