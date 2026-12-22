import { BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry } from "three";
import type { BoatId } from "../game/data/boats";
import { palette as c } from "../world/palette";
import { createRaft } from "./camp";
import { merge, part } from "./mesh";

const box = (w: number, h: number, d: number, color: number, at: [number, number, number], rotate: [number, number, number] = [0, 0, 0]) => part(new BoxGeometry(w, h, d), color, { at, rotate });
const pole = (radius: number, length: number, color: number, at: [number, number, number], rotate: [number, number, number] = [0, 0, 0]) => part(new CylinderGeometry(radius * 0.85, radius, length, 6), color, { at, rotate });

/** Kadłub z przekrojów wzdłuż osi z. Każdy przekrój: położenie, połowa szerokości, wysokość burty i dna. */
function hull(sections: readonly [z: number, half: number, top: number, bottom: number][], color: number, inside: number): BufferGeometry[] {
  const outer: number[] = [], deck: number[] = [];
  for (let i = 0; i < sections.length - 1; i++) {
    const [az, aw, at, ab] = sections[i]!, [bz, bw, bt, bb] = sections[i + 1]!;
    for (const s of [-1, 1]) {
      const quad = [[s * aw, at, az], [s * aw * 0.35, ab, az], [s * bw * 0.35, bb, bz], [s * bw, bt, bz]] as const;
      const order = s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const n of order) outer.push(...quad[n]!);
    }
    const floor = [[-aw, at - 0.22, az], [aw, at - 0.22, az], [bw, bt - 0.22, bz], [-bw, bt - 0.22, bz]] as const;
    for (const n of [0, 2, 1, 0, 3, 2]) deck.push(...floor[n]!);
  }
  const mesh = (points: number[], tone: number) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
    geometry.computeVertexNormals();
    return part(geometry, tone);
  };
  return [mesh(outer, color), mesh(deck, inside)];
}
/** Trójkątny żagiel widoczny z obu stron. */
function sail([a, b, d]: readonly [readonly number[], readonly number[], readonly number[]], color: number): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([...a, ...b, ...d, ...a, ...d, ...b]), 3));
  return part(geometry, color);
}

const models: Record<BoatId, () => BufferGeometry> = {
  raft: () => createRaft({ wood: 1, rope: 1, food: 0 }),
  canoe: () => merge([
    ...hull([[-2.5, 0.04, 0.95, 0.5], [-1.7, 0.45, 0.62, 0.05], [0, 0.62, 0.52, 0], [1.7, 0.45, 0.62, 0.05], [2.5, 0.04, 0.95, 0.5]], c.plank, c.plankDark),
    box(1, 0.07, 0.28, c.trunk, [0, 0.5, 0.7]), box(1, 0.07, 0.28, c.trunk, [0, 0.5, -1.1]), box(0.1, 0.2, 0.5, c.flag, [0, 0.95, 2.35]),
    pole(0.035, 2, c.trunkDark, [0.62, 0.72, 0.3], [1.3, 0, 0.2]), box(0.22, 0.04, 0.45, c.plank, [0.8, 0.45, 1.3], [0.25, 0, 0.1]),
  ]),
  proa: () => merge([
    ...hull([[-3.2, 0.04, 1.1, 0.6], [-2, 0.5, 0.72, 0.05], [0, 0.66, 0.6, -0.05], [2, 0.5, 0.72, 0.05], [3.3, 0.04, 1.2, 0.65]], c.mahogany, c.plank),
    // Pływak po lewej burcie.
    part(new CylinderGeometry(0.19, 0.19, 3.4, 6), c.mahogany, { at: [-2.1, 0.12, 0], rotate: [Math.PI / 2, 0, 0] }), part(new ConeGeometry(0.19, 0.7, 6), c.mahogany, { at: [-2.1, 0.12, 2.05], rotate: [Math.PI / 2, 0, 0] }),
    pole(0.05, 2.6, c.trunk, [-1, 0.62, 0.8], [0, 0, 1.45]), pole(0.05, 2.6, c.trunk, [-1, 0.62, -0.8], [0, 0, 1.45]),
    pole(0.07, 4.6, c.trunkDark, [0, 2.8, 0.7]), pole(0.045, 4.4, c.trunk, [0.05, 2.7, -0.4], [-0.75, 0, 0]),
    sail([[0.08, 5, 0.8], [0.35, 1.1, 1.9], [0.35, 1.15, -2.2]], c.sail), sail([[0.1, 3.4, 0.96], [0.4, 1.1, 1.9], [0.42, 1.12, 0.6]], c.flag),
  ]),
  cutter: () => merge([
    ...hull([[-3.6, 1.05, 1.5, 0.35], [-2.4, 1.35, 1.25, 0], [0, 1.5, 1.05, -0.15], [2.2, 1.1, 1.25, 0], [3.9, 0.05, 1.75, 0.8]], c.mahogany, c.plank),
    box(2.05, 1.05, 0.12, c.plankDark, [0, 0.95, -3.58]), box(0.12, 1, 0.5, c.plankDark, [0, 0.4, -3.85]),
    box(1.6, 0.8, 1.5, c.plank, [0, 1.15, 1]), box(1.8, 0.12, 1.75, c.plankDark, [0, 1.6, 1]), box(0.3, 0.25, 0.04, c.pond, [-0.4, 1.25, 0.24]), box(0.3, 0.25, 0.04, c.pond, [0.4, 1.25, 0.24]),
    pole(0.1, 6.4, c.trunkDark, [0, 4, 0.1]), pole(0.06, 3.6, c.trunk, [0, 1.95, -1.6], [Math.PI / 2, 0, 0]), pole(0.06, 2, c.trunk, [0, 1.9, 4.2], [1.3, 0, 0]),
    sail([[0.05, 7, 0], [0.12, 2.1, -0.1], [0.4, 2.1, -3.3]], c.sail), sail([[0.02, 6.3, 0.25], [0.15, 1.9, 4.9], [0.35, 2, 0.6]], c.sail), sail([[0.03, 7.3, 0.1], [0.03, 6.9, 0.1], [0.05, 7.1, -0.9]], c.flag),
    box(0.06, 0.18, 3.4, c.flag, [1.42, 0.95, -0.9]), box(0.06, 0.18, 3.4, c.flag, [-1.42, 0.95, -0.9]),
  ]),
};

