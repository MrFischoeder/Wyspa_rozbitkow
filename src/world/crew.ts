import { captives } from "../game/data/captives";
import { CREW } from "../game/data/crew";
import { bedOf, granaryOf, present, roofs, workplaces } from "../game/crew";
import type { GameState, Position, Worker } from "../game/state";
import { type FolkJob, WORK_BEAT } from "../models/folkMoves";
import type { Animal, Spawn } from "./creatures";
import type { Point } from "./hex";
import { REACH, WALK_SPEED, type Walker } from "./walker";

// Pracownicy na oczach gracza: gdzie kto jest o danej porze i którędy idzie. Bez Three.js.
// Wyniki pracy liczą zasady (`crew.ts` w `src/game`), a tu ludzie tylko chodzą tam, gdzie właśnie pracują.

/** Tak wysoko nad podłogą leży ktoś w łóżku. */
const BED = 0.2;
const PACE = 1.4, HOP = 0.5, LOOKED = 3500, FRESH = 12;
interface Task extends Point { pose: "stand" | "work" | "sleep"; look: Point; job?: FolkJob; carries?: boolean; /** Łóżko i jego obrót. */ along?: number }
interface Plan { key: string; task: Task; route: Point[]; x: number; z: number; minute: number }

export interface Crew {
  /** Ludzie, których trzeba dołożyć do stworzeń, gdy spichlerz stanie w nowym miejscu. */
  spawns(state: GameState): Spawn[];
  guide(one: Animal, dt: number, state: GameState, player: Position): void;
  /** Droga z omijaniem drzew, budowli i ścian. Null, gdy nie da się dojść. */
  route(from: Point, to: Point): Point[] | null;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export function createCrew(walker: Walker, dry: (p: Point) => boolean): Crew {
  /** Czy da się przejść prosto między dwoma bliskimi punktami, tak jak chodzi gracz. */
  const passes = (from: Point, to: Point): boolean => {
    const away = distance(from, to), next = walker.step({ x: from.x, z: from.z }, { x: (to.x - from.x) / away, z: (to.z - from.z) / away }, away / WALK_SPEED);
    return distance(next, to) < 0.12 && !next.level && dry(next);
  };
  const straight = (from: Point, to: Point): boolean => {
    const steps = Math.ceil(distance(from, to) / HOP);
    for (let i = 0; i < steps; i++) {
      const at = (n: number) => ({ x: from.x + ((to.x - from.x) * n) / steps, z: from.z + ((to.z - from.z) * n) / steps });
      if (!passes(at(i), at(i + 1))) return false;
    }
    return true;
  };
  const route = (from: Point, to: Point): Point[] | null => {
    if (distance(from, to) < 0.05 || straight(from, to)) return [to];
    // Szukanie drogi po siatce co pół metra, zaczętej w miejscu, z którego ktoś rusza.
    const key = (i: number, j: number) => (i + 500) * 1000 + j + 500, spot = (i: number, j: number) => ({ x: from.x + i * HOP, z: from.z + j * HOP });
    const nodes = new Map<number, { i: number; j: number; cost: number; before: number; done: boolean }>([[key(0, 0), { i: 0, j: 0, cost: 0, before: -1, done: false }]]);
    // Kolejka w kubełkach co ćwierć metra, bo zwykłe szukanie najmniejszego byłoby za wolne.
    const queue: number[][] = [], push = (id: number, value: number) => { (queue[Math.floor(value * 4)] ??= []).push(id); };
    push(key(0, 0), distance(from, to) * 1.2);
    for (let level = 0, looked = 0; level < queue.length && looked < LOOKED;) {
      const id = queue[level]?.pop();
      if (id === undefined) { level++; continue; }
      const one = nodes.get(id)!;
      if (one.done) continue;
      one.done = true;
      looked++;
      const here = spot(one.i, one.j);
      if (distance(here, to) < HOP * 1.5 && (distance(here, to) < 0.05 || passes(here, to))) {
        const path = [to];
        for (let at = id; at >= 0; at = nodes.get(at)!.before) { const { i, j } = nodes.get(at)!; path.unshift(spot(i, j)); }
        // Zygzak po kratkach prostuje się tam, gdzie da się iść na wprost.
        const short = [path[0]!];
        for (let at = 0; at < path.length - 1;) { let next = Math.min(path.length - 1, at + 14); while (next > at + 1 && !straight(path[at]!, path[next]!)) next--; short.push(path[next]!); at = next; }
        return short.slice(1);
      }
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const i = one.i + di, j = one.j + dj, next = key(i, j), cost = one.cost + Math.hypot(di, dj) * HOP, known = nodes.get(next);
        if (Math.abs(i) > 400 || Math.abs(j) > 400 || (known && (known.done || known.cost <= cost)) || !passes(here, spot(i, j))) continue;
        nodes.set(next, { i, j, cost, before: id, done: false });
        push(next, Math.max(level / 4, cost + distance(spot(i, j), to) * 1.2));
      }
    }
    return null;
  };

