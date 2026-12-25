import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry, SphereGeometry } from "three";
import type { DefenceId } from "../game/data/raid";
import { palette as c } from "../world/palette";
import { merge, part } from "./mesh";
import { endsOf } from "../world/fences";

type P3 = [number, number, number];
const pole = (at: P3, long: number, thick: number, color: number = c.trunk, rotate: P3 = [0, 0, 0]) => part(new CylinderGeometry(thick, thick * 1.1, long, 6), color, { at, rotate });
const tip = (at: P3, long: number, thick: number, color: number = c.sail, rotate: P3 = [0, 0, 0]) => part(new ConeGeometry(thick, long, 6), color, { at, rotate });
const beam = (at: P3, size: P3, color: number = c.trunkDark, rotate: P3 = [0, 0, 0]) => part(new BoxGeometry(...size), color, { at, rotate });

/** Odcinek ma 2,4 m wzdłuż osi x. Uszkodzony ma przekrzywione i ułamane pale. */
export function createPalisade(broken = false): BufferGeometry {
  return merge([
    ...Array.from({ length: 8 }, (_, i) => {
      const x = -1.05 + i * 0.3, high = 1.42 + (i % 3) * 0.07, bad = broken && (i === 2 || i === 5 || i === 6), tall = bad ? high * 0.6 : high, lean: P3 = bad ? [0.22, 0, 0.12] : [0, 0, ((i % 2) - 0.5) * 0.03];
      return [pole([x, tall / 2 - 0.25, 0], tall + 0.5, 0.135, i % 2 ? c.trunk : c.trunkDark, lean), ...(bad ? [] : [tip([x, tall + 0.12, 0], 0.26, 0.135)])];
    }).flat(),
    beam([0, 0.95, -0.15], [2.4, 0.1, 0.07], c.trunk), beam([0, 0.4, -0.15], [2.4, 0.1, 0.07], c.trunk),
  ]);
}
/** Bez skrzydeł (`leaves`) rysuje się bramę na mapie: skrzydła otwierają się osobno (`doorView.ts`). */
export function createGate(broken = false, leaves = true): BufferGeometry {
  return merge([
    ...[-1.08, 1.08].flatMap((x) => [pole([x, 0.95, 0], 2.5, 0.15, c.trunkDark), tip([x, 2.32, 0], 0.26, 0.15)]), pole([0, 2.08, 0], 2.3, 0.08, c.trunk, [0, 0, Math.PI / 2]),
    // Dwa uchylone skrzydła z desek.
    ...(leaves ? [-1, 1] : []).flatMap((side) => Array.from({ length: 4 }, (_, i) => { const away = 0.14 + i * 0.24, open = side * (broken && side > 0 ? 0.9 : 0.3); return beam([side * (0.94 - Math.cos(open) * away), 0.72, Math.sin(Math.abs(open)) * away], [0.21, 1.3 - (broken && i === 1 ? 0.5 : 0), 0.06], i % 2 ? c.trunk : c.sail, [0, open, 0]); })),
    ...(leaves ? [-1, 1] : []).map((side) => beam([side * 0.5, 0.95, 0.19], [0.92, 0.09, 0.05], c.trunkDark, [0, side * (broken && side > 0 ? 0.9 : 0.3), 0])),
  ]);
}
function spikes(): BufferGeometry {
  return merge([
    pole([0, 0.16, 0], 2.4, 0.08, c.trunkDark, [0, 0, Math.PI / 2]),
    ...Array.from({ length: 8 }, (_, i) => { const x = -1.05 + i * 0.3, lean = i % 2 ? 0.75 : 1.05; return [pole([x, 0.32, 0.18], 0.95, 0.045, c.trunk, [lean, 0, 0]), tip([x, 0.32 + Math.cos(lean) * 0.6, 0.18 + Math.sin(lean) * 0.6], 0.26, 0.05, c.sail, [lean, 0, 0])]; }).flat(),
  ]);
}
function watchtower(): BufferGeometry {
  const high = 4.2;
  return merge([
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => pole([x * 1.02, high / 2 - 0.1, z * 1.02], high + 0.5, 0.12, c.trunkDark, [z * -0.05, 0, x * 0.05]))),
    // Ukośne stężenia, podest, barierka i dach z liści.
    ...[-1, 1].flatMap((side) => [pole([0, 1.5, side * 1.06], 3, 0.05, c.trunk, [0, 0, side * 0.75]), pole([side * 1.06, 1.5, 0], 3, 0.05, c.trunk, [side * 0.75, 0, 0])]),
    beam([0, high - 0.5, 0], [2.3, 0.12, 2.3], c.sail), ...[-1, 1].flatMap((side) => [beam([0, high + 0.25, side * 1.08], [2.3, 0.1, 0.08], c.trunk), beam([side * 1.08, high + 0.25, 0], [0.08, 0.1, 2.3], c.trunk), beam([0, high - 0.1, side * 1.08], [2.3, 0.34, 0.05], c.hide)]),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => pole([x * 0.95, high + 0.95, z * 0.95], 2.3, 0.06))), part(new ConeGeometry(1.95, 1.05, 4), c.straw, { at: [0, high + 2.55, 0], rotate: [0, Math.PI / 4, 0] }),
    // Drabina i kołczan strzał.
    ...[-0.24, 0.24].map((x) => pole([x, 1.8, 1.42], 3.9, 0.045, c.trunk, [-0.12, 0, 0])), ...Array.from({ length: 8 }, (_, i) => beam([0, 0.35 + i * 0.44, 1.62 - i * 0.053], [0.5, 0.05, 0.05], c.trunk)),
    pole([0.75, high - 0.2, -0.75], 0.5, 0.11, c.hideDark), ...[-0.05, 0.05].map((x) => pole([0.75 + x, high + 0.1, -0.75], 0.4, 0.015, c.shell)),
  ]);
}
function bell(): BufferGeometry {
  return merge([
    ...[-0.6, 0.6].map((x) => pole([x, 1, 0], 2.3, 0.09, c.trunkDark, [0, 0, x * -0.08])), pole([0, 2.08, 0], 1.5, 0.08, c.trunk, [0, 0, Math.PI / 2]), part(new ConeGeometry(0.95, 0.4, 4), c.straw, { at: [0, 2.42, 0], rotate: [0, Math.PI / 4, 0], scale: [1, 1, 0.6] }),
    pole([0, 1.93, 0], 0.25, 0.02, c.vine), part(new SphereGeometry(0.2, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), c.gold, { at: [0, 1.62, 0] }), part(new CylinderGeometry(0.2, 0.29, 0.28, 8), c.gold, { at: [0, 1.49, 0] }), part(new SphereGeometry(0.06, 6, 4), c.iron, { at: [0, 1.32, 0] }), pole([0, 1.05, 0], 0.5, 0.012, c.vine),
  ]);
}
export const defenceModels: Record<DefenceId, () => BufferGeometry> = { palisade: () => createPalisade(), gate: () => createGate(), spikes, watchtower, bell };

