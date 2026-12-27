import { BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry } from "three";
import { builtPlan, cellUnderDeck, column, COLS, DECK, deckAt, deckCenter, helmCell, openSides, raftPieces, rowOf, ROWS, type RaftPiece } from "../game/raftPlan";
import type { Position, Raft } from "../game/state";
import { palette as c } from "../world/palette";
import { merge, part } from "./mesh";
import { createGirder, createStoreChest } from "./stores";
import { createPaddle } from "./tools";
import { roofShape, roofTriangles } from "./roof";

type Spot = [number, number, number];
const box = (w: number, h: number, d: number, color: number, at: Spot, rotate: Spot = [0, 0, 0]) => part(new BoxGeometry(w, h, d), color, { at, rotate });
const pole = (radius: number, length: number, color: number, at: Spot, rotate: Spot = [0, 0, 0]) => part(new CylinderGeometry(radius * 0.85, radius, length, 6), color, { at, rotate });
const surface = (points: number[], color: number) => part(new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(points), 3)), color);

const HALF = DECK / 2, LOGS = 4, THICK = DECK / LOGS;
/** Wierzch bali i desek na wzmocnionym polu. */
const LOG_TOP = 0.4, BOARDS = 0.5, WALL = 1.75;

/** Prostokątny żagiel wydęty do przodu, widoczny z obu stron. */
function squareSail(x: number, z: number, bottom: number, top: number, woven = false): BufferGeometry[] {
  const low = 1.25, high = 1, steps = 4, points: number[] = [], stripe: number[] = [];
  const at = (t: number, side: number): Spot => [x + side * (low + (high - low) * t), bottom + (top - bottom) * t, z + Math.sin(t * Math.PI) * 0.42];
  for (let i = 0; i < steps; i++) {
    const [a, b, d, e] = [at(i / steps, -1), at(i / steps, 1), at((i + 1) / steps, 1), at((i + 1) / steps, -1)];
    (i === 2 ? stripe : points).push(...a, ...b, ...d, ...a, ...d, ...e, ...a, ...d, ...b, ...a, ...e, ...d);
  }
  return [surface(points, woven ? c.thatch : c.sail), surface(stripe, woven ? c.moss : c.flag)];
}

