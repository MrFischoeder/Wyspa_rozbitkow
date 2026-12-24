import { BoxGeometry, type BufferGeometry, CylinderGeometry, IcosahedronGeometry, TorusGeometry } from "three";
import type { PreyId, TrapId } from "../game/data/traps";
import { palette as c } from "../world/palette";
import { merge, part } from "./mesh";

/** Jak wygląda pułapka: czeka, z przynętą, zepsuta albo ze zdobyczą. */
export type TrapLook = "set" | "baited" | "broken" | PreyId;
type P3 = [number, number, number];
const stick = (at: P3, long: number, rotate: P3 = [0, 0, 0], color: number = c.trunk, thick = 0.035) => part(new CylinderGeometry(thick, thick * 1.15, long, 5), color, { at, rotate });
const lump = (color: number, r: number, at: P3, scale: P3 = [1, 1, 1]) => part(new IcosahedronGeometry(r, 1), color, { at, scale });
const isPrey = (look: TrapLook): look is PreyId => look !== "set" && look !== "baited" && look !== "broken";
const furs: Partial<Record<PreyId, number>> = { capybara: c.trunk, monitor: c.army, monkey: c.trunkDark, wildBoar: c.wreckSteelDark, crocodile: c.armyDark, jaguar: c.gold };

/** Leżące zwierzę: tułów, głowa i cztery nogi. */
const body = (prey: PreyId, at: P3, size: number): BufferGeometry[] => {
  const color = furs[prey] ?? c.trunk, [x, y, z] = at;
  return [lump(color, 0.3 * size, [x, y, z], [1.5, 0.75, 0.85]), lump(color, 0.17 * size, [x + 0.5 * size, y + 0.04, z], [1.2, 0.9, 0.9]), ...[-0.25, 0.25].flatMap((along) => [-1, 1].map((side) => stick([x + along * size, y - 0.08, z + side * 0.27 * size], 0.26 * size, [Math.PI / 2, 0, 0], color, 0.04 * size)))];
};

