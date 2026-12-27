import type { FolkJob } from "../models/folkMoves";
import { RUN } from "../game/data/balance";
import { CROCODILES, creatures, DRINKERS, LURKERS, dwellers, FIGHT, habitats, JAGUARS, nesting, SNEAK, VIPERS, type CreatureId } from "../game/data/creatures";
import { zoneAt } from "../game/data/zones";
import { createRng } from "../game/rng";
import type { Position } from "../game/state";
import { people } from "../game/data/tribe";
import { captives } from "../game/data/captives";
import { bedOf, penSpot } from "./folk";
import { depthInZone, ENTRANCE, POND, type Land } from "./field";
import { APOTHEM, type Point } from "./hex";
import { furnish, nestOf, TILE, type Interior } from "./interior";
import { createTroop, type Climbing } from "./monkeys";
import { WALK_SPEED, type Walker } from "./walker";

// Stworzenia, które same się ruszają. Czysta matematyka, bez Three.js. Rany i śmierć liczy `src/game/fight.ts`.

/** Skąd pochodzi stworzenie. Numer jest stały dla danego miejsca, więc zapis pamięta, kto został pokonany. */
export interface Spawn extends Point { id: number; kind: CreatureId; zone?: number; /** Mieszkaniec osady z listy `people`. */ person?: number; /** Jeniec z listy `captives`. */ captive?: number; /** Który to napastnik w najeździe (`raiders.ts`). */ raider?: number; /** Uciekinier, którego gonią (numer z `captives`). */ runner?: number; /** Mieszka przy spichlerzu, który stoi w tym miejscu. */ base?: string; /** Tubylec z wersji deweloperskiej: chodzi spokojnie i nie walczy. */ tame?: true; /** Nocny łowca: od razu wie, gdzie jest gracz, a rano odchodzi. */ stalker?: true }

/** Człowiek, którym rządzi osada, a nie zwykłe zachowanie zwierząt. */
export const isPerson = ({ person, captive, raider, runner }: Spawn) => person !== undefined || captive !== undefined || raider !== undefined || runner !== undefined;

export type Mood = "calm" | "alert" | "chase" | "lunge" | "retreat" | "flee" | "tired" | "dead";

export interface Animal extends Position {
  readonly spawn: Spawn;
  mood: Mood;
  /** Ile sekund trwa już obecny nastrój. */
  time: number;
  heading: number;
  /** Faza kroku i to, jak szybko stworzenie teraz idzie. */
  stride: number;
  speed: number;
  /** Wysokość nad ziemią, dla tych, które latają. */
  lift: number;
  goal: Point | null;
  /** Ile sekund stoi w miejscu, zanim znów ruszy. */
  rest: number;
  stamina: number;
  /** Czujność od 0 do 1. Pełna oznacza, że stworzenie zauważyło gracza. */
  aware: number;
  /** Gaśnie od 1 do 0 po ciosie gracza. */
  hurt: number;
  /** Dla morskich: wysokość środka ciała i pochylenie przodu w górę. */
  y?: number;
  pitch?: number;
  /** Mieszkaniec osady, który nie chce walczyć. */
  peace?: boolean;
  asleep?: boolean;
  /** Praca, którą teraz widać. Jej rytm liczy `stride`. */
  job?: FolkJob | undefined;
  crouch?: boolean;
  /** Małpa: co robi na drzewie albo pod nim (`monkeys.ts`). */
  climb?: Climbing | undefined;
  /** Teraz go tu nie ma. */
  hidden?: boolean;
  /** Numer gracza, na którego stworzenie teraz patrzy (`who`). */
  rival?: number | undefined;
}

