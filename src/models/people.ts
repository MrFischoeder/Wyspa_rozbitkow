import { BoxGeometry, BufferAttribute, CylinderGeometry, PlaneGeometry, type BufferGeometry, Color, Vector3 } from "three";
import { palette } from "../world/palette";
import { meshy, type MeshyId } from "./meshy";
import { merge, part } from "./mesh";
import { frontAt } from "./surface";

// Wyspiarze według projektów z Meshy. Model stoi z rozłożonymi rękami, a kod opuszcza mu ręce i mówi shaderowi z `creatureView.ts`,
// jak mocno ma się ruszać każdy róg (`limb`). Dzięki temu cały rodzaj ludzi to dalej jedna siatka i jedno rysowanie.

export type PersonLook = "chief" | "guard" | "woman" | "villager" | "child" | "worker" | "workerWoman" | "hunter" | "brute" | "skeleton" | "zombie" | "mummy";
interface Body {
  model: MeshyId;
  /** Wysokość barków i bioder, a także jak daleko od środka jest bark. */
  shoulder: number;
  hip: number;
  side: number;
  /** Wysokość oczu. Rysy twarzy giną przy upraszczaniu, więc dokłada je kod. */
  eyes: number;
  /** Prawa ręka trzyma broń przed sobą. */
  weapon?: "spear" | "club" | "sabre";
  /** Obie ręce wyciąga przed siebie, jak zombi i mumia. */
  reach?: true;
  /** Świecące oczy umarłego w ciemnych oczodołach. */
  ghost?: number;
  /** Biała czaszka namalowana na twarzy. */
  skull?: true;
  /** Farbuje czerwoną spódnicę robotnika albo rdzawą suknię. Czerwień noszą tylko nasi pracownicy. */
  dye?: (color: Color) => void;
}
const isRed = ({ r, g, b }: Color) => r > 0.12 && r > g * 3 && r > b * 2;
const isRust = ({ r, g, b }: Color) => r > 0.12 && g < r * 0.42 && b < g * 0.62;
const STRAW = new Color(palette.straw).multiplyScalar(0.75), CRIMSON = new Color(0xb0182c);
const bodies: Record<PersonLook, Body> = {
  chief: { model: "chiefBody", shoulder: 1.5, hip: 0.85, side: 0.24, eyes: 1.71, weapon: "spear" },
  guard: { model: "guardBody", shoulder: 1.46, hip: 0.85, side: 0.22, eyes: 1.72, weapon: "spear" },
  woman: { model: "womanBody", shoulder: 1.32, hip: 0.78, side: 0.15, eyes: 1.547 },
  child: { model: "childBody", shoulder: 0.9, hip: 0.5, side: 0.13, eyes: 1.105 },
  worker: { model: "workerBody", shoulder: 1.36, hip: 0.8, side: 0.2, eyes: 1.604 },
  villager: { model: "workerBody", shoulder: 1.36, hip: 0.8, side: 0.2, eyes: 1.604, dye: (color) => { if (isRed(color)) color.copy(STRAW).multiplyScalar(0.8 + color.r * 0.5); } },
  workerWoman: { model: "womanBody", shoulder: 1.32, hip: 0.78, side: 0.15, eyes: 1.547, dye: (color) => { if (isRust(color)) color.copy(CRIMSON); } },
  hunter: { model: "hunterBody", shoulder: 1.42, hip: 0.85, side: 0.2, eyes: 1.75, skull: true, weapon: "spear" },
  brute: { model: "bruteBody", shoulder: 1.5, hip: 0.85, side: 0.32, eyes: 1.8, weapon: "club" },
  skeleton: { model: "skeletonBody", shoulder: 1.51, hip: 0.95, side: 0.19, eyes: 1.685, ghost: palette.redEyes, weapon: "sabre" },
  zombie: { model: "zombieBody", shoulder: 1.47, hip: 0.85, side: 0.25, eyes: 1.675, ghost: palette.nightEyes, reach: true },
  mummy: { model: "mummyBody", shoulder: 1.55, hip: 0.9, side: 0.23, eyes: 1.81, ghost: palette.ghostEyes, reach: true },
};
const between = (from: number, to: number, value: number) => { const t = Math.min(1, Math.max(0, (value - from) / (to - from))); return t * t * (3 - 2 * t); };
/** O tyle opuszcza się rozłożona ręka i o tyle unosi się do przodu ta z bronią. */
const LOWER = 0.42, RAISE = 0.75, REACH = 1.2;

