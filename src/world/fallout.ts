import { crater } from "../game/eruption";
import type { Point } from "./hex";

// Kamienie, które spadają podczas erupcji. Czysta matematyka, bez Three.js.

/** Czerwony krąg ostrzega `warn` sekund przed upadkiem, a sam kamień widać przez ostatnie `drop` sekund. `radius` to promień kręgu. */
export const FALL = { warn: 2.6, drop: 1.3, height: 75, slant: 30, radius: 2 };

export interface Rock extends Point {
  /** Wysokość miejsca, w które spadnie. */
  y: number;
  /** Ile sekund zostało do upadku. */
  left: number;
  /** Kamień, który trafi w dom gracza. Szkodę policzyły już zasady. */
  house?: true;
}

/** Gdzie jest teraz kamień. Nadlatuje skosem od strony krateru. Null, póki widać tylko krąg. */
export function rockAt({ x, y, z, left }: Rock): { x: number; y: number; z: number } | null {
  if (left > FALL.drop) return null;
  const t = left / FALL.drop, away = Math.hypot(crater.x - x, crater.z - z) || 1;
  return { x: x + ((crater.x - x) / away) * t * FALL.slant, y: y + t * FALL.height, z: z + ((crater.z - z) / away) * t * FALL.slant };
}

export interface Sky {
  at: Point;
  /** Co ile sekund ma spaść kolejny kamień. Null, gdy wulkan nie wybucha albo nic tu nie doleci. */
  pause: number | null;
  random: () => number;
  /** Gracz pracuje i nie może uskoczyć, więc nic w niego nie celuje. */
  idle?: boolean;
  /** Wysokość miejsca upadku albo null, gdy kamień nie może tam spaść, na przykład na dom. */
  ground(p: Point): number | null;
}

/** Posuwa kamienie o `dt` sekund, dokłada nowe i zwraca te, które właśnie spadły. */
export function createFallout() {
  let rocks: Rock[] = [], wait = 1.5;
  return {
    rocks: (): readonly Rock[] => rocks,
    strike(at: Point & { y: number }) { rocks.push({ ...at, left: FALL.warn, house: true }); },
    step(dt: number, { at, pause, random, idle = false, ground }: Sky): Rock[] {
      for (const rock of rocks) rock.left -= dt;
      const landed = rocks.filter(({ left }) => left <= 0);
      rocks = rocks.filter(({ left }) => left > 0);
      if (pause === null) { wait = 1.5; return landed; }
      wait -= dt;
      if (wait > 0) return landed;
      wait += pause * (0.6 + random() * 0.8);
      // Co czwarty kamień leci prosto w gracza, więc trzeba się ruszać. Reszta spada dookoła.
      const aimed = random() < 0.25 && !idle, angle = random() * Math.PI * 2, away = aimed ? random() * 1.2 : 4 + random() * 16;
      const spot = { x: at.x + Math.sin(angle) * away, z: at.z + Math.cos(angle) * away }, y = ground(spot);
      if (y !== null) rocks.push({ ...spot, y, left: FALL.warn });
      return landed;
    },
  };
}

/** Jak wyraźnie widać we mgle coś, co jest tyle metrów stąd: 1 z bliska, 0 tam, gdzie góra już całkiem znikła. */
export const clearAt = (away: number, { near, far }: { near: number; far: number }): number => Math.min(1, Math.max(0, (far - away) / Math.max(1, far - near)));
