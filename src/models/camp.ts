import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry } from "three";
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

export function createCampfire(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    parts.push(part(roughen(new IcosahedronGeometry(0.17, 0), 0.2, i), i % 2 ? palette.rock : palette.rockDark, { at: [Math.cos(angle) * 0.56, 0.09, Math.sin(angle) * 0.56] }));
  }
  for (let i = 0; i < 4; i++) {
    parts.push(part(new CylinderGeometry(0.06, 0.07, 0.85, 5), palette.trunkDark, { at: [0, 0.2, 0], rotate: [0, (i / 4) * Math.PI * 2, 0.95] }));
  }
  return merge(parts);
}

/** Płomienie mają własny, świecący materiał, więc są osobną siatką. */
export function createFlames(): BufferGeometry {
  return merge([
    part(new ConeGeometry(0.26, 0.85, 5), palette.flame, { at: [0, 0.6, 0] }),
    part(new ConeGeometry(0.17, 0.55, 5), palette.flameCore, { at: [0.12, 0.48, 0.14], rotate: [0.1, 0.6, -0.12] }),
    part(new ConeGeometry(0.15, 0.5, 5), palette.flameCore, { at: [-0.15, 0.45, 0.05], rotate: [0, 0.2, 0.16] }),
  ]);
}

/** Tratwa w budowie: liczba belek i lin rośnie z odłożonymi materiałami, skrzynie to zapas jedzenia, a żagiel pojawia się na końcu. */
export function createRaft({ wood, rope, food }: { wood: number; rope: number; food: number }): BufferGeometry {
  const logs = 8, laid = wood * logs, parts: BufferGeometry[] = [];
  for (const z of [-1.2, 1.2]) parts.push(part(new CylinderGeometry(0.09, 0.09, 3, 5), palette.trunkDark, { at: [0, 0.1, z], rotate: [0, 0, Math.PI / 2] }));
  for (let i = 0; i < Math.ceil(laid); i++) {
    parts.push(part(new CylinderGeometry(0.16, 0.17, 3.7 - (i % 3) * 0.18, 6), i % 2 ? palette.trunk : palette.plank, { at: [-1.23 + i * 0.35, 0.32, 0], rotate: [Math.PI / 2, 0, 0] }));
  }
  const ties = Math.round(rope * 5);
  for (let i = 0; i < ties; i++) parts.push(part(new BoxGeometry(2.95, 0.07, 0.1), palette.vine, { at: [0, 0.5, -1.4 + i * 0.7] }));
  // Skrzynie z zapasem jedzenia.
  for (let i = 0; i < Math.ceil(food * 4); i++) parts.push(part(new BoxGeometry(0.5, 0.42, 0.5), i % 2 ? palette.plank : palette.plankDark, { at: [i % 2 ? 0.95 : -0.95, 0.72, i < 2 ? 0.95 : 0.3], rotate: [0, i * 0.2, 0] }));
  if (wood >= 1 && rope >= 1) {
    parts.push(part(new CylinderGeometry(0.07, 0.09, 3.2, 5), palette.trunkDark, { at: [0, 1.95, -0.5] }));
    parts.push(part(new CylinderGeometry(0.05, 0.05, 2.2, 5), palette.trunkDark, { at: [0, 3.2, -0.42], rotate: [0, 0, Math.PI / 2] }));
    parts.push(part(new BoxGeometry(2, 1.7, 0.05), palette.sail, { at: [0, 2.32, -0.38], rotate: [0.08, 0, 0] }));
  }
  return merge(parts);
}
