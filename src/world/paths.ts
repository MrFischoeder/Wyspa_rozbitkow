import { TILE, zoneCenter, type Point, type Terrain } from "./terrain";

const STEP = 0.5;

/** Najwygodniejsza droga między sąsiednimi strefami: omija wodę i strome zbocza. */
export function findPath(terrain: Terrain, from: number, to: number): Point[] {
  const a = zoneCenter(from), b = zoneCenter(to), start = terrain.stand(from), goal = terrain.stand(to);
  const pad = TILE / 2 + 1;
  const minX = Math.min(a.x, b.x) - pad, minZ = Math.min(a.z, b.z) - pad;
  const width = Math.round((Math.abs(a.x - b.x) + pad * 2) / STEP) + 1;
  const depth = Math.round((Math.abs(a.z - b.z) + pad * 2) / STEP) + 1;
  const index = (p: Point) => Math.round((p.z - minZ) / STEP) * width + Math.round((p.x - minX) / STEP);
  const point = (i: number): Point => ({ x: minX + (i % width) * STEP, z: minZ + Math.floor(i / width) * STEP });

  const heights = new Float64Array(width * depth).fill(NaN);
  const wet = new Uint8Array(width * depth);
  const heightOf = (i: number) => {
    if (Number.isNaN(heights[i]!)) {
      const p = point(i);
      heights[i] = terrain.heightAt(p.x, p.z);
      wet[i] = terrain.isWet(p.x, p.z) ? 1 : 0;
    }
    return heights[i]!;
  };

  const cost = new Float64Array(width * depth).fill(Infinity);
  const previous = new Int32Array(width * depth).fill(-1);
  const done = new Uint8Array(width * depth);
  const end = index(goal), first = index(start);
  const open = [first];
  cost[first] = 0;
  const estimate = (i: number) => { const p = point(i); return Math.hypot(p.x - goal.x, p.z - goal.z); };

  while (open.length > 0) {
    let pick = 0;
    for (let i = 1; i < open.length; i++) if (cost[open[i]!]! + estimate(open[i]!) < cost[open[pick]!]! + estimate(open[pick]!)) pick = i;
    const current = open.splice(pick, 1)[0]!;
    if (current === end) break;
    done[current] = 1;
    const cx = current % width, cz = Math.floor(current / width);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, nz = cz + dz, next = nz * width + nx;
        if ((dx === 0 && dz === 0) || nx < 0 || nz < 0 || nx >= width || nz >= depth || done[next]) continue;
        const length = Math.hypot(dx, dz) * STEP;
        const slope = Math.abs(heightOf(next) - heightOf(current)) / length;
        const total = cost[current]! + length * (1 + slope * slope * 3 + (wet[next] ? 60 : 0));
        if (total >= cost[next]!) continue;
        if (cost[next] === Infinity) open.push(next);
        cost[next] = total;
        previous[next] = current;
      }
    }
  }

  const path: Point[] = [];
  for (let i = end; i !== -1; i = previous[i]!) path.unshift(point(i));
  path[0] = start;
  path[path.length - 1] = goal;
  return smooth(smooth(path));
}

/** Uśrednia sąsiednie punkty, żeby droga nie szła zygzakiem po siatce. */
function smooth(path: Point[]): Point[] {
  return path.map((p, i) => {
    const before = path[i - 1], after = path[i + 1];
    return before && after ? { x: (before.x + p.x * 2 + after.x) / 4, z: (before.z + p.z * 2 + after.z) / 4 } : p;
  });
}
