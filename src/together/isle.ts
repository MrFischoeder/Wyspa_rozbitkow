import { isFence } from "../game/data/raid";
import { isTribal } from "../game/data/tribe";
import { fenceBlocks, fenceFits, type Spot } from "../world/fences";
import { isPier, piersOf } from "../world/pier";
import { raftBlocks } from "../world/shore";
import { towersOf } from "../world/tower";
import { stores, type StoreKind } from "../game/data/stores";
import { recipes, type BuildingId, type RecipeId } from "../game/data/recipes";
import { SIZE } from "../game/data/sizes";
import { gatherNodes, type NodeKind } from "../game/data/nodes";
import { zoneUnder, placeIslands, zones } from "../game/data/zones";
import { rollLayout } from "../game/layout";
import type { ItemId } from "../game/data/items";
import type { Dropped, GameState, Position } from "../game/state";
import { createLand, depthInZone, WADE_DEPTH, type Land } from "../world/field";
import { fungiOn, hostOf, idInZone, scatterField, worldId, zoneOf, type FieldItem } from "../world/fieldItems";
import { landingsOf } from "../world/felling";
import { findsOn, keepsOff, hangingOn, type HangingNut } from "../world/finds";
import type { Point } from "../world/hex";
import { createWalker, REACH, WALK_SPEED, type Block, type Walker } from "../world/walker";

// Wspólna wyspa bez obrazu: ta sama na serwerze i na telefonach, bo wynika z seeda i stanu gry.

interface Settled { fixed: readonly FieldItem[]; loose: readonly FieldItem[]; nuts: readonly HangingNut[] }
export interface Isle {
  land: Land;
  walker: Walker;
  settled: ReadonlyMap<number, Settled>;
  /** Układ wysp jest jeden na cały program, więc serwer włącza go przed każdym liczeniem dla innej wyspy. */
  use(): void;
  /** Rozstawia rzeczy na heksie, jeśli jeszcze ich tam nie ma. */
  settle(zone: number, state: GameState, items?: readonly FieldItem[]): boolean;
  /** Rozstawia heksy, do których gracz może zaraz dojść. Zwraca nowe. */
  settleAround(p: Point, state: GameState): number[];
  /** Uzgadnia mapę ze stanem gry. Zwraca numery rzeczy, które zniknęły i wróciły, i heksy z nowymi drobiazgami. */
  sync(before: GameState, now: GameState): { removed: number[]; restored: number[]; moved: number[] };
  find(id: number): FieldItem | null;
  /** Krok po lądzie, a z `swims` także wpław. Z pojemnikiem w rękach na głęboką wodę się nie wejdzie. */
  step(from: Position, way: Point, seconds: number, swims?: boolean): Position;
  /** Czy w tym miejscu traci się grunt pod nogami. `was` mówi, czy ktoś już płynie: mały zapas, żeby na granicy nic nie migało. */
  isAfloat(at: Position, was: boolean): boolean;
  /** Rzecz w takiej postaci, jakiej chcą zasady gry. */
  node(item: FieldItem & { kind: NodeKind }, from: Point): { id: number; zone: number; kind: NodeKind; at?: Point & { turn: number }; lands?: (id: ItemId, index: number) => Point & { y: number }; nuts?: number[]; fungi?: number[] };
  inReach(item: FieldItem, from: Point, slack?: number): boolean;
  /** Czy budowla zmieści się w tym miejscu. `except` to numer tej, którą się właśnie przenosi. */
  isFree(state: GameState, p: Point, radius: number, except?: number): boolean;
  /** Czy zmieści się tu odcinek muru. `except` to budowla, której miejsce się nie liczy, bo właśnie się ją przestawia. */
  fitsFence(state: GameState, spot: Spot, except?: number): boolean;
  /** Czy zmieści się tu pojemnik. W domu stoi on na podłodze, na tym samym piętrze co gracz. */
  isRoom(from: Position, p: Point, radius: number): boolean;
}

