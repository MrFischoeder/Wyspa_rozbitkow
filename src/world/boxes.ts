import type { Point } from "./hex";

// Którą rzecz gracz ma na myśli i które skrzynie stoją otwarte. Bez Three.js, nie w zapisie.

/** O tyle „dalej” liczy się rzecz za plecami niż ta na wprost, w metrach. */
const ASIDE = 1.3;
/** Pojemnik wygrywa z drzewem i innymi rzeczami, gdy różnica jest nie większa niż tyle metrów. */
export const BOX_FIRST = 0.35;
/** Jak dobrze coś pasuje do spojrzenia: odległość od brzegu rzeczy, a do niej kara za patrzenie w bok. Im mniej, tym lepiej. */
export function gaze(from: Point, way: Point, thing: Point & { radius: number }): number {
  const dx = thing.x - from.x, dz = thing.z - from.z, away = Math.hypot(dx, dz), ahead = away > 0.01 ? (dx * way.x + dz * way.z) / (away * (Math.hypot(way.x, way.z) || 1)) : 1;
  return Math.max(0, away - thing.radius) + ((1 - ahead) / 2) * 2 * ASIDE;
}

/** Po takim czasie bez gracza w pobliżu otwarta skrzynia się zamyka, w milisekundach prawdziwego czasu. */
export const LID = { shut: 3 * 60_000, near: 8 };
/** Otwarte wieka. Skrzynię poznaje się po miejscu, więc przestawiona jest zamknięta. */
export function createLids(shut = LID.shut) {
  const lifted = new Map<string, number>();
  const key = ({ x, z, level }: Point & { level?: number }) => `${x.toFixed(2)}|${z.toFixed(2)}|${level ?? 0}`;
  return {
    isOpen: (place: Point & { level?: number }) => lifted.has(key(place)),
    /** Zwraca prawdę, gdy skrzynia była zamknięta. */
    open(place: Point & { level?: number }, now: number): boolean {
      const before = lifted.has(key(place));
      lifted.set(key(place), now);
      return !before;
    },
    /** Zwraca prawdę, gdy któraś skrzynia właśnie się zamknęła. */
    update(now: number, near: readonly (Point & { level?: number })[]): boolean {
      for (const one of near) if (lifted.has(key(one))) lifted.set(key(one), now);
      const late = [...lifted].filter(([, seen]) => now - seen >= shut);
      for (const [one] of late) lifted.delete(one);
      return late.length > 0;
    },
    count: () => lifted.size,
  };
}
