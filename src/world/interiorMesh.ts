import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry } from "three";
import type { SiteKind } from "../game/data/sites";
import { createRng } from "../game/rng";
import { FLOOR, TILE, type Interior } from "./interior";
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
  const { size, isOpen, center, kind, height, start } = interior, look = looks[kind];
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
  const rows = Math.round(height), rise = height / rows, half = TILE / 2, block = () => (kind === "bunker" ? 0 : rng());
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    if (!isOpen(i, j)) continue;
    const { x, z } = center({ i, j });
    for (let s = 0; s < TILE; s++) for (let t = 0; t < TILE; t++) {
      const l = x - half + s, n = z - half + t, top = FLOOR + height;
      quad([[l, FLOOR, n], [l, FLOOR, n + 1], [l + 1, FLOOR, n + 1], [l + 1, FLOOR, n]], look.floor, look.floorAlt, kind === "fort" ? s % 2 : rng() * 0.7);
      quad([[l, top, n], [l + 1, top, n], [l + 1, top, n + 1], [l, top, n + 1]], look.ceiling, look.ceiling, 0);
    }
    for (const [di, dj] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
      if (isOpen(i + di, j + dj)) continue;
      // Kierunek wzdłuż ściany dobrany tak, żeby przód był od strony korytarza.
      const px = x + di * half, pz = z + dj * half, ax = -dj, az = di;
      for (let s = 0; s < TILE; s++) for (let row = 0; row < rows; row++) {
        const from = -half + s, low = FLOOR + row * rise;
        const at = (along: number, y: number): Vertex => [px + ax * along, y, pz + az * along];
        const [base, alt] = row === 0 ? [look.low, look.wall] : [look.wall, look.wallAlt];
        quad([at(from, low), at(from + 1, low), at(from + 1, low + rise), at(from, low + rise)], base, alt, block());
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
  return new Group().add(new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true })), day);
}
