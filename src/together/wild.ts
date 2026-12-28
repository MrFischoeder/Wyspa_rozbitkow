import { creatures, FIGHT, type CreatureId } from "../game/data/creatures";
import { zones, zoneUnder } from "../game/data/zones";
import { isSlain, lungeOf, swingOf, type Beast } from "../game/fight";
import { hasLight, isNight } from "../game/turn";
import type { GameState, Position } from "../game/state";
import type { ItemId } from "../game/data/items";
import { createHerd, SPAWN_NEAR, spawnInside, spawnLand, type Animal, type Herd, type Mood, type Surroundings } from "../world/creatures";
import { depthInZone } from "../world/field";
import { havensOf } from "../world/havens";
import type { Act } from "../world/monkeys";
import type { Walker } from "../world/walker";
import type { Cellar } from "./cellars";
import { denKey, keyOf } from "./key";
import type { Isle } from "./isle";

// Dzikie zwierzęta wspólnej wyspy. Rusza nimi serwer, a telefony dostają tylko ich miejsca i nastroje.

/** Jedno zwierzę w wiadomości: numer na całej mapie, gatunek, miejsce, kierunek, nastrój, wysokość, czujność, świeża rana, zajęcie małpy i to, czy patrzy na odbiorcę. */
export type Row = [key: number, kind: CreatureId, x: number, z: number, heading: number, mood: Mood, lift: number, aware: number, hurt: 0 | 1, act: Act | null, onMe: 0 | 1];
/** Z tylu metrów telefon dostaje zwierzęta. */
const SIGHT = 80;
/** Zapas na opóźnienie sieci: metry i część przerwy między ciosami. */
const LAG = { reach: 1.1, pause: 0.8 };

export interface Hunter { id: number; state: GameState; at: Position; /** Da się go teraz zaatakować. */ prey: boolean; moving: boolean; running: boolean; sneaking: boolean }

