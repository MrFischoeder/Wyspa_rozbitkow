import { createRng } from "../game/rng";
import type { Point } from "./hex";

// Ptaki morskie, bez Three.js i nie w zapisie. To tylko widok: nie da się ich zranić, a zasady gry o nich nie wiedzą.

export type SeabirdKind = "gull" | "frigate" | "albatross";
export interface Seabird {
  kind: SeabirdKind;
  x: number; y: number; z: number;
  /** Kierunek lotu i przechył w skręcie, w radianach. */
  heading: number;
  bank: number;
  /** Zegar machania i to, jak mocno ptak macha: 0 to szybowanie. */
  flap: number;
  beat: number;
  /** Od 0 w locie do 1, gdy siedzi ze złożonymi skrzydłami. */
  folded: number;
  /** Czy siedzi na wodzie, a nie na piasku. */
  afloat: boolean;
}
/** Świat, jaki widzą ptaki. `shoreAt` to metry od brzegu, na morzu ujemne. */
export interface SeabirdWorld { shoreAt(x: number, z: number): number; floorAt(x: number, z: number): number; waveAt(x: number, z: number): number }
export interface SeabirdMoment { player: Point & { y: number }; /** Dzień bez burzy. Nocą i w burzę ptaki odlatują. */ fair: boolean; wind: Point }

interface Nature { flocks: number; size: readonly [number, number]; speed: number; /** Promień krążenia. */ ring: readonly [number, number]; high: readonly [number, number]; /** W jakiej odległości od brzegu jest środek krążenia. */ shore: readonly [number, number]; /** Jaka część czasu to machanie skrzydłami. */ works: number; turn: number }
/** Mewy trzymają się plaży, fregaty kołują wysoko nad wybrzeżem, a albatrosy szybują nisko nad otwartym morzem. */
export const seabirds: Record<SeabirdKind, Nature> = {
  gull: { flocks: 3, size: [4, 5], speed: 7.5, ring: [8, 22], high: [6, 15], shore: [-35, 14], works: 0.4, turn: 1.5 },
  frigate: { flocks: 1, size: [4, 5], speed: 9, ring: [22, 42], high: [34, 58], shore: [-140, 5], works: 0.03, turn: 0.7 },
  albatross: { flocks: 1, size: [2, 2], speed: 13, ring: [45, 85], high: [3, 13], shore: [-900, -45], works: 0.05, turn: 0.45 },
};
/** Kiedy mewy siadają i na jak długo, w sekundach, jak blisko można do nich podejść i jak często któraś krzyknie. */
export const GULLS = { rests: [14, 45], sits: [12, 40], scared: 8, startles: 12, cries: [9, 26], hears: 70 } as const;
/** Dalej niż `far` ptaka nie widać, więc jego stado przenosi się w pobliże gracza. */
const RANGE = { near: [30, 120], back: [150, 210], far: 260 } as const;

interface Flock { kind: SeabirdKind; x: number; z: number; home: boolean }
interface Flight { flock: Flock; bird: Seabird; ring: number; high: number; way: 1 | -1; mood: "fly" | "land" | "sit"; left: number; seat: Point; phase: number }

