import { BoxGeometry, BufferAttribute, type BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, SphereGeometry } from "three";
import type { CreatureId } from "../game/data/creatures";
import { palette as c } from "../world/palette";
import { boarBody, pantherBody } from "./animals";
import { merge, part, type Placement } from "./mesh";
import { createShark } from "./sea";
import { createCrawlingSnake } from "./snakes";

// Każde stworzenie to jedna siatka zwrócona w stronę +z. Atrybut `limb` mówi, wokół czego i jak mocno macha dana część,
// więc nogi i skrzydła rusza karta graficzna, a cały gatunek rysuje się za jednym razem. `glow` to świecenie w ciemności.

type V3 = [number, number, number];
/** `wave` to ciało węża, po którym biegnie fala szeroka na `swing`. Oś 0: noga albo ręka, obraca się wokół wysokości `a` i głębokości `b`. Oś 1: skrzydło, wokół `a` w bok i wysokości `b`. */
interface Motion { a?: number; b?: number; swing?: number; wing?: boolean; wave?: boolean; glow?: number }
function moving(geometry: BufferGeometry, { a = 0, b = 0, swing = 0, wing = false, wave = false, glow = 0 }: Motion = {}): BufferGeometry {
  const { count } = geometry.getAttribute("position"), limb = new Float32Array(count * 4), shine = new Float32Array(count).fill(glow);
  for (let i = 0; i < count; i++) limb.set([a, b, swing, wave ? 2 : wing ? 1 : 0], i * 4);
  geometry.setAttribute("limb", new BufferAttribute(limb, 4));
  geometry.setAttribute("glow", new BufferAttribute(shine, 1));
  return geometry;
}
const ball = (color: number, r: number, at: V3, scale: V3 | number = 1, detail = 1, motion?: Motion) => moving(part(new IcosahedronGeometry(r, detail), color, { at, scale }), motion);
const box = (color: number, size: V3, at: V3, rotate: V3 = [0, 0, 0], motion?: Motion) => moving(part(new BoxGeometry(...size), color, { at, rotate }), motion);
const rod = (color: number, top: number, bottom: number, length: number, at: V3, rotate: V3 = [0, 0, 0], motion?: Motion, sides = 5) => moving(part(new CylinderGeometry(top, bottom, length, sides), color, { at, rotate }), motion);
const cone = (color: number, r: number, length: number, place: Placement, motion?: Motion, sides = 4) => moving(part(new ConeGeometry(r, length, sides), color, place), motion);
const both = <T>(make: (side: -1 | 1) => T): T[] => [make(-1), make(1)];
const eyes = (color: number, x: number, y: number, z: number, r: number, glow = 0) => both((side) => ball(color, r, [side * x, y, z], 1, 0, { glow }));
/** Cztery nogi, które idą na krzyż. */
const legs = (color: number, x: number, z: number, height: number, r: number, swing = 0.55, foot = r * 0.75) =>
  both((side) => both((end) => rod(color, r, foot, height, [side * x, height / 2, end * z], [0, 0, 0], { a: height, b: end * z, swing: side * end * swing }))).flat();

const boar = () => merge([moving(boarBody()), ...legs(c.boarSnout, 0.24, 0.42, 0.5, 0.09), ...eyes(c.eyeDark, 0.17, 0.82, 0.88, 0.045)]);

function jaguar(): BufferGeometry {
  // Ta sama sylwetka co pantera, tylko płowa i w cętki.
  const spots = [[0.27, 1, 0.5], [0.3, 0.8, 0.2], [0.24, 1.02, -0.1], [0.28, 0.82, -0.45], [0.2, 1.05, -0.5], [0.26, 0.92, -0.75], [0.1, 1.13, 0.3], [0.08, 1.09, -0.3]] as const;
  return merge([
    moving(pantherBody(c.jaguar, c.jaguarLight)),
    ...spots.flatMap(([x, y, z]) => both((side) => ball(c.jaguarSpot, 0.06, [side * x, y, z], [0.7, 0.9, 1.1], 0))),
    ...legs(c.jaguar, 0.2, 0.5, 0.72, 0.085), ...eyes(c.nightEyes, 0.11, 1.17, 1.24, 0.045, 0.5),
  ]);
}

