import { BoxGeometry, BufferAttribute, type BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry } from "three";
import type { CreatureId } from "../game/data/creatures";
import { palette as c } from "../world/palette";
import { createBat, createBoarBeast, createCrab, createJaguar, createManta, createReptile, createShark, createSpider, createTurtle } from "./beasts";
import { merge, part, type Placement } from "./mesh";
import { createPerson, type PersonLook } from "./people";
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

const dolphin = () => merge([
  ball(c.dolphin, 0.34, [0, 0, 0], [0.85, 0.9, 2.7]), ball(c.dolphinBelly, 0.3, [0, -0.08, 0.08], [0.8, 0.8, 2.5]), ball(c.dolphin, 0.23, [0, 0.05, 0.82], [0.95, 0.95, 1.1]), cone(c.dolphin, 0.1, 0.42, { at: [0, -0.03, 1.2], rotate: [Math.PI / 2, 0, 0] }, undefined, 5),
  cone(c.dolphin, 0.2, 0.42, { at: [0, 0.42, -0.08], rotate: [-0.6, 0, 0], scale: [0.25, 1, 1] }), ...eyes(c.eyeDark, 0.19, 0.06, 0.95, 0.03),
  ...both((side) => [cone(c.dolphin, 0.14, 0.5, { at: [side * 0.36, -0.16, 0.35], rotate: [-0.5, 0, side * -2.1], scale: [1, 1, 0.25] }), box(c.dolphin, [0.36, 0.05, 0.24], [side * 0.18, 0, -1.02], [0, side * 0.5, 0], { a: 0, b: -0.7, swing: 0.4 })]).flat(),
]);

/** Które stworzenia są ludźmi albo tym, co z nich zostało. Ruszają się na zgiętych łokciach i kolanach (`folkMoves.ts`). */
export const personLooks = {
  skeleton: "skeleton", zombie: "zombie", mummy: "mummy", villager: "villager", villagerWoman: "woman", villageChild: "child", worker: "worker", workerWoman: "workerWoman",
  warrior: "guard", chief: "chief", cannibal: "hunter", cannibalBrute: "brute",
} as const satisfies Partial<Record<CreatureId, PersonLook>>;
export type PersonKind = keyof typeof personLooks;
export const isPerson = (kind: CreatureId): kind is PersonKind => Object.hasOwn(personLooks, kind);

export const creatureModels: Record<CreatureId, () => BufferGeometry> = {
  wildBoar: createBoarBeast, jaguar: () => createJaguar(), crocodile: () => createReptile("crocodile"), monitor: () => createReptile("monitor"),
  viper: () => moving(createCrawlingSnake(), { swing: 0.13, wave: true }),
  crab: createCrab, turtle: () => createTurtle(true), parrot, capybara, monkey, bat: createBat, giantSpider: createSpider,
  ...(Object.fromEntries(Object.entries(personLooks).map(([kind, look]) => [kind, () => createPerson(look)])) as Record<PersonKind, () => BufferGeometry>),
  reefShark: () => moving(createShark()), dolphin, manta: createManta, seaTurtle: () => createTurtle(false),
};
