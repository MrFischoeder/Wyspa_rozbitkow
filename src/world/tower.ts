import type { Building, Place, Position } from "../game/state";
import type { Point } from "./hex";

// Wieża strażnicza: podest, na który wchodzi się po drabinie. Kto na nim stoi, ma `level` równe 1. Bez Three.js.

type Spot = Omit<Place, "zone">;
/** Wysokość podestu nad ziemią, pół jego szerokości i miejsce, do którego można podejść przy barierce. */
export const TOWER = { deck: 3.76, half: 1.15, rail: 0.8, ladder: 1.62, reach: 1.5 } as const;
export const towersOf = (buildings: readonly Building[]) => buildings.filter(({ id }) => id === "watchtower");

const local = (one: Spot, p: Point) => { const dx = p.x - one.x, dz = p.z - one.z, sin = Math.sin(one.turn), cos = Math.cos(one.turn); return { along: dx * sin + dz * cos, aside: dx * cos - dz * sin }; };
const at = (one: Spot, along: number, aside: number): Point => ({ x: one.x + Math.sin(one.turn) * along + Math.cos(one.turn) * aside, z: one.z + Math.cos(one.turn) * along - Math.sin(one.turn) * aside });
/** Wieża, na której stoi postać. */
export const towerUnder = <T extends Spot>(towers: readonly T[], p: Position): T | null => (p.level ? towers.find((one) => { const { along, aside } = local(one, p); return Math.max(Math.abs(along), Math.abs(aside)) <= TOWER.half; }) ?? null : null);
/** Barierka zatrzymuje każdego, więc z podestu schodzi się tylko drabiną. */
export function onDeck(one: Spot, p: Point): Position {
  const { along, aside } = local(one, p), keep = (v: number) => Math.max(-TOWER.rail, Math.min(TOWER.rail, v));
  return { ...at(one, keep(along), keep(aside)), level: 1 };
}
/** Miejsce na ziemi przy drabinie. */
export const ladderFoot = (one: Spot): Point => at(one, TOWER.ladder + 0.6, 0);
/** Wieża, na którą można stąd wejść. */
export const towerBeside = <T extends Spot>(towers: readonly T[], p: Position): T | null => (p.level ? null : towers.find((one) => { const foot = ladderFoot(one); return Math.hypot(foot.x - p.x, foot.z - p.z) < TOWER.reach; }) ?? null);
