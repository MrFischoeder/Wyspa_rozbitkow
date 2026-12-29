import { inCrate, toCrate, isAttached } from "./crates";
import { onDeck, TOWER, towerUnder } from "./tower";
import { hazards, type HazardKind } from "../game/data/hazards";
import { treeKinds, gatherNodes, type NodeKind } from "../game/data/nodes";
import { cellCenter, edgeEnds, fromPlan, ROOM, wallsOf } from "../game/plan";
import type { SiteKind } from "../game/data/sites";
import { WADE_DEPTH, type Ground } from "./field";
import { clings, hostOf, type FieldItem } from "./fieldItems";
import type { House, HousePlan, Place, Position } from "../game/state";
import type { Point } from "./hex";
import { HATCH_WIDE, MAST, holds as holdPlans, isBeached, type Beached } from "./beached";
import { climbable, isRuin, createRuin, type Ruin } from "./ruins";
import { aligned } from "../game/joining";
import { crossesPier, PIER, pierUnder } from "./pier";
import { createHomes, siteProblem, THRESHOLD, type Home, type Leaf, type SiteProblem } from "./home";

/** Metry na sekundę przy pełnym wychyleniu. Jeden heks to około 2,5 minuty marszu. */
export const WALK_SPEED = 4;
/** W wodzie postać porusza się wolniej. */
export const SWIM_PACE = 0.6;
export const REACH = 2.4;
/** Z tak bliska kąsa wąż i działa pułapka. */
export const HAZARD_REACH = 1.3;

/** Rzecz, z którą można coś zrobić: zabrać ją albo napić się. */
export type Target = FieldItem & { kind: NodeKind | "water" };
const BODY = 0.35;
const MAX_CLIMB = 1.1;
const BUCKET = 8;

export interface Block extends Point {
  radius: number;
  /** Numer tratwy, do której należy. */
  raft?: number;
  /** Kawałek kraty: nie da się przez niego sięgnąć po rzecz. */
  bars?: boolean;
  /** Niski mur: górą przelatują pociski kogoś, kto stoi tuż za nim. */
  low?: boolean;
  /** Brama: przepuszcza swoich, a zatrzymuje zwierzęta i napastników. */
  gate?: boolean;
  /** Pojemnik gracza. Może stać w domu, także na piętrze. */
  store?: boolean;
  level?: Position["level"];
}

export type Obstacle = Block & { tree?: boolean; building?: boolean };

