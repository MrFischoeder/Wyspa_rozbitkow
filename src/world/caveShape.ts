import { TILE, vaultDrop, type Interior } from "./interior";

// Jaskinie nie mają prostych kątów. Labirynt dalej liczy się w kwadratowych kratkach, a tutaj każdy punkt ściany, podłogi i sufitu
// przesuwa się tak, żeby przekrój był owalny, a zakręty zaokrąglone. Z tego samego korzystają siatka, malowidła i dziura w skale.

/** Przekrój zejścia: połowa szerokości w otworze i w głębi, po ilu metrach się rozszerza i gdzie między podłogą a sklepieniem jest najszerszy. */
export const GROTTO = { mouth: 1.62, inside: 2.15, taper: 1.6, middle: 0.42, low: 0.7 };
/** Połowa szerokości zejścia tyle metrów za progiem. Przed progiem otwór znów się rozchyla. */
export const grottoWidth = (inward: number) => GROTTO.mouth + (GROTTO.inside - GROTTO.mouth) * Math.min(1, Math.max(0, inward) / GROTTO.taper) + Math.max(0, -inward) * 0.35;

/** O ile metrów ściana wystaje w głąb korytarza: przy podłodze trochę, w połowie wysokości się cofa, a u góry przechodzi w sklepienie. */
const wall = [0.28, -0.12, -0.2, 0.05, 0.5] as const;
const bulge = (up: number) => { const at = Math.min(0.999, Math.max(0, up)) * (wall.length - 1), n = Math.floor(at); return wall[n]! + (wall[n + 1]! - wall[n]!) * (at - n); };
/** W rogu kratki i metr od niego ściana wystaje bardziej, więc zakręt jest łukiem. */
const CORNER = { at: 0.42, near: 0.22, most: 0.85 };

/** Gdzie naprawdę jest punkt z kwadratowego korytarza, we własnym układzie jaskini. `up` to 0 przy podłodze i 1 przy sklepieniu. */
export function roundOff(local: Interior, x: number, y: number, z: number): { at: [number, number, number]; up: number } {
  const { size, isOpen, bounds, door, stairs } = local, cell = (u: number, v: number) => ({ i: Math.floor((u + (size * TILE) / 2) / TILE), j: Math.floor((v + (size * TILE) / 2) / TILE) });
  const open = (u: number, v: number) => { const { i, j } = cell(u, v); return isOpen(i, j); };
  let nx = 0, nz = 0, room: { floor: number; ceiling: number } | null = null;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const u = x + a * 0.1, v = Math.min(door.z - 0.05, z + b * 0.1);
    if (!open(u, v)) continue;
    nx += a; nz += b;
    room ??= bounds(cell(u, v), x, Math.min(door.z, z));
  }
  const { floor, ceiling } = room ?? bounds(cell(x, z), x, z), high = ceiling - floor, up = Math.min(1, Math.max(0, (y - floor) / (high - vaultDrop(local, x, z, high))));
  nx = Math.sign(nx); nz = Math.sign(nz);
  const inner = nx !== 0 && nz !== 0 && !open(x - nx * 0.1, z + nz * 0.1) && !open(x + nx * 0.1, z - nz * 0.1);
  const beside = !inner && ((nx !== 0 && nz === 0 && [-1.1, 1.1].some((d) => !open(x + nx * 0.1, z + d))) || (nz !== 0 && nx === 0 && [-1.1, 1.1].some((d) => !open(x + d, z + nz * 0.1))));
  const by = Math.min(CORNER.most, bulge(up) + (inner ? CORNER.at : beside ? CORNER.near : 0));
  const maze: [number, number, number] = [x + nx * by, y, z + nz * by], inward = door.z - z, long = stairs.length * TILE;
  // W zejściu cały przekrój to jeden owal: podłoga jest jego płaskim dnem.
  const t = Math.min(1, Math.max(0, (long - inward) / 3));
  if (t <= 0 || inward > long + 0.01) return { at: maze, up };
  const wide = grottoWidth(inward), side = Math.sign(x - door.x), across = Math.abs(x - door.x) / (TILE / 2), start = Math.asin(-GROTTO.middle / GROTTO.low);
  let hollow: [number, number, number];
  if (up < 0.01) hollow = [door.x + (x - door.x) * (wide / (TILE / 2)) * Math.cos(start), y, z];
  else {
    // Kąt na owalu: ściana to jego bok od podłogi do ramienia, a sufit to łuk nad głową.
    const shoulder = 0.55, angle = across > 0.99 ? start + (shoulder - start) * up : shoulder + (Math.PI / 2 - shoulder) * (1 - across), sin = Math.sin(angle);
    hollow = [door.x + side * wide * Math.cos(angle), floor + high * (GROTTO.middle + sin * (sin > 0 ? 1 - GROTTO.middle : GROTTO.low)), z];
  }
  return { at: [maze[0] + (hollow[0] - maze[0]) * t, maze[1] + (hollow[1] - maze[1]) * t, maze[2] + (hollow[2] - maze[2]) * t], up };
}