/** Niski gad z długim ogonem. Waran i krokodyl różnią się głową i grzbietem. */
function reptile(skin: number, belly: number, crocodile: boolean): BufferGeometry {
  const s = crocodile ? 1.45 : 0.9, wide = crocodile ? 1.25 : 1;
  return merge([
    ball(skin, 0.3 * s, [0, 0.32 * s, 0], [0.85 * wide, 0.62, 2.1]), ball(belly, 0.27 * s, [0, 0.26 * s, 0], [0.8 * wide, 0.55, 2]),
    rod(skin, 0.05 * s, 0.17 * s, 0.75 * s, [0, 0.3 * s, -0.85 * s], [-Math.PI / 2 + 0.1, 0, 0], undefined, 6), rod(skin, 0.015, 0.055 * s, 0.75 * s, [0.05, 0.22 * s, -1.5 * s], [-Math.PI / 2 + 0.1, 0.12, 0]),
    // Szyja, czaszka i szczęki z zębami.
    ball(skin, 0.18 * s, [0, 0.36 * s, 0.66 * s], [0.95 * wide, 0.75, 1.3]),
    box(skin, [0.24 * s * (crocodile ? 1.05 : 0.8), 0.08 * s, (crocodile ? 0.62 : 0.32) * s], [0, 0.4 * s, (crocodile ? 1.08 : 0.92) * s], [0.04, 0, 0]),
    box(belly, [0.21 * s * (crocodile ? 1.05 : 0.8), 0.06 * s, (crocodile ? 0.58 : 0.28) * s], [0, 0.3 * s, (crocodile ? 1.05 : 0.9) * s], [0.16, 0, 0]),
    ...(crocodile
      ? [...[0, 1, 2, 3].flatMap((i) => both((side) => cone(c.tusk, 0.022, 0.1, { at: [side * 0.16, 0.5, 1.3 + i * 0.16], rotate: [Math.PI, 0, 0] }))), ...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => both((side) => cone(c.crocodileLight, 0.05, 0.14, { at: [side * 0.13, 0.72 - Math.abs(i - 3) * 0.05, 0.55 - i * 0.24] })))]
      : [box(c.snake, [0.03, 0.02, 0.24], [0, 0.31, 1.06]), ...[0, 1, 2, 3].map((i) => box(c.monitorLight, [0.4 - Math.abs(i - 1.5) * 0.06, 0.03, 0.07], [0, 0.44, 0.35 - i * 0.24]))]),
    ...both((side) => both((end) => rod(skin, 0.07 * s, 0.05 * s, 0.34 * s, [side * 0.34 * s * wide * 0.85, 0.16 * s, end * 0.36 * s], [0, 0, side * 0.5], { a: 0.3 * s, b: end * 0.36 * s, swing: side * end * 0.6 }))).flat(),
    ...eyes(crocodile ? c.nightEyes : c.eyeDark, 0.11 * s, 0.48 * s, 0.76 * s, 0.035 * s, crocodile ? 0.4 : 0),
  ]);
}

const crab = () => merge([
  ball(c.crab, 0.2, [0, 0.17, 0], [1.25, 0.6, 0.95]), ball(c.crabLight, 0.17, [0, 0.12, 0.02], [1.2, 0.5, 0.95]),
  ...both((side) => rod(c.crab, 0.02, 0.02, 0.14, [side * 0.07, 0.3, 0.13])), ...eyes(c.eyeDark, 0.07, 0.38, 0.13, 0.035),
  ...both((side) => [box(c.crab, [0.07, 0.07, 0.2], [side * 0.24, 0.17, 0.2], [0, side * 0.5, 0]), ball(c.crabLight, 0.09, [side * 0.27, 0.19, 0.34], [0.9, 0.7, 1.4], 0), cone(c.crab, 0.035, 0.13, { at: [side * 0.22, 0.22, 0.46], rotate: [Math.PI / 2, 0, 0] })]).flat(),
  ...both((side) => [0, 1, 2].map((i) => box(c.crab, [0.24, 0.035, 0.04], [side * 0.3, 0.1, 0.05 - i * 0.12], [0, 0, side * -0.55], { a: 0.15, b: 0.05 - i * 0.12, swing: side * (i % 2 ? 1 : -1) * 0.5 }))).flat(),
]);