export interface Surroundings {
  /** Numer gracza, gdy na wyspie jest ich kilku. */
  who?: number;
  player: Position;
  /** Czy gracza da się teraz zaatakować: nie na tratwie, nie w wodzie i nie w środku filmowego ataku. */
  prey: boolean;
  /** Miejsca, do których stworzenia nie podejdą: ogniska, lampy i domy. */
  isSafe(p: Point): boolean;
  /** Mnożnik wzroku. Światło w ręce odstrasza zwierzęta nocą. */
  caution: number;
  /** Gracz się skrada, idzie i ma światło w ręce. Bez tego liczy się zwykły chód ze światłem. */
  sneaking?: boolean;
  moving?: boolean;
  /** Biegnie, więc słychać go z daleka. */
  running?: boolean;
  lit?: boolean;
  /** Prowadzi mieszkańców osady (`folk.ts`). Fałsz oznacza, że wojownik walczy jak każde stworzenie. */
  folk?: (one: Animal, dt: number) => boolean;
}

/** Tylko tak blisko gracza stworzenia żyją i widać je na ekranie. */
export const ALIVE = 75;
/** Tak daleko od swojego miejsca najwyżej pobiegnie za graczem. */
const LEASH = 45;
const WANDER = 10;
/** Sekundy: ostrzeżenie przed pogonią, zamach, odskok po ataku i odpoczynek po nieudanej pogoni. */
export const PACE = { alert: 0.9, lunge: 0.45, retreat: 1.5, tired: 7, dead: 2.6 };
const FLY = 6;
/** Z tylu metrów stworzenia słyszą, że coś upadło. */
const NOISE = 9;

export interface Herd {
  /** Stworzenia w pobliżu, także te, które właśnie padają. */
  near(): readonly Animal[];
  /** Rusza stworzeniami i zwraca te, które właśnie dosięgły gracza. */
  update(dt: number, around: Surroundings, /** Pozostali gracze. Każde stworzenie zajmuje się jednym, a kogo dosięgło, mówi `rival`. */ others?: readonly Surroundings[]): Animal[];
  /** Najbliższe groźne stworzenie w zasięgu ciosu. */
  foe(player: Position, further?: number, /** Z tak bliska da się też zapolować na spokojne zwierzę. */ hunting?: number): Animal | null;
  /** Czy ktoś właśnie goni gracza. */
  hunters(): number;
  /** Cios odrzuca stworzenie od gracza. */
  stagger(animal: Animal, from: Point): void;
  /** Ogień: stworzenie odpuszcza i wraca do siebie. */
  frighten(animal: Animal): void;
  /** Coś upadło: płochliwe uciekają, a groźne odwracają się w tamtą stronę. */
  noise(at: Point): void;
  /** Uzgadnia z zapisem, kto nie żyje. Pozostali wracają do siebie. */
  setSlain(gone: (spawn: Spawn) => boolean): void;
  add(spawns: readonly Spawn[]): void;
  /** Usuwa napastników z poprzedniego najazdu albo wszystkich, których wskaże warunek. */
  dismiss(goes?: (spawn: Spawn) => boolean): void;
}

export const wake = (spawn: Spawn): Animal => ({
  spawn, x: spawn.x, z: spawn.z, mood: spawn.stalker ? "alert" : "calm", time: 0, heading: (spawn.id * 2.4) % 6.28, stride: spawn.id, speed: 0,
  lift: spawn.kind === "bat" ? 1.5 : 0, goal: null, rest: (spawn.id % 5) * 0.7, stamina: creatures[spawn.kind].threat?.stamina ?? 0, hurt: 0, aware: spawn.stalker ? 1 : 0, climb: undefined,
});

