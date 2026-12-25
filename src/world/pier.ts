import { DECK, deckSpots } from "../game/raftPlan";
import type { Building, Place, Raft } from "../game/state";
import type { Land } from "./field";
import type { Point } from "./hex";
import { FLOATS } from "./hauling";
import { seaward } from "./ocean";
import type { Block } from "./walker";

// Pomost: proste odcinki od plaży w głąb morza. Pokład jest równy z plażą i wszędzie na tej samej wysokości. Bez Three.js.

type Spot = Omit<Place, "zone">;
/** Długość odcinka, szerokość i wysokość pokładu nad wodą, w metrach. */
export const PIER = { span: 3, wide: 2, deck: 0.5 } as const;
const HALF = PIER.span / 2;
/** Tyle schodka pokonuje się bez skoku. */
const STEP = 0.55;
/** Tak daleko od brzegu (jak w `shoreAt`) kończą się pale. */
const FARTHEST = -26;
/** Szpara między pomostem a burtą. */
const FENDER = 0.6;

export const isPier = (one: Pick<Building, "id">) => one.id === "pier";
export const piersOf = (buildings: readonly Building[]) => buildings.filter(isPier);
const local = (one: Spot, p: Point) => { const dx = p.x - one.x, dz = p.z - one.z, sin = Math.sin(one.turn), cos = Math.cos(one.turn); return { along: dx * sin + dz * cos, aside: dx * cos - dz * sin }; };
const at = (one: Spot, along: number, aside = 0): Point => ({ x: one.x + Math.sin(one.turn) * along + Math.cos(one.turn) * aside, z: one.z + Math.cos(one.turn) * along - Math.sin(one.turn) * aside });
/** Odcinek, na którym leży punkt. `pad` poszerza go albo zwęża. */
export const pierUnder = <T extends Spot>(piers: readonly T[], p: Point, pad = 0): T | null => piers.find((one) => { const { along, aside } = local(one, p); return Math.abs(along) <= HALF + Math.max(0, pad) && Math.abs(aside) <= PIER.wide / 2 + pad; }) ?? null;
/** Czy z jednego punktu da się przejść do drugiego. Z pokładu nie da się spaść przypadkiem, ale można zeskoczyć, a wysokim skokiem na niego wejść. */
export function crossesPier(piers: readonly Spot[], from: Point, to: Point, heightAt: (p: Point) => number, lift: number): boolean | null {
  const a = pierUnder(piers, from), b = pierUnder(piers, to);
  if (!a && !b) return null;
  if (a && b) return true;
  const high = heightAt(a ? to : from);
  return Math.abs(PIER.deck - high) < STEP || (a ? lift > 0.15 : Math.max(0, high) + lift > PIER.deck);
}
/** Najbliższe miejsce na pokładzie. */
export function ontoPier(piers: readonly Spot[], p: Point, reach: number): Point | null {
  let best: Point | null = null, away = reach;
  for (const one of piers) {
    const { along, aside } = local(one, p), spot = at(one, Math.max(-HALF + 0.3, Math.min(HALF - 0.3, along)), Math.max(-0.4, Math.min(0.4, aside))), d = Math.hypot(spot.x - p.x, spot.z - p.z);
    if (d < away) { away = d; best = spot; }
  }
  return best;
}
/** Koła na mapie: o pomost zatrzymuje się tratwa i nie da się pod nim postawić klatki. */
export const pierBlocks = (one: Spot): Block[] => [-1, 0, 1].map((n) => ({ ...at(one, n), radius: PIER.wide / 2 }));

const outer = (one: Spot) => at(one, HALF);
/** Morski koniec pomostu, do którego nic jeszcze nie dostawiono. */
export const pierEnds = (piers: readonly Building[]) => piers.map((of) => ({ of, at: outer(of) })).filter(({ of, at: end }) => !piers.some((other) => other !== of && pierUnder([other], end, 0.1)));
const free = (spot: Spot, obstacles: readonly Block[]) => obstacles.every((o) => { const { along, aside } = local(spot, o); return o.radius === 0 || Math.hypot(Math.max(0, Math.abs(along) - HALF), Math.max(0, Math.abs(aside) - PIER.wide / 2)) > o.radius + 0.1; });
const next = (land: Pick<Land, "shoreAt">, of: Spot): Spot | null => { const spot = { ...at(of, PIER.span), turn: of.turn }, tip = outer(spot); return land.shoreAt(tip.x, tip.z) > FARTHEST ? spot : null; };