const turtle = () => merge([
  moving(part(new SphereGeometry(0.42, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), c.turtleShell, { at: [0, 0.15, 0], scale: [1, 0.72, 1.2] })), rod(c.monitorLight, 0.44, 0.4, 0.09, [0, 0.14, 0], [0, 0, 0], undefined, 9),
  ...[[0, 0], [0.2, 0.14], [-0.2, 0.14], [0, 0.3], [0, -0.3], [0.2, -0.18], [-0.2, -0.18]].map(([x, z]) => box(c.monitor, [0.16, 0.04, 0.2], [x!, 0.45 - Math.hypot(x!, z!) * 0.42, z!], [z! * 0.9, 0.4, -x! * 1.1])),
  ball(c.turtleSkin, 0.13, [0, 0.24, 0.62], [0.85, 0.85, 1.15]), rod(c.turtleSkin, 0.07, 0.08, 0.2, [0, 0.2, 0.48], [1.2, 0, 0]), ...eyes(c.eyeDark, 0.09, 0.28, 0.69, 0.025),
  ...both((side) => [box(c.turtleSkin, [0.42, 0.05, 0.17], [side * 0.52, 0.1, 0.3], [0, side * 0.5, side * -0.2], { a: 0.12, b: 0.3, swing: side * 0.7 }), box(c.turtleSkin, [0.22, 0.05, 0.13], [side * 0.38, 0.08, -0.38], [0, side * -0.6, 0], { a: 0.1, b: -0.38, swing: side * -0.5 })]).flat(),
]);

const parrot = () => merge([
  ball(c.parrots[0], 0.12, [0, 0.24, 0], [0.9, 1.35, 0.95]), ball(c.parrots[0], 0.09, [0, 0.42, 0.05]), cone(c.beak, 0.045, 0.11, { at: [0, 0.39, 0.15], rotate: [2.3, 0, 0] }), ...eyes(c.foam, 0.065, 0.44, 0.09, 0.022),
  box(c.parrots[1], [0.09, 0.03, 0.42], [0, 0.12, -0.24], [-0.45, 0, 0]), box(c.parrotTip, [0.05, 0.03, 0.3], [0, 0.07, -0.36], [-0.45, 0, 0]),
  ...both((side) => [box(c.parrots[1], [0.22, 0.03, 0.18], [side * 0.2, 0.3, -0.02], [0, 0, 0], { a: side * 0.09, b: 0.3, swing: side, wing: true }), box(c.parrotTip, [0.16, 0.025, 0.13], [side * 0.38, 0.3, -0.04], [0, 0, 0], { a: side * 0.09, b: 0.3, swing: side, wing: true }), rod(c.beak, 0.012, 0.012, 0.1, [side * 0.045, 0.05, 0])]).flat(),
]);

const capybara = () => merge([
  ball(c.capybara, 0.38, [0, 0.52, -0.08], [0.85, 0.88, 1.35]), ball(c.capybara, 0.22, [0, 0.74, 0.5], [0.85, 0.9, 1.15]), box(c.capybaraDark, [0.24, 0.2, 0.2], [0, 0.7, 0.72]),
  ...both((side) => ball(c.capybaraDark, 0.055, [side * 0.13, 0.94, 0.4], 1, 0)), ...eyes(c.eyeDark, 0.17, 0.83, 0.58, 0.03), ...legs(c.capybaraDark, 0.18, 0.28, 0.32, 0.075, 0.5),
]);

