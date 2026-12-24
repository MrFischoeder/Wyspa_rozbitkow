import type { ItemId } from "../game/data/items";
import type { CreatureId } from "../game/data/creatures";

// Lot pocisków i pomoc w celowaniu. Bez Three.js.

export interface Spot { x: number; y: number; z: number }
/** Pocisk w locie. */
export interface Flight extends Spot {
  itemId: ItemId;
  vx: number; vy: number; vz: number;
  gravity: number;
  /** Naciąg od 0 do 1. */
  draw: number;
  /** Przebyta droga i jej granica: lina harpuna albo zwykły zasięg. */
  gone: number;
  range: number;
  wear?: number;
  burns?: number;
}
/** Kula, w którą można trafić. */
export interface Mark extends Spot { r: number }

/** Gdzie jest środek ciała i jak jest duże. */
const bodies: Partial<Record<CreatureId, readonly [number, number]>> = {
  wildBoar: [0.55, 0.8], jaguar: [0.65, 0.85], crocodile: [0.35, 1.05], monitor: [0.3, 0.75], bat: [0.2, 0.6], giantSpider: [0.5, 0.85],
  skeleton: [1.05, 0.75], zombie: [1.05, 0.8], mummy: [1.05, 0.8], cannibal: [1.05, 0.72], cannibalBrute: [1.1, 0.8], reefShark: [0, 1.2], viper: [0.15, 0.6],
};
export const bodyOf = (kind: CreatureId) => bodies[kind] ?? [0.5, 0.7];

/** Prędkość początkowa, przy której pocisk przeleci przez cel. Gdy cel jest za daleko, leci pod kątem 45 stopni. */
export function launch(from: Spot, to: Spot, speed: number, gravity: number): { vx: number; vy: number; vz: number } {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, flat = Math.hypot(dx, dz), away = Math.hypot(flat, dy) || 1;
  if (gravity <= 0 || flat < 0.01) return { vx: (dx / away) * speed, vy: (dy / away) * speed, vz: (dz / away) * speed };
  const root = speed ** 4 - gravity * (gravity * flat * flat + 2 * dy * speed * speed);
  const angle = root < 0 ? Math.PI / 4 : Math.atan2(speed * speed - Math.sqrt(root), gravity * flat);
  return { vx: (dx / flat) * Math.cos(angle) * speed, vy: Math.sin(angle) * speed, vz: (dz / flat) * Math.cos(angle) * speed };
}

/** Przesuwa pocisk. Zwraca trafiony cel, "stop", gdy w coś uderzył albo skończyła się lina, a null, gdy leci dalej. */
export function fly<T extends Mark>(one: Flight, dt: number, solid: (x: number, y: number, z: number) => boolean, marks: readonly T[]): T | "stop" | null {
  const steps = Math.max(1, Math.ceil((Math.hypot(one.vx, one.vy, one.vz) * dt) / 0.25)), part = dt / steps;
  for (let i = 0; i < steps; i++) {
    one.vy -= one.gravity * part;
    const next = { x: one.x + one.vx * part, y: one.y + one.vy * part, z: one.z + one.vz * part };
    const hit = marks.find((mark) => Math.hypot(mark.x - next.x, mark.y - next.y, mark.z - next.z) < mark.r);
    if (hit) return hit;
    // Zostaje tuż przed przeszkodą, więc da się go podnieść.
    if (solid(next.x, next.y, next.z)) return "stop";
    one.gone += Math.hypot(next.x - one.x, next.y - one.y, next.z - one.z);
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