export interface Walker {
  /** Przesuwa punkt w zadanym kierunku. Ślizga się po przeszkodach. Na głębokiej wodzie postać płynie. `lift` to wysokość nad ziemią przy skoku: tyle da się przeskoczyć. */
  step(from: Position, direction: Point, dt: number, stranger?: boolean, lift?: number): Position;
  /** Najbliższa rzecz w zasięgu ręki, z którą da się coś zrobić. */
  /** Gdy podano `can`, rzecz, na którą nie ma teraz narzędzia, ustępuje każdej innej w zasięgu ręki, a ta z odpowiedzią null nie liczy się wcale. */
  nearest(from: Position, can?: (kind: Target["kind"]) => boolean | null): Target | null;
  /** Wąż albo pułapka, na którą gracz właśnie nadepnął. */
  hazardAt(from: Position): (FieldItem & { kind: HazardKind }) | null;
  /** Suche miejsce bez przeszkód przy krawędzi, najbliżej podanego punktu. */
  arrival(wish: Position, lowest?: number): Position;
  /** Czy punkt leży w dużej skale. Kamera nie może tam stanąć. */
  insideRock(x: number, y: number, z: number, except?: Ruin | null): boolean;
  /** Wrak na lądzie, na którym albo w którym jest postać. */
  aboard(p: Position): Ruin | null;
  /** Drabina we wraku w zasięgu ręki i miejsce na jej drugim końcu. */
  rungsBy(p: Position): { to: Position; up: boolean; at: Point & { radius: number } } | null;
  /** Drzwi we wraku. */
  hatches(wreck: Ruin): Leaf[];
  wrecks(): readonly Ruin[];
  /** Krzak do połamania. Krzaków jest pełno, więc nie liczą się w `nearest` i nie zasłaniają ważniejszych rzeczy. */
  bushAt(from: Position): Target | null;
  /** Skała albo głaz, o który da się coś rozbić. */
  rockAt(from: Position): Point | null;
  /** Czy w tym miejscu jest pień drzewa. */
  insideTrunk(x: number, z: number): boolean;
  /** Stojące drzewa w promieniu od miejsca. */
  treesBy(p: Point, reach: number): FieldItem[];
  /** Drzewa już nie ma albo zasłoniła je budowla. */
  crowded(tree: FieldItem): boolean;
  /** Czy w tym punkcie zatrzymuje się pocisk: grunt, skała, mur, pień drzewa albo budowla. */
  stopsShot(x: number, y: number, z: number): boolean;
  /** Równe, wolne miejsce na budowlę, najbliżej wskazanego kierunku. Null, gdy w pobliżu jest za ciasno. */
  clearSpot(from: Point, direction: Point, radius: number): Point | null;
  /** Co przeszkadza budowli dokładnie w tym miejscu, a co pojemnikowi, który może stać też w domu gracza. */
  spotProblem(place: Point, radius: number): SiteProblem | null;
  storeProblem(from: Position, place: Point, radius: number): SiteProblem | null;
  /** Miejsce na pojemnik: w domu na tej samej podłodze, z dala od drzwi, a pod gołym niebem jak na inną budowlę. */
  storeSpot(from: Position, direction: Point, radius: number): Position | null;
  /** Czy między punktami nie ma drzew, skał, budowli ani głębokiej wody. */
  clearLine(from: Point, to: Point): boolean;
  /** Dokłada rzeczy z kolejnego heksu. */
  add(items: readonly FieldItem[]): void;
  /** Podmienia rzeczy po burzy i kokosy z jednego heksu na nowe. */
  swap(old: readonly FieldItem[], items: readonly FieldItem[]): void;
  /** Przywraca rzeczy, które odrosły. */
  restore(ids: readonly number[]): void;
  /** Domy gracza. Można po nich chodzić, a rzeczy pod nimi znikają. */
  setHouses(houses: readonly House[]): void;
  homes(): readonly Home[];
  /** Czy nad miejscem jest dach statku na brzegu. */
  roofed(p: Position): boolean;
  /** Odcinki pomostów. Chodzi się po nich nad wodą. */
  setPiers(piers: readonly Omit<Place, "zone">[]): void;
  /** Wieże strażnicze, na których podest da się wejść. */
  setTowers(towers: readonly Omit<Place, "zone">[]): void;
  /** Wysokość, na której stoi postać: grunt, podłoga albo schody. */
  footing(p: Position): number;
  /** Co przeszkadza w postawieniu domu. Numer pomija przebudowywany dom. */
  siteProblem(plan: HousePlan, place: Omit<Place, "zone">, except?: House): SiteProblem | null;
  /** Drzewa, skały i budowle wokół miejsca, do sprawdzenia, czy coś się tam zmieści. */
  obstacles(place: Point, except?: { house?: House; joined?: readonly House[]; raft?: number }): Obstacle[];
  /** Czy w kole stoi inna budowla albo pojemnik z parteru. `counts` może pominąć część z nich. */
  blockAt(p: Point, radius: number, counts?: (o: Point) => boolean): boolean;
  /** Budowle gracza, na które nie da się wejść. */
  setBlocks(blocks: readonly Block[]): void;
  /** Usuwa rzecz z mapy razem z jej kolizją. */
  remove(id: number): void;
}

