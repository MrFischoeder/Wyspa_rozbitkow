import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry } from "three";
import { createRng } from "../game/rng";
import type { Beached } from "../world/beached";
import { palette as c } from "../world/palette";
import { debrisOf, DOOR, ruinShape, slabTop, type Outpost, type RuinKind, type Slab, type Stuff } from "../world/ruins";
import { merge, part } from "./mesh";
import { createCannon } from "./sites";
import { isVillageProp, villageProp } from "./village";

/** Kolory: ściana, jej ciemniejsza odmiana i góra bryły. */
type Tones = readonly [wall: number, alt: number, top: number];
const drift: Tones = [c.ash, c.ashDark, c.ashSand], plate: Tones = [c.rust, c.wreckSteel, c.ash];
const beachedTones: Record<Stuff, Tones> = { stone: [c.wreckSteel, c.wreckSteelDark, c.rust], stoneDark: [c.iron, c.wreckSteelDark, c.iron], steps: [c.wreckSteelDark, c.rust, c.plankDark], rubble: [c.rust, c.wreckSteelDark, c.rust], metal: [c.wreckSteel, c.rust, c.wreckSteelDark], ash: [c.sand, c.wetSand, c.sand] };
const tones: Record<RuinKind | Outpost | Beached, Record<Stuff, Tones>> = {
  ship: beachedTones, freighter: beachedTones,
  station: { stone: [c.concrete, c.concreteDark, c.ashSand], stoneDark: [c.concreteDark, c.concrete, c.ashSand], steps: [c.concrete, c.concreteDark, c.concrete], rubble: [c.concreteDark, c.ash, c.ashSand], metal: plate, ash: drift },
  village: { stone: [c.sail, c.fort, c.moss], stoneDark: [c.fortDark, c.fort, c.fort], steps: [c.fortDark, c.fort, c.fortDark], rubble: [c.fort, c.fortDark, c.moss], metal: plate, ash: drift },
  temple: { stone: [c.temple, c.templeDark, c.moss], stoneDark: [c.templeDark, c.temple, c.moss], steps: [c.temple, c.templeDark, c.temple], rubble: [c.templeDark, c.moss, c.moss], metal: plate, ash: drift },
  fort: { stone: [c.fort, c.fortDark, c.fortDark], stoneDark: [c.fortDark, c.fort, c.fort], steps: [c.fort, c.fortDark, c.fort], rubble: [c.fortDark, c.fort, c.moss], metal: plate, ash: drift },
  bunker: { stone: [c.concrete, c.concreteDark, c.moss], stoneDark: [c.concreteDark, c.concrete, c.concreteDark], steps: [c.concrete, c.concreteDark, c.concrete], rubble: [c.concreteDark, c.concrete, c.moss], metal: plate, ash: drift },
};
/** Bok płyty, na jakie dzielą się ściany, w metrach. */
const PANEL = 5, COURSE = 3.4;

const box = (w: number, h: number, d: number, color: number, at: [number, number, number], turn = 0) => part(new BoxGeometry(w, h, d), color, { at, rotate: [0, turn, 0] });

