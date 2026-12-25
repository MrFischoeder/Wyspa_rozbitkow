import { BufferAttribute, type BufferGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Object3D, PlaneGeometry } from "three";
import { createCoral, createKelp, createReefFish, createSeaBoulder, createSeaGrass } from "../models/sea";
import type { Land } from "./field";
import type { Point } from "./hex";
import { smoothstep } from "./noise";
import { palette } from "./palette";
import { floorAt } from "./underwater";

// Dno widziane z góry przez wodę: piasek, rafa, wodorosty i ławice przy graczu. Dalej woda i tak jest nieprzejrzysta.

const SIZE = 190, CELLS = 38, STEP = SIZE / CELLS, PATCH = 8, AROUND = 9, SCHOOLS = 4, SCHOOL = 9;
/** Dno powstaje od nowa, gdy gracz odpłynie tyle metrów od jego środka, a na lądzie dalej niż `inland` od morza wcale. */
const MOVED = 20, INLAND = 45;
/** Stała liczba od 0 do 1 dla kratki dna, więc po powrocie leży tam to samo. */
const chance = (a: number, b: number, salt: number) => { const v = Math.sin(a * 127.1 + b * 311.7 + salt * 74.7) * 43758.5453; return v - Math.floor(v); };

export interface SeaFloorView {
  object: Group;
  update(player: Point, time: number, still: boolean): void;
}

export function createSeaFloorView(land: Pick<Land, "heightAt" | "shoreAt">): SeaFloorView {
  const object = new Group(), solid = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const plane = new PlaneGeometry(SIZE, SIZE, CELLS, CELLS).rotateX(-Math.PI / 2), points = plane.getAttribute("position") as BufferAttribute, flat = Float32Array.from(points.array), colors = new BufferAttribute(new Float32Array(points.count * 3), 3);
  plane.setAttribute("color", colors);
  const bed = new Mesh(plane, solid);
  bed.frustumCulled = false;
  const swarm = (geometry: BufferGeometry, count: number) => {
    const mesh = new InstancedMesh(geometry, solid, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    object.add(mesh);
    return mesh;
  };
  const most = (AROUND * 2 + 1) ** 2, props = [swarm(createSeaBoulder(), most), swarm(createCoral(), most), swarm(createKelp(), most), swarm(createSeaGrass(), most)], fish = [0, 2].map((i) => swarm(createReefFish(palette.corals[i]!), (SCHOOLS * SCHOOL) / 2));
  object.add(bed);
  object.visible = false;

  // Rośliny nie wystają z wody, choćby rosły na płyciźnie.
  const tall = props.map(({ geometry }) => { geometry.computeBoundingBox(); return geometry.boundingBox!.max.y; });
  const helper = new Object3D(), matrix = new Matrix4(), sand = new Color(palette.sand), dark = new Color(palette.seabed), blue = new Color(palette.seaDeep), color = new Color();
  let middle: Point | null = null, schools: { x: number; y: number; z: number; phase: number }[] = [];
  const lay = (player: Point) => {
    // Węzły leżą zawsze w tych samych miejscach mapy, więc przy przesuwaniu dno nie faluje.
    const at = { x: Math.round(player.x / STEP) * STEP, z: Math.round(player.z / STEP) * STEP };
    middle = { ...player };
    for (let i = 0; i < points.count; i++) {
      const x = flat[i * 3]! + at.x, z = flat[i * 3 + 2]! + at.z, y = floorAt(land, x, z), rough = y < -4 ? (chance(x, z, 1) - 0.5) * 1.1 : 0;
      points.setXYZ(i, x, y + rough, z);
      // Im głębiej, tym mniej światła: dno robi się niebieskie i ciemne.
      color.copy(sand).lerp(dark, 0.3 + chance(Math.floor(x / 22), Math.floor(z / 22), 2) * 0.7).multiplyScalar(0.9 + chance(x, z, 3) * 0.16).lerp(blue, 0.12 * smoothstep(0.6, 3, -y) + 0.52 * smoothstep(3, 18, -y)).toArray(colors.array, i * 3);
    }
    points.needsUpdate = colors.needsUpdate = true;
    plane.computeVertexNormals();
    const counts = props.map(() => 0), cx = Math.round(player.x / PATCH), cz = Math.round(player.z / PATCH);
    schools = [];
    for (let i = cx - AROUND; i <= cx + AROUND; i++) for (let j = cz - AROUND; j <= cz + AROUND; j++) {
      const x = (i + chance(i, j, 4) - 0.5) * PATCH, z = (j + chance(i, j, 5) - 0.5) * PATCH, y = floorAt(land, x, z), roll = chance(i, j, 6);
      if (y > -2.4) continue;
      // Rafa rośnie kępami, a między nimi jest goły piasek.
      const lush = chance(Math.floor(i / 4), Math.floor(j / 4), 7), kind = roll > 0.35 + lush * 0.6 ? -1 : roll < 0.13 ? 0 : lush > 0.55 ? (roll < 0.5 ? 1 : 2) : 3;
      if (kind >= 0) {
        helper.position.set(x, y - 0.1, z);
        helper.rotation.set(0, roll * 40, 0);
        helper.scale.setScalar(Math.min((-y * 0.75) / tall[kind]!, kind === 0 ? 1.2 + chance(i, j, 8) * 1.4 : 1.1 + chance(i, j, 8) * 1.1));
        helper.updateMatrix();
        props[kind]!.setMatrixAt(counts[kind]!++, helper.matrix);
      }
      if (schools.length < SCHOOLS && y < -3 && chance(i, j, 9) < 0.03) schools.push({ x, y: Math.max(y + 0.9, y * 0.55), z, phase: roll * 20 });
    }
    props.forEach((mesh, i) => { mesh.count = counts[i]!; mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; });
  };
  return {
    object,
    update(player, time, still) {
      object.visible = land.shoreAt(player.x, player.z) < INLAND;
      if (!object.visible) return;
      if (!middle || Math.hypot(player.x - middle.x, player.z - middle.z) > MOVED) lay(player);
      const now = still ? 0 : time, counts = [0, 0];
      schools.forEach(({ x, y, z, phase }, s) => {
        for (let i = 0; i < SCHOOL; i++) {
          const a = now * 0.3 + phase + i * 0.15, r = 3.4 + (i % 3) * 0.6;
          helper.position.set(x + Math.cos(a) * r, y + Math.sin(i * 1.7) * 0.4, z + Math.sin(a) * r);
          helper.rotation.set(0, Math.atan2(-Math.sin(a), Math.cos(a)), 0);
          helper.scale.setScalar(1.7);
          helper.updateMatrix();
          fish[s % 2]!.setMatrixAt(counts[s % 2]!++, matrix.copy(helper.matrix));
        }
      });
      fish.forEach((mesh, i) => { mesh.count = counts[i]!; mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; });
    },
  };
}
