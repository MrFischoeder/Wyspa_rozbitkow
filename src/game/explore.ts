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
/** Dopisuje do planu podziemi zobaczone kratki. Gdy nie ma nic nowego, oddaje ten sam stan. */
export function surveyCave(state: GameState, site: number, cells: readonly number[]): GameState {
  const seen = state.caves?.[site] ?? [], known = new Set(seen), fresh = cells.filter((key) => !known.has(key));
  return fresh.length ? { ...state, caves: { ...state.caves, [site]: [...seen, ...fresh] } } : state;
}
/** Własne znaki gracza: ile ich może być i jak długi jest podpis. */
export const PINS = { most: 8, text: 20 } as const;
/** Znak na mapie: miejsce w metrach od środka mapy i podpis. */
export interface Pin { x: number; z: number; text: string }
/** Czy to miejsce jest już narysowane na mapie. */
export const isSeen = (state: GameState, { x, z }: { x: number; z: number }): boolean => Boolean(state.charted) || (state.seen ?? []).includes(cellKey(Math.floor(x / SURVEY.cell), Math.floor(z / SURVEY.cell)));
export const isPin = (one: unknown): one is Pin => {
  const { x, z, text } = (typeof one === "object" && one !== null ? one : {}) as Record<string, unknown>;
  return [x, z].every((n) => typeof n === "number" && Math.abs(n) <= 20_000) && typeof text === "string" && text.length <= PINS.text;
};
const caption = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, PINS.text).trim();
/** Stawia znak. Gdy znaków jest już komplet albo miejsce jest nieodkryte, oddaje ten sam stan. */
export function addPin(state: GameState, at: { x: number; z: number }, text: string): GameState {
  const pins = state.pins ?? [];
  return pins.length >= PINS.most || !isSeen(state, at) ? state : { ...state, pins: [...pins, { x: Math.round(at.x), z: Math.round(at.z), text: caption(text) }] };
}
/** Zmienia podpis znaku. */
export const renamePin = (state: GameState, index: number, text: string): GameState => ({ ...state, pins: (state.pins ?? []).map((one, i) => (i === index ? { ...one, text: caption(text) } : one)) });
export const removePin = (state: GameState, index: number): GameState => ({ ...state, pins: (state.pins ?? []).filter((_, i) => i !== index) });
/** W starszych zapisach mapa pamiętała tylko całe heksy, więc każdy odwiedzony jest od razu narysowany w całości. */
const knownBefore = ({ discovered }: GameState): number[] => [...new Set(zones.flatMap((_, zone) => { const center = liveCenter(zone); return discovered[zone] ? inside(center.x, center.z, 330) : []; }))];