  /** Wolne miejsce obok celu, od strony spichlerza. Każdy staje trochę z innej strony. */
  const beside = (to: Point, from: Point, side: number, away = 1.5): Point => {
    const angle = Math.atan2(from.x - to.x, from.z - to.z) + side;
    return walker.arrival({ x: to.x + Math.sin(angle) * away, z: to.z + Math.cos(angle) * away });
  };
  /** Klatki i sieci stoją w wodzie, więc zatrzymuje się na brzegu. */
  const reachable = (to: Point, heart: Point): Point => { for (let t = 0; t < 1; t += 0.04) { const p = { x: to.x + (heart.x - to.x) * t, z: to.z + (heart.z - to.z) * t }; if (dry(p)) return p; } return heart; };
  const taskOf = (state: GameState, one: Worker, heart: Position): Task => {
    const crew = present(state), nth = crew.indexOf(one), { minute } = state, hour = minute / 60 - nth * 0.05;
    const own = bedOf(state, one.who), bed: (Point & { turn?: number }) | undefined = own ?? roofs(state)[nth], ring = (radius: number, at: Point = heart): Task => ({ ...beside(at, { x: at.x, z: at.z + 1 }, (nth / Math.max(3, crew.length)) * Math.PI * 2, radius), look: at, pose: "stand" });
    // Podczas najazdu wszyscy chowają się pod dachem.
    if (state.raid?.phase === "ashore") return bed ? { x: bed.x, z: bed.z, look: heart, pose: "stand" } : ring(1.6);
    if (hour < 6 || hour >= 21) return bed ? { x: bed.x, z: bed.z, look: bed, pose: "sleep", ...(own && { along: own.turn }) } : ring(1.6);
    const works = hour >= 7 && hour < 18 && one.sulk === 0 && one.job;
    const fires = works ? [] : workplaces(state, { ...one, job: "cook" });
    if (!works) return ring(fires[0] ? 2 : 1.8, fires[0] ?? heart);
    const places = workplaces(state, one), stage = Math.floor(minute / 45) + one.who * 3;
    if (one.job === "wood" && stage % 3) {
      // Dwie trzecie czasu przy drzewie, a potem z drewnem do składziku.
      const trees = walker.obstacles(heart).filter((o) => o.tree && distance(o, heart) < CREW.reach).sort((a, b) => distance(a, heart) - distance(b, heart)), tree = trees[(Math.floor(stage / 3) + one.who) % Math.min(8, trees.length || 1)];
      if (tree) return { ...beside(tree, heart, 0, tree.radius + 0.6), look: tree, pose: "work", job: "chop" };
    }
    const place = places[stage % places.length]!;
    // Przy składziku raz łupie kłody na pieńku, a raz je piłuje.
    const job: FolkJob = one.job === "wood" ? (Math.floor(stage / 3) % 2 ? "saw" : "split") : one.job === "garden" ? "hoe" : one.job === "cook" ? "stir" : one.job === "traps" ? "haul" : one.order === "plank" ? "saw" : one.order === "twine" || one.order === "rope" || one.order === "weave" || one.order === "canvas" ? "weave" : "hammer";
    const bench = job === "saw" || job === "split", spot = beside(reachable(place, heart), heart, one.who * 0.5 - 1, one.job === "traps" ? 1.2 : bench ? 2.6 : 1.6);
    // Pieniek i kozioł stoją obok celu, a nie w nim.
    const look = bench ? { x: spot.x + (place.z - spot.z), z: spot.z - (place.x - spot.x) } : place;
    return { ...spot, look, pose: one.idle ? "stand" : "work", job, carries: one.job === "wood" };
  };

