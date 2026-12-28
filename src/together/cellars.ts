import { isRunning, isUnbolted } from "../game/bunker";
import type { LockId } from "../game/data/locks";
import { insideKey } from "../game/data/sites";
import { isUnlocked } from "../game/locks";
import type { GameState } from "../game/state";
import { cellUnder } from "../world/caveMap";
import { goesIn, goesOut, interiorBelow, doorwaysOf, type Doorway } from "../world/doors";
import { WADE_DEPTH } from "../world/field";
import type { FieldItem } from "../world/fieldItems";
import type { Point } from "../world/hex";
import { barsOf, furnish, type Interior, type Shaft } from "../world/interior";
import { createWalker, REACH, type Walker } from "../world/walker";
import type { Isle } from "./isle";

// Podziemia wspólnej wyspy: te same na serwerze i na telefonach, bo wynikają z seeda i z tego, co już zabrano.

export interface Cellar {
  site: number;
  /** Nazywa się jak na wyspie, żeby strzały i chodzenie nie musiały pytać, gdzie są. */
  land: Interior;
  walker: Walker;
  items: readonly FieldItem[];
  /** Kokosy na palmach. W podziemiach nie ma żadnych. */
  settled: Isle["settled"];
  step: Isle["step"];
  isAfloat: Isle["isAfloat"];
  find: Isle["find"];
  inReach: Isle["inReach"];
}
/** To, na czym się stoi: wyspa albo jedne podziemia. */
export type Floor = Pick<Isle, "walker" | "settled" | "step" | "isAfloat" | "find" | "inReach"> & { land: Pick<Interior, "heightAt"> & { place: "land" | "site" | "dive"; waterAt?(x: number, z: number): number }; /** Numer podziemi. */ site?: number };

/** Zamknięte kraty i generator zagradzają drogę. */
const barriers = ({ basement, gates }: Interior, state: GameState) => [
  ...(basement ? [{ ...basement.generator, radius: 0.75 }] : []),
  ...gates.filter(({ lock }) => lock === null || !isUnlocked(state, lock)).flatMap(barsOf),
];

/** Urządzenie albo brama tuż obok gracza. */
export type Machine = { do: "gate"; lock: LockId; /** Od środka wystarczy odsunąć rygiel. */ inside: boolean; at: Point } | { do: "generator" | "lift" | "hatch"; at: Point; /** Gracz stoi na dolnym poziomie. */ below: boolean };
export function machineAt(land: Interior, state: GameState, p: Point, slack = 0): Machine | null {
  const away = (one: Point) => Math.hypot(one.x - p.x, one.z - p.z) - slack, gate = land.gates.find((one) => one.lock !== null && !isUnlocked(state, one.lock) && away(one) < 2);
  if (gate) return { do: "gate", lock: gate.lock!, inside: land.vaultAt(p) === gate.lock, at: { x: gate.x, z: gate.z } };
  const works = land.basement;
  if (!works) return null;
  const below = land.isLow(p), near = ({ upper, lower }: Shaft) => away(below ? lower : upper) < 1.9;
  if (!below && !isRunning(state) && away(works.generator) < 2.4) return { do: "generator", at: works.generator, below };
  return near(works.lift) ? { do: "lift", at: works.lift.middle, below } : near(works.hatch) ? { do: "hatch", at: works.hatch.middle, below } : null;
}
/** Czy da się teraz zjechać windą albo zejść po drabinie. */
export const goesDown = (state: GameState, what: "lift" | "hatch") => (what === "lift" ? isRunning(state) : isUnbolted(state));

