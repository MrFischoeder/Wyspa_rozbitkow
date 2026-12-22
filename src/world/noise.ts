import { nextRandom } from "../game/rng";

/** Gładki szum 2D w zakresie od -1 do 1. Ten sam seed daje ten sam wzór. */
export type Noise2D = (x: number, z: number) => number;

export function createNoise(seed: number): Noise2D {
  const lattice = (ix: number, iz: number) =>
    nextRandom((seed ^ Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iz, 0x165667b1)) >>> 0).value * 2 - 1;
  return (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z);
    const u = fade(x - ix), v = fade(z - iz);
    return lerp(
      lerp(lattice(ix, iz), lattice(ix + 1, iz), u),
      lerp(lattice(ix, iz + 1), lattice(ix + 1, iz + 1), u),
      v,
    );
  };
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const fade = (t: number) => t * t * (3 - 2 * t);

/** Płynne przejście 0-1 między dwoma progami. Działa też, gdy `from` jest większe od `to`. */
export function smoothstep(from: number, to: number, value: number): number {
  return fade(Math.min(1, Math.max(0, (value - from) / (to - from))));
}