/** Czy stworzenie właśnie atakuje. */
export const isHunting = ({ mood }: Pick<Animal, "mood">) => mood === "alert" || mood === "chase" || mood === "lunge" || mood === "retreat";
const between = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const sameFloor = (walker: Walker, a: Position, b: Position) => Math.abs(walker.footing(a) - walker.footing(b)) <= 1.6;
/** Kogo da się uderzyć: najbliższe groźne stworzenie w zasięgu, a gdy takiego nie ma, spokojne zwierzę tuż obok. */
export function foeNear(near: readonly Animal[], walker: Walker, player: Position, further = 0, hunting = 0): Animal | null {
  let best: Animal | null = null, closest = Infinity, tame: Animal | null = null, nearest = Math.min(hunting, FIGHT.game + FIGHT.reach + further);
  for (const one of near) {
    const { threat, game } = creatures[one.spawn.kind], away = between(one, player);
    if (game && one.mood !== "dead" && one.lift < 1.5 && away < nearest && sameFloor(walker, one, player)) { nearest = away; tame = one; }
    if (!threat || one.spawn.tame || one.peace || one.hidden || one.mood === "dead") continue;
    if (away < threat.reach + FIGHT.reach + further && away < closest && sameFloor(walker, one, player)) { closest = away; best = one; }
  }
  return best ?? tame;
}
/** Kto właśnie atakuje gracza z bliska. Przy takim przeciwniku nie robi się nic innego. `quarrel` to ktoś, z kim walka trwa, choć sam tylko ucieka. */
export function attackerOf(near: readonly Animal[], walker: Walker, player: Position, quarrel: Animal | null = null): Animal | null {
  return near.filter((one) => one.mood !== "dead" && !one.hidden && !one.peace && between(one, player) < FIGHT.engaged && sameFloor(walker, one, player) && ((creatures[one.spawn.kind].threat && !one.spawn.tame && isHunting(one)) || quarrel === one))
    .sort((a, b) => between(a, player) - between(b, player))[0] ?? null;
}
/** Komu z graczy przygląda się stworzenie: temu, kto jest bliżej, ale w pogoni nie zmienia celu przy byle okazji. */
function facing(one: Animal, all: readonly Surroundings[]): Surroundings {
  const cost = ({ player, prey, who }: Surroundings) => between(one, player) * (one.rival === who && isHunting(one) ? 0.55 : 1) + (prey ? 0 : 1000);
  const best = all.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  one.rival = best.who;
  return best;
}

