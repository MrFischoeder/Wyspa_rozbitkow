import { BufferAttribute, BufferGeometry, LineBasicMaterial, LineSegments, type Vector3 } from "three";
import type { Point } from "./hex";
import type { WeatherId } from "../game/data/weather";

/** Jak wygląda pogoda: szarość nieba, siła deszczu, wiatr i wysokość fal, wszystko od 0 do 1. */
export const looks: Record<WeatherId, { grey: number; rain: number; wind: number; sea: number }> = {
  sunny: { grey: 0, rain: 0, wind: 0, sea: 0 },
  cloudy: { grey: 0.35, rain: 0, wind: 0.2, sea: 0.12 },
  rain: { grey: 0.6, rain: 0.5, wind: 0.3, sea: 0.25 },
  storm: { grey: 1, rain: 1, wind: 1, sea: 1 },
};

const DROPS = 620, WIDE = 26, HIGH = 16, FALL = 21;
/** Krople deszczu wokół kamery. To jedna siatka kresek. */
export function createRain() {
  const points = new Float32Array(DROPS * 6), geometry = new BufferGeometry(), position = new BufferAttribute(points, 3), material = new LineBasicMaterial({ color: 0xc9dbe6, transparent: true, opacity: 0.55, depthWrite: false, fog: false });
  geometry.setAttribute("position", position);
  const object = new LineSegments(geometry, material);
  object.frustumCulled = false;
  object.visible = false;
  // Stały rozrzut według złotego podziału, bez losowania.
  const drops = Array.from({ length: DROPS }, (_, i) => ({ x: ((i * 0.618034) % 1) * WIDE, y: ((i * 0.381966 * 7) % 1) * HIGH, z: ((i * 0.754878) % 1) * WIDE }));
  const wrap = (value: number, center: number, size: number) => center + ((((value - center) % size) + size * 1.5) % size) - size / 2;
  /** O ile wiatr zniósł krople. Sumowane co klatkę, bo wiatr zmienia kierunek. */
  const drift = { x: 0, z: 0 };
  return {
    object,
    update(power: number, wind: number, way: Point, eye: Vector3, now: number, dt: number) {
      const slant = wind * 7, sx = way.x * slant, sz = way.z * slant;
      drift.x += sx * dt;
      drift.z += sz * dt;
      object.visible = power > 0.03;
      if (!object.visible) return;
      const count = Math.floor(DROPS * power), long = 0.028;
      for (let i = 0; i < count; i++) {
        const o = drops[i]!, x = wrap(o.x + drift.x, eye.x, WIDE), y = wrap(o.y - now * FALL, eye.y + 2, HIGH), z = wrap(o.z + drift.z, eye.z, WIDE);
        points.set([x, y, z, x - sx * long, y + FALL * long, z - sz * long], i * 6);
      }
      geometry.setDrawRange(0, count * 2);
      position.needsUpdate = true;
    },
  };
}

/** Jasność błyskawicy, 0-1. Jeden łagodny błysk co kilkanaście sekund. */
export function lightning(now: number): number {
  const round = Math.floor(now / 13), start = 2 + ((round * 0.618034) % 1) * 9, t = now - round * 13 - start;
  return t < 0 || t > 0.7 ? 0 : t < 0.08 ? t / 0.08 : 1 - (t - 0.08) / 0.62;
}
