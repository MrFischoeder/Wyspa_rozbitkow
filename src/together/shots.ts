import { creatures, lifeOf, type CreatureId } from "../game/data/creatures";
import { shooterFor, type Shooter } from "../game/data/ranged";
import type { ItemId } from "../game/data/items";
import { pullOf } from "../game/shooting";
import type { Dropped } from "../game/state";
import type { Animal } from "../world/creatures";
import { WADE_DEPTH } from "../world/field";
import type { HangingNut } from "../world/finds";
import { bodyOf, fly, launch, WATER_DRAG, type Flight, type Mark, type Spot } from "../world/projectiles";
import { track, tumbles, type Tumbler } from "../world/tumble";
import { keyOf } from "./key";
import type { Isle } from "./isle";

// Strzały i rzuty na wspólnej wyspie. Lot i trafienie liczy serwer, a telefony rysują ten sam lot u siebie.

/** Pocisk w wiadomości: kto go wypuścił i skąd leci. */
export interface Loosed { n: number; by: number; flight: Flight }
/** Gdzie skończył. `roll` to początek odbijania się i toczenia, które telefon liczy sam, a `end` miejsce, w którym rzecz zostaje. */
export interface Landed { n: number; hit: boolean; roll?: Tumbler; /** Trafiony rekin tylko odpływa. */ shark?: true; end?: { x: number; z: number } }
/** To, w co można trafić: zwierzę albo kokos na palmie. */
export interface Prey extends Mark { key: number; animal?: Animal; nut?: HangingNut }
/** Rodzaj celu w życzeniu, bo zwierzęta i kokosy mają osobne numery. */
export type Aimed = "beast" | "nut";

/** Zapas na opóźnienie sieci: metry do celu i sekundy naciągu. */
const LAG = { reach: 4, pull: 0.25 };

/** Z którego miejsca postać wypuszcza pocisk: zza prawego ramienia, w stronę celu. Zgadza się z `muzzle` w `fieldView.ts`. */
export function muzzleOf(at: { x: number; z: number }, floor: number, to: { x: number; z: number }): Spot {
  const dx = to.x - at.x, dz = to.z - at.z, away = Math.hypot(dx, dz) || 1, x = dx / away, z = dz / away;
  return { x: at.x + x * 0.5 + z * 0.25, y: floor + 1.5, z: at.z + z * 0.5 - x * 0.25 };
}
/** Droga pocisku. Do złapanego celu mierzy się z poprawką na opadanie. */
export function flightOf(shooter: Shooter, itemId: ItemId, from: Spot, to: Spot, locked: boolean, draw: number): Flight {
  const pull = pullOf(draw), straight = shooter.straight * pull;
  return { ...from, ...launch(from, to, shooter.speed * pull, locked ? shooter.gravity : 0, straight), itemId, gravity: shooter.gravity, straight, draw, gone: 0, range: shooter.rope ?? 200, ...(!shooter.water && { drag: WATER_DRAG }) };
}
export const beastMark = (isle: Isle, animal: Animal): Prey => { const [up, r] = bodyOf(animal.spawn.kind); return { x: animal.x, y: animal.y ?? isle.walker.footing(animal) + animal.lift + up, z: animal.z, r, animal, key: keyOf(animal) }; };
export const nutMark = (nut: HangingNut): Prey => ({ x: nut.x, y: nut.y, z: nut.z, r: 0.5, nut, key: nut.id });
export const isPrey = ({ spawn: { kind }, mood, hidden }: { spawn: { kind: CreatureId }; mood: string; hidden?: boolean }): boolean => lifeOf(kind) !== null && !creatures[kind].child && !hidden && mood !== "dead";
/** Tak głęboko wchodzi w wodę pocisk, zanim zniknie. Rekin płynie tuż pod powierzchnią, więc da się go trafić. */
const PLUNGE = -0.9;
/** Skąd strzela ktoś, kto stoi albo płynie: pływak ma głowę nad wodą, a nie na dnie. */
export const levelOf = (isle: Isle, at: { x: number; z: number }) => Math.max(-1.2, isle.walker.footing(at));
/** Cele w promieniu od miejsca. */
export const preyNear = (isle: Isle, herd: readonly Animal[], { x, z }: { x: number; z: number }, away: number): Prey[] => [
  ...herd.filter((one) => isPrey(one) && Math.hypot(one.x - x, one.z - z) < away).map((one) => beastMark(isle, one)),
  ...[...isle.settled.values()].flatMap(({ nuts }) => nuts.filter((nut) => Math.hypot(nut.x - x, nut.z - z) < away).map(nutMark)),
];

