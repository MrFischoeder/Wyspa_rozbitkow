import { BufferAttribute, BufferGeometry, Color, Matrix4, Euler, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createRng } from "../game/rng";

export interface Placement {
  at?: [number, number, number];
  rotate?: [number, number, number];
  scale?: [number, number, number] | number;
}

/** Część modelu: ustawiona, pokolorowana i gotowa do sklejenia z innymi. */
export function part(geometry: BufferGeometry, color: number, { at = [0, 0, 0], rotate = [0, 0, 0], scale = 1 }: Placement = {}): BufferGeometry {
  const size = typeof scale === "number" ? new Vector3(scale, scale, scale) : new Vector3(...scale);
  geometry.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...rotate)), size));
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const count = flat.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  const rgb = new Color(color);
  for (let i = 0; i < count; i++) rgb.toArray(colors, i * 3);
  flat.setAttribute("color", new BufferAttribute(colors, 3));
  flat.deleteAttribute("uv");
  flat.computeVertexNormals();
  return flat;
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error("Nie udało się skleić części modelu");
  return merged;
}

/** Odkształca bryłę losowo, ale wspólne rogi trójkątów przesuwa razem, więc nie powstają dziury. */
export function roughen(geometry: BufferGeometry, amount: number, seed: number): BufferGeometry {
  const rng = createRng(seed);
  const moved = new Map<string, number>();
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    const factor = moved.get(key) ?? 1 + (rng() - 0.5) * 2 * amount;
    moved.set(key, factor);
    position.setXYZ(i, x * factor, y * factor, z * factor);
  }
  return geometry;
}