/** Obrys kadłuba dłubanki: odległość od środka wzdłuż, połowa szerokości i wysokość burty. Końce są zwężone i zadarte. */
const HULL_LINE = [[-2.75, 0, 0.62], [-2.3, 0.24, 0.5], [-1.5, 0.37, 0.42], [0, 0.42, 0.4], [1.5, 0.36, 0.43], [2.35, 0.21, 0.55], [2.9, 0, 0.72]] as const;
/** Gdzie siedzi wioślarz: wysokość ławki i odległość od środka. Druga ławka jest dla pasażera. */
const BENCH = 0.3, SEATS = [-1.05, 0.95], FLOAT = 1.75;
function createCanoe(built: readonly string[], stakes: boolean): BufferGeometry[] {
  const parts: BufferGeometry[] = [], has = (kind: string) => built.some((id) => id.startsWith(`${kind}:`));
  if (has("dugout")) {
    const outer: number[] = [], inner: number[] = [], rim: number[] = [], quad = (to: number[], a: Spot, b: Spot, d: Spot, e: Spot) => to.push(...a, ...d, ...b, ...a, ...e, ...d);
    // Przekrój od lewej burty przez dno do prawej: na zewnątrz okrągły jak pień, w środku wydłubany.
    const outside = ([z, half, top]: (typeof HULL_LINE)[number]): Spot[] => [[half, top, z], [half * 0.95, 0.02, z], [half * 0.5, -0.26 + (top - 0.4) * 0.7, z], [-half * 0.5, -0.26 + (top - 0.4) * 0.7, z], [-half * 0.95, 0.02, z], [-half, top, z]];
    const inside = ([z, half, top]: (typeof HULL_LINE)[number]): Spot[] => [[half * 0.8, top, z], [half * 0.66, 0.1 + (top - 0.4), z], [-half * 0.66, 0.1 + (top - 0.4), z], [-half * 0.8, top, z]];
    for (let i = 0; i + 1 < HULL_LINE.length; i++) {
      const a = outside(HULL_LINE[i]!), b = outside(HULL_LINE[i + 1]!), p = inside(HULL_LINE[i]!), q = inside(HULL_LINE[i + 1]!);
      for (let k = 0; k + 1 < a.length; k++) quad(outer, a[k]!, a[k + 1]!, b[k + 1]!, b[k]!);
      for (let k = 0; k + 1 < p.length; k++) quad(inner, p[k + 1]!, p[k]!, q[k]!, q[k + 1]!);
      quad(rim, p[0]!, a[0]!, b[0]!, q[0]!);
      quad(rim, a.at(-1)!, p.at(-1)!, q.at(-1)!, b.at(-1)!);
    }
    parts.push(surface(outer, c.trunkDark), surface(inner, c.trunk), surface(rim, c.plankLight));
    for (const z of SEATS) parts.push(box(0.74, 0.05, 0.26, c.plank, [0, BENCH, z]));
  }
  if (has("float")) {
    parts.push(pole(0.17, 3.4, c.trunk, [FLOAT, 0.02, 0.1], [Math.PI / 2, 0, 0]), part(new ConeGeometry(0.145, 0.5, 6), c.trunkDark, { at: [FLOAT, 0.02, 2.04], rotate: [Math.PI / 2, 0, 0] }));
    for (const z of [-0.45, 1.5]) {
      for (const dz of [-0.05, 0.05]) parts.push(pole(0.035, FLOAT + 0.62, c.bambooDry, [FLOAT / 2 - 0.2, 0.44, z + dz], [0, 0, Math.PI / 2]));
      parts.push(box(0.09, 0.36, 0.2, c.vine, [FLOAT, 0.26, z]), box(0.12, 0.13, 0.2, c.vine, [0.38, 0.42, z]), box(0.12, 0.13, 0.2, c.vine, [-0.38, 0.42, z]));
    }
  }
  // Na brzegu wiosło leży na ławkach, a na wodzie trzyma je wioślarz.
  if (has("paddle") && stakes) parts.push(createPaddle().translate(0, 0.64, 0).rotateY(0.12).translate(0, BENCH + 0.06, -0.4));
  if (!has("dugout") && stakes) for (const [z, half] of HULL_LINE.filter((_, i) => i % 2 === 0)) for (const side of [-1, 1]) parts.push(box(0.08, 0.7, 0.08, c.trunk, [side * (half + 0.12), 0.1, z]));
  return parts;
}

