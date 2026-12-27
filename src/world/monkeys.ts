import type { Position } from "../game/state";
import { boughsOf, stretchOf } from "./boughs";
import type { Animal, Surroundings } from "./creatures";
import type { FieldItem } from "./fieldItems";
import type { Point } from "./hex";
import type { Walker } from "./walker";

// Małpy żyją na drzewach: siedzą na konarach, zwisają z nich głową w dół i skaczą z drzewa na drzewo. Czasem schodzą, przebiegają
// po trawie do następnego drzewa albo podbiegają do gracza i skaczą przed nim. Bez Three.js, a na ziemi rusza nimi `go` z `creatures.ts`.

/** Miejsce na drzewie: wysokość nad ziemią i kierunek od pnia. */
interface Seat extends Point { up: number; facing: number; tree: FieldItem }
export type Act = "sit" | "hang" | "leap" | "up" | "down" | "run" | "tease";
export interface Climbing { act: Act; time: number; /** Ile potrwa to zajęcie. */ span: number; from: Point & { up: number }; seat: Seat; /** Tyle sekund minie, zanim znów zaczepi gracza. */ calm: number }

export const TROOP = {
  /** Najdalszy skok i najdłuższy bieg po trawie do następnego drzewa. */
  leap: 9, dash: 16, runs: 4.4,
  /** Z tylu metrów zaczepia gracza, jak blisko podbiega i ile przed nim skacze. */
  notice: 15, near: 2.4, show: 3, every: 45,
} as const;

/** Miejsce na którymś konarze drzewa. Inne drzewa niż dżunglowe nie mają konarów, więc małpa trzyma się pnia. */
export function seatOn(tree: FieldItem, pick: number): Seat {
  const { x, z, scale, turn } = tree;
  if (tree.kind !== "tree") { const facing = pick * Math.PI * 2, out = tree.radius * 0.7 + 0.2; return { x: x + Math.sin(facing) * out, z: z + Math.cos(facing) * out, up: 1.9 * scale, facing, tree }; }
  const all = boughsOf(tree.id), { height, length, angle, lean } = all[Math.floor(pick * all.length) % all.length]!, facing = angle + turn, out = Math.sin(lean) * length * 0.62 * scale;
  return { x: x + Math.sin(facing) * out, z: z + Math.cos(facing) * out, up: (height + Math.cos(lean) * length * 0.62) * scale * stretchOf(tree.id) + 0.05, facing, tree };
}