function tint(geometry: BufferGeometry, dye: (color: Color) => void): void {
  const colors = geometry.getAttribute("color"), color = new Color();
  for (let i = 0; i < colors.count; i++) { color.fromBufferAttribute(colors, i); dye(color); colors.setXYZ(i, color.r, color.g, color.b); }
}
function still(geometry: BufferGeometry, limb: readonly [number, number, number, number], glow = 0): BufferGeometry {
  const { count } = geometry.getAttribute("position");
  geometry.setAttribute("limb", new BufferAttribute(new Float32Array(count * 4).map((_, i) => limb[i % 4]!), 4));
  geometry.setAttribute("glow", new BufferAttribute(new Float32Array(count).fill(glow), 1));
  return geometry;
}

/** Oczy pod zmarszczonymi brwiami i zaciśnięte usta. Przy czaszce: czarne oczodoły i zęby. */
function faceOf(body: BufferGeometry, eyes: number, skull = false): BufferGeometry {
  const patch = (color: number, width: number, height: number, x: number, y: number, tilt = 0, lift = 0.006) => part(new PlaneGeometry(width, height), color, { at: [x, y, Math.max(frontAt(body, x, y), frontAt(body, x * 0.6, y), frontAt(body, x * 1.4, y)) + lift], rotate: [0, Math.sign(x) * 0.25, tilt] });
  const sides = [-1, 1];
  if (skull) return merge([...sides.flatMap((side) => [patch(palette.eyeDark, 0.06, 0.052, side * 0.042, eyes, side * 0.25), patch(palette.redEyes, 0.014, 0.014, side * 0.04, eyes, 0, 0.012)]), patch(palette.eyeDark, 0.026, 0.03, 0, eyes - 0.055), patch(palette.eyeDark, 0.095, 0.03, 0, eyes - 0.105), ...[-1.5, -0.5, 0.5, 1.5].map((n) => patch(palette.shell, 0.014, 0.024, n * 0.02, eyes - 0.105, 0, 0.012))]);
  return merge([...sides.flatMap((side) => [patch(palette.shell, 0.04, 0.02, side * 0.04, eyes), patch(palette.eyeDark, 0.017, 0.02, side * 0.038, eyes, 0, 0.011), patch(palette.eyeDark, 0.058, 0.014, side * 0.041, eyes + 0.022, side * 0.22, 0.012)]), patch(palette.eyeDark, 0.055, 0.009, 0, eyes - 0.088)]);
}
/** Ciemne oczodoły ze świecącą kropką w środku. */
function ghostEyes(body: BufferGeometry, eyes: number, color: number): BufferGeometry {
  return merge([-1, 1].flatMap((side) => {
    const x = side * 0.043, z = Math.max(frontAt(body, x, eyes), frontAt(body, x * 0.6, eyes));
    return [still(part(new PlaneGeometry(0.058, 0.046), palette.eyeDark, { at: [x, eyes, z + 0.006], rotate: [0, 0, side * 0.25] }), [0, 0, 0, 0]), still(part(new PlaneGeometry(0.024, 0.02), color, { at: [x, eyes, z + 0.013] }), [0, 0, 0, 0], 1)];
  }));
}

