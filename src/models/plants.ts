import { BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, OctahedronGeometry, TorusGeometry } from "three";
import { createRng } from "../game/rng";
import { palette } from "../world/palette";
import { merge, part, roughen } from "./mesh";

export function createPalm({ seed, height, bend }: { seed: number; height: number; bend: number }): BufferGeometry {
  const rng = createRng(seed);
  const parts: BufferGeometry[] = [];
  const segments = 4;
  const lean = (t: number) => bend * t * t;
  for (let i = 0; i < segments; i++) {
    const t = (i + 0.5) / segments;
    const tilt = Math.atan2(lean((i + 1) / segments) - lean(i / segments), height / segments);
    parts.push(part(new CylinderGeometry(0.11 - i * 0.012, 0.16 - i * 0.012, height / segments + 0.06, 5, 1, true), i % 2 ? palette.trunkDark : palette.trunk, { at: [lean(t), t * height, 0], rotate: [0, 0, -tilt] }));
  }
  for (let i = 0; i < 7; i++) {
    parts.push(part(frond(1.7 + rng() * 0.4, 0.5 + rng() * 0.5), i % 2 ? palette.palmLeaf : palette.jungleLeafLight, { at: [bend, height, 0], rotate: [0, (i / 7) * Math.PI * 2 + rng() * 0.4, 0] }));
  }
  parts.push(part(new IcosahedronGeometry(0.17, 0), palette.trunkDark, { at: [bend + 0.14, height - 0.14, 0.1] }));
  return merge(parts);
}

/** Liść palmy: załamana na środku wstęga, która opada łukiem. */
function frond(length: number, drop: number): BufferGeometry {
  const steps = 3, vertices: number[] = [];
  const at = (i: number, side: number) => {
    const t = i / steps, width = 0.34 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.15));
    return [t * length, 0.45 * Math.sin(t * Math.PI * 0.8) - drop * t * t * 1.5 - Math.abs(side) * 0.13, side * width];
  };
  for (let i = 0; i < steps; i++) {
    for (const side of [-1, 1]) {
      const a = at(i, 0), b = at(i + 1, 0), c = at(i, side), d = at(i + 1, side);
      const triangles = side > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c];
      for (const p of triangles) vertices.push(...p);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(vertices), 3));
  return geometry;
}

export function createJungleTree({ seed, height }: { seed: number; height: number }): BufferGeometry {
  const rng = createRng(seed);
  const parts = [part(new CylinderGeometry(0.13, 0.24, height, 5, 1, true), palette.trunkDark, { at: [0, height / 2, 0] })];
  for (let i = 0; i < 3; i++) {
    parts.push(part(roughen(new IcosahedronGeometry(0.95 - i * 0.12, 0), 0.18, seed + i), i === 1 ? palette.jungleLeafLight : palette.jungleLeaf, {
      at: [(rng() - 0.5) * 0.9, height + i * 0.45, (rng() - 0.5) * 0.9], scale: [1.25, 0.75, 1.25],
    }));
  }
  return merge(parts);
}

/** Mahoń: gruby, czerwony pień z przyporami i szeroka, ruda korona, żeby było go widać z daleka. */
export function createMahogany({ seed, height }: { seed: number; height: number }): BufferGeometry {
  const parts = [part(new CylinderGeometry(0.16, 0.3, height, 6, 1, true), palette.mahogany, { at: [0, height / 2, 0] })];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    parts.push(part(new ConeGeometry(0.16, 0.9, 3), palette.mahogany, { at: [Math.cos(a) * 0.27, 0.35, Math.sin(a) * 0.27], rotate: [0, -a, 0] }));
    parts.push(part(roughen(new IcosahedronGeometry(0.8, 0), 0.16, seed + i), i % 2 ? palette.mahoganyLeaf : palette.jungleLeafLight, { at: [Math.cos(a) * 0.7, height + (i % 2) * 0.4, Math.sin(a) * 0.7], scale: [1.2, 0.6, 1.2] }));
  }
  return merge(parts);
}

export function createBamboo({ seed, height }: { seed: number; height: number }): BufferGeometry {
  const rng = createRng(seed);
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const h = height * (0.7 + rng() * 0.45), x = (rng() - 0.5) * 0.9, z = (rng() - 0.5) * 0.9, tilt = (rng() - 0.5) * 0.16;
    parts.push(part(new CylinderGeometry(0.05, 0.07, h, 4, 1, true), palette.bambooStem, { at: [x, h / 2, z], rotate: [0, 0, tilt] }));
    for (let j = 0; j < 3; j++) {
      parts.push(part(new ConeGeometry(0.13, 0.85, 3), palette.bambooLeaf, { at: [x - Math.sin(tilt) * h * 0.4 + (rng() - 0.5) * 0.4, h * (0.72 + j * 0.13), z + (rng() - 0.5) * 0.4], rotate: [rng() * 2 - 1, rng() * 6, 1.1 + rng() * 0.6] }));
    }
  }
  return merge(parts);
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

