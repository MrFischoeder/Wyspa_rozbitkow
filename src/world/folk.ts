import { people, type Role } from "../game/data/tribe";
import type { Position } from "../game/state";
import { type FolkJob, WORK_BEAT } from "../models/folkMoves";
import type { Animal } from "./creatures";
import type { Land } from "./field";
import type { Point } from "./hex";
import { doorAway, huts, PEN, wayOutOf, type Ruin } from "./ruins";

// Życie osady: kto gdzie jest o danej godzinie, którędy tam idzie i co robi w niebezpieczeństwie. Bez Three.js.
// Walkę wojowników z graczem prowadzi zwykłe stado z `creatures.ts`, a tu tylko dobiegają oni na odległość wzroku.

/** Co ktoś robi: miejsce w układzie osady, w którą stronę patrzy i jak wygląda. */
export interface Task extends Point { pose: "stand" | "work" | "sleep"; look: Point; job?: FolkJob }
export interface Scene {
  minute: number;
  day: number;
  /** Osada jest zła na gracza. */
  angry: boolean;
  /** Ziemia drży albo wulkan wybucha. */
  alarm: boolean;
  player: Position;
  /** Czy gracza da się teraz gonić. */
  prey: boolean;
  /** Groźne zwierzęta w pobliżu. */
  beasts: readonly Animal[];
  scare(beast: Animal): void;
  /** Gdzie jest ten jeniec: w zagrodzie, wolny w osadzie, albo go tu nie ma. */
  captive(who: number): "held" | "guest" | "away";
}

/** Tak daleko od ogniska wojownicy gonią napastnika. Kamień darów leży dalej, więc przy nim można się pogodzić. */
export const GUARDED = 28;
/** Kto strzela z daleka, tego gonią jeszcze tyle sekund i metrów. */
const FURY = { time: 20, reach: 55 };
/** Zwierzę tak blisko ogniska to alarm. */
const BEAST_NEAR = 26;
const RUN = 3.6;

const FIRE: Point = { x: 0, z: 0 };
const around = (n: number, of: number, radius: number): Point => ({ x: Math.sin((n / of) * Math.PI * 2) * radius, z: Math.cos((n / of) * Math.PI * 2) * radius });
/** Punkt w chacie: `side` w bok od osi drzwi, `out` w ich stronę. */
const inHut = (hut: number, side: number, out: number): Point => { const { x, z } = huts[hut]!, [ox, oz] = wayOutOf(hut); return { x: x + ox * out + oz * side, z: z + oz * out - ox * side }; };
/** Posłanie: w każdej chacie są dwa. */
export function bedOf(person: number): Point {
  const { hut } = people[person]!, mates = people.flatMap((one, i) => (one.hut === hut ? [i] : []));
  return inHut(hut, mates.indexOf(person) ? 1.35 : -1.35, -1.1);
}

/** Miejsce jeńca w zagrodzie: w dzień przy żerdziach, w nocy na macie. */
export const penSpot = (who: number, night = false): Point => (night ? { x: PEN.x + (who % 2 ? 1.3 : -1.3), z: PEN.z - 1.35 } : { x: PEN.x + [-0.9, 0.9, 0, -1.5, 1.5][who % 5]!, z: PEN.z + PEN.half - 0.75 });
/** Wykupiony czeka jako gość: w dzień na placu, w nocy śpi w ruinach kościoła. */
const guestSpot = (who: number, night: boolean): Point => (night ? { x: -3.4 + (who % 3) * 1.5, z: -22.5 - Math.floor(who / 3) * 2.4 } : { x: [-6.8, 6.8, -5, 5, 7.6][who % 5]!, z: [5.4, 5, 8, 8, -3][who % 5]! + Math.floor(who / 5) * 1.2 });

const work: Record<Exclude<Role, "warrior" | "fisher" | "cook" | "child">, Task> = {
  chief: { x: 0, z: -8.5, look: FIRE, pose: "stand" },
  weaver: { x: -9.6, z: -3.2, look: { x: -9.6, z: -5 }, pose: "work", job: "weave" },
  gardener: { x: 11.9, z: 15, look: { x: 15, z: 15.8 }, pose: "work", job: "hoe" },
  woodcutter: { x: 10.2, z: 5.2, look: { x: 10.2, z: 4 }, pose: "work", job: "split" },
  sexton: { x: 0, z: -21, look: { x: 0, z: -32 }, pose: "work", job: "hoe" },
};
/** Miejsce rybaka na brzegu zależy od świata, więc podaje je `shoreSpot`. */
const SEA = "sea", RACK: Task = { x: -13.4, z: 14.9, look: { x: -13.4, z: 16 }, pose: "work", job: "weave" };