const isHazard = (item: FieldItem): item is FieldItem & { kind: HazardKind } => Object.hasOwn(hazards, item.kind);
export const isEntrance = (item: FieldItem): item is FieldItem & { kind: SiteKind; site: number } => item.site !== undefined;
const small: ReadonlySet<string> = new Set(["stone", "shell", "coconut", "driftwood", "stickPile", "fallenFrond", "washedPlank"]);
const isTarget = (item: FieldItem): item is Target => item.kind === "water" || (isNode(item) && item.kind !== "bush");
/** Punkt przed drzwiami wejścia. */
export const doorstep = (item: Point & { turn: number; radius: number }, away = 0): Point => ({ x: item.x + Math.sin(item.turn) * (item.radius + away), z: item.z + Math.cos(item.turn) * (item.radius + away) });
/** Jak wysoko sięgają przeszkody, które zasłaniają kamerę. */
const heights: Partial<Record<FieldItem["kind"], number>> = { rubberTree: 5, rock: 0.9, spire: 2.6, hull: 2.4, lava: 0.1, tiki: 3.4, moai: 3.1 };
/** Niskie przeszkody, które da się przeskoczyć, z wysokością przed przeskalowaniem. */
const hops: Partial<Record<FieldItem["kind"], number>> = { rock: 0.8, boulder: 0.9, fallenObsidian: 1, fallenLog: 0.6, crate: 0.8, barrel: 0.9, seaBoulder: 0.8 };
/** Na ciasnym podeście chodzi się wolniej. */
const TOWER_PACE = 0.5;
const BUSH_REACH = 1.5;
const ROCKS: ReadonlySet<string> = new Set(["rock", "spire", "boulder", "obsidianRock", "fallenObsidian", "oreVein"]);
/** Tak wysoki jest pojemnik gracza. */
const STORE_TOP = 0.85;
/** Rzecz, która jest łupem: raz zabrana nie wraca. Muszle i drewno z dna się nie liczą. */
export const isLoot = (item: FieldItem) => isNode(item) && gatherNodes[item.kind].regrowDays === undefined && item.kind !== "shell" && item.kind !== "driftwood" && item.kind !== "washedPlank";
/** Czy z tego miejsca zabrano już wszystkie łupy. */
export const isEmptied = (items: readonly FieldItem[], gathered: readonly number[] = []) => gathered.length > 0 && items.every((o) => !isLoot(o) || gathered.includes(o.id));
export const isNode = (item: FieldItem): item is FieldItem & { kind: NodeKind } => Object.hasOwn(gatherNodes, item.kind);