export const NEAR = 75;
/** Budowle, które na wspólnej wyspie czekają na swój etap: razem z morzem, najazdami i ratunkiem. */
const later: ReadonlySet<BuildingId> = new Set(["cage", "net", "compressor", "tower", "radio", "spikes", "bell"]);
export const isTogether = (id: RecipeId): boolean => { const { result } = recipes[id]; return result.kind === "item" || (result.kind === "building" && !later.has(result.id)) || (result.kind === "store" && result.id !== "girder"); };
/** Promień tego, co się stawia: budowli albo pojemnika. */
export const sizeOf = (id: BuildingId | StoreKind): number => (id in stores ? stores[id as StoreKind].size : SIZE[id as BuildingId]);
/** Wszystko, co zagradza drogę: pojemniki, budowle i łodzie, którymi nikt teraz nie płynie. Po pomoście się chodzi. */
export const blocksIn = (state: GameState): Block[] => [...state.stores.map(({ kind, x, z, level }) => ({ x, z, radius: stores[kind].size, store: true as const, ...(level && { level }) })), ...state.buildings.flatMap((one) => (isPier(one) ? [] : isFence(one.id) ? fenceBlocks(one) : [{ x: one.x, z: one.z, radius: SIZE[one.id] }])), ...state.boats.flatMap((raft, index) => (raft.crew ? [] : raftBlocks(raft, index)))];
/** Łodzie, które stoją: tylko one zagradzają drogę. */
const ashore = ({ boats }: GameState) => boats.map(({ x, z, turn, crew, plan }, i) => (crew ? i : `${i} ${x} ${z} ${turn} ${plan.deck.join()}`)).join("|");
const same = (a: readonly number[], b: readonly number[]) => a === b || (a.length === b.length && a.every((id, i) => id === b[i]));

export function createIsle(seed: number, wide = true): Isle {
  const layout = { ...rollLayout(seed, wide, false), shared: true as const };
  placeIslands(layout);
  const land = createLand(seed), walker = createWalker(land, []), settled = new Map<number, Settled>();
  const refind = (zone: number, state: GameState) => {
    const here = settled.get(zone)!, taken = new Set((state.gathered[zone] ?? []).map((id) => worldId(zone, id))), blocks = blocksIn(state);
    const next = findsOn(land, zone, here.fixed, state, taken).filter((one) => !taken.has(one.id) && !(keepsOff(one.kind) && (blocks.some((o) => Math.hypot(o.x - one.x, o.z - one.z) < o.radius + 2) || walker.homes().some((home) => home.distance(one) < 2))));
    walker.swap(here.loose, next);
    settled.set(zone, { ...here, loose: next, nuts: hangingOn(land, zone, here.fixed, state.day, taken, state.plenty) });
  };
  const isDry = ({ x, z }: Point) => land.heightAt(x, z) > (land.waterAt?.(x, z) ?? 0) + WADE_DEPTH;
  const wades = (p: Position) => walker.footing(p) > (land.waterAt?.(p.x, p.z) ?? 0) + WADE_DEPTH + 0.05;
  const around = {
    ground: (x: number, z: number) => walker.footing({ x, z }),
    solid: (x: number, y: number, z: number) => walker.stopsShot(x, y, z),
  };
  const isle: Isle = {
    land, walker, settled,
    use: () => placeIslands(layout),
    settle(zone, state, items = scatterField(land, zone)) {
      if (settled.has(zone)) return false;
      walker.add(items);
      // Trawa i krzaki pod podłogą domu znikają dopiero, gdy ten teren się wczyta.
      if (state.houses.length) walker.setHouses(state.houses);
      const gone = new Set((state.gathered[zone] ?? []).map((id) => worldId(zone, id)));
      // Grzyb z pnia, który ścięto, zanim grzyby zaczęły rosnąć na drzewach.
      if (gone.size) for (const one of items) if (one.kind === "treeFungus" && gone.has(hostOf(one, items)?.id ?? -1)) gone.add(one.id);
      for (const id of gone) walker.remove(id);
      settled.set(zone, { fixed: items, loose: [], nuts: [] });
      refind(zone, state);
      return true;
    },
    settleAround: (p, state) => zones.map((_, zone) => zone).filter((zone) => !settled.has(zone) && depthInZone(zone, p) > -NEAR && isle.settle(zone, state)),
    isFree(state, p, radius, except) {
      if (except === undefined) return walker.spotProblem(p, radius) === null;
      walker.setBlocks(blocksIn({ ...state, buildings: state.buildings.filter((_, i) => i !== except) }));
      const free = walker.spotProblem(p, radius) === null;
      walker.setBlocks(blocksIn(state));
      return free;
    },
    fitsFence: (state, spot, except) => !isTribal(zoneUnder(spot)) && fenceFits(land, spot, state.buildings.filter((_, i) => i !== except), walker.obstacles(spot)),
    isRoom: (from, p, radius) => walker.storeProblem(from, p, radius) === null,
    sync(before, now) {
      const removed: number[] = [], restored: number[] = [], moved: number[] = [];
      if (before.buildings !== now.buildings || before.stores !== now.stores || (before.boats !== now.boats && ashore(before) !== ashore(now))) { walker.setBlocks(blocksIn(now)); walker.setTowers(towersOf(now.buildings)); walker.setPiers(piersOf(now.buildings)); }
      if (before.houses !== now.houses) walker.setHouses(now.houses);
      const stirred = before.day !== now.day || before.storms !== now.storms || before.sprouts.length !== now.sprouts.length || before.sprouted !== now.sprouted;
      for (const zone of settled.keys()) {
        const old = before.gathered[zone] ?? [], next = now.gathered[zone] ?? [];
        const changed = !same(old, next);
        if (changed) {
          const was = new Set(old), is = new Set(next);
          removed.push(...next.filter((id) => !was.has(id)).map((id) => worldId(zone, id)));
          restored.push(...old.filter((id) => !is.has(id)).map((id) => worldId(zone, id)));
        }
        if (changed || stirred) moved.push(zone);
      }
      for (const id of removed) walker.remove(id);
      if (restored.length) walker.restore(restored);
      for (const zone of moved) refind(zone, now);
      return { removed, restored, moved };
    },
    find(id) {
      const here = settled.get(zoneOf(id));
      return here ? here.loose.find((one) => one.id === id) ?? here.fixed.find((one) => one.id === id) ?? null : null;
    },
    isAfloat: (at, was) => walker.footing(at) < (land.waterAt?.(at.x, at.z) ?? 0) + WADE_DEPTH + (was ? 0.08 : 0),
    step(from, way, seconds, swims = false) {
      let at = from;
      for (let left = seconds; left > 1e-6; left -= 0.05) {
        const next = walker.step(at, way, Math.min(left, 0.05));
        if (!swims && !wades(next)) break;
        at = next;
      }
      return at;
    },
    node(item, from) {
      const node = { id: idInZone(item.id), zone: zoneOf(item.id), kind: item.kind, at: { x: item.x, z: item.z, turn: item.turn } };
      if (!gatherNodes[item.kind].spills) return node;
      // Z palmą spadają jej dojrzałe kokosy, a te, które już pod nią leżą, zostają na swoich miejscach.
      const here = settled.get(node.zone), palm = item.kind === "palm";
      const ripe = palm ? here?.nuts.filter((nut) => nut.palm.id === item.id && nut.ripe) ?? [] : [], lying = palm ? here?.loose.filter((o) => o.kind === "coconut" && Math.hypot(o.x - item.x, o.z - item.z) < item.radius + 2.8) ?? [] : [];
      const landing = landingsOf(item, from, around, isDry);
      return { ...node, fungi: here ? fungiOn(item, here.fixed).map(({ id }) => idInZone(id)) : [], nuts: [...ripe, ...lying].map(({ id }) => idInZone(id)), lands: (id, index) => (id === "coconut" ? lying[index - ripe.length] : undefined) ?? landing(id, index) };
    },
    inReach: (item, from, slack = 0) => Math.hypot(item.x - from.x, item.z - from.z) <= item.radius + REACH + slack,
  };
  return isle;
}