const monkey = () => merge([
  ball(c.monkey, 0.19, [0, 0.42, 0], [0.95, 1.25, 0.85]), ball(c.monkey, 0.15, [0, 0.76, 0.06]), ball(c.monkeyFace, 0.11, [0, 0.74, 0.13], [0.95, 0.9, 0.75]), ...both((side) => ball(c.monkeyFace, 0.05, [side * 0.15, 0.78, 0.04], 1, 0)), ...eyes(c.eyeDark, 0.045, 0.78, 0.21, 0.02),
  ...both((side) => [rod(c.monkey, 0.04, 0.035, 0.42, [side * 0.2, 0.36, 0.1], [-0.35, 0, side * 0.25], { a: 0.55, b: 0, swing: side * 0.8 }), rod(c.monkey, 0.05, 0.04, 0.3, [side * 0.09, 0.15, 0], [0, 0, 0], { a: 0.3, b: 0, swing: -side * 0.7 })]).flat(),
  // Ogon zawinięty w górę.
  rod(c.monkey, 0.025, 0.03, 0.34, [0, 0.36, -0.28], [1.1, 0, 0]), rod(c.monkey, 0.022, 0.025, 0.3, [0, 0.55, -0.47], [0.2, 0, 0]), rod(c.monkey, 0.018, 0.022, 0.16, [0, 0.72, -0.43], [-0.9, 0, 0]),
]);

/** Dwunożny potwór: nogi idą, a wyciągnięte ręce lekko się kołyszą. */
const walkerLegs = (color: number, r: number, height: number, foot = color) => both((side) => [rod(color, r, r * 0.85, height, [side * 0.13, height / 2, 0], [0, 0, 0], { a: height, b: 0, swing: side * 0.6 }), box(foot, [0.13, 0.08, 0.26], [side * 0.13, 0.04, 0.06], [0, 0, 0], { a: height, b: 0, swing: side * 0.6 })]).flat();
const reach = (color: number, r: number, shoulder: number, drop: number, hand = color) => both((side) => { const arm = { a: shoulder, b: 0, swing: side * 0.14 }; return [rod(color, r * 0.85, r, 0.62, [side * 0.29, shoulder - drop, 0.3], [Math.PI / 2 - 0.12 * (side + 1), 0, 0], arm), ball(hand, r * 1.35, [side * 0.29, shoulder - drop * 1.2, 0.64], 1, 0, arm)]; }).flat();

const skeleton = () => merge([
  // Kręgosłup, żebra i miednica z prześwitami.
  rod(c.boneDark, 0.045, 0.05, 0.62, [0, 1.15, -0.03]), box(c.bone, [0.34, 0.13, 0.16], [0, 0.84, 0]), box(c.bone, [0.52, 0.06, 0.1], [0, 1.46, 0]),
  ...[0, 1, 2, 3].map((i) => moving(part(new CylinderGeometry(0.2 - i * 0.012, 0.19 - i * 0.012, 0.045, 7, 1, true), c.bone, { at: [0, 1.36 - i * 0.105, 0.03], scale: [1, 1, 0.72] }))),
  ball(c.bone, 0.17, [0, 1.71, 0.02], [0.92, 1.05, 1]), box(c.boneDark, [0.17, 0.07, 0.15], [0, 1.555, 0.08]), ...both((side) => box(c.darkness, [0.07, 0.075, 0.04], [side * 0.065, 1.72, 0.165])), ...eyes(c.redEyes, 0.065, 1.72, 0.185, 0.024, 1),
  ...walkerLegs(c.bone, 0.04, 0.8), ...both((side) => ball(c.boneDark, 0.06, [side * 0.13, 0.42, 0.01], 1, 0, { a: 0.8, b: 0, swing: side * 0.6 })),
  // Prawa ręka z zardzewiałą szablą, lewa opuszczona.
  rod(c.bone, 0.035, 0.035, 0.5, [0.29, 1.32, 0.2], [Math.PI / 2 - 0.35, 0, 0], { a: 1.45, b: 0, swing: 0.3 }), rod(c.iron, 0.03, 0.03, 0.16, [0.29, 1.27, 0.45], [0.5, 0, 0], { a: 1.45, b: 0, swing: 0.3 }), box(c.rust, [0.025, 0.72, 0.075], [0.29, 1.62, 0.62], [0.42, 0, 0], { a: 1.45, b: 0, swing: 0.3 }),
  rod(c.bone, 0.035, 0.035, 0.6, [-0.29, 1.15, 0.04], [-0.12, 0, 0], { a: 1.45, b: 0, swing: -0.5 }),
  // Resztki hiszpańskiego hełmu.
  moving(part(new SphereGeometry(0.19, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), c.rust, { at: [0, 1.77, 0] })), rod(c.rust, 0.27, 0.29, 0.025, [0, 1.78, 0], [0.08, 0, 0], undefined, 9),
]);