/** Kawałek pokładu nie może wejść na drugi. Styk krawędzi nie przeszkadza. */
const clash = (piers: readonly Spot[], spot: Spot) => [-1.3, -0.65, 0, 0.65, 1.3].some((along) => [-0.8, 0, 0.8].some((aside) => pierUnder(piers, at(spot, along, aside), -0.05)));
/** Zakręt: odcinek w bok od pokładu pod nogami gracza, przy samym końcu, w tę stronę, w którą gracz patrzy. */
function branch(land: Pick<Land, "heightAt" | "shoreAt">, piers: readonly Spot[], from: Point, way: Point, obstacles: readonly Block[]): Spot | null {
  const of = pierUnder(piers, from, 0.3), { along, aside } = of ? local({ ...of, x: 0, z: 0 }, way) : { along: 1, aside: 0 };
  if (!of || Math.abs(aside) <= Math.abs(along)) return null;
  const side = Math.sign(aside), place = local(of, from).along;
  for (const end of place < -0.5 ? [-0.5, 0.5] : [0.5, -0.5]) {
    const spot = { ...at(of, end, side * (PIER.wide / 2 + HALF)), turn: of.turn + (side * Math.PI) / 2 }, tip = outer(spot);
    if (land.shoreAt(tip.x, tip.z) > FARTHEST && land.heightAt(tip.x, tip.z) < PIER.deck - 0.1 && free(spot, obstacles) && !clash(piers, spot)) return spot;
  }
  return null;
}
/** Woda tuż za krawędzią pokładu, w stronę `way`. Null, gdy krawędź jest daleko albo jest tam płytko. */
export function offEdge(land: Pick<Land, "heightAt">, piers: readonly Spot[], from: Point, way: Point): Point | null {
  if (!pierUnder(piers, from)) return null;
  const length = Math.hypot(way.x, way.z) || 1;
  for (let d = 0.2; d <= 2; d += 0.2) {
    const spot = { x: from.x + (way.x / length) * d, z: from.z + (way.z / length) * d };
    if (!pierUnder(piers, spot, 0.5)) return land.heightAt(spot.x, spot.z) < 0 ? spot : null;
  }
  return null;
}

/** Miejsce na następny odcinek: w bok, gdy gracz na pomoście patrzy w bok (`way`), a poza tym przy wolnym końcu obok gracza, a gdy pomostu tu nie ma, na plaży, tam, gdzie piasek jest na wysokości pokładu. */
export function pierSpot(land: Pick<Land, "heightAt" | "shoreAt">, buildings: readonly Building[], from: Point, obstacles: readonly Block[], alone = true, way: Point | null = null): Spot | null {
  const piers = piersOf(buildings), turned = way && branch(land, piers, from, way, obstacles);
  if (turned) return turned;
  const near = pierEnds(piers).map((end) => ({ ...end, away: Math.hypot(end.at.x - from.x, end.at.z - from.z) })).filter(({ away }) => away < 4).sort((a, b) => a.away - b.away);
  for (const { of } of near) { const spot = next(land, of); if (spot && free(spot, obstacles) && !clash(piers, spot)) return spot; }
  if (!alone) return null;
  const turn = seaward(land, from), start = { ...from, turn };
  for (const aside of [0, 2, -2, 4, -4, 6, -6]) for (let d = -14; d < 16; d += 0.25) {
    const edge = at(start, d, aside);
    if (land.heightAt(edge.x, edge.z) > PIER.deck - 0.04) continue;
    // Pierwsze miejsce, od którego plaża schodzi niżej niż pokład.
    if (land.heightAt(edge.x, edge.z) < 0.25) break;
    const spot = { ...at(start, d + HALF, aside), turn }, tip = outer(spot);
    if (land.heightAt(tip.x, tip.z) < land.heightAt(edge.x, edge.z) && free(spot, obstacles) && piers.every((one) => Math.hypot(one.x - spot.x, one.z - spot.z) > 6)) return spot;
    break;
  }
  return null;
}

/** Najbliższe wolne miejsce przy burcie pomostu, w którym tratwa pływa. `ashore` to miejsce gracza na pokładzie. */
export function mooring(land: Pick<Land, "heightAt">, buildings: readonly Building[], boats: readonly (Pick<Raft, "plan"> & Spot)[], raft: Pick<Raft, "plan">, from: Point, reach = 12): { place: Spot; ashore: Point } | null {
  const spots = deckSpots(raft.plan, { x: 0, z: 0, turn: 0 }), across = spots.map(({ x }) => x), taken = boats.flatMap((boat) => deckSpots(boat.plan, boat)), piers = piersOf(buildings);
  let best: { place: Spot; ashore: Point } | null = null, nearest = reach;
  for (const one of piers) for (const side of [1, -1]) for (const slide of [0, HALF]) {
    const out = PIER.wide / 2 + FENDER + DECK / 2 - (side > 0 ? Math.min(...across) : -Math.max(...across)), place = { ...at(one, slide, side * out), turn: one.turn }, away = Math.hypot(place.x - from.x, place.z - from.z);
    if (away >= nearest) continue;
    const deck = deckSpots(raft.plan, place);
    if (deck.some((p) => land.heightAt(p.x, p.z) >= FLOATS || pierUnder(piers, p, DECK / 2) || taken.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < DECK * 1.1))) continue;
    nearest = away;
    best = { place, ashore: at(one, slide * 0.6) };
  }
  return best;
}
