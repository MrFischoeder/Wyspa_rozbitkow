import { BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Vector3 } from "three";
import { BLOOD, type Blood, type Stain } from "./blood";
import type { Point } from "./hex";

/** Nieregularna plama: środek trochę wyżej niż brzeg, żeby nie znikała w ziemi. */
function splat(): BufferGeometry {
  const edge = [1, 0.86, 0.98, 0.7, 0.84, 1.06, 0.95, 0.74, 0.9, 1.12, 0.88, 0.8, 0.97].map((far, i, all) => { const angle = (i / all.length) * Math.PI * 2; return [Math.sin(angle) * far, 0, Math.cos(angle) * far]; });
  const spots = edge.flatMap((one, i) => [0, 1, 0, ...one, ...edge[(i + 1) % edge.length]!]), shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(spots, 3));
  shape.computeVertexNormals();
  return shape;
}

/** Wszystkie krople i ślady to jedna siatka. */
export function createBloodView(slope: (at: Point) => number) {
  const material = new MeshLambertMaterial({ flatShading: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), mesh = new InstancedMesh(splat(), material, BLOOD.most + 80);
  const fresh = new Color("#7e100d"), dry = new Color("#3f0f0c"), tint = new Color(), spot = new Matrix4(), at = new Vector3(), size = new Vector3(), up = new Vector3(0, 1, 0), tilt = new Vector3(), spin = new Quaternion();
  /** Nachylenie ziemi pod plamą liczy się raz. */
  const leans = new WeakMap<Stain, Quaternion>();
  const leanOf = (one: Stain) => {
    let lean = leans.get(one);
    if (!lean) {
      const d = 0.25, dx = slope({ x: one.x + d, z: one.z }) - slope({ x: one.x - d, z: one.z }), dz = slope({ x: one.x, z: one.z + d }) - slope({ x: one.x, z: one.z - d });
      lean = new Quaternion().setFromUnitVectors(up, tilt.set(-dx / (2 * d), 1, -dz / (2 * d)).normalize()).multiply(spin.setFromAxisAngle(up, one.turn));
      leans.set(one, lean);
    }
    return lean;
  };
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.count = 0;
  return {
    object: mesh,
    set({ stains, drops }: Blood) {
      let count = 0;
      const add = (matrix: Matrix4, color: Color) => { mesh.setMatrixAt(count, matrix); mesh.setColorAt(count, color); count++; };
      for (const one of stains) {
        // Pod koniec plama kurczy się, zamiast nagle zniknąć.
        const wide = one.size * Math.min(1, one.left * 6);
        add(spot.compose(at.set(one.x, one.y + 0.012, one.z), leanOf(one), size.set(wide, 0.012 + one.size * 0.02, wide)), tint.lerpColors(dry, fresh, Math.max(0, one.left * 1.6 - 0.6)));
      }
      for (const one of drops) add(spot.compose(at.set(one.x, one.y, one.z), spin.identity(), size.set(one.size, one.size * 2.2, one.size)), fresh);
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}