export function createSeabirds(world: SeabirdWorld, seed: number) {
  const rng = createRng(seed + 6151), between = ([least, most]: readonly [number, number]) => least + rng() * (most - least), flights: Flight[] = [], flocks: Flock[] = [];
  let quiet = 4, started = false;
  const surface = (x: number, z: number) => { const floor = world.floorAt(x, z), wave = world.waveAt(x, z); return { y: Math.max(floor, wave), afloat: wave > floor }; };
  /** Szuka stadu miejsca o właściwej odległości od brzegu. Gdy go nie ma, stado czeka poza widokiem. */
  const settle = (flock: Flock, player: Point, range: readonly [number, number]) => {
    const { shore } = seabirds[flock.kind];
    flock.home = false;
    for (let n = 0; n < 24 && !flock.home; n++) {
      const angle = rng() * Math.PI * 2, far = between(range), x = player.x + Math.sin(angle) * far, z = player.z + Math.cos(angle) * far, at = world.shoreAt(x, z);
      if (at >= shore[0] && at <= shore[1]) Object.assign(flock, { x, z, home: true });
    }
    return flock.home;
  };
  const release = (flight: Flight) => {
    const { flock, bird } = flight, angle = rng() * Math.PI * 2;
    Object.assign(bird, { x: flock.x + Math.sin(angle) * flight.ring, z: flock.z + Math.cos(angle) * flight.ring, y: flight.high, heading: angle + (flight.way * Math.PI) / 2, bank: 0, folded: 0, beat: 0 });
    flight.mood = "fly";
    flight.left = between(GULLS.rests);
  };
  for (const kind of Object.keys(seabirds) as SeabirdKind[]) for (let n = 0; n < seabirds[kind].flocks; n++) {
    const flock: Flock = { kind, x: 0, z: 0, home: false }, { size, ring, high } = seabirds[kind], way = rng() < 0.5 ? 1 : -1;
    flocks.push(flock);
    for (let count = Math.round(between(size)); count > 0; count--) flights.push({ flock, ring: between(ring), high: between(high), way, mood: "fly", left: between(GULLS.rests), seat: { x: 0, z: 0 }, phase: rng() * 100, bird: { kind, x: 0, y: -999, z: 0, heading: 0, bank: 0, flap: rng() * 6, beat: 0, folded: 0, afloat: false } });
  }
  const away = (at: Point, from: Point) => Math.hypot(at.x - from.x, at.z - from.z);
  return {
    /** Ptaki, które teraz widać. */
    birds: () => flights.filter(({ bird }) => bird.y > -900).map(({ bird }) => bird),
    /** Przesuwa ptaki o `dt` sekund. Oddaje miejsca, z których słychać krzyk mewy. */
    update(dt: number, { player, fair, wind }: SeabirdMoment): (Point & { loud: number })[] {
      const cries: (Point & { loud: number })[] = [];
      for (const flock of flocks) {
        const mine = flights.filter((one) => one.flock === flock), gone = mine.every(({ bird }) => bird.y < -900 || away(bird, player) > RANGE.far);
        if (!gone) continue;
        if (fair && settle(flock, player, started ? RANGE.back : RANGE.near)) mine.forEach(release);
        else for (const { bird } of mine) bird.y = -999;
      }
      started = true;
      let startled: Point | null = null;
      for (const flight of flights) {
        const { bird, flock } = flight, { speed, works, turn } = seabirds[bird.kind];
        if (bird.y < -900) continue;
        flight.left -= dt;
        flight.phase += dt;
        if (flight.mood !== "fly" && (!fair || (startled && away(bird, startled) < GULLS.startles) || (flight.mood === "sit" && Math.abs(bird.y - player.y) < 6 && away(bird, player) < GULLS.scared))) {
          // Jedna spłoszona mewa podrywa resztę stada.
          if (fair && !startled) { startled = { x: bird.x, z: bird.z }; cries.push({ x: bird.x, z: bird.z, loud: 1 }); }
          bird.heading = Math.atan2(bird.x - player.x, bird.z - player.z);
          flight.mood = "fly";
          flight.left = between(GULLS.rests);
        }
        if (flight.mood === "sit") {
          const { y, afloat } = surface(bird.x, bird.z);
          Object.assign(bird, { y, afloat, beat: 0, bank: 0, folded: Math.min(1, bird.folded + dt * 2.5) });
          // Na piasku co jakiś czas podchodzi kilka kroków, a na wodzie powoli dryfuje.
          const steps = !afloat && Math.sin(flight.phase * 0.7) > 0.75;
          if (steps) bird.heading += Math.sin(flight.phase * 0.23) * dt * 1.5;
          const pace = afloat ? 0.12 : steps ? 0.45 : 0, next = { x: bird.x + (afloat ? wind.x : Math.sin(bird.heading)) * pace * dt, z: bird.z + (afloat ? wind.z : Math.cos(bird.heading)) * pace * dt };
          Object.assign(bird, next);
          if (flight.left <= 0) { flight.mood = "fly"; flight.left = between(GULLS.rests); }
          continue;
        }
        bird.folded = Math.max(0, bird.folded - dt * 4);
        if (flight.mood === "fly" && bird.kind === "gull" && fair && flight.left <= 0) {
          const angle = rng() * Math.PI * 2, far = 3 + rng() * 14, seat = { x: flock.x + Math.sin(angle) * far, z: flock.z + Math.cos(angle) * far };
          // Siada na plaży albo na wodzie, z dala od gracza, i nigdy w dżungli.
          if (away(seat, player) > GULLS.startles && world.shoreAt(seat.x, seat.z) < 16) Object.assign(flight, { mood: "land", seat, left: 30 });
          else flight.left = 4;
        }
        const landing = flight.mood === "land", gap = away(bird, flight.seat), angle = Math.atan2(bird.x - flock.x, bird.z - flock.z) + flight.way * 0.7, flee = { x: bird.x + (bird.x - player.x), z: bird.z + (bird.z - player.z) };
        const goal = !fair ? flee : landing ? flight.seat : { x: flock.x + Math.sin(angle) * flight.ring, z: flock.z + Math.cos(angle) * flight.ring }, want = Math.atan2(goal.x - bird.x, goal.z - bird.z), off = Math.atan2(Math.sin(want - bird.heading), Math.cos(want - bird.heading));
        const under = surface(bird.x, bird.z), ground = Math.max(0, under.y), bob = Math.sin(flight.phase * 0.5), skim = bird.kind === "albatross" ? 0.5 + 0.5 * Math.sin(flight.phase * 0.42) : 0.5 + 0.15 * bob;
        const height = landing ? ground + Math.min(flight.high, gap * 0.45) : ground + (bird.kind === "albatross" ? 2 + 12 * skim : flight.high + bob * 1.4), rise = height - bird.y;
        const slow = landing ? Math.min(1, 0.35 + gap / 14) : 1, veer = turn * (landing ? 2 : 1);
        bird.heading += Math.max(-veer, Math.min(veer, off * 2)) * dt;
        bird.bank += (Math.max(-0.75, Math.min(0.75, off * 0.8)) - bird.bank) * Math.min(1, dt * 2.5);
        bird.x += Math.sin(bird.heading) * speed * slow * dt;
        bird.z += Math.cos(bird.heading) * speed * slow * dt;
        bird.y = Math.max(ground, bird.y + Math.max(-4.5, Math.min(3.6, rise * 1.2)) * dt);
        // Macha, gdy się wznosi, hamuje przed lądowaniem albo gdy przyjdzie na to pora. Poza tym szybuje.
        const labours = rise > 2.5 || (landing && gap < 5) || (Math.sin(flight.phase * 0.9) + 1) / 2 < works;
        bird.beat += ((labours ? 1 : 0) - bird.beat) * Math.min(1, dt * 4);
        bird.flap += dt * (bird.kind === "gull" ? 13 : 7);
        if (landing && gap < 0.8 && bird.y - ground < 0.6) Object.assign(flight, { mood: "sit", left: between(GULLS.sits) });
        else if (landing && flight.left <= 0) Object.assign(flight, { mood: "fly", left: between(GULLS.rests) });
      }
      if (fair && (quiet -= dt) < 0) {
        const near = flights.filter(({ bird }) => bird.kind === "gull" && bird.y > -900 && away(bird, player) < GULLS.hears), one = near[Math.floor(rng() * near.length)];
        quiet = one ? between(GULLS.cries) : 2;
        if (one) cries.push({ x: one.bird.x, z: one.bird.z, loud: 0.6 });
      }
      return cries;
    },
  };
}
