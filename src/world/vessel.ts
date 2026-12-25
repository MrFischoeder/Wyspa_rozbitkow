import { createRng } from "../game/rng";

// Statki do zwiedzania: jeden stały plan na rodzaj, a w każdym egzemplarzu inne otwarte drzwi, włazy i dziury w burcie.
// Czysta geometria, bez Three.js. Układ statku: x w poprzek, z wzdłuż, dno na wysokości 0.

export type VesselKind = "trawler" | "transport" | "warship";

/** Bok kratki planu i wysokość jednego poziomu w metrach. */
export const CELL = 3, STOREY = 3;
/** Grubość ścian i podłóg, szerokość drzwi, włazu i dziury w burcie, wysokość drzwi. */
const WALL = 0.24, FLOOR = 0.3, DOOR = 1.7, HATCH = 1.7, BREACH = 2.4, DOOR_HIGH = 2;

interface Design {
  /**
   * Poziomy od dołu, a w nich rzędy od rufy do dziobu. Litera to pokój, wielka litera to pokój, w którym zostało powietrze.
   * Kropka to odkryty pokład, a x pokład zajęty przez działo albo komin.
   */
  decks: readonly (readonly string[])[];
  look: "hull" | "steel";
  /** W ilu zalanych pokojach pod sufitem została warstwa powietrza. */
  breaths: number;
  /** Ile dziur w burcie i włazów w pokładzie prowadzi do środka. */
  ways: number;
}

/** Pokój z powietrzem ma tylko właz w podłodze, więc woda nie mogła go zalać. */
export const vessels: Record<VesselKind, Design> = {
  trawler: { look: "hull", breaths: 1, ways: 2, decks: [["aa", "aa", "bb", "bb", "cc"], ["DD", "DD", "..", ".x", "xx"]] },
  transport: {
    look: "steel", breaths: 1, ways: 2,
    decks: [["aaa", "aaa", "bbb", "bbb", "bbb", "ccc", "ccc", "ddd"], ["eef", "eef", "ghh", "ghh", "ghh", "iii", "iii", "jjj"], ["KKK", "KKK", "x.x", "...", "...", "...", "...", "xxx"]],
  },
  warship: {
    look: "steel", breaths: 2, ways: 2,
    decks: [
      ["aaa", "aaa", "bbb", "bbb", "ccc", "ccc", "ddd", "ddd", "eee", "eee", "fff", "fff"],
      ["ggh", "ggh", "iij", "iij", "klm", "klm", "nlo", "nlo", "ppp", "ppp", "qqq", "qqq"],
      ["xxx", "xxx", "...", "RRs", "RRs", "xxx", "xxx", "tUU", "tUU", "...", "xxx", "xxx"],
    ],
  },
};
export const isVessel = (kind: string): kind is VesselKind => Object.hasOwn(vessels, kind);

interface Spot { x: number; y: number; z: number }
export interface Slab { min: Spot; max: Spot; look: "hull" | "deck" | "steel" | "steelDeck" | "mast" | "door" | "bunk" }
/** Rzecz w pokoju. `turn` mają tylko te, które wiszą na ścianie: to kierunek od ściany. */
export interface Berth extends Spot { out?: { x: number; z: number } }
/** Powietrze w zatopionym statku. W suchym pokoju chodzi się po podłodze `floor`, a wchodzi włazem `hatch`; pod sufitem można tylko złapać oddech. */
export interface Pocket { min: Spot; max: Spot; water: number; dry: { floor: number; hatch: { x: number; z: number } } | null }

export interface Vessel {
  boxes: Slab[];
  /** Najpierw pokój z powietrzem, potem najdalszy od wejścia, potem reszta. */
  slots: Berth[];
  /** Miejsca na kable i blachy na ścianach w środku. */
  walls: Berth[];
  pockets: Pocket[];
  length: number;
  width: number;
}

