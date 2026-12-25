import { BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, OctahedronGeometry, SphereGeometry, type BufferGeometry } from "three";
import { createRng } from "../game/rng";
import { palette } from "../world/palette";
import { merge, part, roughen } from "./mesh";

// Rośliny i skały terenów innych niż plaża i dżungla. Wysokość modelu to około 2-3 metry, resztę robi skala rzeczy.

/** Jaśniej niż zwykle, żeby kolor było widać także w nocy. */
function shine(geometry: BufferGeometry, by: number): BufferGeometry {
  const colors = geometry.getAttribute("color");
  for (let i = 0; i < colors.count; i++) colors.setXYZ(i, colors.getX(i) * by, colors.getY(i) * by, colors.getZ(i) * by);
  return geometry;
}

/** Kępa pałek wodnych: długie, płowe liście i trzy brązowe kolby. */
export function createBulrush({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge([
    ...Array.from({ length: 7 }, () => { const angle = rng() * Math.PI * 2, out = rng() * 0.4, high = 0.9 + rng() * 0.7; return part(new ConeGeometry(0.05, high, 3, 1, true), rng() < 0.4 ? palette.murk : palette.bogReed, { at: [Math.sin(angle) * out, high / 2 - 0.1, Math.cos(angle) * out], rotate: [(rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.5], scale: [1.4, 1, 0.5] }); }),
    ...Array.from({ length: 3 }, (_, i) => { const angle = i * 2.1 + rng(), high = 1.35 + rng() * 0.45, x = Math.sin(angle) * 0.2, z = Math.cos(angle) * 0.2; return [part(new CylinderGeometry(0.012, 0.018, high, 3, 1, true), palette.bogReed, { at: [x, high / 2, z] }), part(new CylinderGeometry(0.045, 0.045, 0.24, 4), palette.cattail, { at: [x, high, z] })]; }).flat(),
  ]);
}
/** Płaskie liście na wodzie, każdy z wycięciem, a czasem z bladym kwiatem. */
export function createLilyPads({ seed, bloom }: { seed: number; bloom: boolean }): BufferGeometry {
  const rng = createRng(seed);
  return merge([
    ...Array.from({ length: 5 }, (_, i) => { const angle = i * 2.4 + rng(), out = i ? 0.45 + rng() * 0.6 : 0; return part(new CircleGeometry(0.24 + rng() * 0.16, 7, 0.3, 5.7).rotateX(-Math.PI / 2), i % 2 ? palette.lilyDark : palette.lily, { at: [Math.sin(angle) * out, i * 0.004, Math.cos(angle) * out], rotate: [0, rng() * 6, 0] }); }),
    ...(bloom ? [part(new ConeGeometry(0.13, 0.17, 5), palette.lilyBloom, { at: [0.1, 0.09, 0.05], rotate: [Math.PI, 0, 0] })] : []),
  ]);
}

/** Namorzyn: korona na szczudłowatych korzeniach. */
export function createMangrove({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + rng() * 0.4;
    parts.push(part(new CylinderGeometry(0.045, 0.06, 1.4, 4, 1, true), palette.trunkDark, { at: [Math.cos(angle) * 0.36, 0.4, Math.sin(angle) * 0.36], rotate: [Math.sin(angle) * -0.55, 0, Math.cos(angle) * 0.55] }));
  }
  parts.push(part(new CylinderGeometry(0.1, 0.13, 0.8, 5, 1, true), palette.trunkDark, { at: [0, 1.3, 0] }));
  for (let i = 0; i < 3; i++) {
    parts.push(part(roughen(new IcosahedronGeometry(0.7, 0), 0.2, seed + i), i === 0 ? palette.jungleLeafLight : palette.mangroveLeaf, { at: [(rng() - 0.5) * 1.1, 1.75 + rng() * 0.3, (rng() - 0.5) * 1.1], scale: [1.2, 0.6, 1.2] }));
  }
  return merge(parts);
}

export function createFarMangrove(): BufferGeometry {
  return merge([
    part(new ConeGeometry(0.5, 1.5, 4, 1, true), palette.trunkDark, { at: [0, 0.75, 0] }),
    part(new OctahedronGeometry(1.1), palette.mangroveLeaf, { at: [0, 1.9, 0], scale: [1.2, 0.6, 1.2] }),
  ]);
}

/** Akacja: rozwidlony pień i płaska korona jak parasol. */
export function createAcacia({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), parts = [part(new CylinderGeometry(0.07, 0.13, 1.1, 5, 1, true), palette.trunk, { at: [0, 0.5, 0] })];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + rng() * 0.6, x = Math.cos(a), z = Math.sin(a);
    parts.push(part(new CylinderGeometry(0.035, 0.06, 1.05, 4, 1, true), palette.trunk, { at: [x * 0.36, 1.4, z * 0.36], rotate: [z * 0.75, 0, -x * 0.75] }));
    parts.push(part(roughen(new IcosahedronGeometry(0.85, 0), 0.16, seed + i), i ? palette.acaciaLeaf : palette.acaciaLeafDark, { at: [x * 0.7, 1.9 + rng() * 0.22, z * 0.7], scale: [1.25, 0.26, 1.25] }));
  }
  return merge(parts);
}

export function createFarAcacia(): BufferGeometry {
  return merge([
    part(new CylinderGeometry(0.06, 0.12, 1.9, 3, 1, true), palette.trunk, { at: [0, 0.95, 0] }),
    part(new OctahedronGeometry(1.5), palette.acaciaLeaf, { at: [0, 1.95, 0], scale: [1.05, 0.22, 1.05] }),
  ]);
}

/** Kopalowiec: prosty, jasny pień i korona z szerokich, płaskich kęp na różnych wysokościach. Rośnie tam, gdzie na tropikalnych górach jest za sucho na dżunglę. */
export function createCopal({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), parts = [part(new CylinderGeometry(0.07, 0.14, 2, 5, 1, true), palette.trunk, { at: [0, 0.98, 0], rotate: [0.03, 0, -0.04] })];
  for (const [x, y, z, size] of [[0.42, 1.62, 0.1, 0.62], [-0.38, 1.88, -0.22, 0.7], [0.08, 2.2, 0.06, 0.78]] as const) {
    parts.push(part(roughen(new IcosahedronGeometry(size, 0), 0.13, seed + parts.length), parts.length % 2 ? palette.copalLeafDark : palette.copalLeaf, { at: [x, y, z], scale: [1.15, 0.5, 1.15], rotate: [0, rng() * 3, 0] }));
  }
  return merge(parts);
}

export function createFarCopal(): BufferGeometry {
  return merge([
    part(new ConeGeometry(0.15, 2.3, 3, 1, true), palette.trunk, { at: [0, 1.15, 0] }),
    part(new OctahedronGeometry(1), palette.copalLeaf, { at: [0, 1.95, 0], scale: [1.05, 0.55, 1.05] }),
  ]);
}

/** Zwęglony pień bez liści. */
export function createDeadTree({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), parts = [part(new CylinderGeometry(0.04, 0.13, 2, 5), palette.ashDark, { at: [0, 0.95, 0], rotate: [0.06, 0, 0.05] })];
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + rng() * 0.5, x = Math.cos(a), z = Math.sin(a), long = 0.5 + rng() * 0.4;
    parts.push(part(new ConeGeometry(0.04, long, 4), palette.ashDark, { at: [x * long * 0.38, 0.95 + i * 0.22, z * long * 0.38], rotate: [z * 0.9, 0, -x * 0.9] }));
  }
  return merge(parts);
}

