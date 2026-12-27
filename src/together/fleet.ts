import { damage } from "../game/effects";
import { CLOCK, DIVE, SEA } from "../game/data/balance";
import { isCoastal, zoneUnder } from "../game/data/zones";
import { dive, emerge } from "../game/diving";
import { builtTraits, seaworthy } from "../game/raftPlan";
import { boatNearby, embark, hitRock, land, sail } from "../game/sailing";
import type { GameState, Position, Raft } from "../game/state";
import { takeTurn, type TurnResult } from "../game/turn";
import { beachRaft, isAfloat } from "../world/hauling";
import type { Point } from "../world/hex";
import { besideBoat, createOcean, DOCK, launchPoint, nearestShore, type Ocean, type Voyage } from "../world/ocean";
import { mooring } from "../world/pier";
import type { Isle } from "./isle";
import { BOARDING, cruise, fromHull, GLIDE, isMoored, type ShipRow } from "./ships";

// Łodzie, w których ktoś siedzi. Steruje jedna osoba, a druga płynie z nią. Telefon mówi tylko, w którą stronę chce płynąć.

/** Kto może siedzieć w łodzi: `awake` mówi, czy ma połączenie. */
export interface Sailor { id: number; own: Partial<GameState>; awake: boolean }
export interface Harbour {
  isle: Isle;
  sailors(): Sailor[];
  common(): GameState;
  view(id: number): GameState;
  change(next: Partial<GameState>): void;
  /** Zapisuje, dokąd dopłynęły łodzie, bez mówienia o tym telefonom. */
  drift(boats: Raft[]): void;
  /** Przyjmuje wynik zasad. `sharedToo` równe fałsz zmienia tylko tego gracza. */
  accept(id: number, result: TurnResult, sharedToo?: boolean): void;
  /** Stawia gracza w innym miejscu i mówi o tym jego telefonowi. */
  put(id: number, at: Position): void;
  /** Za ciasno. */
  cramped(id: number): void;
}
interface Ship { at: Voyage; helm: number; way: Point; glide: { from: Voyage; to: Voyage; left: number; done?: () => void } | null }
/** Zapas na sieć i najwyższa prędkość, przy której zmienia się sternik. */
const SLACK = 1.2, EASY = 1.5;
const round = (value: number) => Math.round(value * 100) / 100;

