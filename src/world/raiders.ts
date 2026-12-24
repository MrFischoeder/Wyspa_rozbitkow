import { WORK_BEAT } from "../models/folkMoves";
import { captives } from "../game/data/captives";
import { creatures } from "../game/data/creatures";
import { RAID } from "../game/data/raid";
import { baseHeart, fallen, isRouted, loot, raiderId, raiderKindOf } from "../game/raid";
import { createRng } from "../game/rng";
import type { Building, GameState, Position } from "../game/state";
import type { Animal, Spawn } from "./creatures";
import { awayFrom } from "./fences";
import type { Ground } from "./field";
import type { Point } from "./hex";
import { WALK_SPEED, type Walker } from "./walker";

// Kanibale na oczach gracza: skąd przypływają, jak podchodzą, gdzie się kryją i kiedy uciekają. Bez Three.js.
// Każdy ma swoją stronę, z której podchodzi, i biegnie od osłony do osłony. Biegnie najwyżej połowa naraz, a reszta w tym czasie rzuca.

const RUN = 4.4, FLEE = 4.9, THROW = 24, WIND = 0.75, FROM = 56, CLOSE = 5;
/** Uciekinier: krok, przewaga na starcie, a przy pogoni krok, czas łapania i ciągnięcia do łodzi. */
const RUNNER = { pace: 3.9, ahead: 14, hunt: 4.3, grab: 1.6, haul: 2.5 };
type Act = "run" | "hide" | "peek" | "throw" | "charge" | "swing" | "back" | "loot" | "hunt" | "haul" | "flee";
interface Mind { act: Act; time: number; wait: number; cover: Point | null; goal: Point | null; throws: number; side: number; path: Point[]; sought: number; stuck: number; bash: number; spiked: Building[]; carries: boolean; tired: number; crouch: boolean }

export type RaidEvent =
  | { type: "throw"; one: Animal }
  | { type: "strike"; one: Animal }
  | { type: "pillage"; at: Point }
  | { type: "batter"; at: Point }
  | { type: "spiked"; one: Animal }
  | { type: "caught" };

export interface RaidScene {
  state: GameState;
  player: Position;
  /** Czy gracza da się teraz zaatakować. */
  prey: boolean;
}
/** Skąd przypłynęli: miejsce na brzegu i kierunek w głąb morza. */
export interface Landing extends Point { out: Point; away: number }

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
/** Najbliższy brzeg, na którym zmieszczą się łodzie. */
export function landingFor(field: Pick<Ground, "heightAt">, heart: Point): Landing {
  let best: Landing | null = null;
  for (let i = 0; i < 48; i++) {
    const angle = (i / 48) * Math.PI * 2, out = { x: Math.sin(angle), z: Math.cos(angle) };
    for (let away = 16; away < (best?.away ?? 900); away += 3) {
      if (field.heightAt(heart.x + out.x * away, heart.z + out.z * away) > -0.15) continue;
      // Kałuża albo staw to jeszcze nie morze.
      if ([20, 45, 80].every((more) => field.heightAt(heart.x + out.x * (away + more), heart.z + out.z * (away + more)) < -0.3)) { best = { x: heart.x + out.x * away, z: heart.z + out.z * away, out, away }; break; }
    }
  }
  return best ?? { x: heart.x, z: heart.z + 300, out: { x: 0, z: 1 }, away: 300 };
}
/** Gdzie są teraz łodzie: na morzu płyną do brzegu, a potem na nim leżą. */
export function canoes(state: Pick<GameState, "raid">, landing: Landing): (Point & { turn: number; crewed: boolean })[] {
  const { raid } = state;
  if (!raid) return [];
  const coming = raid.phase === "coming", off = coming ? Math.min(raid.left, RAID.warning + RAID.lookout) * 3.2 : -1.2, turn = Math.atan2(-landing.out.x, -landing.out.z);
  return [-1, 1].map((side) => ({ x: landing.x + landing.out.x * (off + (side > 0 ? 4 : 0) * (coming ? 1 : 0.2)) + landing.out.z * side * 2.6, z: landing.z + landing.out.z * (off + (side > 0 ? 4 : 0) * (coming ? 1 : 0.2)) - landing.out.x * side * 2.6, turn: turn + side * 0.08, crewed: coming }));
}

