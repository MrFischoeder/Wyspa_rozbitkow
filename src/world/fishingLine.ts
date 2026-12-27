import { BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, MeshLambertMaterial, RingGeometry, TorusGeometry } from "three";
import { merge, part } from "../models/mesh";
import { palette } from "./palette";

export interface Spot { x: number; y: number; z: number }
const BENDS = 9;

/** Żyłka ze spławikiem, ryba na haczyku i sieć na linie. Wędkę i zwiniętą sieć trzyma postać (`objects.ts`). */
export function createFishingLine() {
  const object = new Group(), solid = new MeshLambertMaterial({ vertexColors: true, flatShading: true }), solidMesh = (...parts: BufferGeometry[]) => new Mesh(merge(parts), solid);
  const float = solidMesh(part(new IcosahedronGeometry(0.13, 1), palette.flag, { at: [0, 0.05, 0] }), part(new IcosahedronGeometry(0.12, 1), palette.sail, { at: [0, -0.03, 0] }), part(new CylinderGeometry(0.02, 0.02, 0.3, 4), palette.sail, { at: [0, 0.2, 0] }));
  // Ryba wisi pyskiem do góry.
  const catchOf = (at: [number, number, number], turn: number) => [part(new IcosahedronGeometry(0.13, 1), palette.sharkBelly, { at, scale: [0.45, 1.7, 0.85], rotate: [0, 0, turn] }), part(new ConeGeometry(0.1, 0.16, 4), palette.shark, { at: [at[0], at[1] - 0.25, at[2]], scale: [0.4, 1, 1], rotate: [0, 0, turn] })];
  const fish = solidMesh(...catchOf([0, -0.24, 0], 0)), haul = solidMesh(...catchOf([0.2, 0.2, 0.1], 1.2), ...catchOf([-0.16, 0.22, -0.12], -1.4));
  const net = new Group().add(
    new Mesh(new ConeGeometry(1, 0.55, 18, 5, true).translate(0, 0.27, 0), new MeshBasicMaterial({ color: palette.sail, wireframe: true })),
    new Mesh(part(new TorusGeometry(1, 0.045, 4, 18), palette.rock, { rotate: [Math.PI / 2, 0, 0] }), solid),
  );
  // Kręgi na wodzie wokół spławika.
  const ring = new Mesh(new RingGeometry(0.86, 1, 24).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: palette.foam, transparent: true, depthWrite: false }));
  const points = new BufferAttribute(new Float32Array(BENDS * 3), 3), line = new Line(new BufferGeometry().setAttribute("position", points), new LineBasicMaterial({ color: palette.foam }));
  line.frustumCulled = false;
  object.add(float, fish, haul, net, ring, line);
  object.visible = false;
  return {
    object,
    /** `sag` to zwis żyłki w metrach. Sieć ma promień `wide`, a `full` pokazuje w niej ryby. */
    set({ from, to, sag, end, wide = 0, full = false, stir = 0, level = 0 }: { from: Spot; to: Spot; sag: number; end: "float" | "fish" | "net" | "rope"; wide?: number; full?: boolean; /** Kręgi na wodzie, od 0 do 1, i wysokość wody. */ stir?: number; level?: number }) {
      object.visible = true;
      ring.visible = stir > 0;
      ring.position.set(to.x, level + 0.03, to.z);
      ring.scale.setScalar(0.15 + stir * 0.95);
      ring.material.opacity = Math.max(0, 0.75 * (1 - stir));
      float.visible = end === "float";
      fish.visible = end === "fish";
      net.visible = end === "net";
      haul.visible = net.visible && full;
      const top = { x: to.x, y: to.y + (end === "float" ? 0.3 : end === "net" ? 0.5 * Math.min(1, 0.35 + wide * 0.4) : 0), z: to.z };
      for (let i = 0; i < BENDS; i++) {
        const t = i / (BENDS - 1);
        points.setXYZ(i, from.x + (top.x - from.x) * t, from.y + (top.y - from.y) * t - Math.sin(t * Math.PI) * sag, from.z + (top.z - from.z) * t);
      }
      points.needsUpdate = true;
      for (const one of [float, fish, net, haul]) one.position.set(to.x, to.y, to.z);
      // Im węższa sieć, tym wyższa: zwinięta zwisa jak worek.
      net.scale.set(wide, Math.min(1.6, 1.7 - wide * 0.55), wide);
    },
    hide() { object.visible = false; },
  };
}
