import { type BufferGeometry, Vector3 } from "three";

// Punkty na powierzchni gotowego modelu. Kod dokłada tam szczegóły, które giną przy upraszczaniu siatki: oczy, usta, cętki.

/** Jak daleko do przodu wystaje model w tym punkcie. */
export function frontAt(body: BufferGeometry, x: number, y: number): number {
  const p = body.getAttribute("position"), [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let front = -Infinity;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    if (Math.abs(area) < 1e-9) continue;
    const u = ((x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y)) / area, v = ((b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)) / area;
    if (u >= 0 && v >= 0 && u + v <= 1) front = Math.max(front, a.z + u * (b.z - a.z) + v * (c.z - a.z));
  }
  return front;
}

/** Miejsce na boku modelu (`side` 1 to prawy, czyli +x) na tej wysokości i głębokości, razem z kierunkiem, w którym patrzy powierzchnia. */
export function sideAt(body: BufferGeometry, side: number, y: number, z: number): { at: Vector3; out: Vector3 } | null {
  const p = body.getAttribute("position"), [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let far = -Infinity, out: Vector3 | null = null;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const area = (b.z - a.z) * (c.y - a.y) - (c.z - a.z) * (b.y - a.y);
    if (Math.abs(area) < 1e-9) continue;
    const u = ((z - a.z) * (c.y - a.y) - (c.z - a.z) * (y - a.y)) / area, v = ((b.z - a.z) * (y - a.y) - (z - a.z) * (b.y - a.y)) / area;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const reach = (a.x + u * (b.x - a.x) + v * (c.x - a.x)) * side;
    if (reach <= far) continue;
    far = reach;
    out = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
  }
  return out && { at: new Vector3(far * side, y, z), out: out.x * side < 0 ? out.negate() : out };
}