export function createFarDeadTree(): BufferGeometry {
  return merge([
    part(new ConeGeometry(0.13, 2.1, 3, 1, true), palette.ashDark, { at: [0, 1, 0] }),
    part(new ConeGeometry(0.05, 0.9, 3, 1, true), palette.ashDark, { at: [0.28, 1.4, 0], rotate: [0, 0, -0.9] }),
  ]);
}

/** Olbrzymi grzyb: blady trzon i kapelusz w świecące kropki. */
export function createGiantMushroom({ seed, look }: { seed: number; look: number }): BufferGeometry {
  const rng = createRng(seed), parts = [
    part(new CylinderGeometry(0.12, 0.24, 1.7, 7, 1, true), palette.mushroomStem, { at: [0, 0.82, 0] }),
    part(new CylinderGeometry(0.3, 0.17, 0.1, 7), palette.mushroomStem, { at: [0, 1.2, 0] }),
    shine(part(new SphereGeometry(0.95, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), look ? palette.mushroomCapBlue : palette.mushroomCap, { at: [0, 1.6, 0], scale: [1, look ? 1.05 : 0.6, 1] }), 1.4),
    shine(part(new CylinderGeometry(0.94, 0.2, 0.14, 9), palette.glowDot, { at: [0, 1.54, 0] }), 1.3),
  ];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + rng() * 0.5, up = 0.35 + rng() * 0.75, r = Math.cos(up) * 0.95;
    parts.push(shine(part(new OctahedronGeometry(0.09 + rng() * 0.06), palette.glowDot, { at: [Math.cos(a) * r, 1.6 + Math.sin(up) * 0.95 * (look ? 1.05 : 0.6), Math.sin(a) * r] }), 3));
  }
  return merge(parts);
}