export function createWalker(field: Ground, items: readonly FieldItem[]): Walker {
  const buckets = new Map<number, FieldItem[]>(), removed = new Set<number>();
  const keyOf = (i: number, j: number) => (i + 20_000) * 40_000 + j + 20_000;
  let blocks: readonly Block[] = [], homes: readonly Home[] = [], piers: readonly Omit<Place, "zone">[] = [], towers: readonly Omit<Place, "zone">[] = [], covered: ReadonlySet<number> = new Set();
  /** Większe niż kratka, np. jezioro lawy: sprawdzane zawsze. */
  const wide: FieldItem[] = [];
  /** Statki na brzegu, do których się wchodzi: mają ściany i podłogi jak ruiny. */
  const holds: Ruin[] = [];
  const add = (more: readonly FieldItem[]) => {
    for (const item of more) {
      if (isBeached(item.kind)) { const hold = createRuin(item.kind, -1, item, item.turn, item.y); holds.push(hold); }
      if (item.kind === "lava") { wide.push(item); continue; }
      if (item.radius === 0 && !isTarget(item) && item.kind !== "bush" && !isHazard(item)) continue;
      const key = keyOf(Math.floor(item.x / BUCKET), Math.floor(item.z / BUCKET)), bucket = buckets.get(key);
      if (bucket) bucket.push(item);
      else buckets.set(key, [item]);
    }
  };
  add(items);
  const around = (p: Point, reach = 1) => {
    const cx = Math.floor(p.x / BUCKET), cz = Math.floor(p.z / BUCKET), found: FieldItem[] = wide.filter((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + (reach + 1) * BUCKET);
    for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) for (const item of buckets.get(keyOf(cx + i, cz + j)) ?? []) if (!removed.has(item.id) && !covered.has(item.id)) found.push(item);
    return found;
  };
  const floorAt = (p: Position) => { for (const home of homes) { const y = home.floorAt(p); if (y !== null) return y; } return null; };
  const walls = [...(field.ruins ?? []), ...(field.mounds ?? []), ...(field.stations ?? [])], waterAt = field.waterAt ?? (() => 0);
  const ruinsAt = (p: Point, pad = 2) => [...walls, ...holds].filter((ruin) => ruin.within(p, pad));
  /** Góra ruiny, na której stoi postać. */
  const ruinTop = (p: Position) => { for (const ruin of ruinsAt(p, 0)) { const y = ruin.topAt(p); if (y !== null) return isBeached(ruin.kind) && !p.level ? Math.max(y, field.heightAt(p.x, p.z)) : y; } return null; };
  const groundAt = (p: Position) => (piers.length && pierUnder(piers, p) ? PIER.deck : null) ?? ruinTop(p) ?? field.heightAt(p.x, p.z);
  /** Czy przeszkoda jest na tej samej wysokości. Mury są wysokie, więc beczka pod nimi nie zatrzymuje kogoś na górze. */
  const level = (item: FieldItem, y: number) => ruinsAt(item).length === 0 || Math.abs(item.y - y) < 2;
  /** Bryła ruin i skały jaskini zatrzymują same, więc wejście do nich nie ma własnego koła. */
  const isObstacle = (item: FieldItem) => item.radius > 0 && !isEntrance(item) && !(item.kind === "hull" && inHold(item));
  /** Koła kadłuba trzymają z dala budowle i rośliny, a chodzącego zatrzymują ściany statku. */
  const inHold = (item: Point) => holds.some((hold) => hold.within(item, 0));
  /** Wrak, po którego pokładach chodzi postać. */
  const aboard = (p: Position) => holds.find((hold) => hold.within(p, 0)) ?? null;
  /** Ustala pokład: ten, na którym da się stanąć z dotychczasowej wysokości. */
  const seat = (p: Position, stood: number): Position => { const hold = holds.length ? aboard(p) : null; if (!hold) return p; const level = hold.levelAt(p, stood); return level ? { x: p.x, z: p.z, level: level as Position["level"] } : { x: p.x, z: p.z }; };
  const inHouse = (p: Point, pad: number) => homes.some((home) => home.distance(p) < pad);
  /** Wypycha ze ścian i ustala piętro. */
  const settle = (p: Position, stranger = false): Position => {
    for (const home of homes) if (home.distance(p) < 2) p = { ...home.push(p, BODY, stranger), level: p.level };
    const home = homes.find((one) => one.cellAt(p) >= 0), level = home ? home.levelAt(p) : aboard(p) ? p.level ?? 0 : 0;
    return level ? { x: p.x, z: p.z, level } : { x: p.x, z: p.z };
  };
  const allowed = (from: Position, to: Position, lift = 0) => {
    const crossing = piers.length ? crossesPier(piers, from, to, (p) => field.heightAt(p.x, p.z), lift) : null;
    if (crossing !== null) return crossing;
    if (homes.length) {
      const a = floorAt(from), b = floorAt(to);
      // Wejście na próg i zejście z niego. W środku o tym, dokąd wolno, decydują ściany.
      if (a !== null || b !== null) return Math.abs((a ?? field.heightAt(from.x, from.z)) - (b ?? field.heightAt(to.x, to.z))) < THRESHOLD;
    }
    if (ruinsAt(from).length || ruinsAt(to).length) return climbable(groundAt(from), groundAt(to), Math.hypot(to.x - from.x, to.z - from.z));
    // Kto płynie, ten jest przy powierzchni, więc nierówności dna mu nie przeszkadzają.
    const rise = Math.max(waterAt(to.x, to.z) + WADE_DEPTH, field.heightAt(to.x, to.z)) - Math.max(waterAt(from.x, from.z) + WADE_DEPTH, field.heightAt(from.x, from.z));
    return rise <= Math.hypot(to.x - from.x, to.z - from.z) * MAX_CLIMB + 1e-6;
  };
  const obstacles: Walker["obstacles"] = (place, except = {}) => [
    ...ruinsAt(place, 40).flatMap(({ guards }) => guards.map((o) => ({ ...o, building: true }))),
    ...around(place, 3).filter(isObstacle).map((o) => ({ x: o.x, z: o.z, radius: o.radius, tree: treeKinds.has(o.kind) })),
    ...blocks.filter((o) => (o.raft === undefined || o.raft !== except.raft) && !(o.store && except.house && homes.some((home) => home.house === except.house && home.distance(o) === 0))).map((o) => ({ ...o, building: true })),
    ...homes.filter((home) => home.house !== except.house && !except.joined?.includes(home.house)).flatMap(({ house }) => house.plan.rooms[0].map((cell) => ({ ...fromPlan(house.place, cellCenter(cell)), radius: ROOM * 0.75, building: true }))),
  ];
  /** Dlaczego budowla o tym promieniu nie stanie w tym miejscu. */
  /** Drobiazgi na ziemi nie przeszkadzają w budowie: dalej da się je podnieść. Gdy miejsca szuka gra, woli czyste (`tidy`). */
  const spotProblem = (p: Point, radius: number, tidy = false): SiteProblem | null => {
    const ring = Array.from({ length: 8 }, (_, i) => field.heightAt(p.x + Math.cos((i * Math.PI) / 4) * radius, p.z + Math.sin((i * Math.PI) / 4) * radius));
    if (field.margin(p) < radius + field.inset) return "edge";
    if (pierUnder(piers, p, radius) || inHouse(p, radius + 0.4) || ruinsAt(p, radius).some((ruin) => ruin.distance(p) <= radius + 0.4)) return "building";
    if (Math.min(...ring) <= 0.15) return "water";
    if (Math.max(...ring) - Math.min(...ring) >= 0.35 + radius * 0.35) return "steep";
    const touches = (o: Point & { radius: number }) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + radius + 0.4, thing = around(p).find((o) => !isRuin(o.kind) && (tidy || !small.has(o.kind)) && touches(o));
    return thing ? (treeKinds.has(thing.kind) ? "tree" : isObstacle(thing) ? "rock" : "thing") : blocks.some(touches) ? "building" : null;
  };
  /** To samo dla pojemnika, który w domu może stać na podłodze, byle nie w drzwiach ani na schodach. */
  const storeProblem = (from: Position, p: Point, radius: number): SiteProblem | null => {
    const home = homes.find((one) => one.floorAt(from) !== null);
    if (!home) return spotProblem(p, radius);
    const level = home.levelAt(from), floor = home.floorAt(from)!, { plan, place } = home.house, at: Position = { ...p, level }, y = home.floorAt(at), pushed = home.push(at, radius - 0.1);
    if (y === null || Math.abs(y - floor) >= 0.05 || plan.stairs.some((rise) => rise?.cell === home.cellAt(p)) || Math.hypot(pushed.x - p.x, pushed.z - p.z) >= 0.01) return "indoors";
    const doors = wallsOf(plan, level).filter(({ kind }) => kind === "door").map(({ edge }) => { const [a, b] = edgeEnds(edge); return fromPlan(place, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }); });
    if (doors.some((door) => Math.hypot(door.x - p.x, door.z - p.z) <= radius + 1)) return "doorway";
    return blocks.some((o) => (o.level ?? 0) === level && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + radius) ? "building" : null;
  };
  const clearSpot = (from: Position, direction: Point, radius: number, near = 1.4) => spiral(from, Math.atan2(direction.x, direction.z), radius + near, radius + 6, 0.7, (p) => spotProblem(p, radius, true) === null);
  /** Najpierw na wprost, potem na przemian coraz bardziej w bok i coraz dalej. */
  const spiral = (from: Point, facing: number, near: number, far: number, step: number, fits: (p: Point) => boolean): Point | null => {
    for (let away = near; away < far; away += step) for (let i = 0; i < 16; i++) {
      const angle = facing + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8), p = { x: from.x + Math.sin(angle) * away, z: from.z + Math.cos(angle) * away };
      if (fits(p)) return p;
    }
    return null;
  };
  return {
    step(from, direction, dt, stranger = false, lift = 0) {
      // Po podeście wieży chodzi się tylko do barierki. Gdy wieża runie, gracz ląduje na ziemi.
      const tower = towerUnder(towers, from);
      if (tower) return onDeck(tower, { x: from.x + direction.x * WALK_SPEED * dt * TOWER_PACE, z: from.z + direction.z * WALK_SPEED * dt * TOWER_PACE });
      if (from.level && floorAt(from) === null && !aboard(from)) from = { x: from.x, z: from.z };
      const strength = Math.hypot(direction.x, direction.z);
      if (strength < 0.05) return from;
      const speed = (WALK_SPEED * Math.min(1, strength)) / strength;
      const slow = !(piers.length && pierUnder(piers, from)) && field.heightAt(from.x, from.z) < waterAt(from.x, from.z) - 0.15 ? SWIM_PACE : 1;
      const dx = direction.x * speed * slow * dt, dz = direction.z * speed * slow * dt;
      const upstairs = from.level, ruins = ruinsAt(from), stood = ruins.length ? groundAt(from) : 0;
      const slide = (p: Position): Position => ruins.reduce<Position>((at, ruin) => ({ ...ruin.push(at, BODY, stood, stranger), level: upstairs }), p);
      // Wzdłuż krawędzi muru idzie się też na ukos, bo ruiny stoją pod dowolnym kątem.
      const aslant = ruins.length ? [0.5, -0.5, 1, -1, 1.35, -1.35].map((turn) => ({ x: from.x + (dx * Math.cos(turn) - dz * Math.sin(turn)) * Math.cos(turn), z: from.z + (dx * Math.sin(turn) + dz * Math.cos(turn)) * Math.cos(turn), level: upstairs })) : [];
      const to = [{ x: from.x + dx, z: from.z + dz, level: upstairs }, ...aslant, { x: from.x + dx, z: from.z, level: upstairs }, { x: from.x, z: from.z + dz, level: upstairs }].map((p) => seat(slide(p), stood)).find((p) => allowed(from, p, lift));
      if (!to) return from;
      const feet = lift > 0 ? (ruins.length ? stood : field.heightAt(from.x, from.z)) + lift : -Infinity, cleared = (o: FieldItem) => hops[o.kind] !== undefined && feet > o.y + hops[o.kind]! * o.scale;
      const near = around(to).filter((o) => isObstacle(o) && !cleared(o) && (ruins.length === 0 || level(o, stood)));
      for (const o of [...near, ...blocks.filter((block) => (block.level ?? 0) === (to.level ?? 0) && (stranger || !block.gate) && !(block.store && lift > STORE_TOP))]) {
        if (o.radius === 0) continue;
        const gap = o.radius + BODY, d = Math.hypot(to.x - o.x, to.z - o.z);
        if (d >= gap || d === 0) continue;
        // Odpychamy na obwód i lekko w bok, żeby postać obeszła pień idąc prosto na niego.
        const side = (to.x - o.x) * dz - (to.z - o.z) * dx >= 0 ? -1 : 1, push = 0.4 * Math.hypot(dx, dz);
        const nx = (to.x - o.x) / d, nz = (to.z - o.z) / d;
        to.x = o.x + nx * gap + nz * side * push;
        to.z = o.z + nz * gap - nx * side * push;
      }
      if (ruins.length) {
        // Beczka przy murze nie może wepchnąć postaci w mur ani zrzucić jej z niego.
        const safe = seat(slide(to), stood);
        if (!allowed(from, safe)) return from;
        Object.assign(to, { level: undefined }, safe);
      }
      // Burta tratwy nie zepchnie nikogo z pomostu.
      if (piers.length && !allowed(from, to, lift)) return from;
      // Beczka przy ścianie podziemi nie może przepchnąć postaci na drugą stronę ściany.
      const waist = field.heightAt(from.x, from.z) + 1;
      if (field.solid(to.x, waist, to.z) && !field.solid(from.x, waist, from.z)) return from;
      if (homes.length === 0) return to.level ? to : field.keep(to, BODY);
      const at = settle(to, stranger);
      return at.level ? at : field.keep(at, BODY);
    },
    nearest(from, can) {
      let best: Target | null = null, bestDistance = REACH * 2;
      // Z piętra nie sięga się do ziemi.
      if (from.level && !aboard(from)) return null;
      const barred = blocks.filter((o) => o.bars && Math.hypot(o.x - from.x, o.z - from.z) < REACH + 1);
      const behindBars = (a: Point, b: Point) => barred.some((o) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((o.x - a.x) * dx + (o.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a.x + dx * t - o.x, a.z + dz * t - o.z) < o.radius; });
      const ruins = ruinsAt(from, REACH), stood = ruins.length ? groundAt(from) : 0, ships = holds.filter((hold) => hold.within(from, REACH));
      // Przez burtę i gródź nie da się niczego sięgnąć, ani ze środka, ani z zewnątrz. Blachy wiszą tuż przy ścianie, więc ostatnie centymetry się nie liczą.
      const walledOff = (o: Point) => ships.some((hold) => { const far = Math.hypot(o.x - from.x, o.z - from.z), steps = Math.floor((far - 0.18) / 0.1); return Array.from({ length: Math.max(0, steps) }, (_, i) => (i * 0.1) / far).some((t) => hold.wall(from.x + (o.x - from.x) * t, stood + 1.2, from.z + (o.z - from.z) * t)); });
      for (const thing of around(from)) {
        // Z pominiętego drzewa dalej da się zerwać lianę.
        const skipped = isTarget(thing) && can?.(thing.kind) === null, item = skipped && thing.kind === "tree" ? around(from).find((o) => clings(o) && hostOf(o, around(from)) === thing) : skipped ? undefined : thing;
        if (!item || !isTarget(item)) continue;
        const d = Math.hypot(item.x - from.x, item.z - from.z) - item.radius;
        // Blachy wiszą na burcie wyżej niż skrzynie, a pod dziobem ziemia bywa niżej.
        if (ruins.length && Math.abs(item.y - stood) > (isAttached(item.kind) && !from.level ? 2.4 : 1.6)) continue;
        if (d >= REACH || (item.inside && !inCrate(toCrate(item.inside, from), 0.1))) continue;
        // Blachy i kable wiszą gęsto na kadłubie, więc ustępują temu, co leży obok.
        const rank = d + (can && !can(item.kind) ? REACH : 0) + (isAttached(item.kind) ? 0.35 : 0);
        if (rank < bestDistance && !(barred.length && behindBars(from, item)) && !(ships.length && walledOff(item))) { bestDistance = rank; best = item; }
      }
      // Póki z drzewa zwisa liana albo rośnie na nim grzyb, najpierw zbiera się je.
      if (best?.kind === "tree") { const tree = best, near = around(from); return near.find((o): o is Target => clings(o) && hostOf(o, near) === tree) ?? best; }
      return best;
    },
    bushAt(from) {
      if (from.level) return null;
      const away = (o: Point) => Math.hypot(o.x - from.x, o.z - from.z);
      return around(from).filter((o): o is Target => o.kind === "bush" && away(o) < BUSH_REACH).sort((a, b) => away(a) - away(b))[0] ?? null;
    },
    rockAt(from) {
      if (from.level) return null;
      const away = (o: FieldItem) => Math.hypot(o.x - from.x, o.z - from.z) - o.radius;
      return around(from).filter((o) => ROCKS.has(o.kind) && away(o) < REACH).sort((a, b) => away(a) - away(b))[0] ?? null;
    },
    hazardAt: (from) => (from.level ? [] : around(from)).filter(isHazard).find((o) => Math.hypot(o.x - from.x, o.z - from.z) < HAZARD_REACH) ?? null,
    arrival(wish, lowest = 0.3) {
      if (homes.some((home) => home.floorAt(wish) !== null)) return settle(wish);
      // Na ruinach wolno stanąć wszędzie, gdzie nie ma ściany.
      if (ruinTop(wish) !== null || pierUnder(piers, wish)) return { x: wish.x, z: wish.z, ...(wish.level && aboard(wish) && { level: wish.level }) };
      // Oddalamy się od wybranego punktu po coraz większych okręgach. Kto stał tuż przy czymś, zostaje na miejscu.
      for (let r = 0; r < 250; r += 1.5) {
        const count = Math.max(1, Math.round(r * 2));
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2, p = { x: wish.x + Math.cos(angle) * r, z: wish.z + Math.sin(angle) * r };
          if (field.margin(p) >= field.inset && field.heightAt(p.x, p.z) > waterAt(p.x, p.z) + lowest && !inHouse(p, BODY + 0.3) && ruinsAt(p).every((ruin) => ruin.distance(p) > BODY + 0.1) && ![...around(p).filter(isObstacle), ...blocks].some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + BODY + (r ? 0.3 : -0.05))) return p;
        }
      }
      return { x: wish.x, z: wish.z };
    },
    insideRock: (x, y, z, except) => field.solid(x, y, z) || ruinsAt({ x, z }, 1).some((ruin) => ruin !== except && ruin.solid(x, y, z)) || around({ x, z }).some((o) =>
      heights[o.kind] !== undefined && y < o.y + o.scale * heights[o.kind]! && Math.hypot(o.x - x, o.z - z) < o.radius + 0.35) ||
      blocks.some((o) => o.radius > 1 && y < Math.max(0, field.heightAt(o.x, o.z)) + 2.3 && Math.hypot(o.x - x, o.z - z) < o.radius + 0.2),
    treesBy: (p, reach) => around(p, Math.ceil(reach / BUCKET)).filter((o) => treeKinds.has(o.kind) && Math.hypot(o.x - p.x, o.z - p.z) < reach),
    crowded: ({ id }) => removed.has(id) || covered.has(id),
    insideTrunk: (x, z) => holds.some((hold) => { const q = hold.inside({ x, z }); return hold.kind === "ship" && Math.hypot(q.x - MAST.x, q.z - MAST.z) < 0.55; }) || around({ x, z }).some((o) => treeKinds.has(o.kind) && Math.hypot(o.x - x, o.z - z) < o.radius * 0.75 + 0.15),
    stopsShot: (x, y, z) => y <= (ruinsAt({ x, z }, 0).length ? groundAt({ x, z }) : field.heightAt(x, z)) || field.solid(x, y, z) || ruinsAt({ x, z }, 1).some((ruin) => ruin.solid(x, y, z)) || homes.some((home) => home.solid(x, y, z)) ||
      around({ x, z }).some((o) => isObstacle(o) && y < o.y + o.scale * (heights[o.kind] ?? (treeKinds.has(o.kind) ? 5 : 1.1)) && Math.hypot(o.x - x, o.z - z) < o.radius * (treeKinds.has(o.kind) ? 0.75 : 1)) ||
      blocks.some((o) => y < field.heightAt(o.x, o.z) + (o.low ? 1.2 : 1.6) && Math.hypot(o.x - x, o.z - z) < o.radius * (o.low ? 1 : 0.8)),
    clearSpot: (from, direction, radius) => clearSpot(from, direction, radius),
    spotProblem: (p, radius) => spotProblem(p, radius),
    storeProblem,
    storeSpot(from, direction, radius) {
      const home = homes.find((one) => one.floorAt(from) !== null);
      if (!home) return clearSpot(from, direction, radius, 0.9);
      const level = home.levelAt(from), found = spiral(from, Math.atan2(direction.x, direction.z), radius + BODY + 0.1, 3, 0.25, (p) => storeProblem(from, p, radius) === null);
      return found && { ...found, ...(level && { level }) };
    },
    clearLine(from, to) {
      const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.7);
      for (let i = 1; i <= steps; i++) {
        const p = { x: from.x + ((to.x - from.x) * i) / steps, z: from.z + ((to.z - from.z) * i) / steps };
        if ((field.heightAt(p.x, p.z) < waterAt(p.x, p.z) + WADE_DEPTH && !pierUnder(piers, p)) || field.solid(p.x, field.heightAt(p.x, p.z) + 0.5, p.z) || inHouse(p, 0.5) || (ruinsAt(p).length > 0 && !climbable(groundAt(from), groundAt(p), 0.7)) || [...around(p).filter(isObstacle), ...blocks].some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + 0.5)) return false;
      }
      return true;
    },
    setHouses(houses) {
      homes = createHomes(field, houses);
      covered = new Set();
      covered = new Set(homes.flatMap((home) => around(home.house.place, 2).filter((item) => home.distance(item) < 0.6).map(({ id }) => id)));
    },
    add,
    swap(old, next) {
      for (const one of old) {
        removed.delete(one.id);
        const list = buckets.get(keyOf(Math.floor(one.x / BUCKET), Math.floor(one.z / BUCKET))), at = list?.indexOf(one) ?? -1;
        if (at >= 0) list!.splice(at, 1);
      }
      for (const { id } of next) removed.delete(id);
      add(next);
    },
    restore: (ids) => { for (const id of ids) removed.delete(id); },
    homes: () => homes,
    aboard,
    rungsBy(p) {
      const hold = aboard(p);
      if (!hold) return null;
      const q = hold.inside(p), up = !p.level;
      const one = holdPlans[hold.kind as Beached].rungs.find(({ foot, head }) => { const end = up ? foot : head; return Math.hypot(end.x - q.x, end.z - q.z) < 1.05; });
      return one ? { up, at: { ...hold.toWorld(one.x, one.z), radius: 0.3 }, to: { ...hold.toWorld((up ? one.head : one.foot).x, (up ? one.head : one.foot).z), ...(up && { level: 1 as const }) } } : null;
    },
    wrecks: () => holds,
    hatches: (hold) => holdPlans[hold.kind as Beached].hatches.map(({ x, z, floor, level }): Leaf => ({ kind: "hatch", color: 0xffffff, level, y: hold.y + floor, middle: hold.toWorld(x, z), ...hold.toWorld(x, z + HATCH_WIDE / 2), turn: hold.turn + Math.PI / 2 })),
    roofed: (p) => holds.some((hold) => hold.covers(p)),
    footing(p) {
      const tower = towerUnder(towers, p);
      return tower ? field.heightAt(tower.x, tower.z) + TOWER.deck : floorAt(p) ?? groundAt(p);
    },
    siteProblem: (plan, place, except) => {
      const others = homes.map(({ house }) => house).filter((house) => house !== except);
      // Równo ustawiony dom nie przeszkadza, bo nowy może się z nim połączyć.
      return siteProblem(field, plan, place, obstacles(place, { house: except, joined: others.filter((house) => aligned(house.place, place)) }), others);
    },
    obstacles,
    blockAt: (p, radius, counts = () => true) => blocks.some((o) => !o.level && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + radius && counts(o)),
    setPiers: (next) => { piers = next; },
    setTowers: (next) => { towers = next; },
    setBlocks: (next) => { blocks = next; },
    remove: (id) => { removed.add(id); },
  };
}