/** Długa łódź kanibali, przodem w stronę dodatniego z. Na morzu siedzą w niej wioślarze. */
export function createCanoe(crewed: boolean): BufferGeometry {
  const ribs = [[-3.2, 0.12, 0.5], [-2.2, 0.42, 0.12], [-1.1, 0.55, 0], [0, 0.58, 0], [1.1, 0.55, 0], [2.2, 0.42, 0.12], [3.2, 0.12, 0.55]] as const;
  return merge([
    ...ribs.slice(1).flatMap(([z, wide, up], i) => {
      const [z0, wide0, up0] = ribs[i]!, long = Math.hypot(z - z0, wide - wide0, up - up0) + 0.06;
      return [...[-1, 1].map((side) => beam([(side * (wide + wide0)) / 2, 0.3 + (up + up0) / 2, (z + z0) / 2], [0.09, 0.5, long], i % 2 ? c.trunkDark : c.mahogany, [-Math.atan2(up - up0, z - z0), Math.atan2(side * (wide - wide0), z - z0), 0])), beam([0, 0.08 + (up + up0) / 2, (z + z0) / 2], [wide + wide0, 0.08, long], c.trunkDark, [-Math.atan2(up - up0, z - z0), 0, 0])];
    }),
    // Dziób z czaszką i czerwonymi pasami.
    tip([0, 1.15, 3.45], 1.2, 0.14, c.shirt, [0.45, 0, 0]), part(new SphereGeometry(0.17, 7, 5), c.shell, { at: [0, 1.35, 3.6] }), ...[-0.07, 0.07].map((x) => part(new SphereGeometry(0.045, 5, 4), c.eyeDark, { at: [x, 1.38, 3.74] })), tip([0, 1, -3.4], 0.9, 0.12, c.shirt, [-0.4, 0, 0]),
    ...[-1.7, -0.5, 0.7, 1.9].flatMap((z, i) => {
      const side = i % 2 ? 1 : -1;
      return [beam([0, 0.42, z], [0.95, 0.05, 0.22], c.trunk), ...(crewed ? [part(new CylinderGeometry(0.2, 0.17, 0.6, 6), c.raider, { at: [0, 0.78, z], rotate: [0.15, 0, 0] }), part(new SphereGeometry(0.17, 7, 5), c.raider, { at: [0, 1.24, z + 0.06] }), beam([0, 1.45, z], [0.03, 0.2, 0.2], c.shirt), pole([side * 0.55, 0.72, z + 0.25], 1.6, 0.025, c.trunk, [0.5, 0, side * 0.75]), beam([side * 1.05, 0.2, z + 0.02], [0.16, 0.45, 0.03], c.trunk, [0.5, 0, side * 0.75])] : [pole([side * 0.2, 0.5, z], 1.5, 0.025, c.trunk, [Math.PI / 2, 0, 0.1])])];
    }),
  ]);
}

/** Znacznik na ziemi: paliki na końcach odcinków i sznur między nimi. */
export function fenceMarks(plan: readonly { x: number; z: number; turn: number }[], heightAt: (p: { x: number; z: number }) => number): BufferGeometry {
  const pegs = new Map<string, { x: number; z: number }>();
  const ropes = plan.map((one) => {
    const [a, b] = endsOf(one);
    for (const p of [a, b]) pegs.set(`${Math.round(p.x * 3)},${Math.round(p.z * 3)}`, p);
    const from = heightAt(a), to = heightAt(b), long = Math.hypot(a.x - b.x, a.z - b.z, from - to);
    // Rysa w ziemi, w którą wkopie się pale, a nad nią sznur.
    return [0.05, 0.42].map((up) => part(new BoxGeometry(long, up < 0.1 ? 0.06 : 0.035, up < 0.1 ? 0.3 : 0.035).rotateZ(Math.atan2(from - to, Math.hypot(a.x - b.x, a.z - b.z))), up < 0.1 ? c.trunkDark : c.sail, { at: [one.x, (from + to) / 2 + up, one.z], rotate: [0, one.turn, 0] }));
  }).flat();
  return merge([...ropes, ...[...pegs.values()].map((p) => part(new CylinderGeometry(0.05, 0.035, 0.85, 5), c.trunk, { at: [p.x, heightAt(p) + 0.2, p.z] }))]);
}