export interface Raiders {
  /** Napastnicy, których trzeba dołożyć do stworzeń. Każdy najazd dodaje ich raz. */
  spawns(state: GameState, landing: Landing): Spawn[];
  guide(one: Animal, dt: number, scene: RaidScene): void;
  /** Co się stało od ostatniego pytania. */
  events(): RaidEvent[];
  /** Czy ktoś jeszcze walczy albo ucieka na oczach gracza. */
  active(state: GameState, all: readonly Animal[]): number;
}

export function createRaiders(walker: Walker, dry: (p: Point) => boolean, route: (from: Point, to: Point) => Point[] | null, seed: number): Raiders {
  const minds = new Map<number, Mind>(), happened: RaidEvent[] = [];
  let known = -1, rng = createRng(seed), landing: Landing | null = null, size = 0;
  const enter = (mind: Mind, act: Act, wait = 0) => { mind.act = act; mind.time = 0; mind.wait = wait; mind.path = []; mind.stuck = 0; mind.crouch = false; };
  const turnTo = (one: Animal, to: Point, dt: number) => { const turn = Math.atan2(to.x - one.x, to.z - one.z) - one.heading; one.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9); };
  /** Krok. Zwraca, jaką część drogi udało się przejść. */
  const step = (one: Animal, to: Point, speed: number, dt: number, facing?: Point, stranger = true): number => {
    const away = distance(one, to);
    if (away < 0.05) return 1;
    const from = { x: one.x, z: one.z }, wish = Math.min(speed * dt, away), next = walker.step(from, { x: (to.x - one.x) / away, z: (to.z - one.z) / away }, wish / WALK_SPEED, stranger);
    turnTo(one, facing ?? to, dt);
    if (!dry(next)) return 0;
    const gone = distance(from, next);
    one.x = next.x; one.z = next.z;
    one.speed = gone / dt;
    one.stride += gone * 2.6;
    return Math.max(0, away - distance(one, to)) / wish;
  };
  /** Bieg z omijaniem przeszkód. Gdy drogę zagradza palisada albo brama, uderza w nią. Prawda oznacza, że jest na miejscu. */
  const travel = (one: Animal, mind: Mind, to: Point, speed: number, dt: number, { state }: RaidScene, near = 0.35, stranger = true): boolean => {
    if (distance(one, to) < near) return true;
    const walls = state.buildings.filter(({ id }) => id === "palisade" || id === "gate");
    if (stranger && mind.bash > 0) {
      const wall = walls.map((o) => ({ o, away: awayFrom(o, one) })).sort((a, b) => a.away - b.away)[0];
      mind.bash -= dt;
      if (wall && wall.away < 1.6) {
        turnTo(one, wall.o, dt);
        one.mood = "lunge";
        one.time = mind.bash % 1.1 > 0.55 ? 0 : 0.45 - Math.max(0, mind.bash % 1.1 - 0.1);
        if (Math.floor(mind.bash / 1.1) !== Math.floor((mind.bash + dt) / 1.1)) happened.push({ type: "batter", at: { x: wall.o.x, z: wall.o.z } });
        if (mind.bash <= 0) mind.bash = 2.2;
        return false;
      }
      mind.bash = 0;
    }
    const next = mind.path[0] ?? to;
    if (mind.path.length && distance(one, next) < 0.3) { mind.path.shift(); return false; }
    mind.sought -= dt;
    // Kto stoi w miejscu, ten szuka innej drogi, a gdy jej nie ma, wyważa mur.
    if (step(one, next, speed, dt, undefined, stranger) > 0.35) { mind.stuck = Math.max(0, mind.stuck - dt * 0.5); return false; }
    mind.stuck += dt;
    if (mind.stuck < 0.35 || mind.sought > 0) return false;
    mind.stuck = 0;
    mind.sought = 2.5;
    // Przez bramę szuka się drogi tak, jakby była otwarta, więc na końcu i tak trzeba ją wyważyć.
    if (stranger && walls.some((o) => awayFrom(o, one) < 1.3)) { mind.path = []; mind.bash = 2.2; return false; }
    mind.path = distance(one, to) < 34 ? route(one, to) ?? [] : [];
    if (!mind.path.length) { const angle = Math.atan2(to.x - one.x, to.z - one.z) + mind.side * 1.3; mind.path = [{ x: one.x + Math.sin(angle) * 3, z: one.z + Math.cos(angle) * 3 }]; }
    return false;
  };

  /** Następna osłona: bliżej celu, po swojej stronie i jeszcze wolna. */
  const coverFor = (one: Animal, mind: Mind, target: Point): Point => {
    const now = distance(one, target), wanted = Math.max(9 + (one.spawn.id % 3) * 2, now - 13), heart = landing!, base = Math.atan2(heart.out.x, heart.out.z) + mind.side;
    const taken = [...minds].filter(([id]) => id !== one.spawn.id).flatMap(([, { cover }]) => (cover ? [cover] : []));
    let best: Point | null = null, least = 14;
    for (const o of walker.obstacles(one)) {
      if (o.low || o.building || o.radius < 0.18 || o.radius > 4) continue;
      const away = distance(o, target) || 1, spot = { x: o.x + ((o.x - target.x) / away) * (o.radius + 0.5), z: o.z + ((o.z - target.z) / away) * (o.radius + 0.5) };
      const turn = Math.atan2(o.x - target.x, o.z - target.z) - base, off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
      const score = Math.abs(away - wanted) * 0.9 + distance(one, spot) * 0.25 + off * 2.2 + (mind.cover && distance(mind.cover, spot) < 2 ? 20 : 0) + (taken.some((p) => distance(p, spot) < 1.6) ? 20 : 0);
      if (score < least && dry(spot)) { least = score; best = spot; }
    }
    if (best) return best;
    // Na otwartym terenie podbiega zakosami i przyklęka.
    const angle = Math.atan2(one.x - target.x, one.z - target.z) + (rng() - 0.5) * 0.7 + Math.max(-0.35, Math.min(0.35, mind.side * 0.3));
    return walker.arrival({ x: target.x + Math.sin(angle) * wanted, z: target.z + Math.cos(angle) * wanted });
  };

  /** Uciekinier i napastnik, który go trzyma. */
  let runner: Animal | null = null, captor: number | null = null;
  const release = () => { captor = null; };
  /** Biegnie do bazy, a tam kuca przy spichlerzu. Złapany idzie za napastnikiem, dopóki gracz go nie odbije. */
  const run = (one: Animal, dt: number, { state }: RaidScene) => {
    const mind = minds.get(one.spawn.id), heart = baseHeart(state);
    one.peace = true;
    one.aware = 0;
    one.mood = "calm";
    runner = one;
    if (!mind || !heart || !state.raid || state.raid.caught || state.raid.day !== known) { one.hidden = true; runner = null; return; }
    one.crouch = false;
    if (captor !== null) {
      const by = holder;
      if (!by || by.mood === "dead" || by.hidden || minds.get(captor)?.act !== "haul") return release();
      const from = { x: one.x, z: one.z }, to = { x: by.x - Math.sin(by.heading) * 0.8, z: by.z - Math.cos(by.heading) * 0.8 }, away = distance(from, to), share = Math.min(1, (dt * 5) / (away || 1));
      one.x += (to.x - one.x) * share; one.z += (to.z - one.z) * share;
      one.speed = (away * share) / dt; one.stride += away * share * 2.6;
      turnTo(one, by, dt);
      return;
    }
    if (travel(one, mind, heart, RUNNER.pace, dt, { state } as RaidScene, 2.2, false)) { one.crouch = true; turnTo(one, landing!, dt); }
  };
  let holder: Animal | null = null;

  return {
    events: () => happened.splice(0),
    active: (state, all) => (state.raid?.phase === "ashore" ? all.filter((one) => one.spawn.raider !== undefined && !one.hidden && one.mood !== "dead").length : 0),
    spawns(state, from) {
      const { raid } = state, heart = baseHeart(state);
      if (!raid || raid.phase !== "ashore" || !raid.seen || !heart || known === raid.day) return [];
      known = raid.day;
      landing = from;
      size = raid.size;
      rng = createRng(seed + raid.day * 31);
      minds.clear();
      runner = null;
      release();
      const start = Math.min(FROM, from.away - 1), late = raid.left < RAID.stays - 40;
      const calm = (): Mind => ({ act: "run", time: 0, wait: 0, cover: null, goal: null, throws: 0, side: 0, path: [], sought: 0, stuck: 0, bash: 0, spiked: [], carries: false, tired: 0, crouch: false });
      const chased: Spawn[] = [];
      if (raid.runaway !== undefined && !raid.caught) {
        const id = raiderId(raid, 9), reach = Math.max(8, (late ? start * 0.5 : start) - RUNNER.ahead), spot = walker.arrival({ x: heart.x + from.out.x * reach, z: heart.z + from.out.z * reach });
        minds.set(id, calm());
        chased.push({ id, kind: captives[raid.runaway]!.kind, zone: raid.zone, runner: raid.runaway, x: spot.x, z: spot.z });
      }
      return [...chased, ...Array.from({ length: raid.size }, (_, nth): Spawn => {
        // Im dalej od morza, tym szerzej obchodzą bazę.
        const id = raiderId(raid, nth), side = ((nth + 0.5) / raid.size - 0.5) * 2 * Math.min(1.5, from.away / 45), angle = Math.atan2(from.out.x, from.out.z) + side * (start / from.away < 0.9 ? 1 : 0.35);
        const reach = late ? start * 0.5 : start, spot = walker.arrival({ x: heart.x + Math.sin(angle) * reach, z: heart.z + Math.cos(angle) * reach });
        minds.set(id, { ...calm(), wait: nth * 0.5, side });
        return { id, kind: raiderKindOf(id), zone: raid.zone, raider: nth, x: spot.x, z: spot.z };
      })];
    },
    guide(one, dt, scene) {
      if (one.spawn.runner !== undefined) return run(one, dt, scene);
      const { state, player } = scene, mind = minds.get(one.spawn.id), heart = baseHeart(state), { reach } = creatures[one.spawn.kind].threat!;
      const over = !state.raid || state.raid.day !== known || state.raid.phase !== "ashore";
      if (!mind || !landing || (over && mind.act !== "flee")) { if (!mind || !landing) { one.hidden = true; return; } enter(mind, "flee"); }
      if (one.hidden) return;
      mind.time += dt;
      one.crouch = mind.crouch;
      const brute = one.spawn.kind === "cannibalBrute", boxes = loot(state), routed = isRouted(state);
      const fights = scene.prey && (distance(one, player) < 42 || (heart !== null && distance(heart, player) < 42)), away = distance(one, player), level = !player.level;
      if ((routed || !heart) && mind.act !== "flee") enter(mind, "flee");
      const spike = state.buildings.find((o) => o.id === "spikes" && !mind.spiked.includes(o) && awayFrom(o, one) < 0.75);
      if (spike) { mind.spiked.push(spike); mind.tired = 2.4; one.hurt = 1; happened.push({ type: "spiked", one }); }
      mind.tired = Math.max(0, mind.tired - dt);
      const slow = mind.tired > 0 ? 0.45 : 1;
      // Wrogiem jest gracz, a gdy go nie ma, najbliższy pojemnik.
      const box = [...boxes].sort((a, b) => distance(a, one) - distance(b, one))[0], target: Point = fights ? player : box ?? heart ?? player, takes = box !== undefined && !mind.carries && ((one.spawn.raider! % 3 === 2 && distance(one, box) < 24) || (!fights && distance(one, box) < 30));
      const down = fallen(state).map((nth) => raiderId(state.raid!, nth)), others = [...minds].filter(([id]) => id !== one.spawn.id && !down.includes(id)).map(([, { act }]) => act);
      const busy = others.filter((act) => act === "run").length, mayRun = busy < Math.max(1, Math.ceil(size / 2));
      // Najwyżej dwóch goni uciekiniera, a reszta zajmuje się graczem.
      const hunts = runner !== null && captor === null && !routed && others.filter((act) => act === "hunt" || act === "haul").length < 2;
      // Wręcz walczy naraz najwyżej dwóch, a reszta ich osłania.
      const mayCharge = others.filter((act) => act === "charge" || act === "swing" || act === "back").length < 2;
      if (one.hurt === 1 && captor === one.spawn.id) release();
      if (one.hurt === 1 && mind.act !== "flee" && mind.act !== "charge" && mind.act !== "swing" && !spike) { if (mayCharge && (brute || away < CLOSE)) enter(mind, "charge"); else { mind.goal = null; enter(mind, "run"); } }
      one.mood = "chase";
      one.aware = 1;
      switch (mind.act) {
        case "run": {
          if (mind.time < mind.wait) { one.mood = "calm"; one.aware = 0; return; }
          if (hunts) { enter(mind, "hunt"); return; }
          if (takes) { enter(mind, "loot"); return; }
          if (fights && level && mayCharge && away < (brute ? 17 : CLOSE)) { enter(mind, "charge"); return; }
          if (!mind.goal) { mind.cover = coverFor(one, mind, target); mind.goal = mind.cover; mind.throws = 0; }
          if (travel(one, mind, mind.goal, RUN * slow, dt, scene) || mind.time > 9) { mind.goal = null; enter(mind, "hide", 0.7 + rng() * 1.5); }
          return;
        }
        case "hide":
          one.mood = "calm";
          one.aware = 0;
          mind.crouch = true;
          turnTo(one, target, dt);
          if (hunts) { enter(mind, "hunt"); return; }
          if (takes) { enter(mind, "loot"); return; }
          if (fights && level && mayCharge && away < (brute ? 17 : CLOSE)) { enter(mind, "charge"); return; }
          if (mind.time < mind.wait) return;
          // Kto już dwa razy rzucił albo ma za daleko, zmienia miejsce, gdy tylko ktoś inny go osłania.
          if (!brute && fights && away < THROW && mind.throws < 2) { enter(mind, "peek"); return; }
          if (mayRun) enter(mind, "run");
          else mind.wait = mind.time + 0.4;
          return;
        case "peek": {
          // Wychyla się z boku osłony. To chwila, w której gracz może trafić.
          const cover = mind.cover ?? one, off = distance(player, cover) || 1, turn = (one.spawn.id + mind.throws) % 2 ? 1 : -1, spot = { x: cover.x + ((player.z - cover.z) / off) * turn * 1.15, z: cover.z - ((player.x - cover.x) / off) * turn * 1.15 };
          if (distance(one, spot) > 0.25 && mind.time < 0.7) { step(one, spot, 2.6 * slow, dt, player); return; }
          enter(mind, "throw");
          return;
        }
        case "throw":
          turnTo(one, player, dt);
          if (mind.time < WIND) { one.mood = "alert"; one.time = 0; return; }
          if (mind.time - dt < WIND) {
            // Za przeszkodą nie rzuca, tylko szuka lepszego miejsca.
            if (fights && away < THROW + 4 && walker.clearLine({ x: one.x, z: one.z }, player)) happened.push({ type: "throw", one });
            else mind.throws = 2;
            mind.throws++;
          }
          one.mood = "lunge";
          one.time = 0.27 + (mind.time - WIND) * 0.5;
          if (mind.time < WIND + 0.35) return;
          if (mind.cover && distance(one, mind.cover) > 0.3 && mind.time < WIND + 1.2) { one.mood = "chase"; step(one, mind.cover, 3 * slow, dt, player); return; }
          enter(mind, "hide", 1.1 + rng() * 1.6);
          return;
        case "charge":
          if (!fights || !level || (mind.time > 9 && away > 6) || away > 26) { mind.goal = null; enter(mind, "run"); return; }
          if (away < reach * 0.85 && walker.clearLine(one, player)) { enter(mind, "swing"); return; }
          // Z bliska podbiega zakosami, więc nie jest nieruchomym celem.
          travel(one, mind, away > 6 ? { x: player.x + ((one.z - player.z) / away) * Math.sin(mind.time * 2.6) * 2.4, z: player.z - ((one.x - player.x) / away) * Math.sin(mind.time * 2.6) * 2.4 } : player, creatures[one.spawn.kind].threat!.chase * slow, dt, scene, 0.6);
          return;
        case "swing":
          turnTo(one, player, dt * 0.5);
          one.mood = "lunge";
          one.time = mind.time;
          if (mind.time < 0.5) return;
          if (away < reach) happened.push({ type: "strike", one });
          enter(mind, "back", 1.7 + rng() * 1.1);
          return;
        case "back":
          one.mood = "retreat";
          step(one, { x: one.x * 2 - player.x, z: one.z * 2 - player.z }, 2.2 * slow, dt, player);
          if (mind.time > mind.wait) { if (brute || away < CLOSE) enter(mind, "charge"); else enter(mind, "run"); }
          return;
        case "loot": {
          if (!box || mind.time > 25) { mind.carries = !box; enter(mind, "run"); return; }
          if (distance(one, box) > 1.5) { mind.wait = 0; travel(one, mind, box, RUN * slow, dt, scene, 1.45); return; }
          turnTo(one, box, dt);
          one.job = "haul";
          one.stride += dt * WORK_BEAT;
          mind.wait += dt;
          if (mind.wait < 3) return;
          happened.push({ type: "pillage", at: { x: box.x, z: box.z } });
          mind.carries = true;
          enter(mind, "flee");
          return;
        }
        case "hunt":
          if (!runner || captor !== null) { mind.goal = null; enter(mind, "run"); return; }
          if (distance(one, runner) > 1.15) { mind.wait = Math.max(0, mind.wait - dt); travel(one, mind, runner, RUNNER.hunt * slow, dt, scene, 1.1); return; }
          // Złapanie trwa chwilę, więc gracz zdąży uderzyć albo strzelić.
          turnTo(one, runner, dt);
          one.mood = "alert";
          one.time = 0;
          mind.wait += dt;
          if (mind.wait < RUNNER.grab) return;
          captor = one.spawn.id;
          holder = one;
          enter(mind, "haul");
          return;
        case "haul": {
          const boat = { x: landing.x - landing.out.x * 2, z: landing.z - landing.out.z * 2 };
          travel(one, mind, boat, RUNNER.haul * slow, dt, scene, 2);
          if (distance(one, boat) > 3 && mind.time < 40) return;
          happened.push({ type: "caught" });
          one.hidden = true;
          return;
        }
        case "flee": {
          const boat = { x: landing.x - landing.out.x * 2, z: landing.z - landing.out.z * 2 };
          travel(one, mind, boat, FLEE * slow, dt, scene, 2);
          // Kto dobiegł do łodzi albo zniknął z oczu, ten już nie wraca.
          if (distance(one, boat) < 3 || (mind.time > 7 && away > 48) || mind.time > 35) one.hidden = true;
        }
      }
    },
  };
}
