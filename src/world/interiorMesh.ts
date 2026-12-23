import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry } from "three";
import type { SiteKind } from "../game/data/sites";
import { createRng } from "../game/rng";
import { FLOOR, RAMP, TILE, type Cell, type Interior } from "./interior";
import { createNoise } from "./noise";
import { palette } from "./palette";

interface Look { wall: number; wallAlt: number; low: number; floor: number; floorAlt: number; ceiling: number; /** Jak bardzo ściany są powyginane, w metrach. */ rough: number }
const looks: Record<SiteKind, Look> = {
  cave: { wall: palette.rock, wallAlt: palette.rockDark, low: palette.rockDark, floor: palette.caveFloor, floorAlt: palette.rockDark, ceiling: palette.rockDark, rough: 0.5 },
  temple: { wall: palette.temple, wallAlt: palette.templeDark, low: palette.moss, floor: palette.templeDark, floorAlt: palette.temple, ceiling: palette.templeDark, rough: 0.06 },
  fort: { wall: palette.fort, wallAlt: palette.fortDark, low: palette.fortDark, floor: palette.plankDark, floorAlt: palette.plank, ceiling: palette.fortDark, rough: 0.1 },
  bunker: { wall: palette.concrete, wallAlt: palette.concrete, low: palette.army, floor: palette.concreteDark, floorAlt: palette.concreteDark, ceiling: palette.concreteDark, rough: 0 },
};

/** Ściany, podłoga i sufit jako jedna siatka. Trójkąty widać tylko od środka, więc kamera za ścianą nic nie zasłania. */
export function createInteriorMesh(interior: Interior): Group {
  const { size, isOpen, isMaze, annex, bounds, tunnel, center, kind, height, start } = interior, look = looks[kind];
  const rng = createRng(interior.seed + 5), noise = [1, 2, 3].map((n) => createNoise(interior.seed + n * 101));
  const positions: number[] = [], colors: number[] = [], color = new Color(), other = new Color();
  type Vertex = [number, number, number];
  /** Przesunięcie zależy tylko od miejsca, więc sąsiednie ściany zawsze się stykają. Podłoga zostaje prawie równa. */
  const bend = ([x, y, z]: Vertex): Vertex => {
    const up = (y - FLOOR) / height, [a, b, c] = noise.map((n) => n(x * 0.55 + y * 0.7, z * 0.55 - y * 0.45)) as Vertex;
    return [x + a * look.rough * 0.7, y + (up < 0.01 ? b * look.rough * 0.12 : b * look.rough), z + c * look.rough * 0.7];
  };
  const quad = (corners: [Vertex, Vertex, Vertex, Vertex], base: number, alt: number, mix: number) => {
    const [a, b, c, d] = corners.map(bend) as [Vertex, Vertex, Vertex, Vertex];
    for (const triangle of [[a, b, c], [a, c, d]]) {
      color.set(base).lerp(other.set(alt), mix).multiplyScalar(0.9 + rng() * 0.2);
      // Dzienne światło wpada przez wejście na kilka metrów.
      color.multiplyScalar(1 + 5 * Math.exp(-Math.hypot(a[0] - start.x, a[2] - start.z - 4.5) / 2));
      for (const v of triangle) { positions.push(...v); colors.push(color.r, color.g, color.b); }
    }
  };
  const cells: Cell[] = [...annex];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (isMaze(i, j)) cells.push({ i, j });
  const rows = Math.round(height), half = TILE / 2, block = () => (kind === "bunker" ? 0 : rng());
  for (const { i, j } of cells) {
    const { x, z } = center({ i, j });
    for (let s = 0; s < TILE; s++) for (let t = 0; t < TILE; t++) {
      const l = x - half + s, n = z - half + t, floor = (u: number, v: number): Vertex => [u, bounds({ i, j }, u, v).floor, v], top = (u: number, v: number): Vertex => [u, bounds({ i, j }, u, v).ceiling, v];
      quad([floor(l, n), floor(l, n + 1), floor(l + 1, n + 1), floor(l + 1, n)], look.floor, look.floorAlt, kind === "fort" ? s % 2 : rng() * 0.7);
      quad([top(l, n), top(l + 1, n), top(l + 1, n + 1), top(l, n + 1)], look.ceiling, look.ceiling, 0);
    }
    for (const [di, dj] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
      if (isOpen(i + di, j + dj)) continue;
      // Kierunek wzdłuż ściany dobrany tak, żeby przód był od strony korytarza.
      const px = x + di * half, pz = z + dj * half, ax = -dj, az = di;
      for (let s = 0; s < TILE; s++) for (let row = 0; row < rows; row++) {
        const from = -half + s, low = row / rows, high = (row + 1) / rows;
        const at = (along: number, up: number): Vertex => { const u = px + ax * along, v = pz + az * along, { floor, ceiling } = bounds({ i, j }, u, v); return [u, floor + (ceiling - floor) * up, v]; };
        const [base, alt] = row === 0 ? [look.low, look.wall] : [look.wall, look.wallAlt];
        quad([at(from, low), at(from + 1, low), at(from + 1, high), at(from, high)], base, alt, block());
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  geometry.computeVertexNormals();
  // Światło dnia w wyjściu widać z daleka, więc nie znika w ciemności.
  const day = new Mesh(new PlaneGeometry(1.9, 2.6), new MeshBasicMaterial({ color: palette.skyHorizon, fog: false }));
  const door = center(interior.entry);
  day.position.set(door.x, FLOOR + 1.3, door.z + half - 0.12);
  day.rotation.y = Math.PI;
  const group = new Group().add(new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true })), day);
  if (tunnel) {
    // Tafla wody na obu pochylniach. Resztę zasłaniają podłoga i sufit.
    const surface: number[] = [], long = RAMP * TILE, end = tunnel.path.at(-RAMP)!;
    for (const [cx, z0] of [[tunnel.mouth.x, tunnel.mouth.z - long], [center(end).x, center(end).z + half - long]] as const) {
      const l = cx - half, r = cx + half, z1 = z0 + long;
      surface.push(l, 0, z0, l, 0, z1, r, 0, z1, l, 0, z0, r, 0, z1, r, 0, z0);
    }
    const water = new BufferGeometry();
    water.setAttribute("position", new BufferAttribute(new Float32Array(surface), 3));
    water.computeVertexNormals();
    group.add(new Mesh(water, new MeshLambertMaterial({ color: palette.tunnelWater, transparent: true, opacity: 0.72, side: DoubleSide, depthWrite: false })));
  }
  return group;
}
