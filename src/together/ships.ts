import { toPlan } from "../game/plan";
import { builtTraits, canoePlan, COLS, deckCenter, deckSpots, helmCell, ROWS, tidyRaft, topKinds } from "../game/raftPlan";
import type { WeatherId } from "../game/data/weather";
import type { Building, Raft, RaftPlan } from "../game/state";
import type { Land } from "../world/field";
import { isAfloat } from "../world/hauling";
import type { Point } from "../world/hex";
import { galeAt, steer, type Ocean, type Voyage } from "../world/ocean";
import { pierBlocks, piersOf } from "../world/pier";

// Łodzie wspólnej wyspy. Tym samym ruchem płynie serwer i telefon, który nie czeka na jego odpowiedź.

/** Łódź, w której ktoś siedzi, w wiadomości: numer w `boats`, miejsce, kierunek, prędkość i załoga. Pierwszy steruje. */
export interface ShipRow { i: number; x: number; z: number; turn: number; v: number; crew: number[]; /** Leży jeszcze na brzegu. */ dry?: true; /** Odbija albo przybija, więc nikt nią teraz nie steruje. */ glides?: true }
/** Tyle sekund trwa odbicie od brzegu i przybicie. */
export const GLIDE = 1.6;
/** Tak blisko burty wchodzi się na łódź z wody. */
export const BOARDING = 3.5;

/** Rejs przez tyle sekund, w krokach takich samych na serwerze i na telefonie. `hit` to prędkość uderzenia w skałę. */
export function cruise(at: Voyage, way: Point, seconds: number, raft: Raft, ocean: Ocean, { buildings, weather, time }: { buildings: readonly Building[]; weather: WeatherId; time: number }): { at: Voyage; hit: number } {
  const traits = builtTraits(raft), gale = weather === "storm" ? galeAt(time) : null, bumpers = piersOf(buildings).filter((one) => Math.hypot(one.x - at.x, one.z - at.z) < 30).flatMap(pierBlocks);
  let hit = 0;
  for (let left = seconds; left > 1e-6; left -= 0.05) {
    const step = steer(at, way, Math.min(left, 0.05), traits, ocean, gale, bumpers);
    at = step.boat;
    hit = Math.max(hit, step.hit);
  }
  return { at, hit };
}
/** Czy łódź już pływa: stoi na głębokiej wodzie albo przy pomoście, więc nie trzeba jej spychać. */
export const isMoored = (land: Land, buildings: readonly Building[], raft: Raft): boolean => isAfloat(land, raft) && (land.shoreAt(raft.x, raft.z) < -12.5 || piersOf(buildings).some((one) => Math.hypot(one.x - raft.x, one.z - raft.z) < 12));
/** Jak daleko jest z tego miejsca do burty. */
export const fromHull = (raft: Raft, p: Point): number => {
  const here = toPlan(raft, p), cells = deckSpots(raft.plan, { x: 0, z: 0, turn: 0 }), over = (value: number, all: number[]) => Math.max(0, Math.min(...all) - 0.8 - value, value - Math.max(...all) - 0.8);
  return Math.hypot(over(here.x, cells.map(({ x }) => x)), over(here.z, cells.map(({ z }) => z)));
};

/** Gdzie siedzi albo stoi pasażer, licząc od środka łodzi: na przedniej ławce dłubanki, a na tratwie na wolnym polu najbliżej środka, z dala od sternika. */
export function seatOf(raft: Raft): Point {
  if (raft.plan.canoe) return { x: 0, z: 0.95 };
  const helm = helmCell(raft.plan), free = raft.plan.deck.filter((cell) => cell !== helm && !raft.plan.tops[cell]), cells = (free.length ? free : raft.plan.deck).map((cell) => deckCenter(raft.plan, cell));
  return cells.reduce((best, one) => (Math.hypot(one.x, one.z) < Math.hypot(best.x, best.z) ? one : best));
}
/** Dopływa płynnie do miejsca z ostatniej wiadomości. `age` to sekundy od niej: przez ten czas łódź płynęła dalej. */
export function follow(at: Voyage, { x, z, turn, v }: ShipRow, age: number, share: number, bend = share): Voyage {
  const ahead = v * Math.min(age, 0.4), to = { x: x + Math.sin(turn) * ahead, z: z + Math.cos(turn) * ahead };
  if (Math.hypot(to.x - at.x, to.z - at.z) > 9) return { ...to, heading: turn, speed: v };
  return { x: at.x + (to.x - at.x) * share, z: at.z + (to.z - at.z) * share, heading: at.heading + Math.atan2(Math.sin(turn - at.heading), Math.cos(turn - at.heading)) * bend, speed: at.speed + (v - at.speed) * bend };
}

/** Plan łodzi z telefonu. Rysunek musi mieć dokładnie taki kształt jak w grze, a czy popłynie, sprawdzają potem zasady. */
export function readRaft(raw: unknown): RaftPlan | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { deck, strong, tops, bamboo, shell, canoe } = raw as Record<string, unknown>, isCell = (value: unknown) => typeof value === "number" && Number.isInteger(value) && value >= 0 && value < COLS * ROWS;
  if (canoe === true) return canoePlan;
  const isList = (list: unknown): list is number[] => Array.isArray(list) && list.length <= COLS * ROWS && list.every(isCell) && new Set(list).size === list.length;
  if (!isList(deck) || !isList(strong) || (bamboo !== undefined && !isList(bamboo)) || (shell !== undefined && !isList(shell))) return null;
  if (typeof tops !== "object" || tops === null || Array.isArray(tops) || !Object.entries(tops).every(([cell, kind]) => isCell(Number(cell)) && topKinds.some((one) => one === kind))) return null;
  return tidyRaft({ deck, strong, tops: tops as RaftPlan["tops"], ...(bamboo && { bamboo }), ...(shell && { shell }) });
}