/** Cała ruina jako jedna siatka. Bryły są te same, po których chodzi postać. */
export function createRuinModel(kind: RuinKind | Outpost | Beached): BufferGeometry {
  const { slabs, props, door } = ruinShape(kind), look = tones[kind], rng = createRng(kind.length * 31 + 7);
  const positions: number[] = [], colors: number[] = [], color = new Color(), other = new Color();
  type Vertex = [number, number, number];
  const quad = (corners: [Vertex, Vertex, Vertex, Vertex], base: number, alt: number, shade = 1) => {
    color.set(base).lerp(other.set(alt), rng() * 0.45).multiplyScalar(shade * (0.88 + rng() * 0.2));
    const [a, b, d, e] = corners;
    for (const v of [a, b, d, a, d, e]) { positions.push(...v); colors.push(color.r, color.g, color.b); }
  };
  /** Czy punkt chowa się w innej bryle, więc płyty i tak by nie było widać. */
  const buried = (self: Slab, x: number, y: number, z: number) => slabs.some((o) => o !== self && !o.bare && Math.abs(x - o.x) < o.w / 2 && Math.abs(z - o.z) < o.d / 2 && y > o.base && y < slabTop(o, x, z));
  for (const o of slabs) {
    if (o.bare) continue;
    const [wall, alt, roof] = look[o.stuff], x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, z0 = o.z - o.d / 2, z1 = o.z + o.d / 2, sloped = o.gx !== 0 || o.gz !== 0;
    // Boki, płyta po płycie. Dolny rząd jest ciemniejszy od wilgoci.
    for (const [ax, az, bx, bz] of [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]] as const) {
      const length = Math.hypot(bx - ax, bz - az), count = Math.max(1, Math.round(length / PANEL)), nx = (bz - az) / length, nz = -(bx - ax) / length;
      for (let i = 0; i < count; i++) {
        const at = (t: number): Point2 => [ax + (bx - ax) * t, az + (bz - az) * t], [px, pz] = at(i / count), [qx, qz] = at((i + 1) / count);
        const hp = slabTop(o, px, pz), hq = slabTop(o, qx, qz), rows = sloped ? 1 : Math.max(1, Math.round((hp - o.base) / COURSE));
        if (Math.max(hp, hq) - o.base < 0.05) continue;
        for (let row = 0; row < rows; row++) {
          const low = row / rows, high = (row + 1) / rows, y = (h: number, t: number) => o.base + (h - o.base) * t;
          // Zasłonięta jest tylko płyta, której wszystkie rogi, od strony zewnętrznej, tkwią w innej bryle.
          if ([0.03, 0.5, 0.97].every((t) => [0.03, 0.97].every((v) => { const h = hp + (hq - hp) * t; return buried(o, px + (qx - px) * t - nx * 0.05, y(h, low + (high - low) * v), pz + (qz - pz) * t - nz * 0.05); }))) continue;
          quad([[px, y(hp, low) - (row === 0 && !o.over ? 0.4 : 0), pz], [qx, y(hq, low) - (row === 0 && !o.over ? 0.4 : 0), qz], [qx, y(hq, high), qz], [px, y(hp, high), pz]], wall, alt, row === 0 && !o.over ? 0.86 : 1);
        }
      }
    }
    if (sloped && o.stuff === "steps") {
      // Prawdziwe stopnie zamiast gładkiej pochylni.
      const alongZ = o.gz !== 0, run = alongZ ? o.d : o.w, rise = Math.abs(alongZ ? o.gz : o.gx) * run, count = Math.round(rise / 0.42), up = Math.sign(alongZ ? o.gz : o.gx);
      const low = o.top - rise / 2;
      for (let i = 0; i < count; i++) {
        // Stopnie liczymy od dołu.
        const from = -up * run / 2 + (up * run * i) / count, to = from + (up * run) / count, y = low + (rise * (i + 1)) / count, under = y - rise / count;
        const p = (along: number, side: number, height: number): Vertex => (alongZ ? [o.x + side, height, o.z + along] : [o.x + along, height, o.z + side]), half = (alongZ ? o.w : o.d) / 2, s = (alongZ ? up : -up) * half;
        quad([p(from, s, under), p(from, -s, under), p(from, -s, y), p(from, s, y)], alt, wall, 0.85);
        quad([p(from, s, y), p(from, -s, y), p(to, -s, y), p(to, s, y)], roof, wall);
      }
      continue;
    }
    const cols = Math.max(1, Math.round(o.w / PANEL)), lines = Math.max(1, Math.round(o.d / PANEL));
    for (let i = 0; i < cols; i++) for (let j = 0; j < lines; j++) {
      const a = x0 + (o.w * i) / cols, b = x0 + (o.w * (i + 1)) / cols, m = z0 + (o.d * j) / lines, n = z0 + (o.d * (j + 1)) / lines;
      if ([[a, m], [b, m], [a, n], [b, n], [(a + b) / 2, (m + n) / 2]].every(([x, z]) => buried(o, x! + (x! < (a + b) / 2 ? 0.02 : -0.02), slabTop(o, x!, z!) - 0.01, z! + (z! < (m + n) / 2 ? 0.02 : -0.02)))) continue;
      quad([[a, slabTop(o, a, n), n], [b, slabTop(o, b, n), n], [b, slabTop(o, b, m), m], [a, slabTop(o, a, m), m]], roof, wall);
    }
  }
  const body = new BufferGeometry();
  body.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  body.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  body.computeVertexNormals();

  const parts: BufferGeometry[] = [body], [wall, alt] = look.stone;
  // Drzwi do podziemi: ciemny otwór w kamiennej ramie.
  if (Number.isFinite(door)) parts.push(box(2.6, 3.4, 0.16, c.darkness, [0, door + 1.7, DOOR + 0.02]), box(0.7, 3.9, 0.7, alt, [-1.65, door + 1.95, DOOR + 0.1]), box(0.7, 3.9, 0.7, alt, [1.65, door + 1.95, DOOR + 0.1]), box(4.6, 0.8, 0.9, alt, [0, door + 4.2, DOOR + 0.1]));
  for (const stone of debrisOf(kind)) parts.push(box(stone.size * 1.5, stone.size, stone.size * 1.2, rng() < 0.5 ? wall : alt, [stone.x, stone.size * 0.4, stone.z], stone.turn));
  for (const prop of props) {
    const at: [number, number, number] = [prop.x, prop.y, prop.z], rotate: [number, number, number] = [0, prop.turn, 0];
    if (isVillageProp(prop.kind)) parts.push(...villageProp(prop.kind).map((one) => one.rotateY(prop.turn).translate(...at)));
    else if (prop.kind === "cannon") parts.push(createCannon().scale(1.7, 1.7, 1.7).rotateY(prop.turn).translate(...at));
    else if (prop.kind === "gun") parts.push(part(new CylinderGeometry(0.42, 0.55, 8, 8), c.iron, { at: [prop.x, prop.y + 0.3, prop.z + 3.4], rotate: [Math.PI / 2 - 0.1, 0, 0] }), box(6, 1.5, 0.2, c.darkness, [prop.x, prop.y, prop.z + 1.02]));
    else if (prop.kind === "well") parts.push(part(new CylinderGeometry(0.9, 0.9, 0.06, 10), c.waterFar, { at: [prop.x, prop.y + 0.02, prop.z], rotate }));
    else if (prop.kind === "antenna") {
      // Kratownicowy maszt z wiatromierzem, lekko przechylony.
      for (const [x, z] of [[-0.35, -0.3], [0.35, -0.3], [0, 0.35]] as const) parts.push(part(new CylinderGeometry(0.05, 0.07, 9, 5), c.iron, { at: [prop.x + x, 4.5, prop.z + z], rotate: [0.03, 0, -0.05] }));
      for (let i = 1; i < 8; i++) parts.push(box(0.9, 0.05, 0.8, i % 2 ? c.rust : c.iron, [prop.x + (i - 4) * 0.055, i * 1.12, prop.z], i));
      parts.push(box(1.5, 0.05, 0.05, c.iron, [prop.x + 0.25, 9, prop.z], prop.turn), ...[-0.7, 0.7].map((x) => part(new ConeGeometry(0.14, 0.2, 6), c.flag, { at: [prop.x + 0.25 + x, 9.1, prop.z - x * 0.3] })));
    } else if (prop.kind === "tank") parts.push(part(new CylinderGeometry(1, 1, 2.6, 10), c.rust, { at: [prop.x, 0.75, prop.z], rotate: [Math.PI / 2, 0, prop.turn] }), part(new CylinderGeometry(1.02, 1.02, 0.3, 10), c.wreckSteelDark, { at: [prop.x, 0.75, prop.z], rotate: [Math.PI / 2, 0, prop.turn] }));
    else if (prop.kind === "sign") parts.push(box(0.1, 1.9, 0.1, c.iron, [prop.x - 0.7, 0.9, prop.z]), box(0.1, 1.9, 0.1, c.iron, [prop.x + 0.7, 0.9, prop.z]), box(1.9, 0.8, 0.06, c.sail, [prop.x, 1.6, prop.z + 0.06], 0), box(0.5, 0.5, 0.05, c.flag, [prop.x - 0.6, 1.6, prop.z + 0.1]), ...[1.75, 1.6, 1.45].map((y, i) => box(0.9 - i * 0.2, 0.06, 0.05, c.iron, [prop.x + 0.35 - i * 0.1, y, prop.z + 0.1])));
  }
  if (kind === "temple") {
    // Maska jaguara nad drzwiami, złote oczy i głowy węży u stóp schodów.
    parts.push(box(4.2, 1.6, 0.5, c.templeDark, [0, door + 5.6 - 1.2, DOOR + 0.5]));
    for (const side of [-1, 1]) parts.push(box(0.7, 0.45, 0.2, c.gold, [side * 1.1, door + 4.7, DOOR + 0.8]), box(0.3, 0.24, 0.1, c.gold, [side * 5.2 - 0.3, 1.35, 39.95]), box(0.3, 0.24, 0.1, c.gold, [side * 5.2 + 0.3, 1.35, 39.95]));
    // Obramowanie dachu.
    for (const x of [-5.2, -2.6, 0, 2.6, 5.2]) parts.push(box(1.1, 0.9, 0.7, c.temple, [x, door + 5.4, DOOR - 0.5]));
  }
  if (kind === "fort") {
    // Blanki na basztach i donżonie.
    const crown = (x: number, z: number, w: number, d: number, y: number) => {
      const across = Math.round(w / 2.4), along = Math.round(d / 2.4);
      for (let i = 0; i < across; i++) for (const side of [-1, 1]) if (rng() > 0.14) parts.push(box(1.3, 1.1, 0.7, wall, [x - w / 2 + ((i + 0.5) * w) / across, y + 0.5, z + side * (d / 2 - 0.35)]));
      for (let i = 1; i < along - 1; i++) for (const side of [-1, 1]) if (rng() > 0.14) parts.push(box(0.7, 1.1, 1.3, wall, [x + side * (w / 2 - 0.35), y + 0.5, z - d / 2 + ((i + 0.5) * d) / along]));
    };
    crown(0, -4.8, 16, 18.4, 20);
    for (const [x, z, y] of [[-35, -13, 13], [35, -13, 13], [-35, 55, 10.5]] as const) crown(x, z, 12, 12, y);
    // Wąskie okna w donżonie i maszt ze strzępem flagi.
    for (const y of [8.5, 14]) for (const x of [-4.5, 0, 4.5]) parts.push(box(0.8, 2, 0.1, c.darkness, [x, y, DOOR + 0.03]));
    parts.push(part(new CylinderGeometry(0.1, 0.14, 7, 5), c.trunkDark, { at: [0, 23.5, -5] }), box(2.4, 1.2, 0.06, c.shirt, [1.25, 26, -5]));
  }
  if (kind === "bunker") {
    // Szczeliny obserwacyjne i ciemne otwory osobnego schronu.
    for (const [x, z, w, d] of [[-10.5, -2.95, 4, 0.1], [-7.95, -5.5, 0.1, 4], [-10.5, -8.05, 4, 0.1], [-13.05, -5.5, 0.1, 4]] as const) parts.push(box(w, 0.8, d, c.darkness, [x, 7.6, z]));
    parts.push(box(6, 0.9, 0.1, c.darkness, [33, 3.1, 22.04]), box(0.1, 0.9, 5, c.darkness, [38.04, 3.1, 17]));
    parts.push(part(new CylinderGeometry(0.06, 0.08, 5, 5), c.iron, { at: [-12, 11.8, -7] }), part(new ConeGeometry(0.5, 0.2, 6), c.rust, { at: [-12, 14.3, -7] }));
  }
  return merge(parts);
}
type Point2 = [number, number];
