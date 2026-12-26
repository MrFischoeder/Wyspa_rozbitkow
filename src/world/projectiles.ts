import type { ItemId } from "../game/data/items";
import type { CreatureId } from "../game/data/creatures";

// Lot pocisków i pomoc w celowaniu. Bez Three.js.

export interface Spot { x: number; y: number; z: number }
/** Pocisk w locie. */
export interface Flight extends Spot {
  itemId: ItemId;
  vx: number; vy: number; vz: number;
  gravity: number;
  /** Tyle metrów leci prosto, a dopiero potem opada. */
  straight: number;
  /** Naciąg od 0 do 1. */
  draw: number;
  /** Przebyta droga i jej granica: lina harpuna albo zwykły zasięg. */
  gone: number;
  range: number;
  /** Jak mocno hamuje go woda, na metr drogi pod powierzchnią. Harpun i podwodna kusza są do niej zrobione. */
  drag?: number;
  wear?: number;
  make?: "obsidian" | "metal";
  burns?: number;
}
/** Zwykła strzała albo włócznia traci w wodzie mniej więcej połowę prędkości na 9 metrach, a wolniejsza niż `SPENT` już tylko opada. */
export const WATER_DRAG = 0.075;
const SPENT = 4;
/** Kula, w którą można trafić. */
export interface Mark extends Spot { r: number }

/** Gdzie jest środek ciała i jak jest duże. */
const bodies: Partial<Record<CreatureId, readonly [number, number]>> = {
  wildBoar: [0.55, 0.8], jaguar: [0.65, 0.85], crocodile: [0.35, 1.05], monitor: [0.3, 0.75], bat: [0.2, 0.6], giantSpider: [0.5, 0.85],
  skeleton: [1.05, 0.75], zombie: [1.05, 0.8], mummy: [1.05, 0.8], cannibal: [1.05, 0.72], cannibalBrute: [1.1, 0.8], reefShark: [0, 1.2], viper: [0.15, 0.6],
  crab: [0.15, 0.45], turtle: [0.25, 0.55], parrot: [0.3, 0.45], capybara: [0.4, 0.65], monkey: [0.45, 0.55],
};
export const bodyOf = (kind: CreatureId) => bodies[kind] ?? [0.5, 0.7];

/** Prędkość początkowa. Pocisk leci prosto, a gdy cel jest dalej niż `straight`, celuje się tyle wyżej, ile pocisk po drodze opadnie. Bez `gravity` zawsze prosto w cel. */
export function launch(from: Spot, to: Spot, speed: number, gravity: number, straight = 0): { vx: number; vy: number; vz: number } {
  const dx = to.x - from.x, dz = to.z - from.z, flat = Math.hypot(dx, dz);
  let dy = to.y - from.y;
  for (let i = 0; i < 6 && gravity > 0; i++) {
    const late = Math.max(0, Math.hypot(flat, dy) - straight) / speed;
    // Wyżej niż pod kątem 45 stopni nie ma sensu rzucać.
    dy = Math.min(to.y - from.y + (gravity * late * late) / 2, Math.max(flat, to.y - from.y));
  }
  const away = Math.hypot(flat, dy) || 1;
  return { vx: (dx / away) * speed, vy: (dy / away) * speed, vz: (dz / away) * speed };
}

/** Przesuwa pocisk. Zwraca trafiony cel, "stop", gdy w coś uderzył albo skończyła się lina, a null, gdy leci dalej. */
export function fly<T extends Mark>(one: Flight, dt: number, solid: (x: number, y: number, z: number) => boolean, marks: readonly T[]): T | "stop" | null {
  const steps = Math.max(1, Math.ceil((Math.hypot(one.vx, one.vy, one.vz) * dt) / 0.25)), part = dt / steps;
  for (let i = 0; i < steps; i++) {
    if (one.gone >= one.straight) one.vy -= one.gravity * part;
    const next = { x: one.x + one.vx * part, y: one.y + one.vy * part, z: one.z + one.vz * part };
    const hit = marks.find((mark) => Math.hypot(mark.x - next.x, mark.y - next.y, mark.z - next.z) < mark.r);
    if (hit) return hit;
    // Zostaje tuż przed przeszkodą, więc da się go podnieść.
    if (solid(next.x, next.y, next.z)) return "stop";
    const step = Math.hypot(next.x - one.x, next.y - one.y, next.z - one.z);
    one.gone += step;
    if (one.drag && next.y < 0) {
      const slow = Math.exp(-one.drag * step);
      one.vx *= slow;
      one.vy *= slow;
      one.vz *= slow;
      if (Math.hypot(one.vx, one.vy, one.vz) < SPENT) { Object.assign(one, next); return "stop"; }
    }
    Object.assign(one, next);
    if (one.gone > one.range) return "stop";
  }
  return null;
}

/** Cel najbliżej celownika. Na telefonie trudno trafić co do piksela, więc wystarczy mierzyć obok. */
export function aimedAt<T extends Mark>(eye: Spot, way: Spot, marks: readonly T[], range: number): T | null {
  let best: T | null = null, closest = 1;
  for (const mark of marks) {
    const dx = mark.x - eye.x, dy = mark.y - eye.y, dz = mark.z - eye.z, along = dx * way.x + dy * way.y + dz * way.z;
    if (along < 0.5 || along > range) continue;
    const off = Math.hypot(dx - way.x * along, dy - way.y * along, dz - way.z * along) / (mark.r * 0.9 + along * 0.035);
    if (off < closest) { closest = off; best = mark; }
  }
  return best;
}

/** Punkt pod celownikiem: pierwsza przeszkoda na drodze wzroku albo miejsce daleko z przodu. */
export function lineOfSight(eye: Spot, way: Spot, from: number, to: number, solid: (x: number, y: number, z: number) => boolean): Spot {
  const at = (d: number) => ({ x: eye.x + way.x * d, y: eye.y + way.y * d, z: eye.z + way.z * d });
  for (let d = from; d < to; d += 0.4) { const p = at(d); if (solid(p.x, p.y, p.z)) return p; }
  return at(to);
}