export function createTroop(walker: Walker, rng: () => number, go: (one: Animal, to: Point, speed: number, dt: number, around: Surroundings) => boolean) {
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
  const treesBy = (p: Point, near: number, far: number, not?: FieldItem) => walker.treesBy(p, far).filter((tree) => tree !== not && distance(tree, p) >= near && !walker.crowded(tree));
  const start = (one: Animal, act: Act, span: number, seat = one.climb!.seat) => { one.climb = { act, time: 0, span, seat, from: { x: one.x, z: one.z, up: walker.footing(one) + one.lift }, calm: one.climb?.calm ?? 8 + rng() * TROOP.every }; };
  const settle = (one: Animal) => start(one, rng() < 0.4 ? "hang" : "sit", 2 + rng() * 6);
  /** Punkt na trawie pod siedzeniem. */
  const foot = ({ tree, facing }: Seat): Position => ({ x: tree.x + Math.sin(facing) * (tree.radius + 0.7), z: tree.z + Math.cos(facing) * (tree.radius + 0.7) });
  const place = (one: Animal, x: number, z: number, y: number) => { one.x = x; one.z = z; one.lift = Math.max(0, y - walker.footing(one)); };
  const heightOf = (seat: Seat) => seat.tree.y + seat.up;
  const jump = (one: Animal, away?: Point): boolean => {
    const { tree } = one.climb!.seat, near = treesBy(tree, 1.5, TROOP.leap, tree);
    if (!near.length) return false;
    // Spłoszona wybiera drzewo dalej od gracza.
    const next = away ? near.reduce((a, b) => (distance(b, away) > distance(a, away) ? b : a)) : near[Math.floor(rng() * near.length)]!, seat = seatOn(next, rng());
    start(one, "leap", 0.45 + distance(one, seat) * 0.055, seat);
    one.heading = Math.atan2(seat.x - one.x, seat.z - one.z);
    return true;
  };
  const dash = (one: Animal, from?: Point): boolean => {
    const found = treesBy(one, 0, TROOP.dash).filter((tree) => !from || distance(tree, from) > distance(one, from) * 0.8), tree = found[Math.floor(rng() * Math.min(found.length, 6))];
    if (!tree) return false;
    start(one, "run", 7, seatOn(tree, rng()));
    return true;
  };

  /** Prowadzi małpę. Fałsz oznacza, że nie ma tu drzew i małpa chodzi jak każde zwierzę. */
  return (one: Animal, dt: number, around: Surroundings): boolean => {
    if (!one.climb) {
      const near = treesBy(one, 0, TROOP.dash)[0];
      if (!near) return false;
      const seat = seatOn(near, rng());
      start(one, "sit", rng() * 5, seat);
      place(one, seat.x, seat.z, heightOf(seat));
      one.heading = seat.facing;
      // Miejsce powitania jest od razu na drzewie, więc nic nie skacze graczowi przed oczami.
    }
    const now = one.climb!, { player } = around, { seat, from } = now, grounded = now.act === "run" || now.act === "tease";
    // Cios albo hałas: na ziemi ucieka na drzewo, a z konaru skacze dalej.
    if (one.mood === "flee") {
      one.mood = "calm";
      now.calm = TROOP.every;
      if (grounded) { if (!dash(one, player)) { one.climb = undefined; return false; } } else if (now.act === "sit" || now.act === "hang") jump(one, player);
      return true;
    }
    now.time += dt;
    now.calm -= dt;
    const t = Math.min(1, now.time / now.span), done = t >= 1;
    if (!grounded && walker.crowded(seat.tree) && now.act !== "down") {
      // Drzewo ścięto: spada na trawę i szuka innego.
      start(one, "down", 0.6);
      return true;
    }
    switch (now.act) {
      case "sit": case "hang": {
        const swing = one.lift > 0 ? distance(one, player) : Infinity;
        if (now.act === "sit" && swing < 14) one.heading += Math.atan2(Math.sin(Math.atan2(player.x - one.x, player.z - one.z) - one.heading), Math.cos(Math.atan2(player.x - one.x, player.z - one.z) - one.heading)) * Math.min(1, dt * 3);
        if (!done) return true;
        const mood = rng();
        if (now.calm <= 0 && around.prey && swing < TROOP.notice) start(one, "down", 1.3);
        else if (mood < 0.62) { if (!jump(one)) start(one, "down", 1.3); }
        else if (mood < 0.8) start(one, "down", 1.3);
        else settle(one);
        return true;
      }
      case "leap":
        place(one, from.x + (seat.x - from.x) * t, from.z + (seat.z - from.z) * t, from.up + (heightOf(seat) - from.up) * t + Math.sin(t * Math.PI) * (0.5 + distance(from, seat) * 0.09));
        // Rozłożone ręce i nogi.
        one.speed = 3;
        one.stride = 1.5;
        if (done) { one.heading = seat.facing; settle(one); }
        return true;
      case "up": case "down": {
        const end = now.act === "up" ? { ...seat, y: heightOf(seat) } : { ...foot(seat), y: walker.footing(foot(seat)) };
        // Wzdłuż pnia, twarzą do niego.
        const side = Math.sin(t * Math.PI) * 0.6;
        place(one, from.x + (end.x - from.x) * t + (seat.tree.x - one.x) * side * dt, from.z + (end.z - from.z) * t + (seat.tree.z - one.z) * side * dt, from.up + (end.y - from.up) * t);
        one.heading = Math.atan2(seat.tree.x - one.x, seat.tree.z - one.z);
        one.speed = 2;
        one.stride += dt * 11;
        if (!done) return true;
        if (now.act === "up") return settle(one), true;
        one.lift = 0;
        if (now.calm <= 0 && around.prey && distance(one, player) < TROOP.notice) { now.calm = TROOP.every; start(one, "tease", 9); } else if (!dash(one)) start(one, "up", 1.1);
        return true;
      }
      case "run": {
        const to = foot(seat), left = distance(one, to);
        one.lift = 0;
        if (left < 0.5 || done) { if (left < 3) start(one, "up", 1.1); else if (!dash(one)) { one.climb = undefined; return false; } return true; }
        // Coś zagradza drogę: wybiera inne drzewo.
        if (!go(one, to, TROOP.runs, dt, around) && now.time > 0.4 && left > 1.4 && !dash(one)) { one.climb = undefined; return false; }
        else if (one.climb!.act === "run" && one.speed < 0.5 && left <= 1.4) start(one, "up", 1.1);
        return true;
      }
      case "tease": {
        const away = distance(one, player);
        if (done || !around.prey) { if (!dash(one, player)) start(one, "run", 7); return true; }
        if (away > TROOP.near && now.time < now.span - TROOP.show) { one.lift = 0; if (!go(one, player, TROOP.runs * 0.85, dt, around)) now.time = Math.max(now.time, now.span - TROOP.show); return true; }
        // Podskakuje i macha rękami tuż przed graczem.
        now.time = Math.max(now.time, now.span - TROOP.show);
        one.heading = Math.atan2(player.x - one.x, player.z - one.z);
        one.lift = Math.abs(Math.sin(now.time * 7)) * 0.38;
        one.speed = 3;
        one.stride += dt * 16;
        return true;
      }
    }
  };
}