/** Miejsce połączenia: ściana między kratkami (oś x albo z) albo właz w podłodze poziomu. */
interface Link { a: string; b: string; kind: "x" | "z" | "hatch"; deck: number; i: number; j: number }
const SEA = "~", isRoom = (c: string) => c !== "." && c !== "x" && c !== SEA, isDry = (c: string) => isRoom(c) && c !== c.toLowerCase();
const nameOf = (kind: Link["kind"], deck: number, i: number, j: number) => `${kind}${deck},${i},${j}`;

export function createVessel(kind: VesselKind, depth: number, seed: number): Vessel {
  const { decks, look, breaths, ways } = vessels[kind], rng = createRng(seed), cols = decks[0]![0]!.length, rows = decks[0]!.length, wide = cols * CELL, long = rows * CELL;
  const roomAt = (deck: number, i: number, j: number) => decks[deck]?.[j]?.[i] ?? SEA;
  const left = (i: number) => -wide / 2 + i * CELL, back = (j: number) => -long / 2 + j * CELL, floorOf = (deck: number) => deck * STOREY + FLOOR;
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rng() * list.length)]!;
  const shuffled = <T,>(list: readonly T[]) => { const all = [...list]; for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [all[i], all[j]] = [all[j]!, all[i]!]; } return all; };

  // Wszystkie miejsca, w których dwa pokoje stykają się ze sobą albo z morzem.
  const touching = new Map<string, Link[]>();
  const touch = (link: Link) => { const key = [link.a, link.b].sort().join(""); touching.set(key, [...(touching.get(key) ?? []), link]); };
  decks.forEach((_, deck) => {
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const here = roomAt(deck, i, j);
      if (j < rows) { const next = roomAt(deck, i - 1, j); if (next !== here && (isRoom(next) || isRoom(here))) touch({ a: next, b: here, kind: "x", deck, i, j }); }
      if (i < cols) { const next = roomAt(deck, i, j - 1); if (next !== here && (isRoom(next) || isRoom(here))) touch({ a: next, b: here, kind: "z", deck, i, j }); }
      if (i < cols && j < rows && deck > 0) { const below = roomAt(deck - 1, i, j); if (isRoom(below) && here !== "x") touch({ a: below, b: here, kind: "hatch", deck, i, j }); }
    }
  });
  const open = new Map<string, Link>(), shut = new Set<string>(), hatched = new Set<string>();
  const unlock = (link: Link) => { open.set(nameOf(link.kind, link.deck, link.i, link.j), link); if (link.kind === "hatch") hatched.add(`${link.i},${link.j}`); };
  /** Dwa włazy nigdy nie leżą nad sobą, żeby w każdym pokoju zostało miejsce na podłodze. */
  const choose = (links: readonly Link[]) => { const free = links.filter(({ kind: how, i, j }) => how !== "hatch" || !hatched.has(`${i},${j}`)); return free.length ? pick(free) : null; };
  const between = [...touching.values()].filter(([one]) => isRoom(one!.a) && isRoom(one!.b));
  const group = new Map<string, string>(), root = (c: string): string => { const up = group.get(c); return up === undefined ? c : root(up); };
  // Pokoje z powietrzem mają jedno wejście, od dołu.
  for (const room of [...new Set(decks.flatMap((deck) => deck.flatMap((row) => [...row])))].filter(isDry)) {
    const link = choose(between.flat().filter((one) => one.kind === "hatch" && one.b === room));
    if (link) unlock(link);
  }
  // Najpierw tyle przejść, żeby dało się dojść wszędzie, a z reszty otwarte jest co ósme. Pozostałe drzwi zacięły się na dobre.
  for (const links of shuffled(between.filter(([one]) => !isDry(one!.a) && !isDry(one!.b)))) {
    const link = choose(links);
    if (!link) continue;
    const [a, b] = [root(link.a), root(link.b)];
    if (a !== b) { group.set(a, b); unlock(link); } else if (rng() < 0.12) unlock(link);
    else if (link.kind !== "hatch") shut.add(nameOf(link.kind, link.deck, link.i, link.j));
  }
  // Wejścia z morza: dziury w burcie i włazy w odkrytym pokładzie, każde do innego pokoju.
  const outside = shuffled([...touching.values()].filter(([one]) => { const inside = isRoom(one!.a) ? one!.a : one!.b; return !(isRoom(one!.a) && isRoom(one!.b)) && !isDry(inside); })), entered = new Set<string>();
  for (const links of outside) {
    const usable = links.filter((one) => one.kind === "hatch" || one.kind === "x" || one.a !== SEA && one.b !== SEA), link = choose(usable);
    if (!link || entered.size >= ways) continue;
    const inside = isRoom(link.a) ? link.a : link.b;
    if (entered.has(inside)) continue;
    entered.add(inside);
    unlock(link);
  }

  const boxes: Slab[] = [];
  const box = (what: Slab["look"], [x0, x1]: [number, number], [y0, y1]: [number, number], [z0, z1]: [number, number]) => boxes.push({ look: what, min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } });
  // Podłogi i dachy. Rzędy o tym samym kształcie łączą się w jedną płytę.
  for (let level = 0; level <= decks.length; level++) {
    const solid = (i: number, j: number) => i >= 0 && i < cols && (isRoom(roomAt(level, i, j)) || isRoom(roomAt(level - 1, i, j))), what = level === 0 ? look : look === "hull" ? "deck" : "steelDeck", high: [number, number] = [level === 0 ? -0.6 : level * STOREY, level * STOREY + FLOOR];
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if (!solid(i, j)) continue;
      if (open.has(nameOf("hatch", level, i, j))) {
        const [x0, x1, z0, z1] = [left(i), left(i + 1), back(j), back(j + 1)], [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2], h = HATCH / 2;
        box(what, [x0, x - h], high, [z0, z1]);
        box(what, [x + h, x1], high, [z0, z1]);
        box(what, [x - h, x + h], high, [z0, z - h]);
        box(what, [x - h, x + h], high, [z + h, z1]);
        continue;
      }
      // Płyta biegnie wzdłuż statku aż do włazu albo końca pokoju.
      if (j > 0 && solid(i, j - 1) && !open.has(nameOf("hatch", level, i, j - 1))) continue;
      let end = j + 1;
      while (end < rows && solid(i, end) && !open.has(nameOf("hatch", level, i, end))) end++;
      box(what, [left(i), left(i + 1)], high, [back(j), back(end)]);
    }
  }
  // Ściany.
  const walls: Berth[] = [];
  decks.forEach((_, deck) => {
    const high: [number, number] = [floorOf(deck), (deck + 1) * STOREY], t = WALL / 2;
    for (const axis of ["x", "z"] as const) for (let line = 0; line <= (axis === "x" ? cols : rows); line++) for (let along = 0, count = axis === "x" ? rows : cols; along < count; along++) {
      const cell = (k: number) => (axis === "x" ? [line, k] as const : [k, line] as const), has = (k: number) => {
        if (k < 0 || k >= count) return false;
        const [i, j] = cell(k), a = roomAt(deck, i, j), b = axis === "x" ? roomAt(deck, i - 1, j) : roomAt(deck, i, j - 1);
        return a !== b && (isRoom(a) || isRoom(b));
      };
      const special = (k: number) => { const [i, j] = cell(k), name = nameOf(axis, deck, i, j); return open.has(name) || shut.has(name); };
      if (!has(along)) continue;
      const across = axis === "x" ? left(line) : back(line), at = (k: number) => (axis === "x" ? back(k) : left(k));
      const wall = (what: Slab["look"], from: number, to: number, y: [number, number], thick = t) => (axis === "x" ? box(what, [across - thick, across + thick], y, [from, to]) : box(what, [from, to], y, [across - thick, across + thick]));
      const [i, j] = cell(along), a = roomAt(deck, i, j), b = axis === "x" ? roomAt(deck, i - 1, j) : roomAt(deck, i, j - 1), name = nameOf(axis, deck, i, j);
      if (special(along)) {
        const breach = !isRoom(a) || !isRoom(b), half = (breach ? BREACH : DOOR) / 2, middle = at(along) + CELL / 2, top = high[0] + (breach ? 2.3 : DOOR_HIGH);
        wall(look, at(along) - t, middle - half, high);
        wall(look, middle + half, at(along + 1) + t, high);
        wall(look, middle - half, middle + half, [top, high[1]]);
        if (shut.has(name)) wall("door", middle - half, middle + half, [high[0], top], t * 0.7);
        continue;
      }
      if (has(along - 1) && !special(along - 1)) { /* Ta ściana jest już częścią dłuższej. */ } else {
        let end = along + 1;
        while (has(end) && !special(end)) end++;
        wall(look, at(along) - t, at(end) + t, high);
      }
      // Na pełnych ścianach wiszą kable i blachy, a pod innymi stoją prycze.
      for (const [room, side] of [[a, 1], [b, -1]] as const) {
        if (!isRoom(room)) continue;
        const middle = at(along) + CELL / 2, near = across + side * (t + 0.06), out = axis === "x" ? { x: side, z: 0 } : { x: 0, z: side };
        if (rng() < 0.3) {
          const [n, f] = side > 0 ? [across + t, across + t + 0.48] : [across - t - 0.48, across - t], span: [number, number] = [middle - 0.95, middle + 0.95];
          for (const y of [0.35, 1.45]) axis === "x" ? box("bunk", [n, f], [high[0] + y, high[0] + y + 0.12], span) : box("bunk", span, [high[0] + y, high[0] + y + 0.12], [n, f]);
        } else walls.push({ x: axis === "x" ? near : middle, y: high[0] + 0.75, z: axis === "x" ? middle : near, out });
      }
    }
  });

  // Dziób i rufa są pełne i zwężają się w kilku krokach.
  const topOf = (j: number) => { let level = 0; while (level < decks.length && [...decks[level]![j]!].some(isRoom)) level++; return level * STOREY + FLOOR; };
  const bow = topOf(rows - 1), stern = topOf(0) - (kind === "transport" ? STOREY : 0), steps = kind === "warship" ? 4 : 3, step = kind === "warship" ? 1.7 : 1.3;
  for (let n = 0; n < steps; n++) { const half = (wide / 2) * (1 - (n + 1) / (steps + 0.7)); box(look, [-half, half], [-0.4 + n * 0.35, bow + 0.25 + n * 0.3], [long / 2 + n * step, long / 2 + (n + 1) * step]); }
  box(look, [-wide / 2 + 0.9, wide / 2 - 0.9], [0.7, stern], [-long / 2 - 1.5, -long / 2]);
  box("mast", [-0.12, 0.12], [0, 2.2], [-long / 2 - 2.3, -long / 2 - 1.5]);
  // Działa, kominy i maszty stoją na zajętych kawałkach pokładu.
  if (kind === "trawler") {
    box("mast", [-0.14, 0.14], [STOREY + FLOOR, depth + 4], [CELL * 1.1, CELL * 1.1 + 0.28]);
    box("mast", [-0.8, 0.8], [STOREY + FLOOR, STOREY + 1.1], [CELL * 1.7, CELL * 2.1]);
  } else if (kind === "transport") {
    const roof = 3 * STOREY + FLOOR;
    box("steel", [-0.9, 0.9], [roof, roof + 3], [-long / 2 + 2, -long / 2 + 3.8]);
    box("mast", [-0.16, 0.16], [2 * STOREY + FLOOR, depth + 4], [long / 2 - 1.4, long / 2 - 1.08]);
    box("mast", [-0.12, 4.6], [2 * STOREY + 5, 2 * STOREY + 5.25], [long / 2 - 1.36, long / 2 - 1.12]);
  } else {
    const roof = 2 * STOREY + FLOOR;
    for (const [z, way] of [[-long / 2 + 3, -1], [long / 2 - 3, 1]] as const) {
      box("steel", [-1.5, 1.5], [roof, roof + 1.6], [z - 1.6, z + 1.6]);
      for (const x of [-0.6, 0.6]) box("mast", [x - 0.13, x + 0.13], [roof + 0.8, roof + 1.06], way > 0 ? [z + 1.6, z + 5] : [z - 5, z - 1.6]);
    }
    for (const z of [-1.4, 1.2]) box("steel", [-0.9, 0.9], [roof, roof + 3.6], [z - 0.8, z + 0.8]);
    box("mast", [1.2, 1.4], [roof + STOREY, depth + 0.6], [CELL * 2.4, CELL * 2.4 + 0.2]);
  }

  // Odległość pokoi od wejścia, liczona przejściami.
  const away = new Map<string, number>([...entered].map((room) => [room, 0])), queue = [...entered];
  for (const room of queue) for (const { a, b } of open.values()) {
    const next = a === room ? b : b === room ? a : null;
    if (next && isRoom(next) && !away.has(next)) { away.set(next, away.get(room)! + 1); queue.push(next); }
  }
  /** Kratki pokoju, w których podłodze nie ma włazu. */
  const cellsOf = (room: string) => decks.flatMap((deck, d) => deck.flatMap((row, j) => [...row].flatMap((c, i) => (c === room ? [{ d, i, j }] : []))));
  const spots = new Map<string, Berth[]>(queue.map((room) => [room, shuffled(cellsOf(room).filter(({ d, i, j }) => !open.has(nameOf("hatch", d, i, j)))).map(({ d, i, j }) => ({ x: left(i) + CELL / 2 + (rng() - 0.5) * 0.7, y: floorOf(d), z: back(j) + CELL / 2 + (rng() - 0.5) * 0.7 }))]));
  const wet = queue.filter((room) => !isDry(room)).sort((a, b) => away.get(b)! - away.get(a)!), order = [...queue.filter(isDry), ...wet.slice(0, 1), ...shuffled(wet.slice(1))], slots: Berth[] = [];
  for (let round = 0; round < 3; round++) for (const room of order) { const spot = spots.get(room)![round]; if (spot && (round === 0 || !isDry(room))) slots.push(spot); }

  // Powietrze: całe suche pokoje i cienka warstwa pod sufitem tam, skąd nie miało którędy uciec.
  const pocket = (room: string): Pocket => {
    const cells = cellsOf(room), { d } = cells[0]!, t = WALL / 2, i = cells.map((one) => one.i), j = cells.map((one) => one.j), floor = floorOf(d), dry = isDry(room), hole = [...open.values()].find((one) => one.kind === "hatch" && one.b === room), water = dry ? floor - 0.2 : floor + 2.05;
    return {
      min: { x: left(Math.min(...i)) + t, y: water, z: back(Math.min(...j)) + t }, max: { x: left(Math.max(...i) + 1) - t, y: (d + 1) * STOREY, z: back(Math.max(...j) + 1) - t }, water,
      dry: dry && hole ? { floor, hatch: { x: left(hole.i) + CELL / 2, z: back(hole.j) + CELL / 2 } } : null,
    };
  };
  const leaks = (room: string) => entered.has(room) || [...open.values()].some((one) => one.kind === "hatch" && one.a === room);
  const pockets = [...queue.filter(isDry), ...wet.filter((room) => !leaks(room)).slice(0, breaths)].map(pocket);
  return { boxes, slots, walls: shuffled(walls.filter(({ x, z }) => Math.abs(x) < wide / 2 && Math.abs(z) < long / 2)), pockets, length: long + 2 * steps * step + 1, width: wide };
}