/** Plan dnia. Godziny każdego są trochę przesunięte, żeby nie wychodzili wszyscy naraz. */
export function taskOf(person: number, minute: number, day: number): Task | typeof SEA {
  const { role } = people[person]!, hour = (minute - person * 4) / 60, sleep: Task = { ...bedOf(person), look: bedOf(person), pose: "sleep" };
  const mates = people.flatMap((one, i) => (one.role === role ? [i] : [])), nth = mates.indexOf(person), meal: Task = { ...around(person, people.length, 3.7), look: FIRE, pose: "stand" };
  if (role === "warrior") {
    const gate: Task = { x: nth % 2 ? 2.3 : -2.3, z: 21, look: { x: nth % 2 ? 2.3 : -2.3, z: 60 }, pose: "stand" };
    // Jedna para pilnuje w dzień, druga w nocy.
    if (nth < 2) return hour >= 6 && hour < 21 ? gate : sleep;
    if (hour >= 6 && hour < 12) return sleep;
    if (hour < 6 || hour >= 21) return gate;
    const lap = Math.floor(minute / 25 + nth * 3) % 4, [x, z] = ([[-10.5, 11.5], [10.5, 10.5], [10.5, -11], [-10.5, -11.5]] as const)[lap]!;
    return { x, z, look: { x: x * 3, z: z * 3 }, pose: "stand" };
  }
  if (hour < 6 || hour >= 21) return sleep;
  // Co siódmy dzień rano wszyscy spotykają się w ruinach kościoła.
  if (day % 7 === 0 && hour >= 8 && hour < 10) return role === "sexton" ? { x: 0, z: -29.2, look: FIRE, pose: "stand" } : { x: [-2.6, -1.2, 1.2, 2.6][person % 4]!, z: -19.6 - Math.floor(person / 4) * 1.5, look: { x: 0, z: -32 }, pose: "stand" };
  if (role === "cook") return { x: nth ? 1.9 : -1.9, z: -0.7, look: FIRE, pose: "work", job: "stir" };
  if (hour < 7 || (hour >= 12 && hour < 13) || hour >= 18) return meal;
  // Dzieci gonią się po placu: co kilka minut każde biegnie w następne miejsce kręgu.
  if (role === "child") return { ...around((Math.floor(minute / 4) * 3 + nth * 2) % 10, 10, 5.4), look: FIRE, pose: "stand" };
  if (role === "fisher") return (hour < 12) === (nth === 0) ? SEA : RACK;
  return work[role];
}

/** Gdzie ścieżka z bramy dochodzi do wody. */
export function shoreSpot(ruin: Ruin, land: Pick<Land, "shoreAt">): Point {
  for (let z = 32; z < 90; z++) { const p = ruin.toWorld(0, z); if (land.shoreAt(p.x, p.z) < 3) return p; }
  return ruin.toWorld(0, 32);
}

export interface Folk {
  /** Prowadzi mieszkańca. Fałsz oznacza, że wojownik walczy i rządzi nim stado. */
  guide(one: Animal, dt: number, scene: Scene): boolean;
  /** Środek osady i odległość od niego. */
  away(p: Point): number;
  /** Droga po osadzie, z omijaniem ścian. */
  route(from: Point, to: Point): Point[];
}

interface Plan { key: string; route: Point[]; x: number; z: number; since: number; fury: number }