export const createBoat = (id: BoatId): BufferGeometry => models[id]();
/** Gdzie na łodzi stoi żeglarz: wysokość pokładu i odległość od środka w stronę dziobu. */
export const helm: Record<BoatId, { deck: number; along: number }> = {
  raft: { deck: 0.42, along: -1.2 }, canoe: { deck: 0.2, along: -0.5 }, proa: { deck: 0.3, along: -1.4 }, cutter: { deck: 0.95, along: -2.4 },
};

/** Łódź w budowie: belki i wręgi przybywają razem z materiałami. */
export function createYard(progress: number): BufferGeometry {
  const ribs = Math.round(progress * 7), parts = [box(0.24, 0.24, 4.6, c.trunkDark, [0, 0.35, 0])];
  for (const z of [-1.7, 0, 1.7]) parts.push(pole(0.12, 2.6, c.trunk, [0, 0.12, z], [0, 0, Math.PI / 2]));
  for (let i = 0; i < ribs; i++) for (const s of [-1, 1]) {
    const z = -1.9 + i * 0.63, wide = 1 - Math.abs(z) * 0.22;
    parts.push(box(0.1, 1.15, 0.12, c.plank, [s * wide * 0.6, 0.85, z], [0, 0, -s * 0.55]));
  }
  if (progress > 0.6) for (const s of [-1, 1]) parts.push(box(0.07, 0.26, 3.7, c.plankDark, [s * 0.82, 1.2, 0]), box(0.07, 0.26, 3.9, c.plankDark, [s * 0.6, 0.85, 0]));
  return merge(parts);
}

export const createSailRoll = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.22, 0.22, 1.2, 9), c.sail, { at: [0, 0.26, 0], rotate: [0, 0, Math.PI / 2] }), part(new CylinderGeometry(0.22, 0.22, 1, 9), c.sail, { at: [0.05, 0.24, 0.42], rotate: [0, 0, Math.PI / 2] }), part(new CylinderGeometry(0.2, 0.2, 0.9, 9), c.sail, { at: [0, 0.6, 0.2], rotate: [0, 0.1, Math.PI / 2] }),
  part(new CylinderGeometry(0.235, 0.235, 0.09, 9), c.flag, { at: [-0.35, 0.26, 0], rotate: [0, 0, Math.PI / 2] }), part(new CylinderGeometry(0.235, 0.235, 0.09, 9), c.flag, { at: [0.35, 0.26, 0], rotate: [0, 0, Math.PI / 2] }),
]);
