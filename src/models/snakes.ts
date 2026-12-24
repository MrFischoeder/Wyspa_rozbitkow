import { BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, Vector3 } from "three";
import { palette } from "../world/palette";
import { meshy } from "./meshy";
import { merge, part } from "./mesh";

// Węże według projektów z Meshy: zwinięty, pełzający i zwisający z konaru. Pasy zniknęłyby przy upraszczaniu siatki,
// więc ciało to rurka prowadzona po krzywej, a każdy jej odcinek ma jeden kolor.

const SKIN = 0x7c8440, SAND = 0xcfa04c, BAND = 0x23241c, BELLY = 0xcbbd84;
type V3 = readonly [number, number, number];

/** Rurka po krzywej: szeroka w środku, cienka na ogonie, z pasami. Głowa jest na końcu krzywej. */
function serpent(points: readonly V3[], thick: number, rings: number): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p))), sheets = new Map<number, number[]>(), sides = 4;
  const ring = (t: number) => {
    const at = curve.getPointAt(t), along = curve.getTangentAt(t), across = new Vector3(0, 1, 0).cross(along);
    if (across.lengthSq() < 0.02) across.set(1, 0, 0);
    across.normalize();
    const up = along.clone().cross(across), r = thick * (t < 0.55 ? 0.18 + 0.82 * Math.sin((t / 0.55) * (Math.PI / 2)) : 1 - 0.3 * ((t - 0.55) / 0.45));
    return Array.from({ length: sides }, (_, i) => { const a = ((i + 0.5) / sides) * Math.PI * 2; return at.clone().addScaledVector(across, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r * 0.85); });
  };
  let last = ring(0);
  for (let n = 1; n <= rings; n++) {
    const next = ring(n / rings), color = [SKIN, SKIN, BAND, SAND, BAND][n % 5]!;
    let sheet = sheets.get(color);
    if (!sheet) sheets.set(color, (sheet = []));
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; for (const p of [last[i]!, last[j]!, next[j]!, last[i]!, next[j]!, next[i]!]) sheet.push(p.x, p.y, p.z); }
    last = next;
  }
  // Płaska, trójkątna głowa z jasnym podgardlem i ciemnymi oczami.
  const nose = curve.getPointAt(1), ahead = curve.getTangentAt(1), turn = Math.atan2(ahead.x, ahead.z), tilt = -Math.asin(Math.max(-1, Math.min(1, ahead.y)));
  const head = (geometry: BufferGeometry, color: number, at: V3, scale: V3) => part(geometry, color, { at: [...at], scale: [...scale] }).rotateX(tilt).rotateY(turn).translate(nose.x, nose.y, nose.z);
  const skull = () => new CylinderGeometry(0.55, 1, 1, 5).rotateX(Math.PI / 2);
  return merge([
    ...[...sheets].map(([color, corners]) => { const geometry = new BufferGeometry(); geometry.setAttribute("position", new BufferAttribute(new Float32Array(corners), 3)); return part(geometry, color); }),
    head(skull(), SKIN, [0, 0, thick * 1.2], [thick * 1.35, thick * 0.8, thick * 3]),
    head(skull(), BELLY, [0, -thick * 0.45, thick * 1.2], [thick * 1.15, thick * 0.5, thick * 2.8]),
    ...[-1, 1].map((side) => head(new CylinderGeometry(1, 1, 1, 4), BAND, [side * thick * 0.78, thick * 0.42, thick * 1.7], [thick * 0.22, thick * 0.26, thick * 0.3])),
  ]);
}

/** Zwinięty w trawie, z uniesioną głową. Widać go z kilku metrów, gdy ktoś patrzy pod nogi. */
export function createSnake(): BufferGeometry {
  const coil: V3[] = Array.from({ length: 13 }, (_, i) => { const a = i * 0.95, r = 0.5 - i * 0.026; return [Math.cos(a) * r, 0.08 + i * 0.012, Math.sin(a) * r]; });
  return serpent([...coil, [0.02, 0.36, -0.04], [0, 0.56, 0], [0, 0.66, 0.14], [0, 0.66, 0.26]], 0.085, 30);
}
/** Pełznący po ziemi, głową w stronę +z. Falę dokłada karta graficzna. */
export const createCrawlingSnake = () => serpent([[0.05, 0.05, -1.15], [-0.2, 0.06, -0.8], [0.2, 0.075, -0.42], [-0.18, 0.08, 0], [0.16, 0.085, 0.4], [0, 0.1, 0.72], [0, 0.13, 0.95]], 0.085, 20);

/** Na tej wysokości nad ziemią wisi głowa węża, przy skali 1. */
export const SNAKE_HANGS = 1.75;
/** Owinięty wokół konaru i zwisający w dół. Pień jest w punkcie [0, 0, -arm], jak przy lianie. */
export function createHangingSnake(arm: number): BufferGeometry {
  const top = 3.3, wraps: V3[] = Array.from({ length: 9 }, (_, i) => { const a = i * 1.35; return [Math.cos(a) * 0.17, top - 0.12 + Math.sin(a) * 0.17, -0.75 + i * 0.09]; });
  return merge([
    part(new CylinderGeometry(0.06, 0.16, arm + 0.6, 5, 1, true).rotateX(Math.PI / 2 - 0.12), palette.trunkDark, { at: [0, top - 0.2, -arm / 2 + 0.2] }),
    meshy("clumpLow", { at: [0.1, top + 0.15, 0.65], scale: [1.2, 0.7, 1.1] }),
    serpent([...wraps, [0.2, top - 0.45, 0.02], [0.1, top - 0.95, 0.03], [-0.03, SNAKE_HANGS + 0.02, 0.03], [0, SNAKE_HANGS - 0.16, 0.2], [0.02, SNAKE_HANGS + 0.06, 0.38], [0.02, SNAKE_HANGS + 0.14, 0.52]], 0.095, 30),
  ]);
}
