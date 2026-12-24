import { BoxGeometry, type BufferGeometry, CylinderGeometry, IcosahedronGeometry } from "three";
import { palette } from "../world/palette";
import { merge, part, roughen } from "./mesh";

/** Szałas z belek i liści. Wejście jest od strony +z. */
export function createShelter(): BufferGeometry {
  const parts: BufferGeometry[] = [part(new CylinderGeometry(0.07, 0.08, 3.3, 5), palette.trunk, { at: [0, 2.02, 0], rotate: [Math.PI / 2, 0, 0] })];
  for (const z of [-1.5, 1.5]) for (const side of [-1, 1]) {
    parts.push(part(new CylinderGeometry(0.06, 0.08, 2.65, 5), palette.trunkDark, { at: [side * 0.72, 1.08, z], rotate: [0, 0, side * 0.6] }));
  }
  // Liście leżą na zakładkę, na przemian jaśniejsze i ciemniejsze.
  for (const side of [-1, 1]) for (let row = 0; row < 4; row++) for (let i = 0; i < 4; i++) {
    const down = 0.16 + row * 0.26;
    parts.push(part(new BoxGeometry(0.82, 0.05, 0.78), (row + i) % 2 ? palette.palmLeaf : palette.bigLeaf, {
      at: [side * down * 1.42, 2.08 - down * 1.86, -1.14 + i * 0.76], rotate: [(i % 2) * 0.06, 0, -side * (0.92 + (row % 2) * 0.06)],
    }));
  }
  parts.push(part(new BoxGeometry(1.5, 0.08, 2.5), palette.hat, { at: [0, 0.06, -0.1] }));
  return merge(parts);
}

/** Ognisko z samych patyków, w kamieniach albo z rusztem na dwóch stojakach. */
export function createCampfire(stage: 0 | 1 | 2 = 0): BufferGeometry {
  const parts: BufferGeometry[] = [part(new CylinderGeometry(0.42, 0.5, 0.05, 9), palette.ash, { at: [0, 0.02, 0] })];
  for (let i = 0; i < 8 && stage > 0; i++) {
    const angle = (i / 8) * Math.PI * 2;
    parts.push(part(roughen(new IcosahedronGeometry(0.17, 0), 0.2, i), i % 2 ? palette.rock : palette.rockDark, { at: [Math.cos(angle) * 0.56, 0.09, Math.sin(angle) * 0.56] }));
  }
  for (let i = 0; i < 5; i++) {
    parts.push(part(new CylinderGeometry(0.045, 0.06, 0.85, 5), palette.trunkDark, { at: [0, 0.2, 0], rotate: [0, (i / 5) * Math.PI * 2, 0.95] }));
  }
  if (stage < 2) return merge(parts);
  // Kijek do pieczenia, oparty na dwóch widełkach.
  for (const x of [-0.8, 0.8]) parts.push(part(new CylinderGeometry(0.03, 0.04, 0.95, 5), palette.trunk, { at: [x, 0.47, 0] }));
  parts.push(part(new CylinderGeometry(0.022, 0.022, 1.9, 5), palette.trunkDark, { at: [0, 0.95, 0], rotate: [0, 0, Math.PI / 2] }));
  return merge(parts);
}