/** Przejazd windą albo zejście po drabinie. */
export interface Ride { lift: boolean; down: boolean; from: Point; middle: Point; to: Point; high: number; low: number; time: number; seconds: number }
export function startRide({ land, walker }: Cellar, from: Point, lift: boolean): Ride {
  const works = land.basement!, shaft = lift ? works.lift : works.hatch, { middle } = shaft, down = !land.isLow(from), high = walker.footing(shaft.upper), to = down ? shaft.lower : shaft.upper;
  // Wysiada się krok dalej, a nie na samym progu.
  return { lift, down, from: { x: from.x, z: from.z }, middle, to: { x: to.x + (to.x - middle.x) * 0.4, z: to.z + (to.z - middle.z) * 0.4 }, high, low: high - works.drop, time: 0, seconds: lift ? 5 : 4 };
}
/** Gdzie jest jadący. `up` to 1 na górze i 0 na dole. */
export function rideNow({ from, middle, to, high, low, down, time, seconds }: Ride): Point & { y: number; up: number } {
  const t = Math.min(1, time / seconds), [a, b, part] = t < 0.2 ? [from, middle, t / 0.2] : t < 0.8 ? [middle, middle, 0] : [middle, to, (t - 0.8) / 0.2], sunk = Math.min(1, Math.max(0, (t - 0.2) / 0.6)), eased = sunk * sunk * (3 - 2 * sunk), up = down ? 1 - eased : eased;
  return { x: a.x + (b.x - a.x) * part, z: a.z + (b.z - a.z) * part, y: low + (high - low) * up, up };
}

const nothing: readonly number[] = [];
export function createCellars(isle: Isle) {
  const made = new Map<number, { cellar: Cellar; taken: readonly number[] }>(), doors: readonly Doorway[] = doorwaysOf(isle.land), none: Isle["settled"] = new Map();
  const build = (site: number): Cellar => {
    const land = interiorBelow(isle.land, site), items = furnish(land), walker = createWalker(land, items);
    return {
      site, land, items, walker, settled: none,
      step(from, way, seconds) {
        let at = from;
        for (let left = seconds; left > 1e-6; left -= 0.05) at = walker.step(at, way, Math.min(left, 0.05));
        return at;
      },
      isAfloat: (at, was) => walker.footing(at) < land.waterAt(at.x, at.z) + WADE_DEPTH + (was ? 0.08 : 0),
      find: (id) => items.find((one) => one.id === id) ?? null,
      inReach: (item, from, slack = 0) => Math.hypot(item.x - from.x, item.z - from.z) <= item.radius + REACH + slack,
    };
  };
  const cellars = {
    doors,
    doorOf: (site: number): Doorway => doors.find((one) => one.site === site)!,
    /** Podziemia w takim stanie, w jakim są teraz: bez zabranych rzeczy i z otwartymi bramami. */
    at(site: number, state: GameState): Cellar {
      let one = made.get(site);
      if (!one) made.set(site, (one = { cellar: build(site), taken: nothing }));
      if (one.taken === nothing) one.cellar.walker.setBlocks(barriers(one.cellar.land, { ...state, site }));
      const { cellar } = one, ids = state.gathered[insideKey(site)] ?? nothing;
      if (ids !== one.taken) {
        const now = new Set(ids);
        cellar.walker.restore(one.taken.filter((id) => !now.has(id)));
        for (const id of ids) cellar.walker.remove(id);
        one.taken = ids;
        cellar.walker.setBlocks(barriers(cellar.land, { ...state, site }));
      }
      return cellar;
    },
    /** Czy gracz stoi tak blisko drzwi, że mógł przez nie przejść. */
    byDoor: (site: number, p: Point): boolean => doors.some((door) => door.site === site && Math.hypot(door.x - p.x, door.z - p.z) < 4),
    /** Dokąd właśnie przeszedł gracz: numer podziemi, null na powierzchnię, a undefined, gdy został tam, gdzie był. */
    crossing(site: number | null, p: Point, state: GameState): number | null | undefined {
      if (site !== null) return goesOut(cellars.at(site, state).land, p) ? null : undefined;
      return doors.find((door) => Math.hypot(door.x - p.x, door.z - p.z) < 3 && goesIn(door, p, isle.walker.footing(p)))?.site;
    },
    /** Kratka podziemi pod graczem, po której poznaje się, że plan trzeba dorysować. */
    cellOf: (site: number, p: Point, state: GameState): string => { const { i, j } = cellUnder(cellars.at(site, state).land, p); return `${site}/${i}/${j}`; },
  };
  return cellars;
}
export type Cellars = ReturnType<typeof createCellars>;