export function createHerd(walker: Walker, dry: (p: Point) => boolean, seed: number, first: readonly Spawn[] = []): Herd {
  const rng = createRng(seed + 90_001);
  let all: Animal[] = first.map(wake), near: Animal[] = [], sinceLook = Infinity, gone: (spawn: Spawn) => boolean = () => false;
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
  const turnTo = (one: Animal, angle: number, amount: number) => { const turn = angle - one.heading; one.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, amount); };
  const enter = (one: Animal, mood: Mood) => { one.mood = mood; one.time = 0; one.goal = null; if (mood === "calm") one.aware = Math.min(one.aware, 0.4); };

  /** Krok w stronę punktu. Fałsz oznacza, że dalej się nie da. */
  const go = (one: Animal, to: Point, speed: number, dt: number, around: Surroundings, backwards = false): boolean => {
    const dx = to.x - one.x, dz = to.z - one.z, away = Math.hypot(dx, dz);
    if (away < 0.05) return false;
    const share = Math.min(1, away / (speed * dt)), direction = { x: dx / away, z: dz / away }, from = { x: one.x, z: one.z };
    const next = one.lift > 2 ? { x: one.x + direction.x * speed * dt * share, z: one.z + direction.z * speed * dt * share } : walker.step(from, direction, (dt * share * speed) / WALK_SPEED, true);
    if (!backwards) turnTo(one, Math.atan2(direction.x, direction.z), dt * 7);
    if (!dry(next) || (around.isSafe(next) && !around.isSafe(from))) return false;
    const gone = distance(from, next);
    one.x = next.x;
    one.z = next.z;
    one.speed = gone / dt;
    one.stride += gone * 2.6;
    return gone > speed * dt * share * 0.25;
  };

  const troop = createTroop(walker, rng, go);
  const stroll = (one: Animal, dt: number, around: Surroundings) => {
    if (one.rest > 0) { one.rest -= dt; return; }
    if (!one.goal) {
      const angle = rng() * Math.PI * 2, away = 2 + rng() * WANDER;
      one.goal = { x: one.spawn.x + Math.sin(angle) * away, z: one.spawn.z + Math.cos(angle) * away };
    }
    if (distance(one, one.goal) < 0.5 || one.time > 14 || !go(one, one.goal, creatures[one.spawn.kind].pace, dt, around)) {
      one.goal = null;
      one.time = 0;
      one.rest = 1 + rng() * 5;
    }
  };

  /** Jak mocno stworzenie wyczuwa gracza: 0 to wcale, 1 to z samego bliska. Każdy gatunek ma inny wzrok i słuch. */
  const senses = (one: Animal, away: number, around: Surroundings): number => {
    const { player, sneaking = false, moving = true, running = false, lit = true } = around, { sight, view, hearing, darkSight } = creatures[one.spawn.kind].threat!;
    const off = Math.atan2(player.x - one.x, player.z - one.z) - one.heading, ahead = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < view;
    if (away < SNEAK.touch && (ahead || !sneaking)) return 1;
    const eyes = ahead ? (lit ? sight : darkSight ?? sight) * around.caution * (sneaking ? SNEAK.seen : 1) : 0, ears = moving ? hearing * (sneaking ? SNEAK.noise : running ? RUN.noise : 1) : 0;
    const clear = walker.clearLine(one, player), seen = clear && away < eyes ? 1 - away / eyes : 0, heard = away < ears * (clear ? 1 : 0.5) ? 1 - away / (ears * (clear ? 1 : 0.5)) : 0;
    return Math.max(seen, heard, seen + heard > 0 ? 0.05 : 0);
  };

  /** Prawda, gdy stworzenie właśnie dosięgło gracza. */
  const live = (one: Animal, dt: number, around: Surroundings): boolean => {
    const { player } = around, { shy, flies, threat, pace } = creatures[one.spawn.kind], away = distance(one, player), level = Math.abs(walker.footing(one) - walker.footing(player)) < 1.6;
    one.time += dt;
    one.hurt = Math.max(0, one.hurt - dt * 3);
    one.speed = 0;
    one.job = undefined;
    if (one.mood === "dead") return false;
    if (isPerson(one.spawn) && (!around.folk || around.folk(one, dt))) return false;
    if (one.spawn.kind === "monkey" && troop(one, dt, around)) return false;
    if (!threat || one.spawn.tame) {
      if (one.mood === "flee") {
        if (flies) one.lift += ((one.time < 6 ? FLY : 0) - one.lift) * Math.min(1, dt * (one.time < 6 ? 1.3 : 0.7));
        const run = flies ? 5 : 4.6, angle = Math.atan2(one.x - player.x, one.z - player.z) + Math.sin(one.spawn.id * 7) * 0.6;
        // Kapibara odchodzi tylko kawałek, a krab nie szybciej, niż umie.
        if (one.time < (flies ? 6 : 2.5)) go(one, { x: one.x + Math.sin(angle) * 4, z: one.z + Math.cos(angle) * 4 }, one.spawn.kind === "crab" ? 2.6 : one.spawn.kind === "capybara" ? 2 : run, dt, around);
        else if (one.lift < 0.15) { one.lift = 0; enter(one, "calm"); one.rest = 2; }
        return false;
      }
      if (shy && away < shy * (around.sneaking ? SNEAK.shy : 1)) enter(one, "flee");
      else stroll(one, dt, around);
      return false;
    }
    const safe = !around.prey || around.isSafe(player), astray = distance(one, one.spawn);
    const sees = !safe && level && away < Math.max(threat.sight, threat.hearing * (around.running ? RUN.noise : 1)) * around.caution * (one.mood === "chase" ? 1.7 : 1) && (away < 2 || walker.clearLine(one, player));
    // Spokojne stworzenie musi najpierw gracza zauważyć. Z bliska trwa to chwilę, z daleka dłużej.
    const felt = safe || !level ? 0 : senses(one, away, around);
    if (one.mood === "calm") one.aware = Math.max(0, Math.min(1, one.aware + (felt > 0 ? dt / (SNEAK.fast + (1 - felt) * SNEAK.slow) : -dt * SNEAK.calm)));
    else one.aware = one.mood === "tired" ? 0 : 1;
    switch (one.mood) {
      case "alert":
        turnTo(one, Math.atan2(player.x - one.x, player.z - one.z), dt * 8);
        if (one.time >= PACE.alert) { one.stamina = threat.stamina; enter(one, sees ? "chase" : "calm"); }
        return false;
      case "chase": {
        one.stamina -= dt;
        if (sees) one.goal = { x: player.x, z: player.z };
        if (safe || one.stamina <= 0 || astray > LEASH) { enter(one, "tired"); return false; }
        if (sees && away < threat.reach * 0.85) { enter(one, "lunge"); return false; }
        // Gdy gracz zniknie za rogiem, biegnie tam, gdzie widział go ostatnio.
        if (!one.goal || (!sees && distance(one, one.goal) < 0.8) || (!go(one, one.goal, threat.chase, dt, around) && !sees)) enter(one, "calm");
        return false;
      }
      case "lunge":
        turnTo(one, Math.atan2(player.x - one.x, player.z - one.z), dt * 4);
        if (one.time < PACE.lunge) return false;
        enter(one, "retreat");
        // Kto w porę odskoczył, tego nie dosięgnie.
        return !safe && level && away < threat.reach;
      case "retreat":
        if (one.time < PACE.retreat) go(one, { x: one.x * 2 - player.x, z: one.z * 2 - player.z }, pace * 1.3, dt, around, true);
        else enter(one, sees ? "chase" : "calm");
        return false;
      case "tired":
        if (one.time < PACE.tired) { if (astray > 3) go(one, one.spawn, pace * 1.6, dt, around); } else enter(one, "calm");
        return false;
      default:
        if (one.aware >= 1) enter(one, "alert");
        // Coś usłyszało, więc odwraca się w tę stronę.
        else if (one.aware > 0.45) turnTo(one, Math.atan2(player.x - one.x, player.z - one.z), dt * 1.6);
        else if (astray > WANDER * 1.6 && !one.goal) { one.rest = 0; one.goal = { x: one.spawn.x, z: one.spawn.z }; }
        else stroll(one, dt, around);
        return false;
    }
  };

  return {
    near: () => near,
    update(dt, first, others = []) {
      const everyone = [first, ...others];
      sinceLook += dt;
      if (sinceLook > 0.4) {
        sinceLook = 0;
        const close = all.filter((one) => (one.spawn.raider !== undefined || one.spawn.runner !== undefined ? !one.hidden : everyone.some(({ player }) => distance(one, player) < ALIVE)) && (one.mood !== "dead" || one.time < PACE.dead));
        // Kto został daleko, przy następnym spotkaniu jest znowu u siebie.
        for (const one of near) if (one.mood !== "dead" && !close.includes(one)) Object.assign(one, wake(one.spawn));
        near = close;
      }
      const bites: Animal[] = [];
      for (let left = dt; left > 0; left -= 0.1) for (const one of near) if (live(one, Math.min(left, 0.1), others.length ? facing(one, everyone) : first)) bites.push(one);
      return bites;
    },
    foe: (player, further = 0, hunting = 0) => foeNear(near, walker, player, further, hunting),
    hunters: () => near.filter(isHunting).length,
    stagger(one, from) {
      // Ostatni cios: pokonany już nie wstaje.
      if (one.mood === "dead") return;
      const away = Math.max(0.1, distance(one, from)), to = { x: (one.x - from.x) / away, z: (one.z - from.z) / away };
      const next = walker.step({ x: one.x, z: one.z }, to, 0.6 / WALK_SPEED);
      if (dry(next)) Object.assign(one, { x: next.x, z: next.z });
      one.hurt = one.aware = 1;
      // Cios przerywa zamach, ale rozzłoszczone stworzenie zaraz wraca.
      if (one.spawn.raider !== undefined) return;
      if (!creatures[one.spawn.kind].threat) return enter(one, "flee");
      if (one.mood !== "retreat") { enter(one, "retreat"); one.time = PACE.retreat - 0.55; }
      one.stamina = Math.max(one.stamina, 4);
    },
    frighten(one) { if (one.mood !== "dead") enter(one, "tired"); },
    noise(at) {
      for (const one of near) {
        if (one.mood !== "calm" || isPerson(one.spawn) || distance(one, at) > NOISE) continue;
        if (creatures[one.spawn.kind].shy) enter(one, "flee");
        else if (creatures[one.spawn.kind].threat) { one.goal = { ...at }; one.rest = one.time = 0; }
      }
    },
    setSlain(next) {
      gone = next;
      for (const one of all) {
        const down = gone(one.spawn);
        if (down && one.mood !== "dead") { enter(one, "dead"); if (!near.includes(one)) one.time = PACE.dead; }
        else if (!down && one.mood === "dead") Object.assign(one, wake(one.spawn));
      }
    },
    dismiss(goes = (spawn) => spawn.raider !== undefined || spawn.runner !== undefined) { const stays = ({ spawn }: Animal) => !goes(spawn); all = all.filter(stays); near = near.filter(stays); },
    add(spawns) {
      all = [...all, ...spawns.map(wake)];
      this.setSlain(gone);
      sinceLook = Infinity;
    },
  };
}