/** Tratwa z gotowych części. Z `stakes` widać też paliki tam, gdzie brakuje pokładu. */
export function createRaft({ plan, built, tow = 0 }: Pick<Raft, "plan" | "built" | "tow">, stakes = false): BufferGeometry {
  if (plan.canoe) { const parts = createCanoe(built, stakes); return parts.length ? merge(parts) : new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(0), 3)); }
  const parts: BufferGeometry[] = [], done = builtPlan({ plan, built }), { deck, strong, tops, bamboo = [], shell = [] } = done;
  // Pola liczymy od środka całego planu, żeby tratwa nie przesuwała się w trakcie budowy.
  const at = (cell: number) => deckCenter(plan, cell), floor = (cell: number) => (strong.includes(cell) || shell.includes(cell) ? BOARDS : LOG_TOP);

  // Na brzegu segmenty leżą przy burtach, a na wodzie płyną za rufą na pniach.
  const cells = plan.deck.map(at), edge = Math.max(...cells.map(({ x }) => Math.abs(x))) + HALF, stern = Math.min(...cells.map(({ z }) => z)) - HALF;
  for (let i = 0; i < tow; i++) {
    const side = i ? -1 : 1, x = stakes ? side * (edge + 0.55) : tow > 1 ? side * 0.75 : 0, z = stakes ? 0 : stern - 3.4, y = stakes ? LOG_TOP - 0.55 : 0.1;
    parts.push(createGirder().rotateY(Math.PI / 2).translate(x, y, z));
    if (stakes) continue;
    for (const dx of [-0.42, 0.42]) parts.push(part(new CylinderGeometry(0.2, 0.2, 3.2, 6), c.trunk, { at: [x + dx, 0.05, z], rotate: [Math.PI / 2, 0, 0] }));
    parts.push(part(new CylinderGeometry(0.03, 0.03, 1.95, 4), c.vine, { at: [x, 0.35, stern - 0.95], rotate: [Math.PI / 2, 0, 0] }));
  }
  for (let col = 0; col < COLS; col++) {
    // Bale ciągną się przez wszystkie kolejne pola w kolumnie.
    for (let row = 0; row < ROWS; row++) {
      if (shell.includes(deckAt(col, row))) continue;
      const light = bamboo.includes(deckAt(col, row)), same = (r: number) => deck.includes(deckAt(col, r)) && !shell.includes(deckAt(col, r)) && bamboo.includes(deckAt(col, r)) === light;
      if (!same(row) || (row > 0 && same(row - 1))) continue;
      let rows = 1;
      while (row + rows < ROWS && same(row + rows)) rows++;
      const { x, z } = at(deckAt(col, row)), length = rows * DECK, middle = z + HALF - length / 2;
      // Bambus to dwie warstwy cieńszych pędów.
      if (light) {
        const stems = 7, thick = DECK / stems;
        for (let i = 0; i < stems; i++) parts.push(part(new CylinderGeometry(thick * 0.47, thick * 0.5, length + (i % 3) * 0.12, 5), i % 3 ? (i % 2 ? c.bamboo : c.bambooDry) : c.bambooDark, { at: [x + (i - 3) * thick, LOG_TOP - thick * 0.5, middle], rotate: [Math.PI / 2, 0, 0] }));
        parts.push(box(DECK - 0.1, 0.16, length - 0.1, c.bambooDark, [x, LOG_TOP - thick - 0.06, middle]));
        continue;
      }
      for (let i = 0; i < LOGS; i++) {
        const uneven = ((col * LOGS + i * 7) % 3) * 0.12, log = new CylinderGeometry(THICK * 0.5, THICK * 0.52, length + 0.22 - uneven, 6);
        parts.push(part(log, (col + i) % 2 ? c.trunk : c.plank, { at: [x + (i - 1.5) * THICK, LOG_TOP - THICK * 0.5, middle], rotate: [Math.PI / 2, 0, 0] }));
      }
    }
  }
  // Kadłub łodzi: gładki pokład, malowane burty i dziób tam, gdzie przed polem jest już woda.
  for (const cell of shell) {
    const { x, z } = at(cell), beyond = (dc: number, dr: number) => !shell.includes(deckAt(column(cell) + dc, rowOf(cell) + dr)), low = -0.42, rail = BOARDS + 0.42;
    for (let i = 0; i < 5; i++) parts.push(box(DECK / 5 - 0.02, 0.07, DECK, i % 2 ? c.plankLight : c.plank, [x + (i - 2) * (DECK / 5), BOARDS - 0.035, z]));
    parts.push(box(DECK, 0.5, DECK, c.wreckWoodDark, [x, BOARDS - 0.33, z]), box(DECK * 0.8, 0.3, DECK, c.tar, [x, low + 0.12, z]));
    // Prawa strona planu to malejące x.
    for (const side of [-1, 1]) if (beyond(-side, 0)) parts.push(box(0.1, rail - low - 0.15, DECK + 0.02, c.sail, [x + side * (HALF + 0.02), (rail + low + 0.15) / 2, z]), box(0.12, 0.12, DECK + 0.03, c.door, [x + side * (HALF + 0.03), rail - 0.24, z]), box(0.2, 0.06, DECK + 0.04, c.mahogany, [x + side * HALF, rail + 0.02, z]));
    if (beyond(0, 1)) parts.push(box(DECK + 0.1, BOARDS - low, 0.1, c.sail, [x, (BOARDS + low) / 2, z - HALF - 0.02]), box(DECK + 0.12, 0.12, 0.12, c.door, [x, BOARDS - 0.1, z - HALF - 0.03]));
    if (beyond(0, -1)) {
      // Dziób zwęża się od burt do środka łodzi. Skrajne pola ścinają się ukośnie, a środkowe wystają najdalej.
      const left = beyond(-1, 0), right = beyond(1, 0), tip = left && right ? 1.5 : left || right ? 1.1 : 1.1, front = z + HALF;
      // Wysunięcie na obu krawędziach pola: od strony burty zero.
      const a = left ? 0 : tip, b = right ? 0 : tip, xa = x + HALF, xb = x - HALF, top = BOARDS, point = left && right;
      const corners: readonly [number, number][] = point ? [[xa, front], [x, front + tip], [xb, front]] : [[xa, front], [xa, front + a], [xb, front + b], [xb, front]];
      for (let i = 1; i + 1 < corners.length; i++) { const [p, q, r] = [corners[0]!, corners[i]!, corners[i + 1]!]; parts.push(surface([p[0], top, p[1], r[0], top, r[1], q[0], top, q[1], p[0], top, p[1], q[0], top, q[1], r[0], top, r[1]], c.plankLight)); }
      for (let i = 0; i + 1 < corners.length; i++) {
        const [p, q] = [corners[i]!, corners[i + 1]!], wide = Math.hypot(q[0] - p[0], q[1] - p[1]);
        // Tylko ściany od strony wody, bez styku z sąsiednim polem.
        if (wide < 0.01 || (Math.abs(p[0] - q[0]) < 0.01)) continue;
        const turn = Math.atan2(-(q[1] - p[1]), q[0] - p[0]), cx = (p[0] + q[0]) / 2, cz = (p[1] + q[1]) / 2;
        parts.push(box(wide + 0.08, rail - low - 0.15, 0.1, c.sail, [cx, (rail + low + 0.15) / 2, cz], [0, turn, 0]), box(wide + 0.09, 0.12, 0.13, c.door, [cx, rail - 0.24, cz], [0, turn, 0]), box(wide + 0.14, 0.06, 0.2, c.mahogany, [cx, rail + 0.02, cz], [0, turn, 0]));
      }
    }
  }
  for (const cell of deck) {
    if (shell.includes(cell)) continue;
    const { x, z } = at(cell);
    parts.push(pole(0.09, DECK, c.trunkDark, [x, 0.02, z], [0, 0, Math.PI / 2]));
    if (!strong.includes(cell)) for (const side of [-0.45, 0.45]) parts.push(box(DECK, 0.05, 0.1, c.vine, [x, LOG_TOP, z + side]));
  }
  for (const cell of strong) {
    const { x, z } = at(cell);
    for (let i = 0; i < 4; i++) parts.push(box(DECK - 0.02, 0.09, DECK / 4 - 0.035, i % 2 ? c.mahogany : c.wreckWoodDark, [x, BOARDS - 0.045, z + (i - 1.5) * (DECK / 4)]));
    // Smołowana burta na skraju.
    for (const side of openSides(deck, cell)) parts.push(box(0.12, 0.3, DECK + 0.04, c.tar, [x - side * (HALF + 0.02), BOARDS - 0.1, z]));
    for (const [step, way] of [[-1, 1], [1, -1]] as const) if (!deck.includes(deckAt(column(cell), rowOf(cell) + step))) parts.push(box(DECK + 0.04, 0.3, 0.12, c.tar, [x, BOARDS - 0.1, z + way * (HALF + 0.05)]));
  }

  for (const [key, kind] of Object.entries(tops)) {
    const cell = Number(key), { x, z } = at(cell), y = floor(cell);
    if (kind === "oar") {
      // Prawa strona planu to malejące x.
      const side = -openSides(deck, cell)[0]!, edge = x + side * HALF;
      parts.push(pole(0.05, 0.5, c.trunkDark, [edge - side * 0.12, y + 0.22, z]), pole(0.04, 2.9, c.plankLight, [edge + side * 0.35, y + 0.28, z - 0.15], [0.12, 0, side * 1.25]));
      parts.push(box(0.55, 0.05, 0.3, c.plank, [edge + side * 1.75, y - 0.16, z - 0.18], [0, 0, -side * 0.32]));
    }
    if (kind === "sail" || kind === "palmSail") {
      const woven = kind === "palmSail", top = y + 5.1;
      parts.push(pole(0.1, 5.1, c.trunkDark, [x, y + 2.55, z]), pole(0.055, 2.3, c.trunk, [x, top - 0.45, z + 0.1], [0, 0, Math.PI / 2]), pole(0.055, 2.8, c.trunk, [x, y + 2.15, z + 0.1], [0, 0, Math.PI / 2]));
      parts.push(...squareSail(x, z + 0.12, y + 2.18, top - 0.48, woven), box(0.03, 0.26, 0.6, c.flag, [x, top - 0.05, z - 0.3]));
      for (const side of [-1, 1]) parts.push(box(0.025, 3.7, 0.025, c.vine, [x + side * 0.38, y + 1.8, z - 0.32], [-0.17, 0, side * 0.2]));
    }
    if (kind === "rudder") {
      parts.push(pole(0.07, 1.5, c.trunkDark, [x, y + 0.2, z - HALF - 0.1]), box(0.08, 0.75, 0.62, c.plankDark, [x, 0.02, z - HALF - 0.42]), pole(0.045, 1.15, c.plankLight, [x, y + 0.9, z - HALF + 0.42], [1.45, 0, 0]));
    }
    if (kind === "engine") {
      parts.push(box(0.95, 0.16, 0.95, c.plankDark, [x, y + 0.08, z]), box(0.55, 0.5, 0.85, c.iron, [x, y + 0.42, z]), box(0.36, 0.16, 0.72, c.rust, [x, y + 0.74, z]), pole(0.07, 1.05, c.concreteDark, [x + 0.34, y + 0.85, z + 0.15]), box(0.2, 0.24, 0.16, c.gold, [x - 0.33, y + 0.4, z + 0.1]));
      parts.push(pole(0.05, 1.2, c.iron, [x, y - 0.05, z - HALF - 0.1], [Math.PI / 2 - 0.45, 0, 0]));
      for (const turn of [0, Math.PI / 2]) parts.push(box(0.62, 0.14, 0.05, c.gold, [x, y - 0.36, z - HALF - 0.68], [0, 0, turn]));
    }
    if (kind === "chest") parts.push(createStoreChest().rotateY(Math.PI).scale(1.15, 1.15, 1.15).translate(x, y, z));
    if (kind === "cabin") {
      const is = (c: number, r: number) => tops[deckAt(c, r)] === "cabin" && deckAt(c, r) >= 0, col = column(cell), row = rowOf(cell);
      // Ściany tylko na zewnątrz. Od rufy jest wejście, a z boków okna.
      for (const [dc, dr] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
        if (is(col + dc, row + dr)) continue;
        const wx = x - dc * (HALF - 0.08), wz = z - dr * (HALF - 0.08), slab = (from: number, to: number, bottom: number, top: number, color: number) => {
          const long = to - from, mid = (from + to) / 2;
          parts.push(dr ? box(long, top - bottom, 0.09, color, [wx + mid, y + (bottom + top) / 2, wz]) : box(0.09, top - bottom, long, color, [wx, y + (bottom + top) / 2, wz + mid]));
        };
        const e = HALF - 0.08;
        if (dr === 1) { slab(-e, -0.38, 0, WALL, c.plank); slab(0.38, e, 0, WALL, c.plank); slab(-0.38, 0.38, 1.5, WALL, c.plankDark); }
        else if (dc) { slab(-e, e, 0, 0.85, c.plank); slab(-e, e, 1.35, WALL, c.plankLight); slab(-e, -0.3, 0.85, 1.35, c.plank); slab(0.3, e, 0.85, 1.35, c.plank); }
        else { slab(-e, e, 0, 0.85, c.plank); slab(-e, e, 0.87, WALL, c.plankLight); }
      }
      for (const dx of [-1, 1]) for (const dz of [-1, 1]) parts.push(box(0.13, WALL + 0.05, 0.13, c.trunkDark, [x + dx * (HALF - 0.08), y + WALL / 2, z + dz * (HALF - 0.08)]));
      // Siatka dachu ma zero w środku planu, a tratwa w środku pokładu. Oś x i z planu są odwrócone względem modelu.
      const roof = roofShape(is, COLS, ROWS, DECK, 0.22), shift = { x: x + (col - (COLS - 1) / 2) * DECK, z: z + (row - (ROWS - 1) / 2) * DECK };
      parts.push(surface(roofTriangles(roof, col, row).flatMap(([rx, high, rz]) => [shift.x - rx, y + WALL + 0.18 + high, shift.z - rz]), (col + row) % 2 ? c.thatch : c.thatchDark));
    }
  }

  if (stakes) for (const cell of plan.deck) if (!deck.includes(cell)) {
    const { x, z } = at(cell);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) parts.push(box(0.09, 0.9, 0.09, c.trunk, [x + dx * (HALF - 0.05), 0.1, z + dz * (HALF - 0.05)]));
    for (const side of [-1, 1]) parts.push(box(DECK, 0.045, 0.045, c.sail, [x, 0.42, z + side * (HALF - 0.05)]), box(0.045, 0.045, DECK, c.sail, [x + side * (HALF - 0.05), 0.42, z]));
  }
  return parts.length ? merge(parts) : new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(0), 3));
}
/** Cała tratwa według planu, do podglądu miejsca. */
export const wholeRaft = (plan: Raft["plan"]): BufferGeometry => createRaft({ plan, built: raftPieces(plan).map(({ id }: RaftPiece) => id) });

