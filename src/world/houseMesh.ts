import { BoxGeometry, BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshLambertMaterial } from "three";
import { cellAt, cellCenter, edgeEnds, edgeParts, GRID, isJoint, LEVELS, materialOf, piecesOf, roofCells, ROOM, STOREY, madeOf as madeOfHouse, toPlan, ways, type HouseMaterial, type Level } from "../game/plan";
import type { HousePlan, Position } from "../game/state";
import { merge, part } from "../models/mesh";
import { roofShape, roofTriangles } from "../models/roof";
import { DOORWAY, type Home } from "./home";
import { palette } from "./palette";

/** Kawałek siatki domu: `low` to niska wersja ściany, pokazywana, gdy pełna zasłaniałaby postać. */
interface Chunk { kind: "floor" | "wall" | "roof" | "low"; level: Level; edge?: string; start: number; count: number }

export interface HouseMesh {
  mesh: Mesh;
  /** Dobiera widoczne części. W środku znika dach i piętro nad głową, a ściany od strony kamery są przycięte. */
  reveal(inside: Position | null, yaw: number): void;
  dispose(): void;
}

const LOW = 0.45, THICK = 0.13, HIGH = STOREY - 0.12;
type Box = (color: number, size: [number, number, number], at: [number, number, number], rotate?: [number, number, number]) => void;

