import { BufferAttribute, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry, TorusGeometry } from "three";
import type { LookId } from "../game/data/looks";
import { palette } from "../world/palette";
import { merge, part } from "./mesh";

// Dwa ciała z Meshy (mężczyzna i kobieta) i cztery postacie. Dwie z nich to na razie zastępstwo:
// ciało z Meshy bez głowy, w innych kolorach, a do tego głowa z kodu.
// Wszystko liczy się w pozie T modelu (metry, przód to +z), więc ruchy, palce, pancerze i plecaki działają bez zmian.

interface Look { skin: number; shirt: number; trousers: number; hair: number; eyes: number; lips: number; /** Dokąd sięgają rękawy i nogawki. */ sleeve: number; hem: number; style: "short" | "braid" }
type NewLook = "sailor" | "doctor";
export const bodyOf = (id: LookId): "man" | "woman" => (id === "curly" || id === "doctor" ? "woman" : "man");
/** Wzrost względem brodatego rozbitka oraz szerokość i miejsce rzeczy na tułowiu, głowie i stopach. */
export const builds = {
  man: { size: 1, chest: [1, 1, 1], head: [1, 1, 1], foot: -0.062, palm: 0.108 },
  woman: { size: 0.94, chest: [0.82, 1, 0.8], head: [0.9, 1, 0.9], foot: -0.008, palm: 0.1 },
} as const;
const made: Record<NewLook, Look> = {
  sailor: { skin: 0xb9794f, shirt: 0x35506f, trousers: 0x8a7454, hair: 0x2b1d15, eyes: 0x4a2f1c, lips: 0x95553f, sleeve: 0.36, hem: 0.3, style: "short" },
  doctor: { skin: 0x8f5a3a, shirt: 0xa8412f, trousers: 0x3f4a55, hair: 0x1d1512, eyes: 0x3a2416, lips: 0x7d3b33, sleeve: 0.55, hem: 0.41, style: "braid" },
};
export const isNewLook = (id: LookId): id is NewLook => id === "sailor" || id === "doctor";

/** Przerabia siatkę ze szkieletem: usuwa głowę i koloruje każdy trójkąt według kości. */
export function recolour(geometry: BufferGeometry, bones: readonly string[], id: NewLook): BufferGeometry {
  const { skin, shirt, trousers, sleeve, hem } = made[id], woman = bodyOf(id) === "woman", index = geometry.index!, joints = geometry.getAttribute("skinIndex"), weights = geometry.getAttribute("skinWeight"), at = geometry.getAttribute("position");
  const boneOf = (i: number) => { let best = 0; for (let k = 1; k < 4; k++) if (weights.getComponent(i, k) > weights.getComponent(i, best)) best = k; return bones[joints.getComponent(i, best)]!.replace(/^mixamorig:?/, ""); };
  const owner = Array.from({ length: at.count }, (_, i) => boneOf(i)), kept: number[] = [], paint: number[] = [];
  const ofHead = (i: number) => owner[i] === "Head" || owner[i] === "headfront" || (!woman && at.getY(i) > 1.5 && Math.abs(at.getX(i)) < 0.12);
  /** Rogi głowy, na których wisi kawałek koszuli. Dostaną miejsce na ramieniu i pójdą za klatką piersiową. */
  const hanging = new Set<number>(), ribs = bones.findIndex((name) => name.endsWith("Spine2"));
  for (let t = 0; t < index.count; t += 3) {
    const corners = [index.getX(t), index.getX(t + 1), index.getX(t + 2)] as const;
    const lost = corners.filter(ofHead);
    if (lost.length > (woman ? 0 : 1)) continue;
    for (const i of lost) hanging.add(i);
    const front = corners.reduce((sum, i) => sum + at.getZ(i), 0) / 3, out = Math.abs(corners.reduce((sum, i) => sum + at.getX(i), 0) / 3), high = corners.reduce((sum, i) => sum + at.getY(i), 0) / 3, bone = owner[corners[0]]!;
    kept.push(...corners);
    // Szyja i dekolt w kształcie litery V. Mężczyzna ma je w `createCollar`.
    const bare = woman && out < 0.09 && (high > 1.475 || (front > 0.02 && high > 1.38 && out < (high - 1.34) * 0.75));
    paint.push(bare ? skin : /Leg|Foot|Toe/.test(bone) || bone === "Hips" ? (high < hem ? skin : Math.max(...corners.map((i) => at.getY(i))) > (woman ? 1.075 : 1.085) ? shirt : trousers) : out > sleeve ? skin : shirt);
  }
  // Bez brzucha dawnego modelu.
  if (!woman) for (let i = 0; i < at.count; i++) {
    const y = at.getY(i), z = at.getZ(i);
    if (/Spine|Hips/.test(owner[i]!) && z > 0.05 && y > 1.03) at.setZ(i, z - (z - 0.05) * 0.38 * Math.exp(-(((y - 1.17) / 0.1) ** 2)));
  }
  for (const i of hanging) {
    at.setY(i, Math.min(at.getY(i), 1.465));
    joints.setXYZW(i, ribs, ribs, ribs, ribs);
    weights.setXYZW(i, 1, 0, 0, 0);
  }
  geometry.setIndex(kept);
  const flat = geometry.toNonIndexed(), colors = new Float32Array(paint.length * 9), rgb = new Color();
  flat.morphTargetsRelative = true;
  paint.forEach((color, t) => {
    // Lekko różny odcień każdej ścianki, jak na malowanych modelach.
    rgb.setHex(color).multiplyScalar(0.95 + ((t * 37) % 11) * 0.01);
    for (let k = 0; k < 3; k++) rgb.toArray(colors, t * 9 + k * 3);
  });
  flat.setAttribute("color", new BufferAttribute(colors, 3));
  return flat;
}