const zombie = () => merge([
  box(c.army, [0.46, 0.6, 0.27], [0, 1.16, 0.02], [0.14, 0, 0.04]), box(c.armyDark, [0.4, 0.14, 0.26], [0, 0.82, 0]), box(c.snake, [0.16, 0.12, 0.03], [-0.1, 1.2, 0.17], [0.14, 0, 0.3]),
  ball(c.zombie, 0.18, [0.03, 1.64, 0.12], [0.92, 1.08, 1]), box(c.darkness, [0.12, 0.06, 0.05], [0.04, 1.55, 0.28], [0, 0, 0.15]), ...eyes(c.nightEyes, 0.07, 1.67, 0.285, 0.03, 0.9),
  moving(part(new SphereGeometry(0.2, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), c.armyDark, { at: [0.02, 1.7, 0.09], rotate: [0.1, 0, 0.18] })),
  ...walkerLegs(c.armyDark, 0.09, 0.8, c.beak), ...reach(c.zombie, 0.06, 1.42, 0.05, c.zombieDark), ...both((side) => rod(c.army, 0.08, 0.085, 0.24, [side * 0.29, 1.41, 0.1], [Math.PI / 2 - 0.1, 0, 0])),
]);

const mummy = () => merge([
  rod(c.bandage, 0.24, 0.19, 0.68, [0, 1.16, 0], [0.06, 0, 0], undefined, 7), ball(c.bandage, 0.19, [0, 1.68, 0.05], [0.92, 1.1, 1]), box(c.darkness, [0.26, 0.07, 0.06], [0, 1.7, 0.2]), ...eyes(c.ghostEyes, 0.065, 1.7, 0.235, 0.03, 1),
  // Pasy bandaży i zwisające końce.
  ...[0, 1, 2, 3, 4].map((i) => rod(i % 2 ? c.boneDark : c.bandageDark, 0.235 - i * 0.006, 0.23 - i * 0.006, 0.05, [0, 1.42 - i * 0.13, 0.005], [0.06, 0, (i % 2 ? 1 : -1) * 0.16], undefined, 7)),
  rod(c.bandageDark, 0.19, 0.195, 0.045, [0, 1.6, 0.05], [0, 0, 0.12], undefined, 7), rod(c.bandageDark, 0.175, 0.19, 0.045, [0, 1.8, 0.04], [0, 0, -0.12], undefined, 7),
  box(c.bandageDark, [0.07, 0.42, 0.02], [0.16, 0.72, 0.17], [0.1, 0, 0.12]), box(c.bandage, [0.06, 0.34, 0.02], [-0.29, 1.12, 0.55], [0, 0, 0.1], { a: 1.42, b: 0, swing: -0.14 }), box(c.gold, [0.3, 0.05, 0.04], [0, 1.45, 0.2]),
  ...walkerLegs(c.bandage, 0.085, 0.82, c.bandageDark), ...reach(c.bandage, 0.065, 1.42, 0.06, c.bandageDark),
]);

const bat = () => merge([
  ball(c.bat, 0.16, [0, 0, 0], [0.85, 0.9, 1.25]), ball(c.bat, 0.12, [0, 0.07, 0.2]), ...both((side) => cone(c.batWing, 0.055, 0.17, { at: [side * 0.075, 0.21, 0.18], rotate: [0, 0, -side * 0.25] })), ...eyes(c.redEyes, 0.05, 0.1, 0.3, 0.024, 1),
  ...both((side) => cone(c.tusk, 0.012, 0.06, { at: [side * 0.03, 0, 0.3], rotate: [Math.PI, 0, 0] })),
  ...both((side) => [box(c.batWing, [0.42, 0.02, 0.34], [side * 0.32, 0.03, 0], [0, side * 0.12, 0], { a: side * 0.1, b: 0.03, swing: side, wing: true }), box(c.bat, [0.34, 0.02, 0.22], [side * 0.68, 0.03, -0.05], [0, side * 0.35, 0], { a: side * 0.1, b: 0.03, swing: side, wing: true }), box(c.beak, [0.8, 0.035, 0.035], [side * 0.48, 0.045, 0.13], [0, side * 0.2, 0], { a: side * 0.1, b: 0.03, swing: side, wing: true })]).flat(),
]);