export function createFleet(host: Harbour) {
  const { isle } = host, ships = new Map<number, Ship>();
  let ocean: Ocean | null = null;
  const sea = (): Ocean => (ocean ??= createOcean(isle.land));
  const crewOf = (index: number) => host.sailors().filter(({ own }) => own.sailing === index);
  const reject = ({ events }: TurnResult) => events.some(({ type }) => type === "actionRejected");
  /** Dopasowuje łodzie do tego, kto w nich siedzi: bez sternika steruje ten, kto został, a pusta łódź stoi na kotwicy. */
  const tidy = (): void => {
    const { boats } = host.common();
    for (const [index, ship] of [...ships]) {
      const crew = crewOf(index);
      if (!crew.length || !boats[index]) { ships.delete(index); continue; }
      if (crew.some(({ id, awake }) => id === ship.helm && awake)) continue;
      ship.way = { x: 0, z: 0 };
      ship.helm = (crew.find(({ awake }) => awake) ?? crew[0]!).id;
    }
    for (const { id, own } of host.sailors()) {
      const { sailing } = own, raft = sailing == null ? undefined : boats[sailing];
      if (sailing == null || !raft || ships.has(sailing)) continue;
      ships.set(sailing, { at: { x: raft.x, z: raft.z, heading: raft.turn, speed: 0 }, helm: id, way: { x: 0, z: 0 }, glide: null });
    }
    if (boats.some(({ crew }, i) => (crew === true) !== ships.has(i))) host.change({ boats: boats.map(({ crew: _crew, ...raft }, i): Raft => ({ ...raft, ...(ships.has(i) && { crew: true as const }) })) });
  };
  /** Zapisuje, gdzie teraz jest łódź. Wspólny stan idzie do telefonów najwyżej raz na sekundę, a płynny ruch w `rows`. */
  const mark = (index: number, { x, z, heading }: Voyage): void => {
    const boats = [...host.common().boats], raft = boats[index]!;
    boats[index] = { ...raft, x: round(x), z: round(z), turn: round(Math.atan2(Math.sin(heading), Math.cos(heading))), zone: zoneUnder({ x, z }) };
    host.drift(boats);
  };
  const beside = (index: number, side: number): Point => {
    const { at } = ships.get(index)!, away = builtTraits(host.common().boats[index]!).radius + 1.2;
    return { x: at.x + Math.cos(at.heading) * away * side, z: at.z - Math.sin(at.heading) * away * side };
  };
  /** Wolne miejsce na brzegu dla kogoś, kogo wyrzuciło morze. */
  const ashore = (from: Point, nth: number): Position => { const { x, z } = isle.land.landing(from); return isle.walker.arrival({ x: x + nth * 1.4, z }); };
  /** Wynik zasad dla sternika: łódź mogła zatonąć albo się wywrócić, a wtedy druga osoba też z niej wypada. */
  const settle = (index: number, result: TurnResult, sharedToo = true): void => {
    const ship = ships.get(index)!, { helm, at } = ship, others = crewOf(index).filter(({ id }) => id !== helm), before = host.common().boats, { state } = result;
    if (reject(result)) return;
    const sunk = state.boats.length < before.length, over = !sunk && state.sailing === null;
    // Zegar i wspólne rzeczy mogła już posunąć druga osoba, więc od sternika liczy się wtedy tylko łódź.
    if (!sharedToo) host.change({ boats: sunk ? before.filter((_, i) => i !== index) : before.map((raft, i) => (i === index ? state.boats[i]! : raft)) });
    if (sunk) {
      const spot = ashore(at, 0);
      ships.delete(index);
      const moved = [...ships].map(([i, one]) => [i > index ? i - 1 : i, one] as const);
      ships.clear();
      for (const [i, one] of moved) ships.set(i, one);
      host.accept(helm, { ...result, state: { ...state, position: spot, zone: zoneUnder(spot) } }, sharedToo);
      host.put(helm, spot);
      for (const { id, own } of host.sailors()) if (own.sailing != null && own.sailing > index && id !== helm) own.sailing--;
      others.forEach(({ id }, nth) => {
        const dry = ashore(at, nth + 1);
        host.accept(id, takeTurn({ ...host.view(id), sailing: null, position: dry, zone: zoneUnder(dry) }, {}, (turn) => { turn.events.push({ type: "boatSunk" }); damage(turn, SEA.wreckDamage, "sea"); }));
        host.put(id, dry);
      });
    } else if (over) {
      const spots = [1, -1].map((side) => beside(index, side));
      ships.delete(index);
      host.accept(helm, { ...result, state: { ...state, position: spots[0]! } }, sharedToo);
      host.put(helm, spots[0]!);
      for (const { id } of others) { host.accept(id, { state: { ...host.view(id), sailing: null, swimming: true, position: spots[1]! }, events: [{ type: "capsized" }] }); host.put(id, spots[1]!); }
    } else host.accept(helm, result, sharedToo);
    tidy();
  };
  const shipOf = (id: number) => { const { sailing } = host.view(id); return sailing === null ? null : ships.get(sailing) ?? null; };

  return {
    tidy,
    /** Czy ta osoba teraz steruje. */
    steers: (id: number) => shipOf(id)?.helm === id,
    /** Wsiada do łodzi obok. Do płynącej wchodzi się tylko przy samej burcie. */
    board(id: number): void {
      const state = host.view(id), near = boatNearby(state), here = state.position!;
      if (!near) return;
      const { index, boat } = near, there = ships.get(index), close = fromHull(boat, here) <= BOARDING + SLACK;
      if (((there || state.swimming) && !close) || there?.glide) return;
      if (there) { host.accept(id, embark(state, there.at)); return tidy(); }
      const afloat = isMoored(isle.land, host.common().buildings, boat), at = afloat || !seaworthy(boat) ? { x: boat.x, z: boat.z } : launchPoint(sea(), boat), result = embark(state, at);
      host.accept(id, reject(result) ? result : { ...result, state: { ...result.state, position: { x: boat.x, z: boat.z } } });
      if (reject(result)) return;
      tidy();
      const ship = ships.get(index)!;
      if (!afloat) ship.glide = { from: ship.at, to: { ...at, heading: Math.atan2(at.x - boat.x, at.z - boat.z), speed: 2 }, left: GLIDE };
    },
    steer(id: number, way: Point): void {
      const ship = shipOf(id), length = Math.max(1, Math.hypot(way.x, way.z));
      if (ship?.helm === id) ship.way = { x: way.x / length, z: way.z / length };
    },
    /** Zamiana przy sterze, gdy łódź prawie stoi. */
    helm(id: number): void {
      const ship = shipOf(id);
      if (!ship || ship.helm === id || ship.at.speed > EASY || ship.glide || (Math.hypot(ship.way.x, ship.way.z) > 0.05 && crewOf(host.view(id).sailing!).some((one) => one.id === ship.helm && one.awake))) return;
      Object.assign(ship, { helm: id, way: { x: 0, z: 0 } });
    },
    /** Do pomostu, a jeśli go nie ma, to na brzeg. Wysiadają wszyscy. */
    dock(id: number): void {
      const { sailing: index, boats, buildings } = host.view(id), ship = shipOf(id);
      if (index === null || !ship || ship.helm !== id || ship.glide) return;
      const raft = boats[index]!, { at } = ship, berth = mooring(isle.land, buildings, boats.filter((_, i) => i !== index), raft, at);
      if (!berth && isle.land.shoreAt(at.x, at.z) <= -DOCK - 1) return;
      const spot = isle.land.landing(at), beached = berth ? null : beachRaft(isle.land, isle.walker, raft, at, spot), place = berth?.place ?? beached;
      if (!place) return host.cramped(id);
      const zone = zoneUnder(place), check = land(host.view(id), isCoastal(zone) ? zone : nearestShore(place), place);
      if (reject(check)) return host.accept(id, check);
      ship.way = { x: 0, z: 0 };
      ship.glide = {
        from: at, to: { ...place, heading: berth ? place.turn : at.heading, speed: 0 }, left: GLIDE,
        done: () => crewOf(index).forEach(({ id: one }, nth) => {
          const spare = berth ? berth.ashore : besideBoat(isle.walker, place, place.turn), foot = nth === 0 ? spare : isle.walker.arrival({ x: spare.x + (berth ? 0 : 1.4 * nth), z: spare.z });
          const { state, events } = land(host.view(one), isCoastal(zone) ? zone : nearestShore(place), place);
          host.accept(one, { state: { ...state, position: { x: foot.x, z: foot.z } }, events });
          host.put(one, foot);
        }),
      };
    },
    /** Przez burtę pod wodę. Łódź zostaje na miejscu, a gdy ktoś w niej jest, przejmuje ster. */
    leap(id: number, spotAt: (p: Point) => number, deep: (p: Point) => boolean): void {
      const { sailing: index } = host.view(id), ship = shipOf(id);
      if (index === null || !ship || ship.glide) return;
      const out = [1, -1].map((side) => beside(index, side)).find(deep);
      if (!out) return;
      const heading = ship.at.heading, result = dive(host.view(id), spotAt(out), heading, out);
      host.accept(id, result);
      if (reject(result)) return;
      host.put(id, out);
      tidy();
    },
    /** Nurek, który wypływa prosto pod łodzią, wynurza się przy jej burcie. */
    surface(id: number): Point | null {
      const state = host.view(id), here = state.position!, hull = state.boats.find((one) => fromHull(one, here) < 0.6);
      if (!hull || state.dive!.y < -DIVE.boarding) return null;
      const gap = Math.hypot(here.x - hull.x, here.z - hull.z), out = builtTraits(hull).radius + 0.9, way = gap > 0.05 ? { x: (here.x - hull.x) / gap, z: (here.z - hull.z) / gap } : { x: Math.cos(hull.turn), z: -Math.sin(hull.turn) }, at = { x: hull.x + way.x * out, z: hull.z + way.z * out };
      host.accept(id, emerge(state, at));
      return at;
    },
    /** Ruch łodzi, w których ktoś nie śpi przed zgaszonym telefonem. */
    update(seconds: number, time: number): void {
      tidy();
      for (const [index, ship] of [...ships]) {
        if (ships.get(index) !== ship || !crewOf(index).some(({ awake }) => awake)) continue;
        const { buildings, weather, boats } = host.common(), { glide } = ship;
        let hit = 0;
        if (glide) {
          glide.left -= seconds;
          const t = 1 - Math.max(0, glide.left) / GLIDE, eased = t * t * (3 - 2 * t), { from, to } = glide, bend = Math.atan2(Math.sin(to.heading - from.heading), Math.cos(to.heading - from.heading));
          ship.at = { x: from.x + (to.x - from.x) * eased, z: from.z + (to.z - from.z) * eased, heading: from.heading + bend * eased, speed: t < 1 ? 2 : to.speed };
        } else {
          const step = cruise(ship.at, ship.way, seconds, boats[index]!, sea(), { buildings, weather, time });
          ({ at: ship.at, hit } = step);
          if (ship.at.speed < 0.02) ship.at.speed = 0;
        }
        for (const { own } of crewOf(index)) own.position = { x: ship.at.x, z: ship.at.z };
        mark(index, ship.at);
        if (glide && glide.left <= 0) { ship.glide = null; glide.done?.(); tidy(); }
        else if (hit > 0) settle(index, hitRock(host.view(ship.helm), hit, nearestShore(ship.at)));
      }
    },
    /** Sekunda rejsu dla sternika: czas, paliwo, burza i wywrotka. */
    pass(state: GameState, seconds: number, sharedToo: boolean): void {
      const index = state.sailing!, ship = ships.get(index);
      if (ship) settle(index, sail(state, seconds * CLOCK.perSecond, nearestShore(ship.at)), sharedToo);
    },
    rows: (): ShipRow[] => [...ships].map(([i, { at, helm, glide }]) => ({ i, x: round(at.x), z: round(at.z), turn: round(Math.atan2(Math.sin(at.heading), Math.cos(at.heading))), v: round(at.speed), crew: [helm, ...crewOf(i).flatMap(({ id }) => (id === helm ? [] : [id]))], ...(glide && { glides: true as const }), ...(!isAfloat(isle.land, { plan: host.common().boats[i]!.plan, x: at.x, z: at.z, turn: at.heading }) && { dry: true as const }) })),
  };
}
export type Fleet = ReturnType<typeof createFleet>;
