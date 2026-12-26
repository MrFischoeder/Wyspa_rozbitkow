import { BoxGeometry, type BufferGeometry, CylinderGeometry, PlaneGeometry } from "three";
import { palette as c } from "../world/palette";
import { BAY, crateBays, SEA_CRATE } from "../world/crates";
import { merge, part } from "./mesh";

type V = [number, number, number];
const box = (w: number, h: number, d: number, color: number, at: V, rotate: V = [0, 0, 0]) => part(new BoxGeometry(w, h, d), color, { at, rotate });
const { long, wide, high } = SEA_CRATE;
/** Słupki między blachami. */
const posts = [...crateBays.map((x) => x - BAY / 2), long / 2];
/** Złote śruby w rogach mówią z daleka: to da się odkręcić. */
const bolts = (w: number, h: number, y: number, z: number) => [-1, 1].flatMap((sx) => [-1, 1].map((sy) => part(new CylinderGeometry(0.075, 0.075, 0.07, 6), c.gold, { at: [(sx * w) / 2, y + (sy * h) / 2, z], rotate: [Math.PI / 2, 0, 0] })));

/** Rama kontenera: słupki, belki, dach i tylna ściana, czyli wszystko, co zostaje po odkręceniu blach. Bez podłogi, bo środek zasypał piasek. */
export function createCrateFrame(): BufferGeometry {
  const parts = [box(long, 0.09, wide, c.buoy, [0, high, 0]), box(0.1, high, wide, c.buoy, [-long / 2, high / 2, 0]), box(0.12, 0.12, wide, c.rust, [long / 2, 0.02, 0]), box(0.16, 0.18, wide + 0.1, c.rust, [long / 2, high - 0.02, 0])];
  for (let i = 0; i < 11; i++) parts.push(box(0.05, high - 0.3, 0.14, i % 3 ? c.buoy : c.rust, [-long / 2 - 0.06, high / 2, -wide / 2 + 0.25 + i * 0.35]), box(0.22, 0.05, wide - 0.1, i % 3 ? c.buoy : c.rust, [-long / 2 + 0.6 + i * 0.84, high + 0.06, 0]));
  for (const side of [-1, 1]) {
    const z = (side * wide) / 2;
    for (const x of posts) parts.push(box(0.15, high + 0.08, 0.15, c.rust, [x, high / 2, z]));
    parts.push(box(long, 0.15, 0.15, c.rust, [0, high - 0.04, z]), box(long, 0.15, 0.15, c.rust, [0, 0.05, z]), box(long + 1.4, 0.5, 0.9, side > 0 ? c.sand : c.wetSand, [0.2, -0.12, z + side * 0.3], [side * 0.45, 0, 0.03]));
  }
  // Glony i kałuża po przypływie.
  parts.push(box(0.9, 0.04, 0.5, c.vine, [-2.4, high + 0.1, 0.8], [0, 0.4, 0]), box(0.05, 0.9, 0.3, c.vine, [2.4, high - 0.4, wide / 2 + 0.1], [0, Math.PI / 2, 0]));
  return merge(parts);
}
/** Blacha z boku kontenera. Środek jest na ziemi, a przód od strony +z. */
export const createCratePlate = (): BufferGeometry => merge([
  box(2.22, high - 0.36, 0.05, c.pond, [0, high / 2, 0]), ...[-0.88, -0.44, 0, 0.44, 0.88].map((x) => box(0.18, high - 0.54, 0.05, c.door, [x, high / 2, 0.045])), ...[-1, 1].map((side) => box(2.22, 0.11, 0.06, c.gold, [0, high / 2 + side * (high / 2 - 0.24), 0.04])), ...bolts(2.06, high - 0.48, high / 2, 0.09),
]);
/** Odchylone drzwi kontenera z drążkami. */
export const createCrateDoor = (): BufferGeometry => merge([
  box(1.84, high - 0.26, 0.07, c.pond, [0, high / 2, 0]), ...[-0.45, 0.45].flatMap((x) => [box(0.06, high - 0.36, 0.06, c.iron, [x, high / 2, 0.07]), box(0.3, 0.07, 0.07, c.iron, [x + 0.1, 1.15, 0.1])]), ...[-1, 1].map((side) => box(1.84, 0.11, 0.08, c.gold, [0, high / 2 + side * (high / 2 - 0.19), 0.02])), ...bolts(1.68, high - 0.38, high / 2, 0.08),
]);
/** Wnętrze z płaszczyzn zwróconych do środka. Z zewnątrz ich nie widać, więc gdy gracz wejdzie, kamera zagląda przez bliższą ścianę. `missing` to numery zdjętych blach. */
export function createCrateLining(missing: (index: number) => boolean): BufferGeometry {
  const sheet = (w: number, h: number, color: number, at: V, rotate: V) => part(new PlaneGeometry(w, h), color, { at, rotate });
  const parts = [sheet(wide, high, c.rust, [-long / 2 + 0.06, high / 2, 0], [0, Math.PI / 2, 0]), sheet(long, wide, c.wreckSteelDark, [0, high - 0.06, 0], [Math.PI / 2, 0, 0])];
  for (const [i, side] of [-1, 1].entries()) for (const [j, x] of crateBays.entries()) if (!missing(i * crateBays.length + j)) parts.push(...Array.from({ length: 5 }, (_, k) => sheet(BAY / 5, high - 0.1, k % 2 ? c.wreckSteel : c.wreckSteelDark, [x + (k - 2) * (BAY / 5), high / 2, side * (wide / 2 - 0.05)], [0, side > 0 ? Math.PI : 0, 0])));
  for (const side of [-1, 1]) for (const x of posts) parts.push(box(0.1, 0.35, 0.1, c.rust, [x, 0.15, (side * wide) / 2]));
  return merge(parts);
}
/** Przerywana linia z muszli i piany na piasku, dookoła prostokąta o połowach boków `long` i `wide`. */
export function createTideLine(long: number, wide: number, ground: (x: number, z: number) => number): BufferGeometry {
  const parts: BufferGeometry[] = [], dash = (x: number, z: number, along: boolean, i: number) => { const w = i % 3 ? 0.62 : 0.4; parts.push(box(along ? w : 0.13, 0.05, along ? 0.13 : w, i % 3 ? c.foam : c.vine, [x, ground(x, z) + 0.035, z])); };
  const across = Math.round((long * 2) / 0.9), deep = Math.round((wide * 2) / 0.9);
  for (const side of [-1, 1]) {
    for (let i = 0; i <= across; i++) dash(-long + (i * long * 2) / across, side * wide, true, i);
    for (let i = 1; i < deep; i++) dash(side * long, -wide + (i * wide * 2) / deep, false, i);
  }
  return merge(parts);
}
/** Naderwana blacha na burcie wraku. Zwisa na jednym rogu, więc da się ją oderwać rękami. Środek blachy jest w zerze. */
export const createTornPlate = (): BufferGeometry => merge([
  box(1.1, 0.75, 0.04, c.rust, [0.04, -0.03, 0.1], [0.16, 0.1, 0.17]), box(0.5, 0.34, 0.04, c.wreckSteel, [-0.36, -0.42, 0.22], [0.55, 0.2, 0.3]), box(1.12, 0.07, 0.05, c.gold, [0.09, 0.33, 0.06], [0.16, 0.1, 0.17]), part(new CylinderGeometry(0.07, 0.07, 0.12, 6), c.gold, { at: [0.5, 0.33, 0.04], rotate: [Math.PI / 2, 0, 0] }),
]);
/** Cała blacha przykręcona do burty. */
export const createBoltedPlate = (): BufferGeometry => merge([box(1.15, 0.9, 0.06, c.pond, [0, 0, 0.03]), ...[-0.3, 0, 0.3].map((x) => box(0.1, 0.8, 0.04, c.door, [x, 0, 0.075])), ...[-1, 1].map((side) => box(1.15, 0.08, 0.05, c.gold, [0, side * 0.4, 0.07])), ...bolts(0.98, 0.76, 0, 0.1)]);
/** Pęk kabli zwisający z wyrwanej burty, z gołymi końcówkami. Górny koniec jest na wysokości 1,5 m. */
export const createHangingWire = (): BufferGeometry => merge([c.flag, c.gold, c.door, c.sail].flatMap((color, k) => {
  const x = (k - 1.5) * 0.15, low = 0.12 + ((k * 7) % 4) * 0.16, bend = k % 2 ? 0.16 : -0.12;
  return [box(0.05, 0.75, 0.05, color, [x, 1.14, 0], [0, 0, bend]), box(0.05, 0.84 - low, 0.05, color, [x + bend * 0.9, 0.4 + low / 2, 0.05], [0.1, 0, -bend]), box(0.09, 0.08, 0.09, c.iron, [x + bend * 0.6, low, 0.08], [0.4, 0.5, 0])];
}).concat(box(0.75, 0.1, 0.14, c.wreckSteelDark, [0, 1.5, 0])));