const giantSpider = () => merge([
  ball(c.spider, 0.42, [0, 0.62, -0.5], [1, 0.85, 1.2]), ball(c.spider, 0.25, [0, 0.52, 0.12], [1, 0.8, 1.15]), box(c.snake, [0.2, 0.05, 0.3], [0, 0.96, -0.52]), box(c.snake, [0.09, 0.05, 0.36], [0, 0.965, -0.52]),
  ...eyes(c.redEyes, 0.075, 0.6, 0.38, 0.04, 1), ...eyes(c.redEyes, 0.16, 0.63, 0.32, 0.026, 1), ...both((side) => cone(c.tusk, 0.035, 0.2, { at: [side * 0.08, 0.38, 0.4], rotate: [Math.PI, 0, 0] })),
  ...[0, 1, 2, 3].flatMap((i) => both((side) => {
    const z = 0.25 - i * 0.18, out = (1.5 - i) * 0.16, motion = { a: 0.6, b: z, swing: side * (i % 2 ? 1 : -1) * 0.4 };
    return [box(c.spider, [0.62, 0.07, 0.07], [side * 0.45, 0.75, z + out * 0.4], [0, -side * out, side * 0.5], motion), box(c.spider, [0.06, 0.92, 0.06], [side * 0.86, 0.44, z + out], [0, 0, side * 0.24], motion), box(c.snake, [0.075, 0.1, 0.075], [side * 0.74, 0.88, z + out], [0, 0, 0], motion)];
  }).flat()),
]);

const dolphin = () => merge([
  ball(c.dolphin, 0.34, [0, 0, 0], [0.85, 0.9, 2.7]), ball(c.dolphinBelly, 0.3, [0, -0.08, 0.08], [0.8, 0.8, 2.5]), ball(c.dolphin, 0.23, [0, 0.05, 0.82], [0.95, 0.95, 1.1]), cone(c.dolphin, 0.1, 0.42, { at: [0, -0.03, 1.2], rotate: [Math.PI / 2, 0, 0] }, undefined, 5),
  cone(c.dolphin, 0.2, 0.42, { at: [0, 0.42, -0.08], rotate: [-0.6, 0, 0], scale: [0.25, 1, 1] }), ...eyes(c.eyeDark, 0.19, 0.06, 0.95, 0.03),
  ...both((side) => [cone(c.dolphin, 0.14, 0.5, { at: [side * 0.36, -0.16, 0.35], rotate: [-0.5, 0, side * -2.1], scale: [1, 1, 0.25] }), box(c.dolphin, [0.36, 0.05, 0.24], [side * 0.18, 0, -1.02], [0, side * 0.5, 0], { a: 0, b: -0.7, swing: 0.4 })]).flat(),
]);

const manta = () => merge([
  ball(c.manta, 0.5, [0, 0, 0], [0.95, 0.34, 1.35]), ball(c.mantaBelly, 0.45, [0, -0.06, 0], [0.9, 0.3, 1.25]), rod(c.manta, 0.05, 0.012, 1.5, [0, 0, -1.3], [Math.PI / 2, 0, 0]),
  ...both((side) => { const wing = { a: side * 0.3, b: 0, swing: side * 0.45, wing: true }; return [box(c.manta, [0.8, 0.07, 0.95], [side * 0.72, 0, -0.02], [0, side * 0.28, 0], wing), box(c.manta, [0.62, 0.05, 0.5], [side * 1.3, 0, -0.18], [0, side * 0.5, 0], wing), box(c.manta, [0.1, 0.07, 0.4], [side * 0.27, -0.02, 0.74], [0, -side * 0.25, 0]), ball(c.foam, 0.035, [side * 0.44, 0.06, 0.45], 1, 0)]; }).flat(),
]);