export function createFarMushroom(look: number): BufferGeometry {
  return merge([
    part(new CylinderGeometry(0.13, 0.22, 1.7, 3, 1, true), palette.mushroomStem, { at: [0, 0.82, 0] }),
    shine(part(new ConeGeometry(1, look ? 1.1 : 0.7, 6), look ? palette.mushroomCapBlue : palette.mushroomCap, { at: [0, look ? 2.1 : 1.9, 0] }), 1.4),
  ]);
}

/** Kępka świecących grzybków. */
export function createGlowcap({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 6 }, (_, i) => {
    const x = (rng() - 0.5) * 0.7, z = (rng() - 0.5) * 0.7, high = 0.2 + rng() * 0.25;
    return merge([
      part(new CylinderGeometry(0.025, 0.035, high, 4, 1, true), palette.mushroomStem, { at: [x, high / 2, z] }),
      part(new ConeGeometry(0.12, 0.13, 6), i % 3 ? palette.glowDot : palette.mushroomCapBlue, { at: [x, high + 0.03, z] }),
    ]);
  }));
}

/** Czarne, szkliste odłamki. */
export function createObsidianRock({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 6 }, (_, i) => {
    const a = i * 1.05, out = i ? 0.42 : 0, high = i ? 0.55 + rng() * 0.5 : 1.35;
    return part(new ConeGeometry(i ? 0.24 : 0.36, high, 4), i % 3 === 1 ? palette.obsidianEdge : palette.obsidianShard, { at: [Math.cos(a) * out, high / 2 - 0.05, Math.sin(a) * out], rotate: [Math.sin(a) * 0.35 * out * 2, rng() * 3, -Math.cos(a) * 0.35 * out * 2] });
  }));
}

/** Bryła, która spadła z wulkanu: czarna, z fioletowymi krawędziami i ostrymi odłamkami dookoła. */
export function createFallenObsidian(): BufferGeometry {
  const rng = createRng(83);
  return merge([
    part(roughen(new IcosahedronGeometry(0.85, 0), 0.3, 83), palette.obsidianShard, { at: [0, 0.5, 0], scale: [1.15, 0.95, 1] }),
    part(roughen(new IcosahedronGeometry(0.5, 0), 0.25, 84), palette.obsidian, { at: [0.75, 0.25, 0.35] }),
    ...Array.from({ length: 6 }, (_, i) => {
      const a = i * 1.05 + 0.3, high = 0.6 + rng() * 0.6;
      return part(new ConeGeometry(0.2, high, 4), i % 2 ? palette.obsidianLight : palette.obsidianEdge, { at: [Math.cos(a) * 0.8, high / 2 - 0.05, Math.sin(a) * 0.75], rotate: [Math.sin(a) * 0.5, rng() * 3, -Math.cos(a) * 0.5] });
    }),
  ]);
}

/** Skała z rdzawymi żyłami rudy. */
export function createOreVein({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), parts = [part(roughen(new IcosahedronGeometry(0.75, 0), 0.2, seed), palette.scree, { at: [0, 0.4, 0], scale: [1.15, 0.85, 1] })];
  for (let i = 0; i < 8; i++) {
    const a = i * 0.8 + rng() * 0.3, up = 0.25 + rng() * 0.8, r = Math.cos(up) * 0.72;
    parts.push(part(new BoxGeometry(0.24, 0.13, 0.2), palette.ore, { at: [Math.cos(a) * r * 1.12, 0.4 + Math.sin(up) * 0.58, Math.sin(a) * r], rotate: [rng(), a, rng()] }));
  }
  return merge(parts);
}

/** Pęknięcie w ziemi, z którego bucha gorąco. */
export function createVent({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed), parts: BufferGeometry[] = [part(new CylinderGeometry(0.5, 0.55, 0.05, 7), palette.lava, { at: [0, 0.06, 0], scale: [1, 1, 0.6] })];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push(part(roughen(new IcosahedronGeometry(0.17 + rng() * 0.08, 0), 0.2, seed + i), palette.ashDark, { at: [Math.cos(a) * 0.6, 0.08, Math.sin(a) * 0.4] }));
  }
  return merge(parts);
}
