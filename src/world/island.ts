import {
  BufferAttribute, Color, DynamicDrawUsage, Group, InstancedMesh, Mesh, MeshLambertMaterial, Object3D, PlaneGeometry,
  type BufferGeometry,
} from "three";
import { zones } from "../game/data/zones";
import { createRng } from "../game/rng";
import { createRock, createSpire } from "../models/objects";
import { createBamboo, createBush, createFlowers, createGrass, createJungleTree, createMangrove, createPalm } from "../models/plants";
import { groundColor, palette } from "./palette";
import type { DecorItem, DecorKind } from "./scatter";
import { HALF_DEPTH, HALF_WIDTH, type Terrain } from "./terrain";

/** Część świata, która odsłania się strefami: 0 to pełna mgła, 1 to strefa odkryta. */
export interface Revealable { object: Object3D; setReveal(zone: number, amount: number): void }

export function createGround(terrain: Terrain): Revealable {
  const cell = 0.5, border = 4;
  const width = (HALF_WIDTH + border) * 2, depth = (HALF_DEPTH + border) * 2;
  const rng = createRng(terrain.seed + 5);
  const plane = new PlaneGeometry(width, depth, Math.round(width / cell), Math.round(depth / cell)).rotateX(-Math.PI / 2);
  const grid = plane.getAttribute("position");
  for (let i = 0; i < grid.count; i++) {
    const x = grid.getX(i) + (rng() - 0.5) * cell * 0.5, z = grid.getZ(i) + (rng() - 0.5) * cell * 0.5;
    grid.setXYZ(i, x, terrain.heightAt(x, z), z);
  }
  // Osobne wierzchołki dla każdego trójkąta: ostre krawędzie i jeden kolor na ściankę.
  const geometry = plane.toNonIndexed();
  geometry.deleteAttribute("uv");
  geometry.computeVertexNormals();
  const position = geometry.getAttribute("position"), normal = geometry.getAttribute("normal");
  const count = position.count / 3;
  const base = new Float32Array(count * 3), mistShare = new Float32Array(count).fill(1);
  const byZone: { triangle: number; weight: number }[][] = zones.map(() => []);
  const biomeColors = zones.map((z) => new Color(groundColor[z.biome]));
  const sand = new Color(palette.sand), wetSand = new Color(palette.wetSand), seabed = new Color(palette.seabed);
  const rock = new Color(palette.rock), canyonRock = new Color(0xb96f45), mist = new Color(palette.mist), color = new Color();

  for (let t = 0; t < count; t++) {
    const i = t * 3;
    const x = (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3;
    const y = (position.getY(i) + position.getY(i + 1) + position.getY(i + 2)) / 3;
    const z = (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3;
    const weights = terrain.weightsAt(x, z);
    color.setRGB(0, 0, 0);
    let red = 0, mud = 0;
    weights.forEach((w, zone) => {
      const c = biomeColors[zone]!, biome = zones[zone]!.biome;
      color.r += c.r * w; color.g += c.g * w; color.b += c.b * w;
      if (biome === "canyon") red += w;
      if (biome === "mangrove") mud += w;
      if (w > 0.02) byZone[zone]!.push({ triangle: t, weight: w });
    });
    if (y < 0) color.lerp(seabed, 1 - mud * 0.7);
    else if (y < 0.18) color.lerp(wetSand, 1 - mud);
    else if (y < 0.55) color.lerp(sand, 1 - mud);
    if (normal.getY(i) < 0.72 && y > 0.2) color.lerp(red > 0.5 ? canyonRock : rock, 0.85);
    color.multiplyScalar(0.94 + rng() * 0.12).toArray(base, i);
  }

  const colors = new BufferAttribute(new Float32Array(position.count * 3), 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute("color", colors);
  const paint = (t: number) => {
    const i = t * 3, m = Math.min(1, Math.max(0, mistShare[t]!));
    for (let v = 0; v < 3; v++) colors.setXYZ(i + v, base[i]! + (mist.r - base[i]!) * m, base[i + 1]! + (mist.g - base[i + 1]!) * m, base[i + 2]! + (mist.b - base[i + 2]!) * m);
  };
  for (let t = 0; t < count; t++) paint(t);

  const mesh = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true }));
  mesh.castShadow = mesh.receiveShadow = true;
  const shown = zones.map(() => 0);
  return {
    object: mesh,
    setReveal(zone, amount) {
      const change = amount - shown[zone]!;
      shown[zone] = amount;
      for (const { triangle, weight } of byZone[zone]!) {
        mistShare[triangle]! -= weight * change;
        paint(triangle);
      }
      colors.needsUpdate = true;
    },
  };
}

const models: Record<DecorKind, () => BufferGeometry[]> = {
  palm: () => [createPalm({ seed: 1, height: 2.9, bend: 0.8 }), createPalm({ seed: 2, height: 3.5, bend: 0.4 })],
  tree: () => [createJungleTree({ seed: 3, height: 2.3 }), createJungleTree({ seed: 4, height: 3.1 })],
  bamboo: () => [createBamboo({ seed: 5, height: 3.6 })],
  mangrove: () => [createMangrove({ seed: 6 })],
  bush: () => [createBush({ seed: 7 })],
  grass: () => [createGrass({ seed: 8 })],
  flowers: () => [createFlowers({ seed: 9 })],
  rock: () => [createRock({ seed: 10 })],
  spire: () => [createSpire({ seed: 11, height: 2.6 })],
};

/** Rośliny i skały. Wyrastają, gdy strefa się odsłania. */
export function createDecor(items: DecorItem[]): Revealable {
  const group = new Group(), helper = new Object3D(), tint = new Color();
  const byZone: { mesh: InstancedMesh; index: number; item: DecorItem }[][] = zones.map(() => []);
  const material = new MeshLambertMaterial({ vertexColors: true });
  for (const kind of Object.keys(models) as DecorKind[]) {
    const variants = models[kind]();
    variants.forEach((geometry, variant) => {
      const mine = items.filter((item) => item.kind === kind).filter((_, i) => i % variants.length === variant);
      if (mine.length === 0) return;
      const mesh = new InstancedMesh(geometry, material, mine.length);
      mesh.castShadow = kind !== "grass" && kind !== "flowers";
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mine.forEach((item, index) => {
        byZone[item.zone]!.push({ mesh, index, item });
        if (kind === "flowers") tint.set(palette.petals[Math.floor(item.tint * palette.petals.length)]!);
        else tint.setScalar(0.85 + item.tint * 0.3);
        mesh.setColorAt(index, tint);
      });
      group.add(mesh);
    });
  }
  const setReveal = (zone: number, amount: number) => {
    for (const { mesh, index, item } of byZone[zone]!) {
      helper.position.set(item.x, item.y, item.z);
      helper.rotation.y = item.turn;
      helper.scale.setScalar(Math.max(0.0001, item.scale * amount));
      helper.updateMatrix();
      mesh.setMatrixAt(index, helper.matrix);
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  zones.forEach((_, zone) => setReveal(zone, 0));
  return { object: group, setReveal };
}