/** Gdzie na tratwie stoi sternik: wysokość pokładu oraz odległość od środka w stronę dziobu i w bok. */
export function helmOf(raft: Pick<Raft, "plan" | "built">): { deck: number; along: number; aside: number } {
  // Wioślarz siedzi na tylnej ławce, dlatego stopy ma na dnie łodzi.
  if (raft.plan.canoe) return { deck: 0.04, along: SEATS[0]!, aside: 0 };
  const done = builtPlan(raft), cell = helmCell(done), { x, z } = deckCenter(raft.plan, cell);
  return { deck: done.strong.includes(cell) ? BOARDS : LOG_TOP, along: z + (done.tops[cell] === "rudder" ? 0.25 : 0), aside: x };
}

/** Wysokość gotowego pokładu pod postacią. */
export function deckHeight(raft: Pick<Raft, "plan" | "built">, p: Position): number {
  // W dłubance stoi się i siedzi na samym dnie.
  if (raft.plan.canoe) return 0.04;
  const cell = cellUnderDeck(raft.plan, p);
  return raft.built.includes(`strong:${cell}`) || raft.plan.shell?.includes(cell) ? BOARDS : LOG_TOP;
}

export const createSailRoll = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.22, 0.22, 1.2, 9), c.sail, { at: [0, 0.26, 0], rotate: [0, 0, Math.PI / 2] }), part(new CylinderGeometry(0.22, 0.22, 1, 9), c.sail, { at: [0.05, 0.24, 0.42], rotate: [0, 0, Math.PI / 2] }), part(new CylinderGeometry(0.2, 0.2, 0.9, 9), c.sail, { at: [0, 0.6, 0.2], rotate: [0, 0.1, Math.PI / 2] }),
  part(new CylinderGeometry(0.235, 0.235, 0.09, 9), c.flag, { at: [-0.35, 0.26, 0], rotate: [0, 0, Math.PI / 2] }), part(new CylinderGeometry(0.235, 0.235, 0.09, 9), c.flag, { at: [0.35, 0.26, 0], rotate: [0, 0, Math.PI / 2] }),
]);