/** Droga z miejsca do miejsca, w krokach takich jak na telefonie. */
export function towards(isle: Pick<Isle, "step">, from: Position, to: Point, swims = false): Position {
  const away = Math.hypot(to.x - from.x, to.z - from.z);
  return away < 1e-3 ? from : isle.step(from, { x: (to.x - from.x) / away, z: (to.z - from.z) / away }, away / WALK_SPEED, swims);
}
/** Co morze wyrzuca razem z nowym rozbitkiem: szczątki łodzi i trochę jedzenia, dla każdego, kto je znajdzie. Pierwsze leżą tuż obok, żeby od razu je zauważył. */
const wreckage: readonly [ItemId, number][] = [["coconut", 2], ["coconut", 1], ["cannedFood", 1], ["plank", 2], ["stick", 3]];
export function washAshore(isle: Isle, at: Position, nth: number): Dropped[] {
  return wreckage.flatMap(([itemId, quantity], i) => {
    for (let attempt = 0; attempt < 40; attempt++) {
      const turn = i * 1.26 + nth * 0.6 + attempt * 2.4, away = i === 0 && attempt < 12 ? 1.3 : 3 + ((i * 7 + attempt * 3) % 5), x = at.x + Math.sin(turn) * away, z = at.z + Math.cos(turn) * away;
      if (isle.land.heightAt(x, z) < 0.15 || isle.walker.stopsShot(x, isle.land.heightAt(x, z) + 0.2, z)) continue;
      return [{ itemId, quantity, site: null, x, y: isle.land.heightAt(x, z), z, turn }];
    }
    return [{ itemId, quantity, site: null, x: at.x, y: isle.walker.footing(at), z: at.z }];
  });
}
/** Rozbitkowie budzą się na plaży obok siebie. */
export const startOf = (isle: Isle, zone: number, nth: number): Position => { const { start } = isle.land.fields[zone]!; return isle.walker.arrival({ x: start.x + nth * 1.8, z: start.z }); };
