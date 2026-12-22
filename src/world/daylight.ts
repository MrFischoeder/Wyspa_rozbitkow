import { Color } from "three";
import { CLOCK } from "../game/data/balance";
import { lerp } from "./noise";

/** Wygląd światła o podanej godzinie: kolor nieba (mnożnik), słońca oraz siła obu świateł. */
interface Light { minute: number; sky: number; sun: number; sunPower: number; ambient: number }

const lights: readonly Light[] = [
  { minute: CLOCK.dawn, sky: 0xffc9a8, sun: 0xffb27a, sunPower: 1.5, ambient: 0.75 },
  { minute: CLOCK.dawn + 90, sky: 0xffffff, sun: 0xfff0d0, sunPower: 2.5, ambient: 1 },
  { minute: CLOCK.dusk - 180, sky: 0xffffff, sun: 0xfff0d0, sunPower: 2.5, ambient: 1 },
  { minute: CLOCK.dusk - 60, sky: 0xffa878, sun: 0xff9450, sunPower: 1.7, ambient: 0.7 },
  { minute: CLOCK.dusk, sky: 0x2b3a66, sun: 0x8fb0ff, sunPower: 0.45, ambient: 0.32 },
];

export interface Daylight {
  sky: Color;
  sun: Color;
  sunPower: number;
  ambient: number;
  /** Kierunek do słońca: rano na wschodzie, wieczorem na zachodzie. */
  direction: { x: number; y: number; z: number };
}

const from = new Color(), to = new Color();

export function daylightAt(minute: number, into: Daylight): void {
  const m = Math.min(CLOCK.dusk, Math.max(CLOCK.dawn, minute));
  let i = 1;
  while (i < lights.length - 1 && lights[i]!.minute < m) i++;
  const a = lights[i - 1]!, b = lights[i]!, t = (m - a.minute) / (b.minute - a.minute);
  into.sky.copy(from.set(a.sky)).lerp(to.set(b.sky), t);
  into.sun.copy(from.set(a.sun)).lerp(to.set(b.sun), t);
  into.sunPower = lerp(a.sunPower, b.sunPower, t);
  into.ambient = lerp(a.ambient, b.ambient, t);
  const day = (m - CLOCK.dawn) / (CLOCK.dusk - CLOCK.dawn), height = 0.26 + Math.sin(day * Math.PI) * 0.8;
  into.direction = { x: Math.cos(day * Math.PI) * Math.cos(height), y: Math.sin(height), z: 0.55 * Math.cos(height) };
}
