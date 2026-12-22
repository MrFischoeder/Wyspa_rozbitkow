import { BufferGeometry, CircleGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial } from "three";
import { zones } from "../game/data/zones";
import { merge, part, roughen } from "../models/mesh";
import { createWreck } from "../models/objects";
import type { Revealable } from "./island";
import { palette } from "./palette";
import { CANYON_FLOOR, canyonCenter, CAVE, landformOf, WATERFALL, zoneCenter, type Terrain } from "./terrain";
import { createFlowMaterial, createPoolMesh, withFlow } from "./water";

/** Wstęga z kolejnych przekrojów: każdy to lewy i prawy brzeg. */
function ribbon(sections: [number, number, number][][]): BufferGeometry {
  const positions: number[] = [], index: number[] = [];
  sections.forEach(([left, right], i) => {
    positions.push(...left!, ...right!);
    if (i > 0) { const a = i * 2 - 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  let length = 0;
  const along = sections.map(([left], i) => {
    const before = sections[i - 1]?.[0];
    if (before) length += Math.hypot(left![0] - before[0], left![1] - before[1], left![2] - before[2]);
    return length;
  });
  return withFlow(geometry, (i) => [i % 2, along[Math.floor(i / 2)]!]);
}

/** Miejsca, które rozpoznaje się z daleka: wodospad, grota, wąwóz, jezioro, wrak. */
export function createLandmarks(terrain: Terrain): Revealable {
  const all = new Group();
  const groups = zones.map((_, zone) => {
    const group = new Group(), center = zoneCenter(zone);
    group.position.set(center.x, 0, center.z);
    group.visible = false;
    all.add(group);
    return group;
  });
  const solid = new MeshLambertMaterial({ vertexColors: true });

  for (const pool of terrain.pools) {
    const mesh = createPoolMesh(pool.radius + 0.9), center = zoneCenter(pool.zone);
    mesh.position.set(pool.x - center.x, pool.level, pool.z - center.z);
    groups[pool.zone]!.add(mesh);
  }

  zones.forEach((_, zone) => {
    const group = groups[zone]!, center = zoneCenter(zone);
    const ground = (x: number, z: number) => terrain.heightAt(center.x + x, center.z + z);
    switch (landformOf(zone)) {
      case "waterfall": {
        const w = WATERFALL.halfWidth, sections: [number, number, number][][] = [];
        for (let z = -3.4; z < WATERFALL.edgeZ - 0.4; z += 0.5) {
          const y = Math.max(ground(0, z), ground(-w * 0.6, z), ground(w * 0.6, z)) + 0.07;
          sections.push([[-w * 0.75, y, z], [w * 0.75, y, z]]);
        }
        const lip = sections.at(-1)![0]![1];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          const z = WATERFALL.edgeZ + 0.1 + Math.sqrt(t) * 0.95;
          sections.push([[-w, lip + (WATERFALL.poolLevel - lip) * t * t, z], [w, lip + (WATERFALL.poolLevel - lip) * t * t, z]]);
        }
        group.add(new Mesh(ribbon(sections), createFlowMaterial(1.1)));
        const spray = Array.from({ length: 7 }, (_, i) =>
          part(roughen(new IcosahedronGeometry(0.3, 0), 0.2, i), palette.foam, { at: [-0.95 + i * 0.32, WATERFALL.poolLevel, WATERFALL.edgeZ + 1.1 + (i % 2) * 0.22], scale: [1, 0.6, 1] }));
        group.add(new Mesh(merge(spray), solid));
        break;
      }
      case "canyon": {
        const sections: [number, number, number][][] = [];
        for (let z = -6; z <= 6.5; z += 0.4) {
          const x = canyonCenter(z) - 0.35, y = Math.max(0.06, ground(x, z) + 0.08);
          if (ground(x, z) > CANYON_FLOOR + 0.6) continue;
          sections.push([[x - 0.42, y, z], [x + 0.42, y, z]]);
        }
        group.add(new Mesh(ribbon(sections), createFlowMaterial(0.4)));
        break;
      }
      case "cave": {
        const floor = CAVE.groundLevel, z = CAVE.mouthZ + 0.5;
        const mouth = new Mesh(new CircleGeometry(1.6, 9), new MeshBasicMaterial({ color: palette.caveDark }));
        mouth.position.set(0, floor + 0.55, z);
        mouth.scale.set(0.95, 1.2, 1);
        group.add(mouth);
        const arch = Array.from({ length: 9 }, (_, i) => {
          const angle = -0.25 + (i / 8) * (Math.PI + 0.5);
          return part(roughen(new IcosahedronGeometry(0.55, 0), 0.22, 60 + i), i % 2 ? palette.rock : palette.rockDark, {
            at: [Math.cos(angle) * 1.85, floor + 0.55 + Math.sin(angle) * 2.2, z], scale: [1, 1, 1.3],
          });
        });
        const stones = new Mesh(merge(arch), solid);
        stones.castShadow = true;
        group.add(stones);
        break;
      }
      case "wreck": {
        const wreck = new Mesh(createWreck({ seed: 21 }), solid);
        wreck.position.set(-2.4, ground(-2.4, -2.2) - 0.05, -2.2);
        wreck.rotation.set(0.08, 0.5, 0.06);
        wreck.castShadow = true;
        group.add(wreck);
        break;
      }
    }
  });
  return { object: all, setReveal: (zone, amount) => { groups[zone]!.visible = amount > 0.25; } };
}