const round = (n: number, by = 100) => Math.round(n * by) / by;
/** Stado w jednym miejscu: na całej wyspie albo w jednych podziemiach. Numery i rany liczą się w obu inaczej. */
function createPack(walker: Walker, herd: Herd, site: number | null) {
  let known: GameState["hunted"] | null = null, stalkers = 0;
  const numberOf = (one: Animal) => (site === null ? keyOf(one) : denKey(site, one.spawn.id));
  const pack = {
    site,
    herd,
    /** Rusza zwierzętami i mówi, które kogo właśnie dosięgły. */
    update(seconds: number, state: GameState, hunters: readonly Hunter[], isSafe: Surroundings["isSafe"]): Animal[] {
      if (!hunters.length) return [];
      pack.sync(state);
      const dark = isNight(state) || site !== null;
      const [first, ...others] = hunters.map(({ id, state: own, at, prey, moving, running, sneaking }): Surroundings => ({ who: id, player: at, prey, isSafe, caution: isNight(state) && site === null && hasLight(own) ? 0.6 : 1, sneaking, moving, running, lit: hasLight(own) || !dark }));
      // Bez drugiego gracza numer też musi być ustawiony, bo po nim poznaje się, kogo ugryzło.
      return herd.update(seconds, first!, others.length ? others : [first!]);
    },
    /** Uzgadnia z zasadami, kto nie żyje. Od `site` zależy, gdzie szuka się rany. */
    sync(state: GameState) { if (known !== state.hunted) { known = state.hunted; const here: GameState = { ...state, site }; herd.setSlain((spawn) => isSlain(here, spawn)); } },
    /** Ktoś nowy na liście: trzeba jeszcze raz sprawdzić, czy żyje. */
    forget() { known = null; },
    find: (key: number): Animal | null => herd.near().find((one) => numberOf(one) === key && one.mood !== "dead") ?? null,
    beast: ({ x, z, spawn: { id, kind, zone } }: Animal): Beast => ({ id, kind, at: { x, y: walker.footing({ x, z }), z }, ...(zone !== undefined && { zone }) }),
    /** Czy cios sięga. */
    inReach(one: Animal, from: Position, hand: ItemId | null): boolean {
      const { threat } = creatures[one.spawn.kind], reach = threat ? threat.reach : FIGHT.game;
      return one.lift < 1.8 && Math.hypot(one.x - from.x, one.z - from.z) < reach + FIGHT.reach + lungeOf(hand) + LAG.reach && Math.abs(walker.footing(one) - walker.footing(from)) < 2;
    },
    /** Nocą z ciemności wychodzi zwierzę i rusza na gracza. */
    stalk(kind: CreatureId, state: GameState, at: Position): boolean {
      if (herd.near().some(({ spawn, mood }) => spawn.stalker && mood !== "dead")) return false;
      const start = (state.day * 1.7 + stalkers) % 6.28, spot = [10, 8, 6.5].flatMap((away) => Array.from({ length: 12 }, (_, i) => ({ x: at.x + Math.sin(start + i * 0.52) * away, z: at.z + Math.cos(start + i * 0.52) * away })))
        .find((p) => walker.footing(p) > 0.2 && Math.abs(walker.footing(p) - walker.footing(at)) < 3 && walker.clearLine(at, p));
      if (!spot) return false;
      herd.add([{ id: 20_000 + state.day * 10 + (stalkers++ % 10), kind, ...spot, zone: zoneUnder(spot), stalker: true }]);
      return true;
    },
    /** O świcie nocni goście odchodzą, chyba że właśnie walczą. */
    dawn() { const busy = new Set(herd.near().filter(({ mood }) => mood !== "calm" && mood !== "dead").map(({ spawn }) => spawn)); herd.dismiss((spawn) => spawn.stalker === true && !busy.has(spawn)); },
    rows: (id: number, at: Position): Row[] => herd.near().filter((one) => !one.hidden && Math.hypot(one.x - at.x, one.z - at.z) < SIGHT).map((one) => [
      numberOf(one), one.spawn.kind, round(one.x), round(one.z), round(Math.atan2(Math.sin(one.heading), Math.cos(one.heading))), one.mood, round(one.lift, 20), round(one.aware, 10), one.hurt > 0.6 ? 1 : 0, one.climb?.act ?? null, one.rival === id ? 1 : 0]),
  };
  return pack;
}
export type Pack = ReturnType<typeof createPack>;

export function createWild(isle: Isle, seed: number) {
  const { land, walker } = isle, herd = createHerd(walker, (p) => land.heightAt(p.x, p.z) > 0.2, seed), pack = createPack(walker, herd, null), peopled = new Set<number>();
  return {
    ...pack,
    update(seconds: number, state: GameState, hunters: readonly Hunter[]): Animal[] {
      for (const [zone] of zones.entries()) {
        if (peopled.has(zone) || !hunters.some(({ at }) => depthInZone(zone, at) > -SPAWN_NEAR)) continue;
        peopled.add(zone);
        // Osada czeka na swój etap, razem z żeglugą.
        herd.add(spawnLand(land, zone).filter(({ person, captive }) => person === undefined && captive === undefined));
        pack.forget();
      }
      const havens = havensOf(state);
      return pack.update(seconds, state, hunters, (p) => havens.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.reach) || walker.homes().some((home) => home.distance(p) < 1.2));
    },
  };
}
export type Wild = ReturnType<typeof createWild>;
/** Mieszkańcy jednych podziemi. Ruszają się tylko wtedy, gdy ktoś tam jest. */
export const createDen = ({ land, walker, site }: Cellar, atRest: (kind: CreatureId) => boolean = () => false): Pack => createPack(walker, createHerd(walker, (p) => land.heightAt(p.x, p.z) > land.waterAt(p.x, p.z) + 0.2, land.seed, spawnInside(land).filter(({ kind }) => !atRest(kind))), site);
export const pauseAfter = (hand: ItemId | null) => swingOf(hand) * LAG.pause;
