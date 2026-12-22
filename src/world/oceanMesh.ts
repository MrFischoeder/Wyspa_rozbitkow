import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshLambertMaterial } from "three";
import { islands, zones, seaPosition } from "../game/data/zones";
import { createRng } from "../game/rng";
import { smoothstep } from "./noise";
import type { Ocean } from "./ocean";
import { palette } from "./palette";

const STEP = 7;

/** Wyspy widziane z morza, każda jako osobna siatka. */
export function createIslands(ocean: Ocean): Group {
  const group = new Group(), material = new MeshLambertMaterial({ vertexColors: true, flatShading: true }), rng = createRng(ocean.seed + 9);
  const sand = new Color(palette.sand), wet = new Color(palette.wetSand), jungle = new Color(palette.jungleFloor), meadow = new Color(palette.meadow), rock = new Color(palette.rock), color = new Color();
  islands.forEach((_, island) => {
    const mine = zones.flatMap((zone, id) => (zone.island === island ? [seaPosition(id)] : [])), positions: number[] = [], colors: number[] = [];
    const [left, right, top, bottom] = [Math.min(...mine.map((o) => o.x)), Math.max(...mine.map((o) => o.x)), Math.min(...mine.map((o) => o.z)), Math.max(...mine.map((o) => o.z))];
    const at = (x: number, z: number) => [x, ocean.heightAt(x, z), z] as const;
    for (let x = left - 91; x < right + 91; x += STEP) for (let z = top - 91; z < bottom + 91; z += STEP) {
      const a = at(x, z), b = at(x + STEP, z), c = at(x, z + STEP), d = at(x + STEP, z + STEP);
      if (Math.max(a[1], b[1], c[1], d[1]) < -3) continue;
      for (const triangle of [[a, c, d], [a, d, b]]) {
        const y = (triangle[0]![1] + triangle[1]![1] + triangle[2]![1]) / 3, steep = Math.max(...triangle.map((v) => v[1])) - Math.min(...triangle.map((v) => v[1]));
        color.copy(wet).lerp(sand, smoothstep(0, 0.8, y)).lerp(meadow, smoothstep(1.7, 3, y)).lerp(jungle, smoothstep(3, 8, y));
        if (steep > 6) color.lerp(rock, 0.7);
        color.multiplyScalar(0.94 + rng() * 0.12);
        for (const v of triangle) { positions.push(...v); colors.push(color.r, color.g, color.b); }
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
    geometry.computeVertexNormals();
    group.add(new Mesh(geometry, material));
  });
  return group;
}