export function createBush({ seed }: { seed: number }): BufferGeometry {
  return merge([
    part(roughen(new IcosahedronGeometry(0.42, 0), 0.2, seed), palette.bush, { at: [0, 0.22, 0], scale: [1.2, 0.8, 1] }),
    part(roughen(new IcosahedronGeometry(0.3, 0), 0.2, seed + 1), palette.jungleLeafLight, { at: [0.36, 0.16, 0.12] }),
  ]);
}

export function createGrass({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 5 }, () =>
    part(new ConeGeometry(0.06, 0.5 + rng() * 0.3, 3, 1, true), palette.grass, { at: [(rng() - 0.5) * 0.4, 0.25, (rng() - 0.5) * 0.4], rotate: [rng() - 0.5, rng() * 6, rng() - 0.5] })));
}

/** Kępka kwiatów. Płatki są białe, a właściwy kolor nadaje każdy egzemplarz z osobna. */
export function createFlowers({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 4 }, () => {
    const x = (rng() - 0.5) * 0.8, z = (rng() - 0.5) * 0.8, h = 0.35 + rng() * 0.25;
    return [
      part(new BoxGeometry(0.035, h, 0.035), palette.grass, { at: [x, h / 2, z] }),
      part(new ConeGeometry(0.17, 0.13, 5), 0xffffff, { at: [x, h, z], rotate: [Math.PI, 0, 0] }),
    ];
  }).flat());
}

/** Uproszczona palma na dużą odległość. */
export function createFarPalm({ height, bend }: { height: number; bend: number }): BufferGeometry {
  const parts = [part(new CylinderGeometry(0.08, 0.15, height, 3, 1, true), palette.trunk, { at: [bend / 2, height / 2, 0], rotate: [0, 0, -Math.atan2(bend, height)] })];
  parts.push(part(new ConeGeometry(1.45, 0.75, 5, 1, true), palette.palmLeaf, { at: [bend, height - 0.05, 0] }));
  return merge(parts);
}

/** Uproszczone drzewo na dużą odległość. */
export function createFarTree({ height }: { height: number }): BufferGeometry {
  return merge([
    part(new CylinderGeometry(0.13, 0.22, height, 3, 1, true), palette.trunkDark, { at: [0, height / 2, 0] }),
    part(new OctahedronGeometry(1.25), palette.jungleLeaf, { at: [0, height + 0.4, 0], scale: [1.1, 0.8, 1.1] }),
  ]);
}

export function createStump(): BufferGeometry {
  return merge([
    part(new CylinderGeometry(0.17, 0.22, 0.3, 6, 1, true), palette.trunkDark, { at: [0, 0.12, 0] }),
    part(new CylinderGeometry(0.17, 0.17, 0.02, 6), palette.plank, { at: [0, 0.27, 0] }),
  ]);
}

export function createBerryBush({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  const berries = Array.from({ length: 11 }, () => {
    const angle = rng() * Math.PI * 2, y = 0.25 + rng() * 0.45;
    return part(new OctahedronGeometry(0.075), palette.berry, { at: [Math.cos(angle) * 0.5, y, Math.sin(angle) * 0.44] });
  });
  return merge([part(roughen(new IcosahedronGeometry(0.5, 0), 0.12, seed), palette.bush, { at: [0, 0.38, 0], scale: [1.05, 0.95, 0.95] }), ...berries]);
}

/** Roślina o dużych liściach, jasna, żeby odcinała się od krzaków. */
export function createLeafPlant({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 6 }, (_, i) =>
    part(frond(0.95 + rng() * 0.25, 0.12 + rng() * 0.2), palette.bigLeaf, { at: [0, 0.12, 0], rotate: [0, (i / 6) * Math.PI * 2 + rng() * 0.3, 0.45], scale: [1, 1, 1.7] })));
}

/** Zwinięta liana, która zwisa z niskiego słupka uschniętego drzewa. */
export function createVine(): BufferGeometry {
  return merge([
    part(new CylinderGeometry(0.09, 0.14, 1.7, 5), palette.trunkDark, { at: [0, 0.8, 0], rotate: [0, 0, 0.08] }),
    ...[0, 1, 2].map((i) => part(new TorusGeometry(0.24 + i * 0.05, 0.045, 4, 9), palette.vine, { at: [0, 1.05 + i * 0.1, 0], rotate: [Math.PI / 2 + 0.25 - i * 0.2, 0, 0] })),
    part(new CylinderGeometry(0.035, 0.035, 0.8, 4), palette.vine, { at: [0.25, 0.65, 0.08] }),
  ]);
}
