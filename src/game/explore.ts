import { liveCenter, zones } from "./data/zones";
import type { GameState } from "./state";

// Co gracz już widział: mapa odsłania się kratkami wokół jego drogi. Kratki są wspólne dla całego archipelagu, liczone od środka mapy.

/** Bok kratki i odległość, z której teren trafia na mapę, w metrach. */
export const SURVEY = { cell: 50, reach: 95 } as const;
const HALF = 500;
export const cellKey = (i: number, j: number) => (i + HALF) * 1000 + j + HALF;
export const cellAt = (key: number) => ({ i: Math.floor(key / 1000) - HALF, j: (key % 1000) - HALF });
const inside = (x: number, z: number, reach: number): number[] => {
  const found: number[] = [], { cell } = SURVEY;
  for (let i = Math.floor((x - reach) / cell); i <= Math.floor((x + reach) / cell); i++) for (let j = Math.floor((z - reach) / cell); j <= Math.floor((z + reach) / cell); j++) {
    if (Math.hypot((i + 0.5) * cell - x, (j + 0.5) * cell - z) <= reach) found.push(cellKey(i, j));
  }
  return found;
};

/** Zapisuje na mapie okolicę gracza. Gdy nie ma nic nowego, oddaje ten sam stan. */
export function survey(state: GameState, at: { x: number; z: number }): GameState {
  const seen = state.seen ?? knownBefore(state), known = new Set(seen), fresh = inside(at.x, at.z, SURVEY.reach).filter((key) => !known.has(key));
  return fresh.length || !state.seen ? { ...state, seen: [...seen, ...fresh] } : state;
}
/** W starszych zapisach mapa pamiętała tylko całe heksy, więc każdy odwiedzony jest od razu narysowany w całości. */
const knownBefore = ({ discovered }: GameState): number[] => [...new Set(zones.flatMap((_, zone) => { const center = liveCenter(zone); return discovered[zone] ? inside(center.x, center.z, 330) : []; }))];
