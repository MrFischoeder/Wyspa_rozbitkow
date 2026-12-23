import { BufferAttribute, BufferGeometry, Group, IcosahedronGeometry, Line, LineBasicMaterial, Mesh, MeshLambertMaterial, CylinderGeometry, Vector3 } from "three";
import { merge, part } from "../models/mesh";
import { palette } from "./palette";

interface Spot { x: number; y: number; z: number }
const ROD = 2.3;

/** Wędka, żyłka i spławik. */
export function createFishingLine() {
  const object = new Group(), solid = new MeshLambertMaterial({ vertexColors: true, flatShading: true }), up = new Vector3(0, 1, 0), lean = new Vector3();
  const rod = new Mesh(part(new CylinderGeometry(0.012, 0.035, ROD, 5), palette.trunkDark, { at: [0, ROD / 2, 0] }), solid);
  const float = new Mesh(merge([part(new IcosahedronGeometry(0.13, 1), palette.flag, { at: [0, 0.05, 0] }), part(new IcosahedronGeometry(0.12, 1), palette.sail, { at: [0, -0.03, 0] }), part(new CylinderGeometry(0.02, 0.02, 0.3, 4), palette.sail, { at: [0, 0.2, 0] })]), solid);
  const points = new BufferAttribute(new Float32Array(9), 3), geometry = new BufferGeometry().setAttribute("position", points), line = new Line(geometry, new LineBasicMaterial({ color: palette.foam }));
  rod.castShadow = true;
  line.frustumCulled = false;
  object.add(rod, float, line);
  object.visible = false;
  return {
    object,
    set(hand: Spot, way: { x: number; z: number }, to: Spot, strain: number) {
      // Im mocniej ciągnie ryba, tym niżej schodzi szczytówka.
      lean.set(way.x * (0.75 + strain * 0.5), 1, way.z * (0.75 + strain * 0.5)).normalize();
      rod.position.set(hand.x, hand.y, hand.z);
      rod.quaternion.setFromUnitVectors(up, lean);
      const tip = { x: hand.x + lean.x * ROD, y: hand.y + lean.y * ROD, z: hand.z + lean.z * ROD }, sag = strain > 0 ? 0 : 0.35;
      points.setXYZ(0, tip.x, tip.y, tip.z);
      points.setXYZ(1, (tip.x + to.x) / 2, (tip.y + to.y) / 2 - sag, (tip.z + to.z) / 2);
      points.setXYZ(2, to.x, to.y + 0.3, to.z);
      points.needsUpdate = true;
      float.position.set(to.x, to.y, to.z);
    },
  };
}