/** Gdy gracz jest tak blisko heksu, pojawiają się na nim stworzenia. */
export const SPAWN_NEAR = 110;

/** Stworzenia jednego heksu. Nie zmieniają numerów zwykłych rzeczy, bo są osobną listą. */
export function spawnLand(land: Land, zone: number): Spawn[] {
  const { biome, island } = zoneAt(zone), field = land.fields[zone]!, rng = createRng(land.seed * 13 + zone * 7717 + 5), spawns: Spawn[] = [];
  const far = (p: Point, o: Point, away: number) => Math.hypot(p.x - o.x, p.z - o.z) > away;
  const fits = (p: Point, hostile: boolean) => {
    if (depthInZone(zone, p) < 4 || land.shapeAt(p.x, p.z) < 0.35 || [...land.ruins, ...land.stations].some((ruin) => ruin.within(p, 6))) return false;
    if (field.pond && !far(p, field.pond, POND.radius + 1)) return false;
    return !hostile || (land.entrances.every((o) => far(p, o, ENTRANCE + 22)) && far(p, field.start, 60));
  };
  const add = (kind: CreatureId, p: Point) => spawns.push({ id: spawns.length, kind, zone, x: p.x, z: p.z });
  const group = (kind: CreatureId, count: number, [low, high]: readonly [number, number]) => {
    const hostile = creatures[kind].threat !== undefined;
    for (let tries = 0; tries < 60; tries++) {
      const p = { x: field.center.x + (rng() * 2 - 1) * APOTHEM, z: field.center.z + (rng() * 2 - 1) * APOTHEM * 1.15 };
      if (depthInZone(zone, p) < 4) continue;
      const shore = field.shoreAt(p.x, p.z);
      if (shore < low || shore > high || !fits(p, hostile)) continue;
      for (let n = 0; n < count; n++) {
        const q = n === 0 ? p : { x: p.x + (rng() * 2 - 1) * 4, z: p.z + (rng() * 2 - 1) * 4 };
        if (n === 0 || fits(q, hostile)) add(kind, q);
      }
      return;
    }
  };
  for (const { kind, groups, size, shore } of habitats[biome]) {
    // Na plaży, na której zaczyna się gra, nic nie atakuje.
    if (field.wrecked && creatures[kind].threat) continue;
    for (let n = 0; n < groups; n++) group(kind, size[0] + Math.floor(rng() * (size[1] - size[0] + 1)), shore);
  }
  if (island > 0 && biome === "jungle") for (let n = 0; n < JAGUARS; n++) group("jaguar", 1, [15, 1000]);
  if (field.pond && !field.wrecked) for (let n = 0, angle = rng() * 6.28; n < CROCODILES; n++, angle += 2.6) {
    const p = { x: field.pond.x + Math.sin(angle) * (POND.radius + 5), z: field.pond.z + Math.cos(angle) * (POND.radius + 5) };
    if (fits(p, true)) add("crocodile", p);
  }
  // Mieszkańcy osady, na końcu listy.
  const village = field.stations.find((ruin) => ruin.kind === "village");
  const settle = (young: boolean) => { if (village) people.forEach(({ kind }, person) => { if (Boolean(creatures[kind].child) !== young) return; const bed = bedOf(person); spawns.push({ id: spawns.length, kind, zone, person, ...village.toWorld(bed.x, bed.z) }); }); };
  settle(false);
  if (village) captives.forEach(({ kind }, captive) => { const at = penSpot(captive); spawns.push({ id: spawns.length, kind, zone, captive, ...village.toWorld(at.x, at.z) }); });
  // Żmije doszły później, więc są na samym końcu, żeby inne stworzenia zachowały numery.
  if (!field.wrecked && !village) for (let n = 0; n < (VIPERS[biome] ?? 0); n++) group("viper", 1, [18, 1000]);
  // Dzieci też doszły później.
  settle(true);
  // Wodopoje przyciągają drapieżniki. Znów na samym końcu.
  if (field.pond && !field.wrecked && !village) DRINKERS[biome].forEach((kind, n) => {
    const angle = 1.3 + n * 2.1 + rng(), away = POND.radius + 7 + rng() * 7, p = { x: field.pond!.x + Math.sin(angle) * away, z: field.pond!.z + Math.cos(angle) * away };
    if (fits(p, true)) add(kind === "jaguar" && island === 0 ? "wildBoar" : kind, p);
  });
  if (biome === "swamp") for (let n = 0; n < LURKERS; n++) group("crocodile", 1, [45, 1000]);
  return spawns;
}