function snare(look: TrapLook): BufferGeometry[] {
  const down = look === "broken";
  return [
    stick([-0.42, down ? 0.08 : 0.42, 0], 0.9, [0, 0, down ? 1.45 : 0]), stick([0.42, 0.35, 0], 0.75, [0, 0, down ? 0.35 : 0]),
    ...(down ? [] : [stick([0, 0.8, 0], 0.98, [0, 0, Math.PI / 2])]),
    part(new TorusGeometry(0.2, 0.02, 4, 12), c.vine, down ? { at: [0.1, 0.03, 0.2], rotate: [Math.PI / 2, 0, 0] } : { at: [0, 0.34, 0] }), ...(down ? [] : [stick([0, 0.67, 0], 0.26, [0, 0, 0], c.vine, 0.015)]),
    ...(look === "baited" ? [lump(c.flag, 0.07, [0, 0.07, 0.05]), lump(c.gold, 0.06, [0.09, 0.06, 0.1])] : []), ...(isPrey(look) ? body(look, [0, 0.2, 0.1], 0.85) : []),
  ];
}
function pit(look: TrapLook): BufferGeometry[] {
  const open = isPrey(look) || look === "broken", rim = Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * Math.PI * 2; return lump(i % 2 ? c.trunkDark : c.trunk, 0.2 + (i % 3) * 0.04, [Math.cos(a) * 1.08, 0.04, Math.sin(a) * 1.08], [1.2, 0.6, 1.2]); });
  const cover = [-0.7, -0.35, 0, 0.35, 0.7].flatMap((x, i) => (open && i > 0 && i < 4 ? [] : [stick([x, 0.12, 0], 1.9 - Math.abs(x) * 0.7, [Math.PI / 2, 0, x * 0.2], c.trunkDark, 0.03)]));
  const leaves = Array.from({ length: open ? 4 : 13 }, (_, i) => { const a = i * 2.4, r = open ? 0.86 : 0.24 * Math.sqrt(i); return part(new BoxGeometry(0.62, 0.02, 0.3), i % 2 ? c.palmLeaf : c.thatch, { at: [Math.cos(a) * r, 0.16 + (i % 3) * 0.015, Math.sin(a) * r], rotate: [0.05, a, 0.06] }); });
  return [part(new CylinderGeometry(1, 1, 0.03, 12), c.tar, { at: [0, 0.07, 0] }), ...rim, ...cover, ...leaves, ...(look === "baited" ? [lump(c.flag, 0.12, [0, 0.27, 0], [1.3, 0.7, 1])] : []), ...(isPrey(look) ? body(look, [0, 0.2, 0], 1.25) : [])];
}
/** Klatka leży `SUNK` metrów pod wodą i widać nad nią tylko bojkę. Zepsuta wypływa na wierzch. Zero to poziom wody. */
export const SUNK = 0.42;
function cage(look: TrapLook): BufferGeometry[] {
  const tilt = look === "broken" ? 0.35 : 0, bars = [-0.4, -0.2, 0, 0.2, 0.4];
  return [
    ...bars.flatMap((x) => [stick([x, 0.18 + x * tilt, 0], 0.8, [Math.PI / 2, 0, 0], c.trunk, 0.025), ...[-0.4, 0.4].map((z) => stick([x, -0.08 + x * tilt, z], 0.52, [0, 0, 0], c.trunkDark, 0.025))]),
    ...[-0.4, 0, 0.4].map((z) => stick([0, 0.2, z], 0.86, [0, 0, Math.PI / 2 + tilt], c.vine, 0.03)), ...(look === "broken" ? [] : [-0.4, 0.4].map((x) => stick([x, 0.0, 0], 0.8, [Math.PI / 2, 0, 0], c.trunkDark, 0.025))),
    ...(look === "baited" ? [lump(c.sail, 0.1, [0, 0.08, 0], [1.5, 0.6, 0.8])] : []),
    ...(isPrey(look) ? [-0.16, 0.18].flatMap((x, i) => [lump(c.flag, 0.12, [x, 0.27, i * 0.2 - 0.1], [0.8, 0.6, 1.7]), ...[-1, 1].map((side) => lump(c.crab, 0.07, [x + side * 0.12, 0.29, i * 0.2 + 0.14], [0.8, 0.6, 1.5]))]) : []),
  ];
}
/** Sieć na trzech palach. */
function net(look: TrapLook): BufferGeometry[] {
  const gone = look === "broken", posts = [-1.1, 0, 1.1].map((x) => stick([x, 0.12, 0], 1.5, [0, 0, gone ? x * 0.25 : 0], c.trunkDark, 0.05));
  const rows = [0.62, 0.4, 0.18, -0.04].map((y, i) => stick([gone ? -0.55 : 0, y, 0], gone ? 1.1 : 2.2, [0, 0, Math.PI / 2 + (gone ? i * 0.12 : 0)], c.sail, 0.014)), lines = (gone ? [-0.9, -0.7, -0.4, -0.2] : [-0.92, -0.73, -0.55, -0.37, -0.18, 0.18, 0.37, 0.55, 0.73, 0.92]).map((x) => stick([x, 0.28, 0], 0.72, [0, 0, 0], c.sail, 0.014));
  return [...posts, ...rows, ...lines, ...[-0.7, 0.7].map((x) => lump(c.gold, 0.09, [x, 0.04, 0.12])), ...(isPrey(look) ? [[-0.6, 0.3], [0.1, 0.1], [0.7, 0.36]].flatMap(([x, y]) => [lump(c.sharkBelly, 0.13, [x!, y!, 0.05], [1.7, 0.8, 0.5]), part(new BoxGeometry(0.12, 0.16, 0.03), c.shark, { at: [x! - 0.25, y!, 0.05] })]) : [])];
}
/** Bojka z drewnianego klocka i czerwonej chorągiewki, z linką do klatki. */
export const createBuoy = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.17, 0.13, 0.22, 8), c.flag, { at: [0, 0.03, 0] }), part(new CylinderGeometry(0.175, 0.175, 0.07, 8), c.sail, { at: [0, 0.05, 0] }),
  stick([0, 0.36, 0], 0.5, [0, 0, 0], c.trunkDark, 0.016), part(new BoxGeometry(0.2, 0.13, 0.015), c.flag, { at: [0.11, 0.54, 0] }), stick([0, -0.35, 0], 0.6, [0, 0, 0], c.vine, 0.014),
]);
const shapes: Record<TrapId, (look: TrapLook) => BufferGeometry[]> = { snare, pit, cage, net };
export const createTrap = (id: TrapId, look: TrapLook = "set"): BufferGeometry => merge(shapes[id](look));
export const trapModels: Record<TrapId, () => BufferGeometry> = { snare: () => createTrap("snare"), pit: () => createTrap("pit"), cage: () => createTrap("cage"), net: () => createTrap("net") };
