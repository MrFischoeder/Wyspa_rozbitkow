import { DIVE } from "../game/data/balance";
import { wreckKey } from "../game/data/wrecks";
import type { GameState } from "../game/state";
import type { FieldItem } from "../world/fieldItems";
import { isNode } from "../world/walker";
import { createOcean } from "../world/ocean";
import { createSeabed, idInSpot, isSeabedId, seabedId, seabedThing, spotOf, type Seabed } from "../world/seabed";
import { createDiver, DUCK, REACHES, type Diver, type Point3 } from "../world/underwater";
import type { NodeKind } from "../game/data/nodes";
import type { Isle } from "./isle";

// Dno morza wspólnej wyspy: to samo na serwerze i na telefonie, bo wynika z seeda i z tego, co już zabrano.

type Gathered = GameState["gathered"];
interface Held { diver: Diver; key: string; near: { x: number; z: number }; all: Gathered; gone: string }
/** Płynący gracz bywa już trochę dalej, niż widzi serwer. */
const SLACK = 1.2;
/** Krótszy ruch przychodzi co chwilę i mógł iść wzdłuż ściany, więc liczy się tylko to, czy kończy się w wolnym miejscu. */
const HOP = 1;

export function createDepths(isle: Isle, seed: number, gathered: () => Gathered, ready?: Seabed) {
  // Samo dno liczy się dopiero wtedy, gdy ktoś pierwszy raz wejdzie w głęboką wodę.
  let bed = ready;
  const seabed = (): Seabed => { if (!bed) { const sea = createOcean(isle.land); bed = createSeabed(seed, isle.land, sea.wrecks, sea.items); } return bed; };
  const held = new Map<number, Held>(), takenAt = (spot: number) => gathered()[wreckKey(spot)] ?? [];
  const depths = {
    seabed,
    takenAt,
    /** Nurek o tym numerze w tym miejscu: zna dno, wraki i zwierzęta wokół siebie, bez tego, co już zabrane. */
    at(id: number, p: { x: number; z: number }): Diver {
      const old = held.get(id), all = gathered();
      if (old && Math.hypot(old.near.x - p.x, old.near.z - p.z) <= 6 && old.all === all) return old.diver;
      const { key, pieces } = seabed().around(p), gone = pieces.map(({ spot }) => takenAt(spot).join()).join("|"), near = { x: p.x, z: p.z };
      if (old && old.key === key && old.gone === gone) { Object.assign(old, { near, all }); return old.diver; }
      const diver = createDiver(seabed().waters(p), pieces.flatMap(({ spot }) => takenAt(spot).map((one) => seabedId(spot, one))));
      held.set(id, { diver, key, near, all, gone });
      return diver;
    },
    forget: (id: number): void => void held.delete(id),
    /** Czy jest tu dość głęboko, żeby zanurkować. */
    canDuck: (p: { x: number; z: number }) => seabed().heightAt(p.x, p.z) < DUCK,
    /** Rzecz na dnie, której nikt jeszcze nie zabrał, w zasięgu ręki nurka. */
    find(id: number, from: Point3): (FieldItem & { kind: NodeKind }) | null {
      if (!isSeabedId(id) || !Number.isInteger(id)) return null;
      const { pieces } = seabed().around(from), item = pieces.find(({ spot }) => spot === spotOf(id))?.items.find((one) => one.id === id);
      return item && isNode(item) && !takenAt(spotOf(id)).includes(idInSpot(id)) && Math.hypot(item.x - from.x, item.y + 0.45 - from.y, item.z - from.z) <= REACHES + SLACK ? item : null;
    },
    thing: (item: FieldItem & { kind: NodeKind }) => ({ ...seabedThing(item.id, item.kind), at: { x: item.x, z: item.z, turn: item.turn } }),
    /** Dokąd naprawdę dopłynął nurek, który chce być w `to`: nie przez ścianę wraku, skałę ani dno. */
    reach(diver: Diver, from: Point3, to: Point3): Point3 {
      const long = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z), goal = { ...to, y: Math.min(-0.55, to.y) }, steps = long < HOP ? 1 : Math.ceil(long / 0.35);
      let at = from;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, next = { x: from.x + (goal.x - from.x) * t, y: from.y + (goal.y - from.y) * t, z: from.z + (goal.z - from.z) * t };
        if (diver.solid(next)) break;
        at = next;
      }
      return at;
    },
    /** Na czym spocznie rzecz, która opada tu prosto w dół: na dnie albo na wraku. */
    restAt(diver: Diver, { x, y, z }: Point3): number {
      const floor = seabed().heightAt(x, z);
      let low = y;
      while (low > floor && !(low - 0.1 < -0.05 && diver.solid({ x, y: low - 0.1, z }))) low -= 0.1;
      return Math.max(floor, low);
    },
  };
  return depths;
}
export type Depths = ReturnType<typeof createDepths>;
/** Jak wysoko da się jeszcze wynurzyć: tuż pod powierzchnią, z małym zapasem na sieć. */
export const nearTop = (y: number): boolean => y >= -DIVE.boarding;
