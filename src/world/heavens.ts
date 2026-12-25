import { constellationIds, constellations, type ConstellationId, type Star } from "../game/data/stars";
import type { Way } from "./daylight";

// Obrót nieba nad archipelagiem. Północ to -z, wschód to +x. Bez Three.js i bez zapisu: wszystko wynika z dnia i godziny.

/** Wyspy leżą 10 stopni na północ od równika, więc Gwiazda Polarna wisi nisko nad północnym horyzontem, a na południu widać Krzyż. */
export const LATITUDE = (10 * Math.PI) / 180;
/** Która część nieba góruje o północy pierwszego dnia, w godzinach. Jest luty: wieczorem Orion, w nocy Lew i Krzyż Południa, przed świtem Skorpion. */
const FIRST = 9.5, YEAR = 365.25, TURN = Math.PI * 2;

/** Biegun nieba, wokół którego krążą wszystkie gwiazdy. */
export const pole: Way = { x: 0, y: Math.sin(LATITUDE), z: -Math.cos(LATITUDE) };
/** O ile obróciło się niebo, w radianach. Gwiazdy wracają na swoje miejsce cztery minuty wcześniej niż słońce. */
export const skyTurn = (day: number, minute: number): number => ((((FIRST + ((day - 1) * 24) / YEAR + (minute / 60) * (1 + 1 / YEAR)) / 24) % 1) * TURN);

/** Kierunek do gwiazdy przy danym obrocie nieba. Pod horyzontem `y` jest ujemne. */
export function starWay({ ra, dec }: Pick<Star, "ra" | "dec">, turn: number): Way {
  const hour = turn - (ra / 24) * TURN, d = (dec * Math.PI) / 180, sin = Math.sin(LATITUDE), cos = Math.cos(LATITUDE), out = Math.cos(d) * Math.cos(hour);
  return { x: -Math.cos(d) * Math.sin(hour), y: sin * Math.sin(d) + cos * out, z: -(cos * Math.sin(d) - sin * out) };
}

/** Środki gwiazdozbiorów na nieobróconym niebie. */
const middles = constellationIds.map((id) => {
  const ways = constellations[id].stars.map((star) => starWay(star, 0)), sum = ways.reduce((a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z })), length = Math.hypot(sum.x, sum.y, sum.z);
  return { id, x: sum.x / length, y: sum.y / length, z: sum.z / length };
});
/** Obrót wektora wokół bieguna razem z niebem. */
export function turned({ x, y, z }: Way, turn: number): Way {
  const c = Math.cos(turn), s = -Math.sin(turn), along = (x * pole.x + y * pole.y + z * pole.z) * (1 - c);
  return { x: x * c + (pole.y * z - pole.z * y) * s + pole.x * along, y: y * c + (pole.z * x - pole.x * z) * s + pole.y * along, z: z * c + (pole.x * y - pole.y * x) * s + pole.z * along };
}
/** Tak blisko środka ekranu musi być gwiazdozbiór, żeby gracz go rozpoznał. */
const AIM = Math.cos((15 * Math.PI) / 180);
/** Gwiazdozbiór, na który patrzy gracz. */
export function gazeAt(way: Way, turn: number): ConstellationId | null {
  const at = turned(way, -turn);
  let best: ConstellationId | null = null, near = AIM;
  for (const one of middles) { const close = one.x * at.x + one.y * at.y + one.z * at.z; if (close > near && turned(one, turn).y > 0.03) { near = close; best = one.id; } }
  return best;
}

/** Miejsce w pasie Drogi Mlecznej, w radianach: długość od środka Galaktyki i odległość od pasa. */
export function fromGalaxy(along: number, off: number): { ra: number; dec: number } {
  const north = (27.13 * Math.PI) / 180, way = (122.93 * Math.PI) / 180 - along, sin = Math.sin(off) * Math.sin(north) + Math.cos(off) * Math.cos(north) * Math.cos(way);
  const ra = 12.857 + (Math.atan2(Math.cos(off) * Math.sin(way), Math.cos(north) * Math.sin(off) - Math.sin(north) * Math.cos(off) * Math.cos(way)) / TURN) * 24;
  return { ra: ((ra % 24) + 24) % 24, dec: (Math.asin(sin) * 180) / Math.PI };
}

/** Płaski obrazek gwiazdozbioru: północ u góry, a wschód po lewej, tak jak widać go na niebie. Miejsca od -1 do 1. */
export function chartOf(id: ConstellationId): { x: number; y: number }[] {
  const { x, y, z } = middles.find((one) => one.id === id)!, side = { x: pole.y * z - pole.z * y, y: pole.z * x - pole.x * z, z: pole.x * y - pole.y * x }, wide = Math.hypot(side.x, side.y, side.z);
  const east = { x: side.x / wide, y: side.y / wide, z: side.z / wide }, north = { x: y * east.z - z * east.y, y: z * east.x - x * east.z, z: x * east.y - y * east.x };
  const flat = constellations[id].stars.map((star) => { const at = starWay(star, 0), far = at.x * x + at.y * y + at.z * z; return { x: -(at.x * east.x + at.y * east.y + at.z * east.z) / far, y: -(at.x * north.x + at.y * north.y + at.z * north.z) / far }; });
  const reach = Math.max(...flat.map((one) => Math.max(Math.abs(one.x), Math.abs(one.y))));
  return flat.map((one) => ({ x: one.x / reach, y: one.y / reach }));
}
