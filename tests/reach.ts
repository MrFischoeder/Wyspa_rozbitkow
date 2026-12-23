import type { Point } from "../src/world/hex";
import type { Walker } from "../src/world/walker";

/** Dokąd dojdzie postać z danego miejsca, krokami po pół metra, nie dalej niż `far` od środka. */
export function reachable(walker: Walker, from: Point, middle: Point, far: number): Point[] {
  const cell = 0.5, key = (p: Point) => `${Math.round(p.x / cell)},${Math.round(p.z / cell)}`, seen = new Set([key(from)]), found: Point[] = [from];
  for (const at of found) for (let i = 0; i < 8; i++) {
    const way = { x: Math.sin((i * Math.PI) / 4), z: Math.cos((i * Math.PI) / 4) };
    let p: Point = at;
    // Krótkie kroki, tak jak w grze.
    for (let left = 0.16; left > 0; left -= 0.04) p = walker.step(p, way, 0.04);
    const name = key(p);
    if (seen.has(name) || Math.hypot(p.x - middle.x, p.z - middle.z) > far) continue;
    seen.add(name);
    found.push(p);
  }
  return found;
}