  const plans = new Map<number, Plan>();
  let known = "";
  const turn = (one: Animal, to: Point, dt: number) => { const angle = Math.atan2(to.x - one.x, to.z - one.z) - one.heading; one.heading += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 7); };
  const nameOf = ({ x, z }: Point) => `${x.toFixed(1)},${z.toFixed(1)}`;
  return {
    route,
    spawns(state) {
      const heart = granaryOf(state);
      if (!heart || known === nameOf(heart)) return [];
      known = nameOf(heart);
      return captives.map(({ kind }, who) => ({ id: 900 + who, kind: kind === "villager" ? "worker" : "workerWoman", zone: heart.zone, captive: who, base: known, x: heart.x, z: heart.z }));
    },
    guide(one, dt, state, player) {
      const heart = granaryOf(state), worker = present(state).find(({ who }) => who === one.spawn.captive);
      one.peace = true;
      one.mood = "calm";
      one.aware = 0;
      one.asleep = false;
      one.y = undefined;
      one.job = undefined;
      one.hidden = !worker || !heart || one.spawn.base !== nameOf(heart);
      if (one.hidden || !worker || !heart) { plans.delete(one.spawn.captive!); return; }
      // Zmienia się coś tylko co kilka minut gry albo po nowym poleceniu.
      const key = `${state.raid?.phase}|${Math.floor(state.minute / 5)}|${worker.job}|${worker.order}|${worker.sulk > 0}|${worker.idle}|${state.buildings.length}|${state.houses.length}|${bedOf(state, worker.who)?.x}`;
      let plan = plans.get(worker.who);
      const late = !plan || Math.abs(state.minute - plan.minute) > FRESH || distance(plan, one) > 4;
      if (!plan || plan.key !== key) {
        const task = taskOf(state, worker, heart), moved = !plan || distance(plan.task, task) > 0.3;
        plan = { key, task, x: one.x, z: one.z, minute: state.minute, route: moved ? [] : plan!.route };
        if (moved && !late) {
          // Pod schronienie wchodzi się na końcu prosto, bo jego środek jest zasłonięty.
          const near = task.pose === "sleep" && (task.along !== undefined || !walker.homes().some((home) => home.cellAt(task) >= 0)) ? walker.arrival(task) : task, way = route(one, near);
          if (way) plan.route = near === task ? way : [...way, task];
          else if (distance(one, player) > 25) { one.x = task.x; one.z = task.z; }
          else plan.route = [task];
        }
        plans.set(worker.who, plan);
      }
      const { task } = plan;
      // Kogo gracz długo nie widział, ten jest już na miejscu.
      if (late) { one.x = task.x; one.z = task.z; plan.route = []; }
      const waits = distance(one, player) < REACH - 0.2 && !(task.pose === "sleep" && !plan.route.length);
      if (waits) turn(one, player, dt);
      else {
        for (let left = PACE * dt; left > 0 && plan.route.length;) {
          const to = plan.route[0]!, away = distance(one, to);
          if (away <= left) { one.x = to.x; one.z = to.z; left -= away; plan.route.shift(); continue; }
          turn(one, to, dt);
          one.x += ((to.x - one.x) / away) * left;
          one.z += ((to.z - one.z) / away) * left;
          one.speed = PACE;
          if (task.carries) one.job = "carry";
          one.stride += left * 2.6;
          left = 0;
        }
        if (!plan.route.length) {
          if (task.pose === "sleep") { one.asleep = true; if (task.along !== undefined) { one.heading = task.along + Math.PI / 2; one.y = walker.footing(task) + BED; } }
          else {
            turn(one, task.look, dt);
            if (task.pose === "work") { one.job = task.job; one.stride += dt * WORK_BEAT; }
          }
        }
      }
      plan.x = one.x;
      plan.z = one.z;
      plan.minute = state.minute;
    },
  };
}