export function createFolk(ruin: Ruin, land: Pick<Land, "shoreAt">): Folk {
  const middle = ruin.toWorld(0, 0), sea = shoreSpot(ruin, land), world = ({ x, z }: Point) => ruin.toWorld(x, z), distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
  const footing = (p: Point) => ruin.topAt(p) ?? ruin.y, open = (p: Point) => { const q = ruin.push(p, 0.34, footing(p)); return Math.hypot(q.x - p.x, q.z - p.z) < 0.01 && footing(p) < ruin.y + 0.5; };
  const clear = (a: Point, b: Point) => {
    const steps = Math.ceil(distance(a, b) / 0.3);
    for (let i = 1; i < steps; i++) if (!open({ x: a.x + ((b.x - a.x) * i) / steps, z: a.z + ((b.z - a.z) * i) / steps })) return false;
    return true;
  };
  // Punkty, przez które prowadzą drogi: progi chat, krąg wokół ogniska, brama i drzwi kościoła.
  const nodes = [
    ...huts.flatMap((_, i) => [inHut(i, 0, doorAway(i) - 1), inHut(i, 0, doorAway(i) + 1.1)]), ...Array.from({ length: 10 }, (_, i) => around(i, 10, 5.4)),
    { x: 0, z: 13 }, { x: 0, z: 22 }, { x: 0, z: -14 }, { x: 0, z: -18 }, { x: 0, z: -28 }, { x: -11, z: 4 }, { x: 11, z: -4 }, { x: -11, z: 12.4 }, { x: 11, z: 12 }, { x: -11, z: -12.4 }, { x: 11, z: -12.4 }, { x: -20, z: 21 }, { x: 20, z: 21 }, { x: -20, z: -13 }, { x: -9.6, z: -19 }, { x: -9.6, z: -15 }, { x: 20, z: -13 },
  ].map(world);
  const links: number[][] = nodes.map(() => []);
  let linked = false;
  const link = () => {
    if (linked) return;
    linked = true;
    nodes.forEach((a, i) => nodes.forEach((b, j) => { if (j > i && distance(a, b) < 26 && clear(a, b)) { links[i]!.push(j); links[j]!.push(i); } }));
  };
  const route = (from: Point, to: Point): Point[] => {
    if (clear(from, to)) return [to];
    link();
    const best = nodes.map((node) => (clear(from, node) ? distance(from, node) : Infinity)), before = nodes.map(() => -1), left = new Set(nodes.keys());
    while (left.size) {
      let at = -1;
      for (const i of left) if (at < 0 || best[i]! < best[at]!) at = i;
      left.delete(at);
      if (best[at] === Infinity) break;
      for (const next of links[at]!) { const far = best[at]! + distance(nodes[at]!, nodes[next]!); if (far < best[next]!) { best[next] = far; before[next] = at; } }
    }
    let end = -1, least = Infinity;
    nodes.forEach((node, i) => { const far = best[i]! + distance(node, to); if (far < least && clear(node, to)) { least = far; end = i; } });
    const path = [to];
    for (let i = end; i >= 0; i = before[i]!) path.unshift(nodes[i]!);
    return path;
  };

  const plans = new Map<number, Plan>();
  const turn = (one: Animal, to: Point, dt: number) => { const angle = Math.atan2(to.x - one.x, to.z - one.z) - one.heading; one.heading += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 7); };
  /** Idzie wyznaczoną drogą. Prawda, gdy jest na miejscu. */
  const follow = (one: Animal, plan: Plan, speed: number, dt: number): boolean => {
    let left = speed * dt;
    while (left > 0 && plan.route.length) {
      const to = plan.route[0]!, away = distance(one, to);
      if (away <= left) { one.x = to.x; one.z = to.z; left -= away; plan.route.shift(); continue; }
      turn(one, to, dt);
      one.x += ((to.x - one.x) / away) * left;
      one.z += ((to.z - one.z) / away) * left;
      left = 0;
    }
    if (!plan.route.length) return true;
    one.speed = speed;
    one.stride += speed * dt * 2.6;
    return false;
  };

  /** Jeńcy i goście. Nie walczą i nie boją się, bo nikt na nich nie poluje. */
  const guideCaptive = (one: Animal, who: number, dt: number, scene: Scene): boolean => {
    const place = scene.captive(who), night = scene.minute < 6 * 60 || scene.minute >= 21 * 60;
    one.peace = true;
    one.mood = "calm";
    one.aware = 0;
    one.asleep = false;
    one.hidden = place === "away";
    if (one.hidden) return true;
    const spot = place === "held" ? penSpot(who, night) : guestSpot(who, night), key = `${place}${spot.x},${spot.z}`, to = world(spot);
    let plan = plans.get(one.spawn.id);
    if (!plan || Math.hypot(plan.x - one.x, plan.z - one.z) > 4) { plans.set(one.spawn.id, (plan = { key, route: [], x: to.x, z: to.z, since: 0, fury: 0 })); one.x = to.x; one.z = to.z; }
    // Z zagrody wychodzi się prosto na plac, bo bramkę otwierają strażnicy.
    if (plan.key !== key) { const leaving = plan.key.startsWith("held") && place === "guest"; plan.key = key; plan.route = leaving ? [world({ x: PEN.x + PEN.half + 1, z: PEN.z + 1 }), ...route(world({ x: PEN.x + PEN.half + 1, z: PEN.z + 1 }), to)] : route(one, to); }
    if (follow(one, plan, 1.3, dt)) {
      one.asleep = night;
      if (night) one.heading = ruin.turn; else turn(one, distance(one, scene.player) < 5 ? scene.player : place === "held" ? ruin.toWorld(PEN.x, PEN.z + 50) : middle, dt);
    }
    plan.x = one.x;
    plan.z = one.z;
    return true;
  };

  return {
    away: (p) => distance(p, middle), route,
    guide(one, dt, scene) {
      if (one.spawn.captive !== undefined) return guideCaptive(one, one.spawn.captive, dt, scene);
      const person = one.spawn.person!, { kind, role } = people[person]!, warrior = role === "warrior", { player } = scene;
      let plan = plans.get(one.spawn.id);
      // Kto dopiero się pojawił albo wrócił z daleka, od razu jest tam, gdzie powinien o tej porze.
      const fresh = !plan || Math.hypot(plan.x - one.x, plan.z - one.z) > 4;
      if (!plan || fresh) plans.set(one.spawn.id, (plan = { key: "", route: [], x: one.x, z: one.z, since: 0, fury: 0 }));
      if (one.hurt > 0.5) plan.fury = FURY.time;
      plan.fury = Math.max(0, plan.fury - dt);
      plan.since += dt;
      const keep = () => { plan.x = one.x; plan.z = one.z; return true; };
      const head = (key: string, to: Point) => { if (plan.key !== key) { plan.key = key; plan.route = route(one, to); plan.since = 0; } };
      const target = scene.angry && scene.prey && distance(player, middle) < (plan.fury > 0 ? FURY.reach : GUARDED);
      one.asleep = false;
      one.job = undefined;
      if (warrior && target) {
        one.peace = false;
        // Z bliska walczy jak każde stworzenie, a zza chat dobiega drogą, żeby nie utknąć na ścianie.
        const fighting = one.mood === "alert" || one.mood === "chase" || one.mood === "lunge" || one.mood === "retreat";
        if (fighting || (distance(one, player) < 16 && clear(one, player))) {
          if (!fighting) { one.mood = "alert"; one.time = 0; one.aware = 1; }
          plan.key = "";
          // Nie wchodzą na siebie: każdy odsuwa się od najbliższego towarzysza.
          for (const [id, mate] of plans) {
            const dx = one.x - mate.x, dz = one.z - mate.z, near = Math.hypot(dx, dz);
            if (id === one.spawn.id || near >= 1.5) continue;
            const angle = near > 0.05 ? Math.atan2(dx, dz) : person, aside = { x: one.x + Math.sin(angle) * dt * 2.4, z: one.z + Math.cos(angle) * dt * 2.4 };
            if (open(aside)) { one.x = aside.x; one.z = aside.z; }
          }
          keep();
          return false;
        }
        if (plan.since > 1 || plan.key !== "hunt") { plan.key = ""; head("hunt", { x: player.x, z: player.z }); }
        one.mood = "calm";
        one.aware = 1;
        follow(one, plan, RUN, dt);
        return keep();
      }
      one.peace = !scene.angry || !warrior;
      one.mood = "calm";
      one.aware = 0;
      const beast = scene.beasts.filter((o) => distance(o, middle) < BEAST_NEAR).sort((a, b) => distance(a, one) - distance(b, one))[0];
      if (warrior && beast && !scene.alarm) {
        const near = distance(one, beast);
        if (near < 2.6) { turn(one, beast, dt); plan.key = ""; scene.scare(beast); return keep(); }
        if (plan.since > 0.8 || plan.key !== "beast") { plan.key = ""; head("beast", { x: beast.x, z: beast.z }); }
        follow(one, plan, RUN + 1, dt);
        return keep();
      }
      const hiding = scene.alarm || (!warrior && (Boolean(beast) || scene.angry));
      if (hiding) {
        head("hide", world(bedOf(person)));
        if (follow(one, plan, RUN, dt)) turn(one, middle, dt);
        return keep();
      }
      // W gniewie strażnicy czekają przy bramie i patrzą na napastnika.
      const planned = warrior && scene.angry ? taskOf(1 + ((person - 1) % 2), 12 * 60, scene.day) : taskOf(person, scene.minute, scene.day), task: Task = planned === SEA ? { ...sea, look: ruin.toWorld(0, 300), pose: "work", job: "fish" } : { ...world(planned), look: world(planned.look), pose: planned.pose };
      if (fresh) { one.x = task.x; one.z = task.z; plan.key = `${task.x},${task.z}`; plan.route = []; }
      head(`${task.x},${task.z}`, task);
      const beside = distance(one, player) < 2.4, sleeping = task.pose === "sleep" && !plan.route.length;
      // Kto kogoś spotka po drodze, ten przystaje i patrzy na niego.
      if (beside && !sleeping && !scene.angry) { turn(one, player, dt); return keep(); }
      if (follow(one, plan, kind === "chief" ? 1 : role === "child" ? 2.4 : 1.35, dt)) {
        if (sleeping) { const out = wayOutOf(people[person]!.hut), door = ruin.toWorld(out[0] * 50, out[1] * 50), zero = ruin.toWorld(0, 0); one.asleep = true; one.heading = Math.atan2(door.x - zero.x, door.z - zero.z); }
        else {
          turn(one, warrior && scene.angry ? player : task.look, dt);
          // Przy pracy ruszają się ręce, choć nogi stoją prawie w miejscu.
          if (task.pose === "work") { one.job = task.job; one.stride += dt * WORK_BEAT; }
        }
      }
      return keep();
    },
  };
}
