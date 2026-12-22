import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshLambertMaterial } from "three";
import { createRng } from "../game/rng";
import { CELL, CELLS, HALF, POND, type Field } from "./field";
import { smoothstep } from "./noise";
import { palette } from "./palette";

const CHUNK = 30;

/** Teren pocięty na kawałki, żeby karta graficzna pomijała te poza kadrem. */
export function createGround(field: Field): Group {
  const group = new Group(), material = new MeshLambertMaterial({ vertexColors: true });
  const rng = createRng(field.seed + 5);
  const c = (hex: number) => new Color(hex);
  const sand = c(palette.sand), wet = c(palette.wetSand), seabed = c(palette.seabed), meadow = c(palette.meadow), dry = c(palette.meadowDry);
  const jungle = field.biome === "jungle", jungleFloor = c(palette.jungleFloor), clearing = c(palette.jungleClearing), pondBed = c(palette.pondBed);
  const groveFloor = c(palette.groveFloor), forest = c(palette.forestFloor), rock = c(palette.rock), color = new Color();
  const at = (i: number, j: number) => { const x = i * CELL - HALF, z = j * CELL - HALF; return [x, field.heightAt(x, z), z] as const; };

  for (let cj = 0; cj < CELLS; cj += CHUNK) {
    for (let ci = 0; ci < CELLS; ci += CHUNK) {
      const positions: number[] = [], colors: number[] = [];
      let highest = -Infinity;
      for (let j = cj; j < cj + CHUNK; j++) {
        for (let i = ci; i < ci + CHUNK; i++) {
          const a = at(i, j), b = at(i + 1, j), d = at(i, j + 1), e = at(i + 1, j + 1);
          const triangles = (i + j) % 2 === 0 ? [[a, d, e], [a, e, b]] : [[a, d, b], [b, d, e]];
          for (const [p, q, r] of triangles as (readonly [number, number, number])[][]) {
            const x = (p![0] + q![0] + r![0]) / 3, y = (p![1] + q![1] + r![1]) / 3, z = (p![2] + q![2] + r![2]) / 3;
            highest = Math.max(highest, p![1], q![1], r![1]);
            const shore = field.shoreAt(x, z), grove = field.groveAt(x, z);
            if (shore < 0) color.copy(wet).lerp(seabed, smoothstep(0, -12, shore));
            else if (jungle) {
              color.copy(clearing).lerp(jungleFloor, smoothstep(-0.45, 0, grove)).lerp(sand, 1 - smoothstep(12, 26, shore + grove * 14));
              if (shore < 5) color.lerp(wet, 0.85);
              if (field.pond && y < POND.level + 0.1 && Math.hypot(x - field.pond.x, z - field.pond.z) < POND.radius + 6) color.copy(pondBed);
            } else {
              color.copy(meadow).lerp(dry, smoothstep(0, -0.5, grove)).lerp(groveFloor, smoothstep(-0.05, 0.25, grove)).lerp(forest, smoothstep(110, 180, shore) * 0.6);
              color.lerp(sand, 1 - smoothstep(26, 52, shore + grove * 24));
              if (shore < 5) color.lerp(wet, 0.85);
            }
            if (field.slopeAt(x, z) > 0.62 && y > 3) color.lerp(rock, 0.85);
            color.multiplyScalar(0.95 + rng() * 0.1);
            for (const v of [p!, q!, r!]) { positions.push(...v); colors.push(color.r, color.g, color.b); }
          }
        }
      }
      // Głębokiego dna i tak nie widać przez wodę.
      if (highest < -2.6) continue;
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
      geometry.computeVertexNormals();
      const mesh = new Mesh(geometry, material);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  return group;
}
