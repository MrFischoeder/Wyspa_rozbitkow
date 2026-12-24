import { BoxGeometry, BufferAttribute, CylinderGeometry, PlaneGeometry, type BufferGeometry, Color, Vector3 } from "three";
import { palette } from "../world/palette";
import { meshy, type MeshyId } from "./meshy";
import { merge, part } from "./mesh";
import { ARMS, HELD, KIT } from "./folkMoves";
import { frontAt } from "./surface";
import { createHatchet, createMallet, createSaw, createSpade } from "./tools";

// Wyspiarze według projektów z Meshy. Model stoi z rozłożonymi rękami, a kod opuszcza mu ręce i zapisuje przy każdym rogu, do której
// kończyny należy (`arm`, `leg`, `rig`). Zginają je kąty z `folkMoves.ts` w shaderze z `creatureView.ts`, więc cały rodzaj ludzi to jedno rysowanie.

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
/** O tyle opuszcza się rozłożona ręka. */
const LOWER = 0.42;
/** Kto pracuje, ten ma w modelu narzędzia. Shader pokazuje tylko to, którego teraz używa. */
const HANDY = new Set<PersonLook>(["villager", "woman", "worker", "workerWoman"]);

function tint(geometry: BufferGeometry, dye: (color: Color) => void): void {
  const colors = geometry.getAttribute("color"), color = new Color();
  for (let i = 0; i < colors.count; i++) { color.fromBufferAttribute(colors, i); dye(color); colors.setXYZ(i, color.r, color.g, color.b); }
}
/** Kończyny całej części: ręka (strona, bark, łokieć, numer narzędzia; rzecz w dłoni ma zamiast barku i łokcia `x` i `z` dłoni), noga (strona, biodro, kolano) i tułów. */
function limbed(geometry: BufferGeometry, arm: readonly [number, number, number, number], glow = 0): BufferGeometry {
  const { count } = geometry.getAttribute("position"), fill = (values: readonly number[]) => new BufferAttribute(new Float32Array(count * values.length).map((_, i) => values[i % values.length]!), values.length);
  geometry.setAttribute("arm", fill(arm));
  geometry.setAttribute("leg", fill([0, 0, 0, 1]));
  geometry.setAttribute("glow", new BufferAttribute(new Float32Array(count).fill(glow), 1));
  return geometry;
}
const BODY = [0, 0, 0, 0] as const;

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
    return [limbed(part(new PlaneGeometry(0.058, 0.046), palette.eyeDark, { at: [x, eyes, z + 0.006], rotate: [0, 0, side * 0.25] }), BODY), limbed(part(new PlaneGeometry(0.024, 0.02), color, { at: [x, eyes, z + 0.013] }), BODY, 1)];
  }));
}

/** Narzędzia w prawej dłoni: `hand` to jej miejsce przy zwieszonej ręce. Pień leży w obu rękach, więc należy do tułowia. */
function kitOf(hand: Vector3, shoulder: number): BufferGeometry[] {
  const inHand = (geometry: BufferGeometry, id: number) => limbed(geometry.translate(hand.x, hand.y + 0.64, hand.z), [-1, hand.x, hand.z, id]);
  return [
    inHand(createHatchet().translate(0, 0, -0.08), KIT.axe), inHand(createMallet().translate(0, 0, -0.16), KIT.hammer), inHand(createSaw().translate(0, -0.02, 0), KIT.saw), inHand(createSpade().translate(0, 0, 0.1), KIT.shovel),
    inHand(part(new CylinderGeometry(0.02, 0.026, 0.9, 4), palette.trunk, { at: [0, -0.64, 0.3], rotate: [Math.PI / 2, 0, 0] }), KIT.stick),
    inHand(part(new CylinderGeometry(0.01, 0.026, 2.3, 4), palette.trunkDark, { at: [0, -0.64, 0.95], rotate: [Math.PI / 2, 0, 0] }), KIT.rod),
    limbed(meshy("log", { at: [0, shoulder - 0.42, 0.38], scale: [1.1, 0.8, 0.8] }), [0, 0, 0, KIT.log]),
  ];
}