export function createPerson(look: PersonLook): BufferGeometry {
  const { model, shoulder, hip, side, eyes, weapon, reach, ghost, skull, dye } = bodies[look], limbs: number[] = [];
  let grip = new Vector3(), lowest = Infinity;
  const body = meshy(model, {}, (p) => {
    const way = p.x < 0 ? -1 : 1, out = Math.abs(p.x), down = shoulder - p.y;
    // Ręka zaczyna się przy barku i w dół odchodzi coraz dalej od tułowia.
    const edge = side + Math.max(0, down) * 0.34, arm = down > -0.12 && down < shoulder * 0.62 ? between(edge - 0.03, edge + 0.07, out) : 0;
    if (arm > 0) {
      const armed = reach || (weapon !== undefined && way > 0), turn = LOWER * arm, dx = out - side, dy = p.y - shoulder;
      p.x = way * (side + dx * Math.cos(turn) + dy * Math.sin(turn));
      p.y = shoulder + dy * Math.cos(turn) - dx * Math.sin(turn);
      if (armed) { const lift = (reach ? REACH + way * 0.08 : RAISE) * arm, y = p.y - shoulder, { z } = p; p.y = shoulder + y * Math.cos(lift) + z * Math.sin(lift); p.z = z * Math.cos(lift) - y * Math.sin(lift); }
      if (armed && arm > 0.99 && p.z > 0 && shoulder - p.y > 0 && -p.z < lowest) { lowest = -p.z; grip = p.clone(); }
      limbs.push(shoulder, 0, way * (armed ? -0.16 : -0.5) * arm, 0);
    } else limbs.push(hip, 0, way * 0.5 * between(hip, hip * 0.35, p.y) * between(0, 0.07, out), 0);
  });
  body.setAttribute("limb", new BufferAttribute(new Float32Array(limbs), 4));
  body.setAttribute("glow", new BufferAttribute(new Float32Array(limbs.length / 4), 1));
  if (dye) tint(body, dye);
  const face = ghost === undefined ? still(faceOf(body, eyes, skull), [0, 0, 0, 0]) : ghostEyes(body, eyes, ghost);
  if (!weapon) return merge([body, face]);
  const hold = [shoulder, 0, -0.16, 0] as const, at = { x: grip.x, y: grip.y, z: grip.z - 0.06 };
  if (weapon === "spear") {
    const spear = meshy("longSpear", { at: [at.x, 0.05, at.z] });
    // Morski kolor nosi tylko osada, więc u kanibali wiązania są z kości.
    if (skull) tint(spear, (color) => { if (color.b > color.r * 1.2) color.set(palette.boneDark); });
    return merge([body, face, still(spear, hold)]);
  }
  if (weapon === "sabre") {
    // Zardzewiała szabla: jelec, rękojeść i lekko zagięta klinga.
    return merge([body, face, still(merge([
      part(new CylinderGeometry(0.02, 0.022, 0.17, 5), palette.trunkDark, { at: [at.x, at.y, at.z + 0.02], rotate: [0.5, 0, 0] }),
      part(new BoxGeometry(0.05, 0.03, 0.15), palette.gold, { at: [at.x, at.y + 0.08, at.z + 0.06], rotate: [0.5, 0, 0] }),
      part(new BoxGeometry(0.016, 0.44, 0.055), palette.rust, { at: [at.x, at.y + 0.27, at.z + 0.17], rotate: [0.5, 0, 0] }),
      part(new BoxGeometry(0.014, 0.36, 0.045), palette.iron, { at: [at.x, at.y + 0.6, at.z + 0.31], rotate: [0.28, 0, 0] }),
    ]), hold)]);
  }
  // Maczuga najeżona kłami.
  return merge([body, face, still(merge([
    part(new CylinderGeometry(0.12, 0.035, 1.1, 6), palette.trunkDark, { at: [at.x, at.y + 0.42, at.z + 0.05], rotate: [0.12, 0, 0] }),
    ...[0, 1, 2, 3, 4].map((i) => part(new CylinderGeometry(0, 0.035, 0.17, 4), palette.shell, { at: [at.x + Math.cos(i * 1.26) * 0.15, at.y + 0.68 + (i % 2) * 0.16, at.z + 0.09 + Math.sin(i * 1.26) * 0.15], rotate: [Math.sin(i * 1.26) * 1.5, 0, -Math.cos(i * 1.26) * 1.5] })),
  ]), hold)]);
}
