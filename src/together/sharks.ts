import type { Animal } from "../world/creatures";
import { createSeaLife, type SeaLife } from "../world/seaLife";
import { keyOf } from "./key";
import type { Isle } from "./isle";
import type { Row } from "./wild";

// Rekiny wspólnej wyspy. Każdego pilnuje własny rekin, a widzą go oboje.

/** Teren, którego nie ma na mapie: po nim telefon poznaje rekina wśród innych zwierząt. */
export const SHARKS = 900;
const SIGHT = 90;
export interface Swimmer { id: number; at: { x: number; z: number }; swimming: boolean }

export function createSharks(isle: Isle, seed: number) {
  const all = new Map<number, SeaLife>(), sea = isle.land;
  const near = (): Animal[] => [...all].flatMap(([id, one]) => one.near().map((shark) => Object.assign(shark, { spawn: { ...shark.spawn, id, zone: SHARKS } })));
  return {
    near,
    /** Rusza rekinami i mówi, kogo ugryzły. */
    update(seconds: number, swimmers: readonly Swimmer[]): number[] {
      return swimmers.flatMap(({ id, at, swimming }) => {
        const mine = all.get(id) ?? createSeaLife(seed + id * 101);
        all.set(id, mine);
        return mine.update(seconds, { player: at, swimming, ship: null, shoreAt: (x, z) => sea.shoreAt(x, z), waveAt: () => 0 }) ? [id] : [];
      });
    },
    /** Trafiony rekin odpływa na dłużej. */
    repel: ({ spawn: { id } }: Animal): void => all.get(id)?.repel(),
    forget: (id: number): void => void all.delete(id),
    /** Zamiast wysokości nad ziemią wiersz ma wysokość nad spokojnym morzem, a zamiast czujności 1, gdy rekin już kogoś ściga. */
    rows: (id: number, at: { x: number; z: number }): Row[] => near().filter((one) => Math.hypot(one.x - at.x, one.z - at.z) < SIGHT).map((one) => [
      keyOf(one), one.spawn.kind, Math.round(one.x * 100) / 100, Math.round(one.z * 100) / 100, Math.round(Math.atan2(Math.sin(one.heading), Math.cos(one.heading)) * 100) / 100, one.mood, Math.round(one.y! * 20) / 20, all.get(one.spawn.id)!.threatened() ? 1 : 0, 0, null, one.spawn.id === id ? 1 : 0]),
  };
}
