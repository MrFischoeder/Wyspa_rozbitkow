import type { Point } from "./hex";

// Wiatr na wyspie, bez Three.js. Jeden dla roślin, szumu liści, deszczu i tratwy w burzy, więc wszystko dzieje się w tę samą stronę.

export interface Wind {
  /** W którą stronę wieje: wektor o długości 1. */
  way: Point;
  /** Siła od 0 do 1. Nigdy nie spada do zera, bo na wyspie zawsze trochę wieje. */
  power: number;
  /** Podmuch w tej chwili, od 0 do 1. */
  gust: number;
}
/** Siła wiatru przy ładnej pogodzie i w środku burzy. */
export const WIND = { calm: 0.3, storm: 1 } as const;

/** Kierunek wiatru w radianach. Skręca powoli, żeby drzewa nie przechylały się nagle na drugą stronę. */
export const windAngle = (time: number): number => 0.7 + time * 0.012 + Math.sin(time * 0.041) * 0.8;
/** Wiatr w tej chwili. `time` w sekundach, a `rough` to pogoda: 0 ładna, 1 burza. */
export function windAt(time: number, rough: number): Wind {
  const angle = windAngle(time), gust = 0.5 + 0.28 * Math.sin(time * 0.37) + 0.16 * Math.sin(time * 0.83 + 1.7) + 0.06 * Math.sin(time * 2.1);
  return { way: { x: Math.sin(angle), z: Math.cos(angle) }, power: WIND.calm + (WIND.storm - WIND.calm) * Math.max(0, Math.min(1, rough)), gust };
}
