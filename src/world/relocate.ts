import type { GameState, Place, Position } from "../game/state";
import { zoneUnder } from "../game/data/zones";
import type { Land } from "./field";
import type { FieldItem } from "./fieldItems";
import type { Point } from "./hex";
import { inFrontOf, ruinShape, stranded } from "./ruins";
import { createWalker } from "./walker";

/** Tyle miejsca wokół siebie potrzebuje każda budowla z obozu. */
const ROOMY = 1.2;

/**
 * Obóz ze starego zapisu mógł stać tam, gdzie dziś są wielkie ruiny albo powiększone skały jaskini. Wtedy przenosi się w całości, z zachowaniem układu, na najbliższe wolne miejsce obok.
 * Nowy obóz nigdy nie stoi w murach, więc dla nowych zapisów nic się nie zmienia.
 */
export function clearRuins(state: GameState, land: Land, itemsOf: (zone: number) => FieldItem[]): GameState {
  for (const ruin of [...land.ruins, ...land.stations, ...land.mounds]) {
    const zone = zoneUnder(ruin.toWorld(ruinShape(ruin.kind).bounds.x, ruinShape(ruin.kind).bounds.z)), mine = (p: Point) => ruin.within(p, 12);
    const houses = state.houses.filter((house) => mine(house.place)), loose = [...state.buildings, ...state.stores.filter((one) => !one.level)].filter(mine);
    if (houses.length + loose.length === 0) continue;
    const walker = createWalker(land, itemsOf(zone)), hits = (p: Point, radius: number) => ruin.distance(p) < radius;
    if (!loose.some((one) => hits(one, 0.5)) && !houses.some(({ plan, place }) => walker.siteProblem(plan, place) === "building")) continue;
    const { bounds } = ruinShape(ruin.kind), anchor = houses[0]?.place ?? loose[0]!;
    const free = (dx: number, dz: number, strict: boolean) => {
      const moved = <T extends Point>(p: T): T => ({ ...p, x: p.x + dx, z: p.z + dz });
      return houses.every(({ plan, place }) => { const problem = walker.siteProblem(plan, moved(place)); return zoneUnder(moved(place)) === zone && (problem === null || (!strict && (problem === "tree" || problem === "rock"))); }) &&
        loose.every((one) => { const p = moved(one); return zoneUnder(p) === zone && !ruin.within(p, 2) && land.heightAt(p.x, p.z) > 0.5 && (!strict || !walker.obstacles(p).some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + ROOMY)); });
    };
    let shift: Point | null = null;
    // Najpierw miejsce zupełnie wolne, a gdy takiego nie ma, także między drzewami.
    for (const strict of [true, false]) for (let far = 4; far < Math.max(bounds.w, bounds.d) * 2 && !shift; far += 4) for (let i = 0; i < 32 && !shift; i++) {
      const dx = Math.sin((i * Math.PI) / 16) * far, dz = Math.cos((i * Math.PI) / 16) * far;
      if (!ruin.within({ x: anchor.x + dx, z: anchor.z + dz }, 2) && free(dx, dz, strict)) shift = { x: dx, z: dz };
    }
    if (!shift) continue;
    const { x, z } = shift, move = <T extends Position | Place>(p: T): T => (mine(p) ? { ...p, x: p.x + x, z: p.z + z } : p);
    state = {
      ...state, houses: state.houses.map((house) => ({ ...house, place: move(house.place) })), buildings: state.buildings.map(move), stores: state.stores.map(move),
      position: state.position && state.site === null && !state.dive && state.sailing === null ? move(state.position) : state.position,
    };
  }
  // Kto stałby na dachu, z którego nie ma zejścia, budzi się przed ruiną.
  const under = state.position && state.site === null && !state.dive && state.sailing === null ? [...land.ruins, ...land.stations, ...land.mounds].find((ruin) => ruin.within(state.position!, 0)) : undefined;
  if (under && stranded(under, state.position!)) state = { ...state, position: inFrontOf(under) };
  return state;
}