/** Kark i dekolt w miejscu dziury po dawnej brodzie. Trzyma się klatki piersiowej, a nie głowy. */
export function createCollar(id: NewLook): BufferGeometry {
  const { skin, shirt } = made[id];
  return merge([
    part(new CylinderGeometry(0.068, 0.088, 0.06, 10), skin, { at: [0, 1.475, -0.035] }),
    part(new CylinderGeometry(0.092, 0.2, 0.1, 12), shirt, { at: [0, 1.425, -0.035], scale: [1, 1, 0.7] }),
  ]);
}
/** Głowa z szyją i włosami, w miejscu dawnej głowy modelu. */
export function createHead(id: NewLook): BufferGeometry {
  const { skin, hair, eyes, lips, style } = made[id], slim = bodyOf(id) === "woman", parts: BufferGeometry[] = [];
  const ball = (color: number, size: [number, number, number], at: [number, number, number], detail = 1, rotate: [number, number, number] = [0, 0, 0]) => parts.push(part(new IcosahedronGeometry(1, detail), color, { at, scale: size, rotate }));
  const narrow = slim ? 0.93 : 1;
  parts.push(part(new CylinderGeometry(0.056 * narrow, 0.075 * narrow, 0.16, 8), skin, { at: [0, 1.5, -0.03], rotate: [0.12, 0, 0] }));
  // Czaszka zwężona ku brodzie.
  const skull = new IcosahedronGeometry(1, 3), spots = skull.getAttribute("position");
  for (let i = 0; i < spots.count; i++) {
    const y = spots.getY(i), z = spots.getZ(i), jaw = y < 0 ? 1 + y * (slim ? 0.42 : 0.28) : 1;
    spots.setXYZ(i, spots.getX(i) * 0.105 * narrow * jaw, y * 0.145, z * 0.122 * (y < 0 && z < 0 ? 1 + y * 0.45 : 1) + (y < -0.5 && z > 0 ? 0.012 : 0));
  }
  parts.push(part(skull, skin, { at: [0, 1.645, 0] }));
  parts.push(part(new ConeGeometry(0.021, 0.055, 4), skin, { at: [0, 1.632, 0.122], rotate: [-0.32, Math.PI / 4, 0] }));
  for (const side of [-1, 1]) {
    ball(0xf1e9dc, [0.02, 0.0115, 0.011], [side * 0.04, 1.662, 0.107]);
    ball(eyes, [0.0095, 0.0105, 0.006], [side * 0.04, 1.662, 0.1165]);
    parts.push(part(new CylinderGeometry(0.0055, 0.0035, 0.046, 4), hair, { at: [side * 0.042, 1.688, 0.111], rotate: [0, 0, Math.PI / 2 + (slim ? -side : side) * 0.1] }));
    ball(skin, [0.014, 0.03, 0.02], [side * 0.104 * narrow, 1.645, -0.005]);
  }
  ball(lips, [0.03, slim ? 0.0095 : 0.0075, 0.012], [0, 1.584, 0.103]);
  // Włosy: czapka na czaszce, nad czołem i za uszami, a dalej zależnie od fryzury.
  const cap = new IcosahedronGeometry(1, 2), hairs = cap.getAttribute("position");
  for (let i = 0; i < hairs.count; i++) {
    const x = hairs.getX(i), y = hairs.getY(i), z = hairs.getZ(i), edge = z > 0.25 ? 0.3 + z * 0.22 : z > -0.15 ? -0.02 : -0.72;
    hairs.setXYZ(i, x * 0.114 * narrow, Math.max(y, edge) * 0.158, z * 0.134 - 0.004);
  }
  parts.push(part(cap, hair, { at: [0, 1.65, 0] }));
  if (style === "short") for (const [x, z] of [[-0.05, 0.075], [0.005, 0.09], [0.055, 0.07], [0, 0.02]] as const) ball(hair, [0.05, 0.03, 0.05], [x, 1.785 - Math.abs(x) * 0.2, z], 0, [0.4, x * 9, 0]);
  if (style === "braid") {
    for (let i = 0; i < 6; i++) ball(hair, [0.04 - i * 0.0035, 0.038, 0.034 - i * 0.002], [(i % 2 ? 1 : -1) * 0.007, 1.6 - i * 0.056, -0.128 - Math.min(i, 2) * 0.018]);
    parts.push(part(new CylinderGeometry(0.02, 0.02, 0.022, 6), 0xd8b04a, { at: [0, 1.275, -0.163] }), part(new ConeGeometry(0.022, 0.07, 5), hair, { at: [0, 1.235, -0.163], rotate: [Math.PI, 0, 0] }));
    for (const side of [-1, 1]) ball(hair, [0.013, 0.06, 0.034], [side * 0.094, 1.67, 0.042]);
  }
  return merge(parts).translate(0, 0, slim ? -0.02 : 0);
}
/** Cienkie okulary podróżniczki, w pozie T jej modelu. Szkieł nie ma, więc widać oczy. */
export function createGlasses(): BufferGeometry {
  const frame = 0x8a6444, y = 1.6385, z = 0.1, eye = 0.0368, rim = 0.0225, parts: BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    parts.push(part(new TorusGeometry(rim, 0.0012, 5, 20), frame, { at: [side * eye, y, z], rotate: [0, side * 0.2, 0], scale: [1.1, 0.88, 1] }));
    // Zausznik biegnie od oprawki do ucha i chowa się w lokach.
    const from = { x: side * (eye + rim * 1.06), z: z - 0.004 }, to = { x: side * 0.09, z: 0.005 }, along = Math.hypot(to.x - from.x, to.z - from.z);
    parts.push(part(new CylinderGeometry(0.0012, 0.0012, along, 4), frame, { at: [(from.x + to.x) / 2, y + 0.003, (from.z + to.z) / 2], rotate: [Math.PI / 2, 0, -Math.atan2(to.x - from.x, to.z - from.z)] }));
  }
  parts.push(part(new CylinderGeometry(0.0012, 0.0012, (eye - rim) * 2, 4), frame, { at: [0, y + 0.003, z + 0.002], rotate: [0, 0, Math.PI / 2] }));
  return merge(parts);
}
/** Kolor rąk w widoku z oczu. */
export const skinOf = (id: LookId): number => (isNewLook(id) ? made[id].skin : id === "curly" ? 0xe0a68c : palette.skin);
