import { DECK, deckSpots, extent } from "../game/raftPlan";
import type { Place, Raft, RaftPlan } from "../game/state";
import type { Ground, Land } from "./field";
import type { Point } from "./hex";
import type { Block } from "./walker";

// Tratwa na brzegu: gdzie się zmieści, jak leży na pochyłej plaży i co zagradza. Bez Three.js.

type Spot = Omit<Place, "zone">;
/** Z tylu metrów da się zepchnąć tratwę do wody. */
const BY_THE_SEA = 16;
/** Najgłębsza woda pod wytyczoną tratwą. */
const WET = -0.35;

/** Koła, których nie da się przejść: po jednym na pole pokładu. */
export const raftBlocks = (raft: Pick<Raft, "plan"> & Spot, index: number): (Block & { raft: number })[] => deckSpots(raft.plan, raft).map(({ x, z }) => ({ x, z, radius: DECK * 0.68, raft: index }));

export type ShoreProblem = "farFromSea" | "deep" | "steep" | "edge" | "tree" | "rock" | "building";
/** Czy tratwa zmieści się w tym miejscu. */
export function shoreProblem(land: Land, plan: RaftPlan, place: Spot, obstacles: readonly (Block & { tree?: boolean; building?: boolean })[]): ShoreProblem | null {
  const spots = deckSpots(plan, place);
  if (spots.some((p) => land.margin(p) < land.inset + DECK)) return "edge";
  if (Math.min(...spots.map((p) => land.heightAt(p.x, p.z))) < WET) return "deep";
  if (Math.min(...spots.map((p) => land.shoreAt(p.x, p.z))) > BY_THE_SEA) return "farFromSea";
  const hit = obstacles.find((o) => o.radius > 0 && spots.some((p) => Math.hypot(p.x - o.x, p.z - o.z) < o.radius + DECK * 0.6));
  if (hit) return hit.building ? "building" : hit.tree ? "tree" : "rock";
  const { y, lowest } = lie(land, plan, place);
  return y - lowest > 0.7 ? "steep" : null;
}

/** Tratwa leży równo z plażą: wysokość środka i pochylenie w obu osiach. `lowest` to dno największej szpary pod spodem. */
export function lie(field: Pick<Ground, "heightAt">, plan: RaftPlan, place: Spot): { y: number; pitch: number; roll: number; lowest: number } {
  const { width, length } = extent(plan), sin = Math.sin(place.turn), cos = Math.cos(place.turn);
  const ground = (along: number, aside: number) => Math.max(-0.2, field.heightAt(place.x + sin * along + cos * aside, place.z + cos * along - sin * aside));
  const rise = (ground(length / 2, 0) - ground(-length / 2, 0)) / length, tilt = (ground(0, width / 2) - ground(0, -width / 2)) / width;
  const gaps = deckSpots(plan, place).map((p: Point) => {
    const dx = p.x - place.x, dz = p.z - place.z;
    return Math.max(-0.2, field.heightAt(p.x, p.z)) - rise * (dx * sin + dz * cos) - tilt * (dx * cos - dz * sin);
  });
  return { y: Math.max(...gaps) + 0.05, pitch: -Math.atan(rise), roll: Math.atan(tilt), lowest: Math.min(...gaps) };
}
