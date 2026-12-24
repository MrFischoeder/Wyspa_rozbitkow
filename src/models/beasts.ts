import { BufferAttribute, type BufferGeometry, CircleGeometry, Color, Euler, OctahedronGeometry, Quaternion, Vector3 } from "three";
import { palette as c } from "../world/palette";
import { merge, part } from "./mesh";
import { meshy, type MeshyId } from "./meshy";
import { sideAt } from "./surface";

// Zwierzęta według projektów z Meshy, zwrócone w stronę +z. Atrybut `limb` mówi shaderowi z `creatureView.ts`, jak mocno rusza się każdy róg:
// [oś w górę, oś w głąb, zamach, 0] to noga, a [oś w bok, oś w górę, zamach, 1] to skrzydło albo płetwa.

type Limb = readonly [number, number, number, number];
const STILL: Limb = [0, 0, 0, 0];
const between = (from: number, to: number, value: number) => { const t = Math.min(1, Math.max(0, (value - from) / (to - from))); return t * t * (3 - 2 * t); };
const wayOf = (x: number) => (x < 0 ? -1 : 1);

function limbed(geometry: BufferGeometry, limbs: readonly number[] | Limb, glow = 0): BufferGeometry {
  const { count } = geometry.getAttribute("position");
  geometry.setAttribute("limb", new BufferAttribute(limbs.length === 4 ? new Float32Array(count * 4).map((_, i) => limbs[i % 4]!) : new Float32Array(limbs), 4));
  geometry.setAttribute("glow", new BufferAttribute(new Float32Array(count).fill(glow), 1));
  return geometry;
}
/** Model z ruchem policzonym osobno dla każdego rogu. */
function beast(model: MeshyId, limbOf: (p: Vector3) => Limb, scale = 1): BufferGeometry {
  const limbs: number[] = [], geometry = meshy(model, {}, (p) => { p.multiplyScalar(scale); limbs.push(...limbOf(p)); });
  return limbed(geometry, limbs);
}
function dye(geometry: BufferGeometry, paint: (color: Color, y: number, z: number) => void): BufferGeometry {
  const colors = geometry.getAttribute("color"), p = geometry.getAttribute("position"), color = new Color();
  // Cały trójkąt dostaje jeden kolor, liczony w jego środku.
  for (let i = 0; i < colors.count; i += 3) {
    paint(color.fromBufferAttribute(colors, i), (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3);
    for (let k = 0; k < 3; k++) colors.setXYZ(i + k, color.r, color.g, color.b);
  }
  return geometry;
}
/** Oczy na powierzchni głowy. Przy upraszczaniu siatki giną. */
const eyesOn = (body: BufferGeometry, color: number, y: number, z: number, r: number) => [-1, 1].flatMap((side) => {
  const spot = sideAt(body, side, y, z);
  return spot ? [part(new OctahedronGeometry(r), color, { at: [spot.at.x, y, z], scale: [0.6, 1, 1.2] })] : [];
});
const withEyes = (body: BufferGeometry, color: number, y: number, z: number, r: number, glow = 0) => merge([body, ...eyesOn(body, color, y, z, r).map((one) => limbed(one, STILL, glow))]);

/** Cztery nogi idące na krzyż. `reach` mówi, jak daleko od nogi w głąb sięga jeszcze jej ruch, żeby nie chodził ogon ani łeb. */
const striding = (hip: number, front: number, back: number, swing: number, reach = 0.32) => (p: Vector3): Limb => {
  const end = p.z > (front + back) / 2 ? 1 : -1, leg = end > 0 ? front : back, side = wayOf(p.x);
  const weight = between(hip, hip * 0.4, p.y) * between(0.02, 0.08, Math.abs(p.x)) * between(reach * 1.4, reach, Math.abs(p.z - leg));
  return [hip, leg, side * end * swing * weight, 0];
};
/** Osiem albo sześć nóg rozłożonych w koło: sąsiednie ruszają się na przemian. */
const scuttling = (inner: number, outer: number, height: number, middle: number, legs: number, swing: number) => (p: Vector3): Limb => {
  const angle = Math.atan2(p.z - middle, Math.abs(p.x)), leg = Math.floor((angle / Math.PI + 0.5) * legs);
  return [height, p.z, wayOf(p.x) * (leg % 2 ? 1 : -1) * swing * between(inner, outer, Math.abs(p.x)), 0];
};
/** Skrzydła i płetwy: im dalej od ciała, tym mocniej machają. */
const flapping = (inner: number, outer: number, height: number, swing: number) => (p: Vector3): Limb => {
  const side = wayOf(p.x), weight = between(inner, outer, Math.abs(p.x));
  return weight > 0 ? [side * inner, height, side * swing * weight, 1] : STILL;
};

export const boarBody = () => meshy("boarBody");
export const createBoarBeast = () => withEyes(beast("boarBody", striding(0.42, 0.33, -0.52, 0.55)), c.redEyes, 0.655, 0.69, 0.028, 0.35);

const FUR = new Color(c.jaguar);
/** Wielki kot. Jaguar ma cętki dołożone z kodu, a pantera to ta sama sylwetka w czerni. */
export function createJaguar(black = false): BufferGeometry {
  const body = beast("jaguarBody", striding(0.5, 0.42, -0.52, 0.55));
  if (black) return dye(body, (color) => { const light = (color.r + color.g + color.b) / 3; color.setRGB(0.012 + light * 0.05, 0.012 + light * 0.05, 0.02 + light * 0.07); });
  // Pojedyncze czarne trójkąty z dawnych cętek wyglądałyby jak dziury. Czarny zostaje tylko koniec ogona i nos.
  dye(body, (color, y, z) => { if (z > -0.95 && z < 1.2 && y > 0.15 && color.r < 0.16) color.copy(FUR).multiplyScalar(0.8); });
  const spots: BufferGeometry[] = [], front = new Vector3(0, 0, 1), turn = new Euler();
  for (const side of [-1, 1]) for (const [row, y] of [0.56, 0.68, 0.8, 0.92].entries()) for (let i = 0; i < 10; i++) {
    const z = 0.8 - i * 0.165 - (row % 2) * 0.08, lift = y + Math.sin(i * 2.3 + row * 1.7) * 0.025, spot = sideAt(body, side, lift, z);
    if (!spot || (y < 0.6 && Math.abs(z) < 0.25)) continue;
    turn.setFromQuaternion(new Quaternion().setFromUnitVectors(front, spot.out));
    const { x, y: h, z: d } = spot.at.addScaledVector(spot.out, 0.006), size = 0.042 + ((i * 3 + row) % 3) * 0.008;
    spots.push(part(new CircleGeometry(size, 5), c.jaguarSpot, { at: [x, h, d], rotate: [turn.x, turn.y, turn.z] }));
  }
  return withEyes(merge([body, limbed(merge(spots), STILL)]), c.nightEyes, 0.92, 1.12, 0.026, 0.5);
}

export function createReptile(kind: "crocodile" | "monitor"): BufferGeometry {
  return kind === "crocodile"
    ? withEyes(beast("crocodileBody", striding(0.42, 0.75, -0.55, 0.5, 0.4)), c.nightEyes, 0.73, 1.2, 0.05, 0.4)
    : withEyes(beast("monitorBody", striding(0.32, 0.45, -0.3, 0.5, 0.3)), c.eyeDark, 0.81, 0.98, 0.026);
}

export const createCrab = () => beast("crabBody", scuttling(0.2, 0.34, 0.28, -0.03, 6, 0.5));
export const createSpider = () => {
  const body = beast("spiderBody", scuttling(0.42, 0.75, 0.6, 0.12, 8, 0.4));
  // Osiem czerwonych oczu nad kłami.
  return merge([body, ...[[0.05, 0.53, 0.032], [0.12, 0.55, 0.024], [0.07, 0.6, 0.02], [0.16, 0.6, 0.018]].flatMap(([x, y, r]) => [-1, 1].map((side) => limbed(part(new OctahedronGeometry(r!), c.redEyes, { at: [side * x!, y!, SPIDER_FACE - x! * 0.4] }), STILL, 1)))]);
};
const SPIDER_FACE = 0.62;

export const createBat = () => {
  const body = beast("batBody", flapping(0.12, 0.35, 0.08, 1));
  return merge([body, ...[-1, 1].map((side) => limbed(part(new OctahedronGeometry(0.02), c.redEyes, { at: [side * 0.05, 0.17, BAT_FACE] }), STILL, 1))]);
};
const BAT_FACE = 0.24;

export const createManta = () => beast("mantaBody", flapping(0.35, 1.2, 0, 0.45));
/** Żółw. Na lądzie jest mniejszy i odpycha się płetwami, a w morzu nimi macha. */
export function createTurtle(land: boolean): BufferGeometry {
  if (!land) return withEyes(beast("turtleBody", flapping(0.42, 0.7, -0.1, 0.7)), c.eyeDark, -0.02, 0.76, 0.022);
  const size = 0.7, body = beast("turtleBody", (p) => { const w = between(0.28, 0.45, Math.abs(p.x)); return [0.1, p.z, wayOf(p.x) * (p.z > 0 ? 1 : -1) * 0.9 * w, 0]; }, size);
  return withEyes(body, c.eyeDark, -0.02 * size, 0.76 * size, 0.018).translate(0, 0.28 * size, 0);
}

export const createShark = (): BufferGeometry => { const body = meshy("sharkBody"); return merge([body, ...eyesOn(body, c.eyeDark, -0.14, 1.42, 0.035)]); };
export const createBarracuda = (): BufferGeometry => { const body = meshy("barracudaBody"); return merge([body, ...eyesOn(body, c.nightEyes, 0.075, 0.73, 0.028)]); };
/** Sama murena, bez nory. */
export const createEel = (): BufferGeometry => { const body = meshy("morayBody"); return merge([body, ...eyesOn(body, c.foam, -0.02, 0.79, 0.024)]); };