const isDeep = ({ land }: Isle, x: number, z: number) => land.heightAt(x, z) < WADE_DEPTH;
export const solidIn = (isle: Isle) => (x: number, y: number, z: number): boolean => (isDeep(isle, x, z) && y < PLUNGE) || isle.walker.stopsShot(x, y, z);
/** Droga rzeczy, która odbija się i toczy. Ta sama na serwerze i na telefonie. */
export function rollOf(isle: Isle, from: Tumbler): Tumbler[] {
  const solid = solidIn(isle), path = track(from, { ground: (x, z, y) => { const low = isle.walker.footing({ x, z }); return y > low + 0.35 && solid(x, y - 0.12, z) && !solid(x, y + 0.15, z) ? y - 0.04 : low; }, solid });
  // Z głębokiej wody rzecz się już nie odbija, tylko w nią wpada.
  const sunk = path.findIndex((p) => isDeep(isle, p.x, p.z) && p.y < 0.1);
  return sunk < 0 ? path : path.slice(0, sunk + 1);
}

/** Co się stało z pociskiem: `prey` to trafiony cel, a `shot` rzecz, która zostaje na ziemi. */
export interface Arrival { loosed: Loosed; landed: Landed; by: ItemId; shooter: Shooter; prey: Prey | null; shot: Dropped; lost: boolean }

export function createVolley(isle: Isle, herd: () => readonly Animal[]) {
  const flying: Loosed[] = [];
  let made = 0;
  return {
    /** Wypuszcza pocisk w stronę wskazaną przez telefon. Cel, który ucieka, bierze się z serwera. */
    loose(by: number, shot: { itemId: ItemId; wear?: number; make?: Flight["make"]; burns?: number }, at: { x: number; z: number }, to: Spot, aimed: { what: Aimed; key: number } | null, draw: number): Loosed {
      const { shooter } = shooterFor(shot.itemId)!, floor = levelOf(isle, at);
      const range = shooter.rope ?? shooter.aim, prey = aimed && preyNear(isle, herd(), at, range + LAG.reach).find((one) => one.key === aimed.key && (aimed.what === "nut") === (one.nut !== undefined));
      const goal = prey ?? to, one: Loosed = { n: ++made, by, flight: { ...flightOf(shooter, shot.itemId, muzzleOf(at, floor, goal), goal, Boolean(prey), draw), ...(shot.wear !== undefined && { wear: shot.wear }), ...(shot.make && { make: shot.make }), ...(shot.burns !== undefined && { burns: shot.burns }) } };
      flying.push(one);
      return one;
    },
    /** Rusza pociskami i oddaje te, które doleciały. */
    step(seconds: number): Arrival[] {
      if (!flying.length) return [];
      const solid = solidIn(isle), done: Arrival[] = [];
      for (const loosed of [...flying]) {
        const { flight } = loosed, struck = fly(flight, seconds, solid, preyNear(isle, herd(), flight, 14 + Math.hypot(flight.vx, flight.vz) * seconds));
        if (!struck) continue;
        flying.splice(flying.indexOf(loosed), 1);
        const prey = struck === "stop" ? null : struck, { by, shooter } = shooterFor(flight.itemId)!, landed: Landed = { n: loosed.n, hit: prey !== null, ...(prey?.animal?.spawn.kind === "reefShark" && { shark: true as const }) };
        let end: Spot = { x: flight.x, y: flight.y, z: flight.z };
        if (tumbles(flight.itemId) && !(isDeep(isle, end.x, end.z) && end.y < 0.2)) {
          // Kamień, patyk i pochodnia odbijają się i toczą, a od trafionego celu odskakują.
          const back = prey ? -0.22 : 1;
          landed.roll = { itemId: flight.itemId, ...end, vx: flight.vx * back, vy: flight.vy * (prey ? 0.1 : 1), vz: flight.vz * back, roll: flight.gone * 1.3, time: 0 };
          end = rollOf(isle, landed.roll).at(-1)!;
        }
        const water = isle.land.waterAt?.(end.x, end.z) ?? 0, ground = isle.land.heightAt(end.x, end.z), lost = isDeep(isle, end.x, end.z) || ground < water + WADE_DEPTH;
        const y = lost ? end.y : tumbles(flight.itemId) ? end.y : isle.walker.stopsShot(end.x, end.y - 0.4, end.z) ? end.y : ground;
        landed.end = { x: end.x, z: end.z };
        const { itemId, wear, make, burns } = flight;
        done.push({ loosed, landed, by, shooter, prey, lost, shot: { itemId, site: null, x: end.x, y, z: end.z, ...(wear !== undefined && { wear }), ...(make && { make }), ...(burns !== undefined && !lost && { burns }) } });
      }
      return done;
    },
  };
}
/** Najmocniejszy naciąg, na jaki starczyło czasu od ostatniego strzału. */
export const drawFor = (shooter: Shooter, draw: number, since: number): number => (shooter.pull === 0 ? 1 : Math.min(1, Math.max(0, draw), (since + LAG.pull) / shooter.pull));
