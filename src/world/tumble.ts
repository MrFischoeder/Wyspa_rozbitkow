import type { ItemId } from "../game/data/items";
import type { Spot } from "./projectiles";

// Odbijanie i toczenie się rzuconych i spadających rzeczy. Bez Three.js.

/** `bounce` mówi, ile prędkości zostaje po odbiciu, a `slide`, ile zostaje jej wzdłuż ziemi. `drag` to hamowanie toczącej się rzeczy w m/s². */
interface Stuff { radius: number; bounce: number; slide: number; drag: number }
const plain: Stuff = { radius: 0.08, bounce: 0.25, slide: 0.55, drag: 7 };
const stuffs: Partial<Record<ItemId, Stuff>> = {
  stone: { radius: 0.1, bounce: 0.38, slide: 0.72, drag: 4.5 },
  coconut: { radius: 0.14, bounce: 0.45, slide: 0.82, drag: 2.4 },
  stick: { radius: 0.05, bounce: 0.3, slide: 0.5, drag: 8 },
  torch: { radius: 0.06, bounce: 0.2, slide: 0.45, drag: 8 },
};
export const stuffOf = (id: ItemId): Stuff => stuffs[id] ?? plain;
/** Te rzeczy odbijają się i toczą. Strzały, bełty i włócznie wbijają się tam, gdzie trafią. */
export const tumbles = (id: ItemId): boolean => stuffs[id] !== undefined;

export const GRAVITY = 9.8;
/** Rzecz w ruchu. `roll` to obrót w radianach, liczony z przebytej drogi. */
export interface Tumbler extends Spot { itemId: ItemId; vx: number; vy: number; vz: number; roll: number; time: number }
export interface Around {
  /** Wysokość ziemi. */
  ground(x: number, z: number, y: number): number;
  /** Pień, ściana albo skała. */
  solid(x: number, y: number, z: number): boolean;
}

/** Po tylu sekundach rzecz zostaje tam, gdzie jest, choćby dalej się toczyła. */
const LIMIT = 9, STEP = 1 / 90, STILL = 0.35;

/** Przesuwa rzecz o `dt` sekund. Zwraca prawdę, gdy już leży. */
export function tumble(one: Tumbler, dt: number, { ground, solid }: Around): boolean {
  const { radius, bounce, slide, drag } = stuffOf(one.itemId);
  for (let left = dt; left > 1e-6; left -= STEP) {
    const part = Math.min(STEP, left);
    one.time += part;
    if (one.time > LIMIT) { one.y = ground(one.x, one.z, one.y); return true; }
    one.vy -= GRAVITY * part;
    let x = one.x + one.vx * part, y = one.y + one.vy * part, z = one.z + one.vz * part;
    // Odbicie od pnia albo ściany: osobno w obu kierunkach, więc rzecz może się o nią otrzeć.
    if (solid(x, y + 0.02, z) && !solid(one.x, one.y + 0.02, one.z)) {
      const wall = solid(x, y + 0.02, one.z), side = solid(one.x, y + 0.02, z);
      if (wall || !side) { one.vx *= -bounce; x = one.x; }
      if (side || !wall) { one.vz *= -bounce; z = one.z; }
    }
    const floor = ground(x, z, y) + radius;
    if (y <= floor) {
      // Kierunek prostopadły do ziemi z pochylenia terenu wokół.
      const nx = ground(x - 0.2, z, y) - ground(x + 0.2, z, y), nz = ground(x, z - 0.2, y) - ground(x, z + 0.2, y), size = Math.hypot(nx, 0.4, nz), n = { x: nx / size, y: 0.4 / size, z: nz / size };
      const into = one.vx * n.x + one.vy * n.y + one.vz * n.z;
      y = floor;
      if (into < 0) {
        const along = { x: one.vx - into * n.x, y: one.vy - into * n.y, z: one.vz - into * n.z }, hard = into < -1.1;
        // Mocne uderzenie odbija i hamuje, a lekkie zamienia się w toczenie.
        const speed = Math.hypot(along.x, along.y, along.z), keep = hard ? slide : Math.max(0, 1 - (drag * part) / (speed || 1)), up = hard ? -into * bounce : 0;
        one.vx = along.x * keep + n.x * up;
        one.vy = along.y * keep + n.y * up;
        one.vz = along.z * keep + n.z * up;
        if (!hard && speed * keep < STILL) { one.x = x; one.y = floor - radius; one.z = z; return true; }
      }
    }
    one.roll += (Math.hypot(x - one.x, z - one.z) / Math.max(radius, 0.08)) * 0.6;
    one.x = x; one.y = y; one.z = z;
  }
  return false;
}

/** Cały ruch od początku do końca, co 1/30 sekundy: dzięki temu z góry wiadomo, gdzie rzecz się zatrzyma. */
export function track(from: Tumbler, around: Around): Tumbler[] {
  const one = { ...from }, path = [{ ...one }];
  for (let i = 0; i < LIMIT * 30 + 2; i++) {
    const done = tumble(one, 1 / 30, around);
    path.push({ ...one });
    if (done) break;
  }
  return path;
}
/** Rozrzuca rzeczy wokół miejsca, na przykład odłamki głazu. `random` pochodzi z generatora z seedem. */
export function scatterFrom(at: Spot, list: readonly ItemId[], random: () => number, { out = 2.6, up = 3 } = {}): Tumbler[] {
  const turn = random() * Math.PI * 2;
  return list.map((itemId, i) => {
    const angle = turn + (i / list.length) * Math.PI * 2 + (random() - 0.5) * 0.7, speed = out * (0.55 + random() * 0.9);
    return { itemId, x: at.x + Math.sin(angle) * 0.35, y: at.y, z: at.z + Math.cos(angle) * 0.35, vx: Math.sin(angle) * speed, vy: up * (0.5 + random() * 0.8), vz: Math.cos(angle) * speed, roll: random() * 6, time: 0 };
  });
}