export function createPerson(look: PersonLook): BufferGeometry {
  const { model, shoulder, hip, side, eyes, weapon, ghost, skull, dye } = bodies[look], arms: number[] = [], legs: number[] = [];
  let lowest = Infinity;
  const hand = new Vector3();
  const lowered: Vector3[] = [], body = meshy(model, {}, (p) => {
    const way = p.x < 0 ? -1 : 1, out = Math.abs(p.x), down = shoulder - p.y;
    // Ręka zaczyna się przy barku i w dół odchodzi coraz dalej od tułowia.
    const edge = side + Math.max(0, down) * 0.34, arm = down > -0.12 && down < shoulder * 0.62 ? between(edge - 0.05, edge + 0.02, out) : 0;
    const leg = arm > 0 ? 0 : between(hip, hip * 0.55, p.y) * between(0, 0.07, out);
    legs.push(way, leg, leg * between(hip * 0.52 + 0.07, hip * 0.52 - 0.07, p.y), Math.max(arm, between(hip - 0.04, hip + 0.22, p.y)));
    if (arm > 0) {
      const turn = LOWER * arm, dx = out - side, dy = p.y - shoulder;
      p.x = way * (side + dx * Math.cos(turn) + dy * Math.sin(turn));
      p.y = shoulder + dy * Math.cos(turn) - dx * Math.sin(turn);
      if (way < 0 && arm > 0.99) { lowest = Math.min(lowest, p.y); lowered.push(p.clone()); }
    }
    arms.push(arm > 0 ? way : 0, arm, 0, 0);
  });
  // Dłoń to środek najniższych rogów ręki, a łokieć jest w połowie drogi do niej.
  const palm = lowered.filter((p) => p.y < lowest + 0.12);
  for (const p of palm) hand.addScaledVector(p, 1 / palm.length);
  const spots = body.getAttribute("position"), elbow = shoulder - (shoulder - hand.y) * 0.47;
  for (let i = 0; i < spots.count; i++) if (arms[i * 4]) arms[i * 4 + 2] = arms[i * 4 + 1]! * between(elbow + 0.05, elbow - 0.05, spots.getY(i));
  // Kto coś trzyma, ten ma zaciśnięte dłonie: palce podciągają się do środka dłoni.
  if (weapon || HANDY.has(look)) for (let i = 0; i < spots.count; i++) {
    const below = hand.y + 0.03 - spots.getY(i), way = arms[i * 4]!;
    if (!way || arms[i * 4 + 1]! < 0.99 || below <= 0) continue;
    spots.setXYZ(i, way * Math.abs(hand.x) + (spots.getX(i) - way * Math.abs(hand.x)) * 0.8, hand.y + 0.03 - below * 0.45, hand.z + (spots.getZ(i) - hand.z) * 0.85 + Math.min(0.03, below * 0.3));
  }
  body.setAttribute("arm", new BufferAttribute(new Float32Array(arms), 4));
  body.setAttribute("leg", new BufferAttribute(new Float32Array(legs), 4));
  body.setAttribute("glow", new BufferAttribute(new Float32Array(spots.count), 1));
  if (dye) tint(body, dye);
  const parts = [body, ghost === undefined ? limbed(faceOf(body, eyes, skull), BODY) : ghostEyes(body, eyes, ghost)];
  // Broń jest zbudowana pionowo, a potem obrócona w dłoni o tyle, o ile zwykle zgięta jest ręka.
  const upright = (geometry: BufferGeometry) => limbed(geometry.translate(-hand.x, -hand.y, -hand.z).rotateX(-HELD.shoulder - HELD.elbow).translate(hand.x, hand.y, hand.z), [-1, hand.x, hand.z, ARMS]), at = hand;
  if (weapon === "spear") {
    const length = shoulder - hand.y, height = shoulder - length * (0.47 * Math.cos(HELD.shoulder) + 0.53 * Math.cos(HELD.shoulder + HELD.elbow));
    const spear = meshy("longSpear", { at: [at.x, hand.y - height + 0.05, at.z] });
    // Morski kolor nosi tylko osada, więc u kanibali wiązania są z kości.
    if (skull) tint(spear, (color) => { if (color.b > color.r * 1.2) color.set(palette.boneDark); });
    parts.push(upright(spear));
  }
  // Zardzewiała szabla: jelec, rękojeść i lekko zagięta klinga.
  if (weapon === "sabre") parts.push(upright(merge([
    part(new CylinderGeometry(0.02, 0.022, 0.17, 5), palette.trunkDark, { at: [at.x, at.y, at.z] }),
    part(new BoxGeometry(0.05, 0.03, 0.15), palette.gold, { at: [at.x, at.y + 0.09, at.z] }),
    part(new BoxGeometry(0.016, 0.44, 0.055), palette.rust, { at: [at.x, at.y + 0.31, at.z] }),
    part(new BoxGeometry(0.014, 0.36, 0.045), palette.iron, { at: [at.x, at.y + 0.68, at.z - 0.03], rotate: [-0.18, 0, 0] }),
  ])));
  // Maczuga najeżona kłami.
  if (weapon === "club") parts.push(upright(merge([
    part(new CylinderGeometry(0.12, 0.035, 1.1, 6), palette.trunkDark, { at: [at.x, at.y + 0.42, at.z] }),
    ...[0, 1, 2, 3, 4].map((i) => part(new CylinderGeometry(0, 0.035, 0.17, 4), palette.shell, { at: [at.x + Math.cos(i * 1.26) * 0.15, at.y + 0.68 + (i % 2) * 0.16, at.z + Math.sin(i * 1.26) * 0.15], rotate: [Math.sin(i * 1.26) * 1.5, 0, -Math.cos(i * 1.26) * 1.5] })),
  ])));
  if (HANDY.has(look)) parts.push(...kitOf(hand, shoulder));
  const person = merge(parts), rig = [shoulder, side, hand.y, hip], { count } = person.getAttribute("position");
  person.setAttribute("rig", new BufferAttribute(new Float32Array(count * 4).map((_, i) => rig[i % 4]!), 4));
  return person;
}
/** Kto z ludzi ma broń, a kto wyciąga ręce. */
export const isArmed = (look: PersonLook): boolean => bodies[look].weapon !== undefined;
export const isSpearman = (look: PersonLook): boolean => bodies[look].weapon === "spear";
export const isReaching = (look: PersonLook): boolean => Boolean(bodies[look].reach);