const seaTurtle = () => merge([
  moving(part(new SphereGeometry(0.5, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), c.seaTurtleShell, { scale: [0.95, 0.55, 1.25] })), rod(c.monitorLight, 0.48, 0.36, 0.14, [0, -0.05, 0], [0, 0, 0], undefined, 9),
  ...[[0, 0.1], [0, -0.28], [0.22, -0.08], [-0.22, -0.08], [0.18, 0.28], [-0.18, 0.28]].map(([x, z]) => box(c.turtleShell, [0.17, 0.04, 0.24], [x!, 0.275 - Math.hypot(x!, z!) * 0.22, z!], [z! * 0.5, 0.3, -x! * 0.8])),
  ball(c.seaTurtle, 0.16, [0, 0.02, 0.76], [0.85, 0.8, 1.2]), ...eyes(c.eyeDark, 0.12, 0.06, 0.84, 0.03),
  ...both((side) => { const flipper = { a: side * 0.35, b: 0, swing: side * 0.7, wing: true }; return [box(c.seaTurtle, [0.75, 0.05, 0.24], [side * 0.72, 0, 0.26], [0, side * 0.55, 0], flipper), box(c.seaTurtle, [0.3, 0.05, 0.2], [side * 0.42, -0.02, -0.52], [0, side * -0.7, 0], { ...flipper, swing: side * -0.3 })]; }).flat(),
]);