/** Siatka wszystkich gotowych części. `depth` to wysokość fundamentu, a `ground` podaje grunt względem podłogi. */
export function createHouseMesh(plan: HousePlan, built: ReadonlySet<string>, depth: number, ground: (p: Position) => number, madeOf: (id: string) => HouseMaterial = () => "wood", leaves = true): HouseMesh {
  const parts: BufferGeometry[] = [], chunks: Chunk[] = [];
  let total = 0;
  const chunk = (kind: Chunk["kind"], level: Level, draw: (box: Box) => void, edge?: string) => {
    const start = total;
    draw((color, size, at, rotate = [0, 0, 0]) => {
      const made = part(new BoxGeometry(...size), color, { at, rotate });
      total += made.getAttribute("position").count;
      parts.push(made);
    });
    if (total > start) chunks.push({ kind, level, start, count: total - start, ...(edge !== undefined && { edge }) });
  };
  /** Rysuje wzdłuż krawędzi: `t` to odległość od jej środka, a `out` w bok. */
  const along = (edge: string, box: Box) => {
    const [a, b] = edgeEnds(edge), { across } = edgeParts(edge), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
    return (color: number, length: number, high: number, thick: number, t: number, y: number, out = 0) => box(color, across ? [length, high, thick] : [thick, high, length], across ? [x + t, y, z + out] : [x + out, y, z + t]);
  };
  const half = ROOM / 2;
  const boards = (edge: string, floor: number, box: Box, made: HouseMaterial, spans: readonly (readonly [number, number, number, number])[]) => {
    const put = along(edge, box);
    for (const [from, to, bottom, top] of spans) {
      if (made === "bamboo") {
        // Pionowe pędy obok siebie, związane u góry i na dole.
        const count = Math.max(1, Math.round((to - from) / 0.29)), wide = (to - from) / count;
        for (let i = 0; i < count; i++) put([palette.bamboo, palette.bambooDry, palette.bambooDark][(i + Math.round((from + half) / 0.29)) % 3]!, wide - 0.03, top - bottom, THICK, from + wide * (i + 0.5), floor + (bottom + top) / 2);
        if (top - bottom > 0.8) for (const y of [bottom + 0.25, top - 0.25]) put(palette.trunkDark, to - from, 0.06, THICK + 0.05, (from + to) / 2, floor + y);
        continue;
      }
      if (made === "brick") {
        // Warstwy cegieł na przemian, z fugą między nimi.
        const rows = Math.max(1, Math.round((top - bottom) / 0.3)), high = (top - bottom) / rows;
        put(palette.fort, to - from, top - bottom, THICK - 0.02, (from + to) / 2, floor + (bottom + top) / 2);
        for (let i = 0; i < rows; i++) {
          const count = Math.max(1, Math.round((to - from) / 0.95)), wide = (to - from) / count, shift = i % 2 && count > 1 ? wide / 2 : 0;
          for (let k = 0; k < count + (shift ? 1 : 0); k++) {
            const a = Math.max(from, from + k * wide - shift), b = Math.min(to, from + (k + 1) * wide - shift);
            put((i + k) % 3 ? palette.clay : palette.brickDark, b - a - 0.04, high - 0.04, THICK + 0.03, (a + b) / 2, floor + bottom + high * (i + 0.5));
          }
        }
        continue;
      }
      if (made === "palm") {
        // Zachodzące na siebie maty z liści.
        const rows = Math.max(1, Math.round((top - bottom) / 0.42)), high = (top - bottom) / rows;
        for (let i = 0; i < rows; i++) put(i % 2 ? palette.thatch : palette.moss, to - from, high + 0.05, THICK - (i % 2) * 0.05, (from + to) / 2, floor + bottom + high * (i + 0.5));
        continue;
      }
      const rows = Math.max(1, Math.round((top - bottom) / 0.5)), high = (top - bottom) / rows;
      for (let i = 0; i < rows; i++) put(Math.round((floor + bottom) / 0.5 + i) % 2 ? palette.plank : palette.plankLight, to - from, high - 0.025, THICK, (from + to) / 2, floor + bottom + high * (i + 0.5));
    }
  };
  const roofs = LEVELS.map((level) => {
    const cells = new Set(roofCells(plan, level).filter((cell) => built.has(`roof${level}:${cell}`)));
    return roofShape((c, r) => cells.has(cellAt(c, r)), GRID, GRID, ROOM);
  });
  const frame = half - 0.07, gap = DOORWAY / 2;

  for (const { id, kind, level, cell, edge } of piecesOf(plan)) {
    if (!built.has(id)) continue;
    const y = level * STOREY, o = cellCenter(cell), made = madeOf(id), [light, dark] = made === "bamboo" ? [palette.bambooDry, palette.bamboo] : made === "palm" ? [palette.driftwood, palette.thatchDark] : made === "brick" ? [palette.clay, palette.brickDark] : [palette.plank, palette.plankDark];
    if (kind === "floor") chunk("floor", level, (box) => {
      for (let i = 0; i < 4; i++) box(i % 2 ? light : dark, [ROOM, 0.08, ROOM / 4 - 0.03], [o.x, y - 0.04, o.z + (i - 1.5) * (ROOM / 4)]);
      if (level === 0) box(palette.rock, [ROOM - 0.1, depth, ROOM - 0.1], [o.x, -0.08 - depth / 2, o.z]);
      else box(palette.trunkDark, [ROOM, 0.1, ROOM], [o.x, y - 0.14, o.z]);
    });
    else if (kind === "stairs") chunk("floor", level, (box) => {
      const [dx, dz] = ways[plan.stairs[level]!.way]!, steps = 9;
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps, high = y + (STOREY * (i + 1)) / steps, wide = ROOM - 0.5, deep = ROOM / steps + 0.02;
        box(i % 2 ? palette.plank : palette.plankDark, dx ? [deep, 0.1, wide] : [wide, 0.1, deep], [o.x + dx * (t - 0.5) * ROOM, high - 0.05, o.z + dz * (t - 0.5) * ROOM]);
      }
      const slope = Math.atan2(STOREY, ROOM), length = Math.hypot(STOREY, ROOM);
      for (const side of [-1, 1]) box(palette.trunkDark, dx ? [length, 0.2, 0.12] : [0.12, 0.2, length], [o.x + dz * side * (half - 0.25), y + STOREY / 2 - 0.05, o.z + dx * side * (half - 0.25)], dx ? [0, 0, dx * slope] : [-dz * slope, 0, 0]);
    });
    else if (kind === "ladder") {
      const [dx, dz] = ways[plan.stairs[level]!.way]!, at = (out: number, side: number): [number, number] => [o.x + dx * out + dz * side, o.z + dz * out + dx * side];
      const put = (color: number, wide: number, high: number, deep: number, out: number, side: number, up: number) => (box: Box) => { const [x, z] = at(out, side); box(color, dx ? [deep, high, wide] : [wide, high, deep], [x, y + up, z]); };
      chunk("floor", level, (box) => {
        for (const side of [-0.32, 0.32]) put(palette.trunkDark, 0.09, STOREY + 0.1, 0.09, 1.2, side, STOREY / 2)(box);
        for (let i = 0; i < 7; i++) put(palette.plankLight, 0.6, 0.06, 0.07, 1.2, 0, 0.3 + i * 0.36)(box);
      });
      // Klapa w podłodze nad drabiną.
      chunk("floor", (level + 1) as Level, (box) => {
        put(palette.trunkDark, 1, 0.05, 0.95, 0.9, 0, STOREY + 0.02)(box);
        put(palette.plankLight, 0.84, 0.05, 0.8, 0.9, 0, STOREY + 0.04)(box);
        for (const side of [-0.32, 0.32]) put(palette.trunkDark, 0.08, 0.7, 0.08, 1.28, side, STOREY + 0.35)(box);
      });
    }
    else if (kind === "rail") chunk("low", level, (box) => {
      const put = along(edge!, box);
      for (const t of [-half, -half / 2, 0, half / 2, half]) put(palette.trunkDark, 0.09, 0.95, 0.09, t, y + 0.47);
      put(palette.plank, ROOM, 0.09, 0.13, 0, y + 0.97);
      put(palette.plank, ROOM, 0.07, 0.07, 0, y + 0.5);
    });
    else if (kind === "roof") {
      const start = total, c = cell % GRID, r = Math.floor(cell / GRID), positions = roofTriangles(roofs[level]!, c, r).flatMap(([x, high, z]) => [x, high + (level + 1) * STOREY, z]);
      const geometry = part(new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(positions), 3)), (c + r) % 2 ? palette.thatch : palette.thatchDark);
      total += positions.length / 3;
      parts.push(geometry);
      chunks.push({ kind: "roof", level, start, count: total - start });
    } else {
      const { across, before, after } = edgeParts(edge!), rooms = plan.rooms[level], [a, b] = edgeEnds(edge!), middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      const inward = rooms.includes(before) ? -1 : 1, outer = rooms.includes(before) !== rooms.includes(after);
      const posts = (box: Box, high: number) => { const put = along(edge!, box); for (const t of [-half, half]) put(palette.trunkDark, 0.2, high, 0.2, t, y + high / 2); };
      chunk("wall", level, (box) => {
        posts(box, HIGH);
        const put = along(edge!, box);
        if (kind === "wall") boards(edge!, y, box, made, [[-frame, frame, 0, HIGH]]);
        if (kind === "window") {
          boards(edge!, y, box, made, [[-frame, frame, 0, 1], [-frame, frame, 2, HIGH], [-frame, -0.6, 1, 2], [0.6, frame, 1, 2]]);
          put(palette.trunkDark, 1.3, 0.09, 0.2, 0, y + 1);
          put(palette.trunkDark, 1.3, 0.09, 0.2, 0, y + 2);
          put(palette.trunkDark, 0.07, 1, 0.07, 0, y + 1.5);
          put(palette.trunkDark, 1.2, 0.07, 0.07, 0, y + 1.5);
        }
        if (kind === "door") {
          boards(edge!, y, box, made, [[-frame, -gap, 0, HIGH], [gap, frame, 0, HIGH], [-gap, gap, 2.15, HIGH]]);
          for (const t of [-gap, gap]) put(palette.trunkDark, 0.1, 2.15, 0.2, t, y + 1.07);
          put(palette.trunkDark, DOORWAY + 0.1, 0.1, 0.2, 0, y + 2.15);
          // Skrzydła gotowych domów ruszają się, więc rysuje je `doorView.ts`. Podgląd ma je uchylone do środka.
          if (!leaves) return;
          const swing = 1.25, leaf = DOORWAY - 0.1, dx = Math.cos(swing) * leaf * 0.5, dz = Math.sin(swing) * leaf * 0.5 * inward;
          box(doorColor(made), [leaf, 2.05, 0.07], across ? [middle.x - gap + 0.05 + dx, y + 1.05, middle.z + dz] : [middle.x + dz, y + 1.05, middle.z - gap + 0.05 + dx], [0, across ? -swing * inward : -Math.PI / 2 + swing * inward, 0]);
        }
      }, edge);
      chunk("low", level, (box) => {
        posts(box, LOW);
        boards(edge!, y, box, made, kind === "door" ? [[-frame, -gap, 0, LOW], [gap, frame, 0, LOW]] : [[-frame, frame, 0, LOW]]);
      }, edge);
      if (kind === "door" && outer && level === 0 && !isJoint(plan, 0, edge!)) chunk("floor", level, (box) => {
        const at = (d: number): Position => (across ? { x: middle.x, z: middle.z - inward * d } : { x: middle.x - inward * d, z: middle.z });
        const drop = -ground(at(0.9)), steps = Math.min(8, Math.ceil(drop / 0.3));
        for (let i = 0; i < steps; i++) {
          const p = at(0.2 + i * 0.32), high = drop - (i * drop) / steps + 0.3;
          box(i % 2 ? palette.rock : palette.rockDark, across ? [DOORWAY + 0.2, high, 0.34] : [0.34, high, DOORWAY + 0.2], [p.x, -0.05 - (i * drop) / steps - high / 2, p.z]);
        }
      });
    }
  }
  const missing = piecesOf(plan).filter(({ id, level }) => level === 0 && !built.has(id));
  // Czego brakuje na parterze, pokazują paliki i sznur.
  if (missing.length) chunk("floor", 0, (box) => {
    const corners = new Map<string, Position>();
    for (const { kind, edge } of missing) if (edge && ["wall", "door", "window"].includes(kind)) {
      const [a, b] = edgeEnds(edge);
      for (const p of [a, b]) corners.set(`${p.x},${p.z}`, p);
      along(edge, box)(kind === "door" ? palette.marker : palette.sail, ROOM, 0.05, 0.05, 0, 0.4);
    }
    for (const p of corners.values()) { const low = ground(p) - 0.2; box(palette.trunk, [0.1, 0.55 - low, 0.1], [p.x, (0.55 + low) / 2, p.z]); }
  });

  const geometry = parts.length ? merge(parts) : new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(0), 3));
  const index = new BufferAttribute(new Uint32Array(total), 1);
  geometry.setIndex(index);
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: DoubleSide }), mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  let shown = "";
  return {
    mesh,
    reveal(inside, yaw) {
      const level = inside?.level ?? 0, view = { x: Math.sin(yaw), z: Math.cos(yaw) };
      /** Ściana zasłania, gdy leży od gracza w stronę kamery. */
      const hides = (edge: string) => {
        if (!inside) return false;
        const { across } = edgeParts(edge), [a] = edgeEnds(edge), side = across ? view.z : view.x, away = across ? a.z - inside.z : a.x - inside.x;
        return Math.abs(side) > 0.3 && away * side > 0;
      };
      const visible = chunks.filter(({ kind, level: at, edge }) => {
        if (inside && (at > level || (kind === "roof" && at >= level))) return false;
        if (!edge) return true;
        // Balustrada i niskie ściany: `low` zastępuje pełną ścianę tylko tam, gdzie ta zasłania.
        return at === level && hides(edge) ? kind === "low" || kind === "floor" : kind !== "low";
      });
      const key = visible.map(({ start }) => start).join();
      if (key === shown) return;
      shown = key;
      let n = 0;
      for (const { start, count } of visible) for (let i = 0; i < count; i++) index.array[n++] = start + i;
      index.needsUpdate = true;
      geometry.setDrawRange(0, n);
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

export const doorColor = (made: HouseMaterial) => (made === "wood" || made === "brick" ? palette.door : made === "bamboo" ? palette.bambooDark : palette.thatchDark);
/** Siatka domu stojącego w świecie. */
export function standHouse(home: Home, heightAt: (x: number, z: number) => number): HouseMesh {
  const { house, base, lowest } = home, { place, plan, built } = house;
  const ground = (p: Position) => { const sin = Math.sin(place.turn), cos = Math.cos(place.turn); return heightAt(place.x + p.x * cos + p.z * sin, place.z - p.x * sin + p.z * cos) - base; };
  const made = createHouseMesh(plan, new Set(built), base - lowest + 0.4, ground, (id) => madeOfHouse(house, id), false);
  made.mesh.position.set(place.x, base, place.z);
  made.mesh.rotation.y = place.turn;
  return { ...made, reveal: (p, yaw) => made.reveal(p && { ...toPlan(place, p), ...(p.level && { level: p.level }) }, yaw - place.turn) };
}
export const wholeHouse = (plan: HousePlan) => createHouseMesh(plan, new Set(piecesOf(plan).map(({ id }) => id)), 1.2, () => -0.3, () => materialOf(plan));
