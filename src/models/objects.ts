import { BoxGeometry, BufferGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshLambertMaterial } from "three";
import { createRng } from "../game/rng";
import { palette } from "../world/palette";
import { merge, part, roughen } from "./mesh";

export function createRock({ seed }: { seed: number }): BufferGeometry {
  return part(roughen(new IcosahedronGeometry(0.6, 0), 0.25, seed), palette.rock, { at: [0, 0.2, 0], scale: [1.15, 0.8, 1] });
}

/** Wysoka, ostra skała. */
export function createSpire({ seed, height }: { seed: number; height: number }): BufferGeometry {
  return merge([
    part(roughen(new ConeGeometry(0.75, height, 5, 2), 0.14, seed), palette.rockDark, { at: [0, height / 2 - 0.2, 0], rotate: [0.08, 0, 0.1] }),
    part(roughen(new ConeGeometry(0.5, height * 0.6, 5, 1), 0.14, seed + 1), palette.rock, { at: [0.6, height * 0.3 - 0.2, 0.25], rotate: [0.1, 1, -0.16] }),
  ]);
}

/** Szczątki statku na plaży startowej. */
export function createWreck({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  const parts: BufferGeometry[] = [part(new BoxGeometry(3.8, 0.18, 0.3), palette.plankDark, { at: [0, 0.1, 0] })];
  for (let i = 0; i < 6; i++) {
    for (const side of [-1, 1]) {
      const height = (0.8 + rng() * 0.9) * (side > 0 ? 1 : 0.7);
      parts.push(part(new BoxGeometry(0.14, height, 0.12), palette.plankDark, { at: [-1.6 + i * 0.62, height / 2, side * 0.62], rotate: [side * 0.45, 0, 0] }));
    }
  }
  for (let i = 0; i < 4; i++) parts.push(part(new BoxGeometry(2.1 + rng(), 0.07, 0.24), palette.plank, { at: [-0.5, 0.25 + i * 0.27, -0.55 - i * 0.12], rotate: [-0.45, 0, (rng() - 0.5) * 0.06] }));
  parts.push(part(new CylinderGeometry(0.07, 0.1, 3.4, 5), palette.trunk, { at: [0.5, 1.4, 0], rotate: [0, 0, -0.45] }));
  parts.push(part(new BoxGeometry(1.1, 0.9, 0.04), palette.sail, { at: [0.75, 1.7, 0.06], rotate: [0.1, 0, -0.45] }));
  return merge(parts);
}

export interface Castaway {
  group: Group;
  /** Faza kroku. `null` oznacza, że postać stoi. */
  pose(stride: number | null): void;
}

/** Prosta figurka. Właściwa, animowana postać powstanie w etapie 4. */
export function createCastaway(): Castaway {
  const material = new MeshLambertMaterial({ vertexColors: true });
  const group = new Group(), body = new Group();
  const mesh = (geometry: BufferGeometry) => { const m = new Mesh(geometry, material); m.castShadow = false; return m; };
  body.add(mesh(merge([
    part(new CylinderGeometry(0.24, 0.3, 0.72, 6), palette.shirt, { at: [0, 1.02, 0] }),
    part(new IcosahedronGeometry(0.27, 1), palette.skin, { at: [0, 1.62, 0] }),
    part(new CylinderGeometry(0.5, 0.54, 0.06, 8), palette.hat, { at: [0, 1.76, 0] }),
    part(new CylinderGeometry(0.26, 0.29, 0.1, 8), palette.hatBand, { at: [0, 1.82, 0] }),
    part(new CylinderGeometry(0.2, 0.26, 0.2, 8), palette.hat, { at: [0, 1.95, 0] }),
  ])));
  const limb = (x: number, y: number, length: number, radius: number, color: number) => {
    const pivot = new Group();
    pivot.position.set(x, y, 0);
    pivot.add(mesh(part(new CylinderGeometry(radius, radius * 0.85, length, 5), color, { at: [0, -length / 2, 0] })));
    body.add(pivot);
    return pivot;
  };
  const legs = [limb(-0.14, 0.7, 0.7, 0.12, palette.trousers), limb(0.14, 0.7, 0.7, 0.12, palette.trousers)];
  const arms = [limb(-0.33, 1.32, 0.62, 0.08, palette.skin), limb(0.33, 1.32, 0.62, 0.08, palette.skin)];
  group.add(body);
  return {
    group,
    pose(stride) {
      const swing = stride === null ? 0 : Math.sin(stride) * 0.75;
      legs[0]!.rotation.x = swing; legs[1]!.rotation.x = -swing;
      arms[0]!.rotation.x = -swing; arms[1]!.rotation.x = swing;
      body.position.y = stride === null ? 0 : Math.abs(Math.cos(stride)) * 0.1;
    },
  };
}
