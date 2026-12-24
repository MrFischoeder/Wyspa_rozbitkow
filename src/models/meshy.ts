import { BufferAttribute, BufferGeometry, Color, Euler, Matrix4, Quaternion, SRGBColorSpace, Vector3 } from "three";
import type { Placement } from "./mesh";
import { meshyData } from "./meshyData";

// Modele z Meshy zapisane jako małe siatki z kolorem każdego trójkąta. Sklejają się z częściami z `part`,
// więc nie potrzebują tekstur ani osobnego rysowania. Dane robi `tools/meshy/bake.py`.

export type MeshyId = keyof typeof meshyData;
interface Shape { points: Float32Array; faces: Uint16Array; colors: Float32Array }
const shapes = new Map<MeshyId, Shape>();

function read(id: MeshyId): Shape {
  const known = shapes.get(id);
  if (known) return known;
  const bytes = Uint8Array.from(atob(meshyData[id]), (letter) => letter.charCodeAt(0)), view = new DataView(bytes.buffer), count = view.getUint16(0, true), triangles = view.getUint16(2, true), reach = view.getFloat32(4, true);
  let at = 8;
  const points = Float32Array.from({ length: count * 3 }, () => { const value = (view.getInt16(at, true) / 32_767) * reach; at += 2; return value; });
  const faces = Uint16Array.from({ length: triangles * 3 }, () => { const value = view.getUint16(at, true); at += 2; return value; });
  const colors = new Float32Array(triangles * 3), rgb = new Color();
  for (let i = 0; i < triangles; i++, at += 3) rgb.setRGB(bytes[at]! / 255, bytes[at + 1]! / 255, bytes[at + 2]! / 255, SRGBColorSpace).toArray(colors, i * 3);
  const shape = { points, faces, colors };
  shapes.set(id, shape);
  return shape;
}

/** Ile trójkątów ma model. */
export const trianglesOf = (id: MeshyId) => read(id).faces.length / 3;

/** Model gotowy do sklejenia. `bend` przesuwa każdy róg, zanim model zostanie ustawiony. */
export function meshy(id: MeshyId, { at = [0, 0, 0], rotate = [0, 0, 0], scale = 1 }: Placement = {}, bend?: (point: Vector3) => void): BufferGeometry {
  const { points, faces, colors } = read(id), size = typeof scale === "number" ? new Vector3(scale, scale, scale) : new Vector3(...scale);
  const place = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...rotate)), size), corner = new Vector3();
  const position = new Float32Array(faces.length * 3), color = new Float32Array(faces.length * 3);
  faces.forEach((point, i) => {
    corner.fromArray(points, point * 3);
    bend?.(corner);
    corner.applyMatrix4(place).toArray(position, i * 3);
    const face = Math.floor(i / 3) * 3;
    color.set(colors.subarray(face, face + 3), i * 3);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("color", new BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  return geometry;
}
