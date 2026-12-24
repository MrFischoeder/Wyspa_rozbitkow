import type { Point } from "./hex";

// Krew: krople lecące z rany, ślady na ziemi i kałuże tam, gdzie ranny stoi. Bez Three.js. Tego nie ma w zapisie: po wczytaniu gry ślady zaczynają się od nowa.

export const BLOOD = {
  /** Najwięcej śladów naraz i ile sekund je widać. Deszcz zmywa je szybciej. */
  most: 320, lasts: 420, rain: 5,
  /** Co ile metrów ranny zostawia ślad i co ile sekund kapie z rany. */
  step: 1.2, drip: 0.42,
  /** Kałuża pod stojącym: od jakiego promienia, do jakiego i jak szybko rośnie, w metrach na sekundę. */
  pool: [0.12, 0.5, 0.03],
  gravity: 9,
} as const;

/** Ślad na ziemi. `size` to promień, a `left` to część życia, która mu została. */
export interface Stain extends Point { y: number; size: number; turn: number; left: number }
export interface Drop extends Point { y: number; vx: number; vy: number; vz: number; size: number }
/** Kto krwawi: miejsce stóp, wysokość rany i rozmiar ciała. */
export interface Bleeder extends Point { id: string; y: number; wound: number; size: number; speed: number }

interface Trail { at: Point; still: number; pool: Stain | null; next: number; seen: boolean }

export function createBlood(rng: () => number = Math.random) {
  const stains: Stain[] = [], drops: Drop[] = [], trails = new Map<string, Trail>();
  const leave = (at: Point, y: number | null, size: number): Stain | null => {
    if (y === null) return null;
    const stain = { x: at.x, z: at.z, y, size, turn: rng() * Math.PI * 2, left: 1 };
    stains.push(stain);
    if (stains.length > BLOOD.most) stains.shift();
    return stain;
  };
  const spill = (from: Bleeder, push: number) => {
    if (drops.length > 60) return;
    const angle = rng() * Math.PI * 2, out = push * (0.4 + rng() * 0.6);
    drops.push({ x: from.x + Math.sin(angle) * 0.2 * from.size, y: from.y + from.wound, z: from.z + Math.cos(angle) * 0.2 * from.size, vx: Math.sin(angle) * out, vy: push * rng() * 0.8, vz: Math.cos(angle) * out, size: 0.028 + rng() * 0.022 });
  };
  return {
    stains, drops,
    /** Krew tryska w chwili ciosu. */
    burst(from: Bleeder) { for (let i = 0; i < 9; i++) spill(from, 1.6); },
    /** `floor` podaje wysokość ziemi (null na wodzie, na której nic nie zostaje), a `wet` mówi, że pada deszcz. */
    update(dt: number, bleeders: readonly Bleeder[], floor: (at: Point) => number | null, wet = false) {
      const fade = (dt / BLOOD.lasts) * (wet ? BLOOD.rain : 1);
      for (const one of stains) one.left -= fade;
      for (let i = stains.length - 1; i >= 0; i--) if (stains[i]!.left <= 0) stains.splice(i, 1);
      for (const trail of trails.values()) trail.seen = false;
      for (const one of bleeders) {
        let trail = trails.get(one.id);
        if (!trail) trails.set(one.id, (trail = { at: { x: one.x, z: one.z }, still: 0, pool: null, next: 0, seen: true }));
        trail.seen = true;
        const gone = Math.hypot(one.x - trail.at.x, one.z - trail.at.z);
        if (gone > BLOOD.step) {
          // Kropla spada trochę obok drogi, więc ślad wygląda jak ślad, a nie jak linia. Po wielkim skoku (np. po wczytaniu) nie ma go wcale.
          if (gone < 8) leave({ x: one.x + (rng() - 0.5) * 0.4, z: one.z + (rng() - 0.5) * 0.4 }, floor(one), (0.09 + rng() * 0.09) * Math.sqrt(one.size));
          Object.assign(trail, { at: { x: one.x, z: one.z }, still: 0, pool: null });
        } else if (one.speed < 0.2) {
          trail.still += dt;
          if (trail.still > 0.8) {
            const [least, most, grows] = BLOOD.pool, scale = Math.sqrt(one.size);
            if (!trail.pool || trail.pool.left <= 0) trail.pool = leave(one, floor(one), least * scale);
            // Świeża krew dopływa, więc kałuża pod rannym nie znika.
            if (trail.pool) Object.assign(trail.pool, { size: Math.min(most * scale, trail.pool.size + grows * dt), left: 1 });
          }
        }
        trail.next -= dt;
        if (trail.next <= 0) { trail.next = BLOOD.drip * (0.6 + rng() * 0.8); spill(one, 0.35); }
      }
      for (const [id, { seen }] of trails) if (!seen) trails.delete(id);
      for (let i = drops.length - 1; i >= 0; i--) {
        const one = drops[i]!, ground = floor(one);
        one.vy -= BLOOD.gravity * dt;
        one.x += one.vx * dt; one.y += one.vy * dt; one.z += one.vz * dt;
        if (one.y > (ground ?? 0)) continue;
        drops.splice(i, 1);
        // Krople, które spadają do kałuży albo tuż obok innego śladu, tylko go powiększają.
        const near = stains.find((stain) => Math.hypot(stain.x - one.x, stain.z - one.z) < Math.max(0.2, stain.size));
        if (!near) leave(one, ground, one.size * 1.7);
      }
    },
    clear() { stains.length = drops.length = 0; trails.clear(); },
  };
}
export type Blood = ReturnType<typeof createBlood>;
