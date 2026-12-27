import { wake, type Animal } from "../world/creatures";
import { idsOf } from "./key";
import { SHARKS } from "./sharks";
import type { Row } from "./wild";

// Zwierzęta wspólnej wyspy na telefonie. Serwer mówi kilka razy na sekundę, gdzie są, a tutaj płynnie do tych miejsc idą.

interface Known { one: Animal; to: { x: number; z: number; heading: number; lift: number } }

export function createBeasts() {
  const all = new Map<number, Known>();
  return {
    /** Przyjmuje wiersze, które się zmieniły, i numery zwierząt, których już nie widać. */
    take(rows: readonly Row[], gone: readonly number[]): void {
      for (const key of gone) all.delete(key);
      for (const [key, kind, x, z, heading, mood, lift, aware, hurt, act, onMe] of rows) {
        let known = all.get(key);
        if (!known) { all.set(key, (known = { one: { ...wake({ ...idsOf(key), kind, x, z }), heading, lift, mood, time: mood === "dead" ? 0.6 : 0 }, to: { x, z, heading, lift } })); }
        const { one } = known;
        if (one.mood !== mood) { one.mood = mood; one.time = 0; }
        if (hurt && one.hurt < 0.3) one.hurt = 1;
        one.aware = aware;
        one.rival = onMe ? 0 : 1;
        one.climb = act ? { act, time: 0, span: 1, from: { x, z, up: lift }, seat: { x, z, y: lift, turn: 0 } as never, calm: 0 } : undefined;
        known.to = { x, z, heading, lift };
      }
    },
    /** `wave` to wysokość fali: razem z nią unosi się rekin, którego wiersz podaje głębokość. */
    step(dt: number, wave: (x: number, z: number) => number): void {
      for (const { one, to } of all.values()) {
        const inSea = one.spawn.zone === SHARKS;
        const dx = to.x - one.x, dz = to.z - one.z, gap = Math.hypot(dx, dz), share = gap > 9 ? 1 : Math.min(1, dt * 9), moved = gap > 9 ? 0 : gap * share, turn = to.heading - one.heading;
        one.x += dx * share;
        one.z += dz * share;
        if (inSea) { one.y = (one.y ?? to.lift) + (to.lift + wave(one.x, one.z) - (one.y ?? to.lift)) * Math.min(1, dt * 6); one.lift = 0; }
        else one.lift += (to.lift - one.lift) * Math.min(1, dt * 9);
        one.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 10);
        // Tempo wygładzone, żeby nogi nie szarpały między wiadomościami.
        one.speed += (moved / Math.max(dt, 0.001) - one.speed) * Math.min(1, dt * 7);
        if (one.speed < 0.08) one.speed = 0;
        one.stride += moved * 2.6;
        one.time += dt;
        one.hurt = Math.max(0, one.hurt - dt * 3);
      }
    },
    /** Zwierzęta na lądzie i osobno rekiny, bo rządzą nimi inne zasady. */
    near: (): Animal[] => [...all.values()].flatMap(({ one }) => (one.spawn.zone === SHARKS ? [] : [one])),
    sharks: (): Animal[] => [...all.values()].flatMap(({ one }) => (one.spawn.zone === SHARKS ? [one] : [])),
    clear: () => all.clear(),
  };
}