/** Tubylcy: ta sama sylwetka, a strój mówi, kim kto jest. Skóra i wzory są cieplejsze niż u rozbitka. */
function islander(who: "man" | "woman" | "warrior" | "chief" | "raider" | "brute"): BufferGeometry {
  const foe = who === "raider" || who === "brute", skin = foe ? c.raider : c.islander, cloth = { man: c.hide, woman: c.shirt, warrior: c.hideDark, chief: c.mahogany, raider: c.trunkDark, brute: c.eyeDark }[who], swing = (side: number, amount: number) => ({ a: 1.38, b: 0, swing: side * amount });
  const armed = who === "warrior" || who === "chief" || who === "raider";
  return merge([
    // Tułów, szyja, głowa z włosami i oczy.
    rod(skin, 0.23, 0.2, 0.56, [0, 1.16, 0], [0, 0, 0], undefined, 7), ball(skin, 0.19, [0, 1.66, 0.02], [0.92, 1.08, 1]), ball(c.eyeDark, 0.2, [0, 1.72, -0.04], [0.98, 0.98, 0.98]), ...eyes(c.eyeDark, 0.065, 1.66, 0.19, 0.022),
    rod(skin, 0.07, 0.08, 0.14, [0, 1.46, 0]), ...walkerLegs(skin, 0.085, 0.82),
    // Spódnica z włókien albo skóry z pasem.
    rod(cloth, 0.23, 0.34, who === "woman" ? 0.62 : 0.4, [0, who === "woman" ? 0.68 : 0.78, 0], [0, 0, 0], undefined, 8), rod(c.straw, 0.245, 0.245, 0.07, [0, 0.98, 0], [0, 0, 0], undefined, 8),
    ...(who === "woman" ? [rod(cloth, 0.245, 0.235, 0.26, [0, 1.3, 0], [0, 0, 0], undefined, 7), ball(c.eyeDark, 0.13, [0, 1.62, -0.2]), ball(c.petals[1], 0.055, [0.17, 1.76, 0.08])] : []),
    // Naszyjnik z muszli, a na ramionach opaski.
    rod(c.shell, 0.17, 0.2, 0.04, [0, 1.4, 0.02], [0.15, 0, 0], undefined, 8), ...both((side) => rod(c.straw, 0.075, 0.075, 0.05, [side * 0.29, 1.24, 0.02], [0, 0, side * 0.1], swing(side, -0.5))),
    rod(skin, 0.06, 0.05, 0.6, [-0.29, 1.1, 0.02], [0, 0, -0.1], swing(-1, -0.5)),
    ...(armed
      ? [rod(skin, 0.06, 0.05, 0.5, [0.3, 1.22, 0.18], [Math.PI / 2 - 0.55, 0, 0], swing(1, -0.18)), rod(c.trunk, 0.025, 0.03, 2.2, [0.31, 1.15, 0.4], [0.06, 0, 0], swing(1, -0.18)), cone(c.obsidian, 0.06, 0.28, { at: [0.31, 2.38, 0.47], rotate: [0.06, 0, 0] }, swing(1, -0.18))]
      : who === "brute" ? [] : [rod(skin, 0.06, 0.05, 0.6, [0.29, 1.1, 0.02], [0, 0, 0.1], swing(1, -0.5))]),
    ...(who === "warrior" ? [box(c.sail, [0.05, 0.025, 0.02], [0.07, 1.6, 0.2]), box(c.sail, [0.05, 0.025, 0.02], [-0.07, 1.6, 0.2]), rod(c.shirt, 0.2, 0.2, 0.05, [0, 1.75, 0.01], [0.1, 0, 0], undefined, 8), rod(c.trunkDark, 0.3, 0.3, 0.05, [-0.36, 1.05, 0.12], [0, 0, Math.PI / 2], undefined, 9)] : []),
    // Kanibale: białe pasy na twarzy i piersi, kość we włosach i czerwony grzebień z piór, żeby było ich widać między drzewami.
    ...(foe ? [box(c.shell, [0.24, 0.045, 0.02], [0, 1.6, 0.2]), box(c.shell, [0.05, 0.3, 0.02], [0.09, 1.2, 0.215]), box(c.shell, [0.05, 0.3, 0.02], [-0.09, 1.2, 0.215]), rod(c.shell, 0.018, 0.018, 0.42, [0, 1.86, -0.02], [0, 0, Math.PI / 2]), ...[-0.12, 0, 0.12].map((z) => box(c.shirt, [0.03, 0.24, 0.09], [0, 1.98 - Math.abs(z), z - 0.02]))] : []),
    ...(who === "raider" ? [rod(c.trunk, 0.018, 0.018, 1.5, [-0.1, 1.25, -0.24], [0, 0, 0.35]), rod(c.trunk, 0.018, 0.018, 1.5, [0.02, 1.25, -0.24], [0, 0, 0.35])] : []),
    ...(who === "brute" ? [rod(skin, 0.075, 0.06, 0.5, [0.3, 1.22, 0.18], [Math.PI / 2 - 0.55, 0, 0], swing(1, -0.18)), rod(c.trunkDark, 0.11, 0.035, 1.05, [0.31, 1.55, 0.44], [0.12, 0, 0], swing(1, -0.18), 6), ...[0, 1, 2, 3].map((i) => cone(c.shell, 0.03, 0.12, { at: [0.31 + Math.cos(i * 1.57) * 0.12, 1.92, 0.48 + Math.sin(i * 1.57) * 0.12], rotate: [Math.sin(i * 1.57) * 1.5, 0, -Math.cos(i * 1.57) * 1.5] }, swing(1, -0.18))), ball(skin, 0.2, [0, 1.3, 0], [1.35, 0.8, 1])] : []),
    ...(who === "chief" ? [rod(c.gold, 0.2, 0.2, 0.07, [0, 1.76, 0.01], [0.1, 0, 0], undefined, 8), ...[-0.5, -0.25, 0, 0.25, 0.5].map((a, i) => box(c.parrots[i % 3]!, [0.07, 0.36, 0.02], [Math.sin(a) * 0.26, 1.94 + Math.cos(a) * 0.05, -0.04], [-0.12, 0, -a])), box(c.jaguar, [0.5, 0.5, 0.05], [0, 1.2, -0.23], [-0.08, 0, 0]), box(c.gold, [0.06, 0.16, 0.03], [0, 1.27, 0.24]), box(c.gold, [0.13, 0.045, 0.03], [0, 1.3, 0.24])] : []),
  ]);
}

export const creatureModels: Record<CreatureId, () => BufferGeometry> = {
  wildBoar: boar, jaguar, crocodile: () => reptile(c.crocodile, c.crocodileLight, true), monitor: () => reptile(c.monitor, c.monitorLight, false),
  viper: () => moving(createCrawlingSnake(), { swing: 0.13, wave: true }),
  crab, turtle, parrot, capybara, monkey, skeleton, zombie, mummy, bat, giantSpider,
  villager: () => islander("man"), villagerWoman: () => islander("woman"), warrior: () => islander("warrior"), chief: () => islander("chief"), cannibal: () => islander("raider"), cannibalBrute: () => islander("brute"),
  reefShark: () => moving(createShark()), dolphin, manta, seaTurtle,
};