/** Tylu strażników pilnuje dolnego poziomu bunkra. */
const GUARDS = 5;
/** Potwory z podziemi: każdy w innej części labiryntu i żaden tuż przy wejściu. */
/** Kto żyje na każdym niższym poziomie jaskini. */
const DEEP_DWELLERS: readonly CreatureId[] = ["giantSpider", "giantSpider", "skeleton", "bat", "bat"];
export function spawnInside(interior: Interior): Spawn[] {
  const { size, isMaze, center, wayOut, kind, site, basement } = interior, rng = createRng(interior.seed * 17 + 3), cells: Point[] = [], spawns: Spawn[] = [];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (isMaze(i, j) && wayOut(center({ i, j })) >= 6 * TILE) cells.push(center({ i, j }));
  for (const { kind: monster, count } of dwellers[kind]) for (let n = 0; n < count; n++) {
    // W pierwszej jaskini jest ich mniej, bo trafia do niej gracz bez broni.
    if (site === 0 && n * 2 >= count) break;
    for (let tries = 0; tries < 40; tries++) {
      const p = cells[Math.floor(rng() * cells.length)]!;
      if (spawns.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < TILE * 2.5)) continue;
      spawns.push({ id: spawns.length, kind: monster, x: p.x, z: p.z });
      break;
    }
  }
  // Na końcu listy, żeby pokonane wcześniej potwory zachowały numery.
  if (basement) {
    const low = basement.cells.filter(({ i }) => i < -4).map(center);
    for (let n = 0, tries = 0; n < GUARDS && tries < 200; tries++) {
      const p = low[Math.floor(rng() * low.length)]!;
      if (spawns.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < TILE * 2.5)) continue;
      spawns.push({ id: spawns.length, kind: "zombie", x: p.x, z: p.z });
      n++;
    }
  }
  // Niższe poziomy jaskini: na każdym kilka potworów, z dala od wyjścia z syfonu.
  for (const { cells: below, entry } of interior.levels) {
    const spots = below.filter((cell) => Math.abs(cell.i - entry.i) + Math.abs(cell.j - entry.j) >= 4).map(center);
    for (const monster of DEEP_DWELLERS) for (let tries = 0; tries < 60; tries++) {
      const p = spots[Math.floor(rng() * spots.length)]!;
      if (spawns.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < TILE * 2)) continue;
      spawns.push({ id: spawns.length, kind: monster, x: p.x, z: p.z });
      break;
    }
  }
  // Zwierzęta przy gnieździe, też na końcu listy.
  const nest = nestOf(furnish(interior));
  if (nest) for (let n = 0; n < (site === 0 ? 1 : nesting[kind].count); n++) {
    const angle = nest.turn + n * 2.4, at = [1.4, 1, 0.6].map((away) => ({ x: nest.x + Math.sin(angle) * away, z: nest.z + Math.cos(angle) * away })).find((p) => interior.margin(p) > 0.5) ?? nest;
    spawns.push({ id: spawns.length, kind: nesting[kind].kind, x: at.x, z: at.z });
  }
  return spawns;
}
