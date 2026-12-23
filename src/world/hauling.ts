import { deckSpots } from "../game/raftPlan";
import type { Raft } from "../game/state";
import type { Land } from "./field";
import type { Point } from "./hex";
import { lie } from "./shore";
import type { Walker } from "./walker";

// Czy pchana rzecz zmieści się w nowym miejscu i czy tratwa już pływa. Bez Three.js.

/** Tak głęboka woda pod całym pokładem unosi tratwę. */
export const FLOATS = -0.3;
/** Najgłębsza woda, w której gracz jeszcze pcha. Dalej tratwa i tak już pływa. */
const TOO_DEEP = -2.5;

export const isAfloat = (land: Pick<Land, "heightAt">, raft: Pick<Raft, "plan"> & Point & { turn: number }) => deckSpots(raft.plan, raft).every((p) => land.heightAt(p.x, p.z) < FLOATS);

/** Tratwa nie przejdzie przez drzewo, budowlę ani skałę, ale drobne kamienie jej nie zatrzymują. */
export function raftFits(land: Land, walker: Walker, raft: Raft, index: number, to: Point): boolean {
  const place = { x: to.x, z: to.z, turn: raft.turn }, spots = deckSpots(raft.plan, place);
  if (spots.some((p) => land.heightAt(p.x, p.z) < TOO_DEEP)) return false;
  // Z tego, na czym tratwa już stoi, zawsze może zjechać.
  const before = deckSpots(raft.plan, raft), under = (list: Point[], o: Point & { radius: number }) => list.some((p) => Math.hypot(p.x - o.x, p.z - o.z) < o.radius + 0.55);
  if (walker.obstacles(place, { raft: index }).some((o) => o.radius > 0.5 && under(spots, o) && !under(before, o))) return false;
  const { y, lowest } = lie(land, raft.plan, place), old = lie(land, raft.plan, raft);
  return y - lowest <= Math.max(1.1, old.y - old.lowest);
}

/** Skrzynia i kosz omijają wszystko, a przez drzwi domu przechodzą. `blocks` nie zawiera pchanej rzeczy. */
export function boxFits(land: Land, walker: Walker, from: Point, to: Point, radius: number): boolean {
  const dry = land.heightAt(to.x, to.z) > -0.3, near = walker.obstacles(to).filter((o) => o.radius > 0 && !o.building);
  if (!dry || Math.abs(walker.footing(to) - walker.footing(from)) > 0.45) return false;
  if (walker.homes().some((home) => { const pushed = home.push(to, radius - 0.15); return Math.hypot(pushed.x - to.x, pushed.z - to.z) > 0.02; })) return false;
  const closer = (o: Point) => Math.hypot(o.x - to.x, o.z - to.z) <= Math.hypot(o.x - from.x, o.z - from.z);
  if (near.some((o) => Math.hypot(o.x - to.x, o.z - to.z) < o.radius + radius && closer(o))) return false;
  return !walker.insideRock(to.x, land.heightAt(to.x, to.z) + 0.4, to.z) && !walker.blockAt(to, radius, closer);
}

/** Cały pokład ma stać na czymś, co jest najwyżej tak głęboko: tratwa jest wtedy wciągnięta na brzeg, ale blisko wody. */
const AGROUND = -0.2;
/** Gdzie tratwa płynąca z `from` osiada na brzegu w stronę `spot`: najbliżej wody, z dala od drzew, skał i budowli. */
export function beachRaft(land: Land, walker: Walker, raft: Pick<Raft, "plan">, from: Point, spot: Point): (Point & { turn: number }) | null {
  const dx = spot.x - from.x, dz = spot.z - from.z, length = Math.hypot(dx, dz) || 1, turn = Math.atan2(-dx, -dz);
  for (const aside of [0, 4, -4, 8, -8, 12, -12]) for (let d = 0; d < length + 14; d += 0.5) {
    const place = { x: from.x + (dx * d - dz * aside) / length, z: from.z + (dz * d + dx * aside) / length, turn }, spots = deckSpots(raft.plan, place);
    if (spots.some((p) => land.heightAt(p.x, p.z) < AGROUND)) continue;
    const { y, lowest } = lie(land, raft.plan, place);
    if (y - lowest > 1 || walker.obstacles(place).some((o) => o.radius > 0 && spots.some((p) => Math.hypot(p.x - o.x, p.z - o.z) < o.radius + 0.9))) continue;
    return place;
  }
  return null;
}
