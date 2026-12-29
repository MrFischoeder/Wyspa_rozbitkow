import { endFishing, fishingTool, fishOn, startAngling, strikeFish, tiredness, waterOf, type Angling } from "../game/fishing";
import { tells } from "../game/mode";
import { castSpot } from "../world/angling";
import dictionary from "../i18n/en.json";
import { dismantleStore, fillHeld, joinPile, moveBetween, pourHeld, putAway, putMaterials, sip, splitPile, takeOut } from "../game/storage";
import { takeOffPack, putOnPack } from "../game/packs";
import { armsPace, canLift, lug, setStore, weightOf } from "../game/hauling";
import { isPack, stores } from "../game/data/stores";
import { boxFits } from "../world/hauling";
import { slungOf } from "../game/effects";
import type { ItemId } from "../game/data/items";
import { buildHouse, changePlan, demolishHouse, houseCost, nextPieces, placeHouse, refit } from "../game/house";
import { materialOf, pieceType, tidy, type Level } from "../game/plan";
import { ladderAt } from "../game/joining";
import { isFence, MEND } from "../game/data/raid";
import { markFence, mendFence } from "../game/defence";
import { ladderFoot, onDeck, towerBeside, towersOf, towerUnder } from "../world/tower";
import { holdsCrowbar } from "../game/effects";
import { putOn, takeOff as undress } from "../game/dressing";
import { wears, wornIds } from "../game/armour";
import { wornPack } from "../game/effects";
import { consume, craft, drink, drop, enterSite, enterWater, enterZone, leaveSite, paddle, gather, hold, scoopBog, stepOn, wait, walk, sling } from "../game/actions";
import { nextCastaway } from "../game/castaway";
import { ARMS, BERTH, CLOCK, DIVE, PLACING, RUN, SLEEP, TIRED_SPEED, WORK } from "../game/data/balance";
import { gatherNodes, treeKinds } from "../game/data/nodes";
import type { LookId } from "../game/data/looks";
import { buildings, recipes } from "../game/data/recipes";
import { breakDown, canBreak, foldUp, foldWork, setUp } from "../game/moving";
import { sideOf } from "../game/hands";
import { crackShell, feedHearth, fireSource, KINDLE, lightHearth } from "../game/fire";
import { COOKING } from "../game/data/balance";
import { inPot, tendPot } from "../game/kettle";
import { roast, roastProblem, lightStove, rawOf, roastFire, roastLook, roastOf, roastSeconds, stoveOn, verdict, type Stove } from "../game/cooking";
import { planCraft } from "../game/crafting";
import { choreWork, doChore } from "../game/chores";
import { WELL } from "../game/data/crops";
import { SIZE } from "../game/data/sizes";
import { FIGHT } from "../game/data/creatures";
import { dodge, hitCreature, sufferBite } from "../game/fight";
import { HIDES, isCarcass } from "../game/data/carcasses";
import { dress } from "../game/hides";
import { createDen, createWild, pauseAfter, type Hunter, type Pack } from "./wild";
import { createCellars, goesDown, machineAt, rideNow, startRide, type Cellar, type Floor, type Ride } from "./cellars";
import { BUNKER_WORK, isRunning, openHatch, startGenerator } from "../game/bunker";
import { isUnlocked, unlock, UNLOCK_WORK } from "../game/locks";
import { isAtRest } from "../game/journal";
import { insideKey, siteAt } from "../game/data/sites";
import type { Animal } from "../world/creatures";
import { hasLight } from "../game/effects";
import { beforeDoor } from "../world/doors";
import { corridorsSeen } from "../world/caveMap";
import { createSharks } from "./sharks";
import { createFleet } from "./fleet";
import { builtTraits, finished, isCanoe, raftCost } from "../game/raftPlan";
import { boatNearby, buildRaft, changeRaft, dismantleRaft, nextRaftPieces, placeRaft, repairBoat } from "../game/sailing";
import { offEdge, ontoPier, PIER, pierSpot, piersOf, pierUnder } from "../world/pier";
import { shoreProblem } from "../world/shore";

import { createVolley, depthPrey, drawFor, rollOf, type Arrival } from "./shots";
import { berthOf, canDoze, doze, wakesUp } from "../game/night";
import { isNight } from "../game/turn";
import { createRng } from "../game/rng";
import { SAVE_VERSION } from "../game/save";
import { harpoonHazard, knockNut, laidNear, landShot, lyingNear, pickUp, putDown, pullOf, readyShooter, shoot } from "../game/shooting";
import { stash } from "../game/bins";
import { UPKEEP } from "../game/data/upkeep";
import { hone, mend } from "../game/upkeep";
import { newGame, type GameState, type Position, type Store } from "../game/state";
import { jobSeconds, type GameEvent, type TurnResult } from "../game/turn";
import type { Job } from "../models/moves";
import { bogNear, depthInZone } from "../world/field";
import { idInZone, zoneOf } from "../world/fieldItems";
import { isNode, SWIM_PACE, WALK_SPEED } from "../world/walker";
import { isMurky, zoneUnder } from "../game/data/zones";
import { cratesAshore, noteCrate } from "../game/crates";
import { addPin, removePin, renamePin, survey, surveyCave } from "../game/explore";
import { createDepths, nearTop } from "./depths";
import { idInSpot, isSeabedId, seabedThing, spotOf } from "../world/seabed";
import { SWIM_SPEED, type Point3 } from "../world/underwater";
import { dive, emerge, holdBreath, swim } from "../game/diving";
import { createIsle, isTogether, sizeOf, startOf, towards, washAshore, type Isle } from "./isle";
import { isOwn, OWN, ROOM, type Lie, type Mate, type BoxRef, type IsleNews, type Refusal, type MachineTask, type ToPhone, type Wish } from "./protocol";

// Jedna wspólna wyspa na serwerze. Nie zna sieci: dostaje życzenia graczy i czas, a oddaje wiadomości. Wszystko rozstrzygają te same zasady co w zwykłej grze.

type Own = Partial<GameState>;
/** Co robi gracz, w obu językach, bo serwer nie wie, który wybrał telefon. */
interface Said { text: string; en: string }
const words: Record<string, string> = dictionary;
const said = (key: string, ...names: string[]): Said => {
  const fill = (form: string, list: string[]) => form.replace(/\{(\d)\}/g, (_, i: string) => list[Number(i)]!);
  return { text: fill(key, names), en: fill(words[key] ?? key, names.map((name) => words[name] ?? name)) };
};
interface Task { text: Said; job: Job | null; at: { x: number; z: number }; left: number; run: () => TurnResult; roast?: { raw: ItemId; done: ItemId; high: boolean; now: Stove; rng: () => number; told: number }; /** Sen, a przy drzemce tyle minut do końca. */ sleep?: { lie: Lie; nap?: number }; angling?: { now: Angling; rng: () => number; pulling: boolean; told: number; sent: string } }
/** Walka jednego gracza: od kiedy może znów uderzyć i odskoczyć, do kiedy nic go nie rani, czy się skrada, jak szybko idzie i co telefon wie o zwierzętach. */
interface Duel { ready: number; again: number; safe: number; low: boolean; step: number; pace: number; blow: { n: number; x: number; z: number } | null; told: Map<number, string>; fresh: boolean; /** Od kiedy może znów strzelić i w którą stronę celuje. */ loaded: number; aim: number | null }
const calm = (): Duel => ({ ready: 0, again: 0, safe: 0, low: false, step: 0, pace: 0, blow: null, told: new Map(), fresh: true, loaded: 0, aim: null });
interface Player {
  id: number;
  key: string;
  look: LookId;
  own: Own;
  send: ((message: ToPhone) => void) | null;
  /** Ile metrów wolno mu teraz przejść. Rośnie z czasem, więc szybciej niż biegiem się nie da. */
  budget: number;
  walked: number;
  strode: number;
  /** Gdzie łódź ostatnio wczytała okolicę. */
  sailed: Position;
  /** Sekundy gry dzisiaj i wczoraj. */
  played: [today: number, yesterday: number];
  work: Task | null;
  /** Pojemnik w rękach. Nie ma go wtedy na wyspie, więc druga osoba nie sięgnie do środka, a gdy gracz zniknie, wraca na ziemię. */
  arms: Store | null;
  /** Metry z pojemnikiem w rękach od ostatniego zmęczenia. */
  lugged: number;
  /** Skrzynia, do której gracz teraz zagląda. */
  peek: { x: number; z: number } | null;
  /** To, co telefon już wie: każda część stanu jako tekst. */
  known: Map<string, string>;
  duel: Duel;
  /** Jazda windą albo po drabinie w bunkrze. */
  ride: Ride | null;
  /** Kratka podziemi, z której ostatnio dorysowano plan. */
  cell: string;
}
/** Cała wyspa do przechowania poza serwerem. */
export interface Packed { /** Wersja zapisu gry, żeby nowsza gra umiała go przerobić. */ version: number; code: string; seed: number; /** Sekundy gry od początku wyspy. */ age: number; shared: Own; players: { key: string; look: LookId; own: Own; played: [number, number] }[] }
export interface Room {
  code: string;
  /** Sekundy gry od początku wyspy. */
  age(): number;
  pack(): Packed;
  /** Cofa albo posuwa wyspę do zapisu. Kto jest połączony, zostaje w grze. */
  load(isle: Packed): void;
  /** Mówi coś wszystkim, którzy są połączeni. */
  tell(message: ToPhone): void;
  /** Ilu graczy ma teraz połączenie. */
  awake(): number;
  /** Co słychać na wyspie. Tylko dla kogoś, kto ma na niej miejsce; założyciel był pierwszy. */
  news(key: string): IsleNews | null;
  join(look: LookId, key: string | null, send: (message: ToPhone) => void): { id: number } | { why: Refusal };
  leave(id: number, send: (message: ToPhone) => void): void;
  /** `y` to wysokość nurka. Bez niego gracz jest na lądzie albo ma głowę nad wodą. */
  move(id: number, x: number, z: number, y?: number, level?: Level, site?: number): void;
  wish(id: number, wish: Wish): void;
  /** Upływ czasu w sekundach. */
  tick(seconds: number): void;
  /** Cały stan gry widziany przez jednego gracza. Do testów. */
  view(id: number): GameState;
}

/** Zapas na opóźnienia w sieci: tyle sekund ruchu może przyjść naraz. */
const BURST = 1.2, SLACK = 1.12, STRAY = 0.9;
/** Opóźnienie sieci sprawia, że gracz jest już trochę dalej, niż widzi serwer. */
const REACH_SLACK = 0.8;
/** Jedyne, co rozbitek ma od początku przy sobie. */
const pocket = (): GameState["inventory"] => [{ id: "compass", quantity: 1 }, { id: "hidePack", quantity: 1 }];
/** Tyle sekund po wejściu na wyspę i po śmierci zwierzęta nie widzą gracza, zapas na opóźnienie przy uniku i odległość, od której telefon rzadziej słyszy o zwierzętach. */
const WAKING = 6, LAG = 0.15, FAR = 32;
/** Taka część przerwy między strzałami wystarcza, bo wiadomości nie idą równo. */
const HASTE = 0.8;
/** Co tyle sekund zasady liczą upływ czasu. */
const BEAT = 1;
/** Najdalej tak daleko od gracza może stanąć nowy dom: połowa największego planu i odstęp. */
const PLOT = 30;
/** Tak daleko od siebie można narysować palisadę. */
const MARKS = 70;

/** `wide` to większe wyspy. Bez nich są tylko światy zapisane przed wersją 0.128. */
export function createRoom(code: string, seed: number, newKey: () => string, wide = true): Room {
  // W próbie wulkan śpi, a podziemia i morze czekają na następne etapy.
  // Nikt nie ma własnego zapasu: rzeczy wyrzuca na plażę morze, razem z rozbitkiem.
  const { volcano: _asleep, wide: _wide, split: _split, deep: _deep, ...started } = newGame(seed), fresh = { ...started, sprouts: [], ...(wide && { wide: true as const }), inventory: pocket(), castaways: 1, plenty: [1] };
  const isle: Isle = createIsle(seed, wide), players: Player[] = [];
  let shared: Own = Object.fromEntries(Object.entries(fresh).filter(([key]) => !isOwn(key))), beat = 0, stale = true, age = 0, clock = 0;
  const wild = createWild(isle, seed), sharks = createSharks(isle, seed), depths = createDepths(isle, seed, () => common().gathered);
  const cellars = createCellars(isle), dens = new Map<number, Pack>();
  const cellarOf = ({ own: { site } }: Player): Cellar | null => (site == null ? null : cellars.at(site, common()));
  /** To, na czym stoi gracz: wyspa albo podziemia. */
  const floorOf = (one: Player): Floor => cellarOf(one) ?? isle;
  const denOf = (site: number): Pack => {
    const known = dens.get(site);
    if (known) return known;
    const den = createDen(cellars.at(site, common()), (kind) => players.some(({ own }) => isAtRest({ heart: own.heart ?? null } as GameState, kind)));
    den.sync(common());
    dens.set(site, den);
    return den;
  };
  /** Zwierzęta w miejscu, w którym jest gracz. */
  const packOf = ({ own: { site } }: Player): Pack => (site == null ? wild : denOf(site));
  const volley = createVolley((site) => (site === null ? { floor: isle, herd: [...wild.herd.near(), ...sharks.near()] } : { floor: cellars.at(site, common()), herd: dens.get(site)?.herd.near() ?? [] }), {
    diver: (by) => depths.at(by, players[by]!.own.position!),
    prey: (by) => { const { position, site } = players[by]!.own, at = position!; return site != null || isle.land.shoreAt(at.x, at.z) > 25 ? [] : depthPrey(depths.at(by, at), age, at, 60); },
    rest: (by, at) => depths.restAt(depths.at(by, players[by]!.own.position!), at),
  });
  const ownOf = (state: GameState): Own => Object.fromEntries(OWN.filter((key) => state[key] !== undefined).map((key) => [key, state[key]]));
  const view = (one: Player, common = shared): GameState => ({ ...common, ...one.own }) as GameState;
  const common = () => shared as GameState;
  /** Dorysowuje na wspólnej mapie okolicę gracza. */
  const chart = (one: Player): void => {
    const before = common(), { position } = one.own, cellar = cellarOf(one);
    if (cellar && position) {
      const state = view(one), { land, site } = cellar, lit = hasLight(state) || (land.isLow(position) && isRunning(state)), cell = `${cellars.cellOf(site, position, before)} ${lit}`;
      if (cell === one.cell) return;
      one.cell = cell;
      const { caves } = surveyCave(before, site, corridorsSeen(land, position, lit, (lock) => isUnlocked(state, lock)));
      if (caves && caves !== before.caves) { shared = { ...shared, caves }; stale = true; }
      return;
    }
    const next = position ? survey(before, position) : before;
    if (next !== before) { shared = { ...shared, seen: next.seen! }; stale = true; }
  };
  /** Wczytuje tereny wokół gracza i zapamiętuje, gdzie stoją kontenery, żeby fale zabrały je razem ze strefą. */
  const settle = (at: { x: number; z: number }): void => {
    isle.settleAround(at, common());
    for (const { zone } of cratesAshore(common())) {
      if (common().ashore?.some((one) => one.zone === zone && one.storm === common().storms)) continue;
      const crate = isle.settled.get(zone)?.loose.find(({ kind }) => kind === "seaCrate"), next = crate && noteCrate(common(), zone, crate);
      if (next?.ashore) { shared = { ...shared, ashore: next.ashore }; stale = true; }
    }
  };
  const live = () => players.filter(({ send }) => send);

  /** Zmienia tylko to, co wspólne. */
  const change = (next: Own): void => {
    const before = common();
    shared = { ...shared, ...next };
    isle.sync(before, common());
    stale = true;
  };
  /** Stawia gracza w innym miejscu i mówi o tym telefonowi. */
  const putAt = (one: Player, at: Position): void => {
    one.own = { ...one.own, position: { x: at.x, z: at.z, ...(at.level && { level: at.level }) } };
    if (floorOf(one).isAfloat(at, one.own.swimming === true) !== (one.own.swimming === true) && !one.own.dive) accept(one, enterWater(view(one), !one.own.swimming));
    pullBack(one);
  };
  const fleet = createFleet({
    isle, common, change,
    sailors: () => players.map(({ id, own, send }) => ({ id, own, awake: send !== null })),
    view: (id) => view(players[id]!),
    drift: (boats) => { shared = { ...shared, boats }; },
    accept: (id, result, sharedToo) => accept(players[id]!, result, sharedToo),
    put: (id, at) => putAt(players[id]!, at),
    cramped: (id) => players[id]!.send?.({ t: "cramped" }),
  });
  const show = (one: Player): void => one.send?.({ t: "arms", box: one.arms });
  /** Stawia niesiony pojemnik na ziemi: w podanym miejscu albo tuż obok gracza. */
  const letGo = (one: Player, at?: Position & { turn: number }): void => {
    if (!one.arms) return;
    const here = one.own.position!, turn = at?.turn ?? 0, box = one.arms, spot: Position = at ?? isle.walker.storeSpot(here, { x: Math.sin(turn), z: Math.cos(turn) }, stores[box.kind].size) ?? here;
    const { stores: list } = setStore({ ...common(), stores: [...common().stores, box] }, common().stores.length, { x: spot.x, z: spot.z, turn, zone: zoneUnder(spot), ...(spot.level && { level: spot.level }) });
    one.arms = null;
    change({ stores: list });
    show(one);
  };
  /** Bierze pojemnik z ziemi w obie ręce. Od tej chwili ma go tylko ten gracz. */
  const lift = (one: Player, index: number): void => {
    one.arms = common().stores[index]!;
    one.lugged = 0;
    change({ stores: common().stores.filter((_, i) => i !== index) });
    show(one);
  };
  /** Przyjmuje wynik zasad: własne rzeczy gracza osobno, a wspólne osobno. */
  const accept = (one: Player, { state, events }: TurnResult, sharedToo = true): void => {
    one.own = ownOf(state);
    if (sharedToo) {
      const before = common();
      shared = Object.fromEntries(Object.entries(state).filter(([key]) => !isOwn(key)));
      isle.sync(before, common());
    }
    stale = true;
    if (events.length) one.send?.({ t: "events", list: events });
    for (const event of events) if (event.type === "stalked" && one.send && one.own.position) { const kind = event.animal === "boar" ? "wildBoar" : "jaguar"; if (wild.stalk(kind, view(one), one.own.position)) one.send({ t: "prowler", kind }); }
    if (events.some(({ type }) => type === "dayStarted")) { wild.dawn(); for (const den of dens.values()) den.dawn(); }
    if (state.status !== "playing") revive(one);
  };
  /** Po śmierci ta sama osoba budzi się na plaży, a jej rzeczy zostają tam, gdzie zginęła. Czas dla drugiej osoby się nie zmienia. */
  const revive = (one: Player): void => {
    letGo(one);
    const state = view(one), { day, minute } = state, here = state.position ?? startOf(isle, 0, one.id), at = state.site !== null ? beforeDoor(cellars.doorOf(state.site)) : state.swimming || state.sailing !== null ? isle.land.landing(here) : here;
    stopWork(one);
    const next = nextCastaway(state, { zone: zoneUnder(at), x: at.x, z: at.z, turn: 0 });
    one.own = { ...ownOf(next), look: one.look, inventory: pocket(), position: startOf(isle, 0, one.id) };
    const before = common();
    shared = { ...shared, stores: next.stores, day, minute };
    isle.sync(before, common());
    // Zanim się rozejrzy, nic go nie rani.
    one.duel = { ...calm(), ready: one.duel.ready, blow: one.duel.blow, safe: clock + WAKING };
    one.ride = null;
    pullBack(one);
  };
  const stopWork = (one: Player): void => { if (!one.work) return; one.work = null; one.send?.({ t: "rest" }); };
  const reject = (result: TurnResult): GameEvent | undefined => result.events.find((e) => e.type === "actionRejected");
  const begin = (one: Player, text: Said, work: number, job: Job | null, at: { x: number; z: number }, run: () => TurnResult): void => {
    // Czego nie da się zrobić, to widać od razu, a nie dopiero po pracy.
    const first = run(), problem = reject(first);
    if (problem) return void one.send?.({ t: "events", list: [problem] });
    const seconds = jobSeconds(work);
    one.work = { text, job, at: { x: at.x, z: at.z }, left: seconds, run };
    one.send?.({ t: "work", ...text, seconds, job, x: at.x, z: at.z });
  };
  const instant = (one: Player, result: TurnResult): void => accept(one, result);

  /** Kuca przy ognisku. Kiedy zdjąć pieczeń, decyduje gracz, a jak bardzo jest upieczona, liczy serwer. */
  const startRoast = (one: Player, raw: ItemId): void => {
    const state = view(one), dish = roastOf(raw), fire = roastFire(state, REACH_SLACK);
    if (!dish) return;
    const problem = roastProblem(state, raw) ?? (fire ? null : "needsCampfire");
    if (problem || !fire) return void one.send?.({ t: "events", list: [{ type: "actionRejected", reason: problem! }] });
    const rng = createRng(seed + Math.floor(age * 10) * 7 + one.id), { x, z } = fire;
    one.work = { text: said("Pieczesz"), job: null, at: { x, z }, left: Infinity, run: () => ({ state, events: [] }), roast: { raw, done: recipes[dish].result.id as ItemId, high: fire.id === "kitchen", now: lightStove(rng, roastSeconds(fire.id)), rng, told: Infinity } };
  };
  const takeOff = (one: Player): void => {
    const spit = one.work?.roast, quality = spit && verdict(spit.now);
    if (!spit || !quality) return;
    stopWork(one);
    const { x, z } = one.own.position!;
    accept(one, roast(view(one), spit.raw, quality, { x, y: floorOf(one).walker.footing(one.own.position!), z }));
  };
  /** Kładzie się na wolnym posłaniu obok, w schronieniu albo na ziemi. */
  const lieDown = (one: Player, nap: boolean): void => {
    const others = players.flatMap((o) => (o !== one && o.work?.sleep ? [o.work.sleep.lie] : [])), taken = ({ x, z }: { x: number; z: number }) => others.some((o) => o.kind !== "shelter" && o.x === x && o.z === z);
    const state = view(one), berth = berthOf({ ...state, stores: state.stores.filter((box) => !taken(box)) }), here = state.position!;
    if (nap ? !berth || isNight(state) || state.minute >= SLEEP.evening : !canDoze(state)) return;
    // W schronieniu mieszczą się dwie osoby, jedna obok drugiej.
    const lie: Lie = berth ? { kind: berth.kind, x: berth.x, z: berth.z, turn: berth.turn, ...(berth.level && { level: berth.level }) } : { kind: "ground", x: here.x, z: here.z, turn: 0, ...(here.level && { level: here.level }) }, beside = lie.kind === "shelter" && others.some((o) => o.kind === "shelter" && Math.hypot(o.x - lie.x, o.z - lie.z) < 0.1);
    if (beside) { lie.x += Math.sin(lie.turn) * 0.7; lie.z += Math.cos(lie.turn) * 0.7; }
    one.work = { text: said("Śpisz"), job: null, at: { x: lie.x, z: lie.z }, left: Infinity, run: () => ({ state: view(one), events: [] }), sleep: { lie, ...(nap && { nap: BERTH.nap }) } };
    one.send?.({ t: "asleep", at: lie });
  };
  /** Zarzuca wędkę, sieć albo włócznię w morze przed sobą. */
  const startFishing = (one: Player, turn: number): void => {
    const state = view(one), here = state.position!, tool = fishingTool(state);
    if (!tool || state.hand !== tool || state.carrying) return;
    const at = castSpot(isle.land, tool, here, { x: Math.sin(turn), z: Math.cos(turn) });
    if (!at) return;
    // Pełny plecak wychodzi na jaw od razu, a nie po złowieniu.
    const problem = reject(endFishing(state, waterOf(at), tool, "caught"));
    if (problem) return void one.send?.({ t: "events", list: [problem] });
    const rng = createRng(seed + Math.floor(age * 10) * 13 + one.id), start = startAngling(tool, rng, { tired: tiredness(state, waterOf(at)), told: tells(state) });
    one.work = { text: said("Łowisz"), job: null, at, left: Infinity, run: () => ({ state, events: [] }), angling: { now: { ...start, window: start.window + ROOM.lag }, rng, pulling: false, told: 0, sent: "" } };
  };
  const tellFishing = (one: Player, seconds: number): void => {
    const fishing = one.work?.angling;
    if (!fishing) return;
    const { now, sent } = fishing, step = `${now.phase} ${now.tugging} ${now.throws} ${now.field}`;
    fishing.told += seconds;
    if (step === sent && fishing.told < 0.3) return;
    Object.assign(fishing, { told: 0, sent: step });
    // Kiedy ryba weźmie i czy w ogóle, tego telefon się nie dowiaduje.
    const secret = now.phase !== "cast" && now.phase !== "land";
    one.send?.({ t: "angling", now: { ...now, empty: null, ...(secret && { until: 999 }) }, ...one.work!.at });
  };
  const stepFishing = (one: Player, seconds: number): void => {
    const work = one.work!, fishing = work.angling!;
    fishing.now = fishOn(fishing.now, seconds, fishing.pulling, fishing.rng);
    const { phase, tool } = fishing.now;
    if (phase !== "caught" && phase !== "lost" && phase !== "none") return tellFishing(one, seconds);
    stopWork(one);
    accept(one, endFishing(view(one), waterOf(work.at), tool, phase === "none" ? "nothing" : phase));
  };
  const gone = (one: Player): void => { one.send?.({ t: "gone" }); };
  /** Ten sam pojemnik, który widział gracz, choćby miał już inny numer. -1, gdy druga osoba go zabrała. */
  const boxOf = ({ index, kind, x, z }: BoxRef): number => {
    if (kind === "raft") { const { boats } = common(), is = (i: number) => boats[i] !== undefined && (boats[i]!.crew === true || (Math.abs(boats[i]!.x - x) < 0.02 && Math.abs(boats[i]!.z - z) < 0.02)); return is(index) ? index : boats.findIndex((_, i) => is(i)); }
    const list = common().stores, is = (box?: Store) => box !== undefined && box.kind === kind && Math.abs(box.x - x) < 0.01 && Math.abs(box.z - z) < 0.01;
    return is(list[index]) ? index : list.findIndex(is);
  };
  /** Wszystko przy pojemnikach. Życzenia przychodzą po kolei i każde liczy się z tego, co naprawdę jest w środku, więc rzeczy nie da się wziąć dwa razy. */
  const atBox = (one: Player, wish: Extract<Wish, { box: BoxRef }>): void => {
    const index = boxOf(wish.box), ref = { kind: wish.box.kind === "raft" ? "raft" as const : "store" as const, index }, now = () => view(one);
    if (index < 0) return gone(one);
    if (wish.t !== "box") {
      const { item, amount, wet, apart } = wish, other = wish.t === "move" ? boxOf(wish.into) : index;
      if (other < 0) return gone(one);
      const result = wish.t === "put" ? putAway(now(), ref, item, amount, wet, apart) : wish.t === "take" ? takeOut(now(), ref, item, amount, wet, apart) : moveBetween(now(), ref, { kind: wish.t === "move" && wish.into.kind === "raft" ? "raft" : "store", index: other }, item, amount, wet, apart), problem = reject(result);
      // Zanim życzenie doszło, tę samą rzecz mogła wziąć druga osoba.
      return problem?.type === "actionRejected" && problem.reason === "missingItem" ? gone(one) : accept(one, result);
    }
    if (ref.kind === "raft") return wish.do === "materials" ? accept(one, putMaterials(now(), ref)) : undefined;
    const store = common().stores[index]!, near = (store.level ?? 0) === (one.own.position!.level ?? 0) && Math.hypot(store.x - one.own.position!.x, store.z - one.own.position!.z) < stores[store.kind].size + REACH_SLACK + 1.8;
    switch (wish.do) {
      case "materials": return accept(one, putMaterials(now(), ref));
      case "pour": return accept(one, pourHeld(now(), ref));
      case "fill": return accept(one, fillHeld(now(), ref));
      case "sip": return accept(one, sip(now(), ref));
      case "peek": if (near) one.peek = { x: store.x, z: store.z }; return;
      // Przed końcem pracy ktoś mógł coś schować do środka albo zabrać skrzynię.
      case "raze": return begin(one, said("Rozbierasz pojemnik"), WORK.takeApart, "crowbar", store, () => dismantleStore(now(), boxOf(wish.box)));
      case "wear": return near ? accept(one, putOnPack(now(), index)) : undefined;
      case "carry": {
        if (!near || !canLift(store.kind)) return;
        const { hand, offhand, carrying } = now();
        if (hand || offhand || carrying) return void one.send?.({ t: "events", list: [{ type: "actionRejected", reason: "handsFull" }] });
        return lift(one, index);
      }
    }
  };
  /** Z pojemnikiem w rękach można tylko iść, jeść i go postawić. */
  const freeHands: ReadonlySet<Wish["t"]> = new Set(["climb", "setBox", "eat", "shut", "split", "unite", "stash", "sling"]);
  /** Tego nie robi się w głębokiej wodzie. Resztę odrzucają same zasady. */
  const onLand: ReadonlySet<Wish["t"]> = new Set(["put", "take", "move", "box", "craft", "place", "fold", "roast", "sleep", "drop", "gather", "pick", "pot", "feed", "light", "tend", "dress", "scoop", "crack", "setDown", "packOff", "house", "climb", "fence", "mendWall", "raft"]);
  /** Reszta nie działa na łodzi. */
  const aboard: ReadonlySet<Wish["t"]> = new Set(["steer", "helm", "dock", "hop", "put", "take", "move", "box", "shut", "eat", "hold", "wear", "unwear", "sling", "split", "unite", "stash", "hone", "mend", "pin", "stop"]);
  /** A to da się zrobić nurkując. */
  const inDepths: ReadonlySet<Wish["t"]> = new Set(["gather", "pick", "drop"]);
  /** Tego nie robi się pod ziemią: tam nic nie stoi i nikt nic nie buduje. */
  const overground: ReadonlySet<Wish["t"]> = new Set(["put", "take", "move", "box", "setBox", "packOff", "fold", "place", "house", "raft", "embark", "helm", "dock", "hop", "fence", "mendWall", "climb", "light", "tend", "feed", "pot", "roast", "cast", "scoop"]);
  const placeOf = ({ own: { position, dive: deep } }: Player): Point3 => ({ x: position!.x, y: deep?.y ?? -DIVE.surface, z: position!.z });
  const strike = (one: Player, key: number, heavy: boolean): void => {
    const pack = packOf(one), rival = pack.find(key), { duel } = one, here = one.own.position!, state = view(one);
    if (!rival || state.swimming || clock < duel.ready || !pack.inReach(rival, here, state.hand)) return;
    stopWork(one);
    duel.ready = clock + pauseAfter(state.hand);
    duel.blow = { n: (duel.blow?.n ?? 0) + 1, x: rival.x, z: rival.z };
    const result = hitCreature(state, pack.beast(rival), { heavy, ambush: rival.mood === "calm" || rival.mood === "tired" }), failed = reject(result);
    accept(one, result);
    if (failed) return;
    pack.sync(common());
    pack.herd.stagger(rival, here);
  };
  const evade = (one: Player): void => {
    if (clock < one.duel.again || one.own.swimming || one.own.sailing != null) return;
    one.duel.again = clock + FIGHT.dodge.time;
    const state = view(one), weak = (one.own.stamina ?? 0) < FIGHT.dodge.stamina ? FIGHT.dodge.weary : 1;
    accept(one, dodge(state));
    one.duel.safe = clock + FIGHT.dodge.safe * weak + LAG;
    one.budget += WALK_SPEED * FIGHT.dodge.speed * FIGHT.dodge.time * weak * SLACK;
  };
  /** Strzał albo rzut. Telefon mówi, gdzie mierzył, a tempo, siłę i lot liczy serwer. */
  const release = (one: Player, wish: Wish & { t: "shoot" }): void => {
    const { duel } = one, state = view(one), shooter = readyShooter(state), at = one.own.position!;
    if (!shooter || clock < duel.loaded || Math.hypot(wish.x - at.x, wish.z - at.z, state.dive ? wish.y - state.dive.y : 0) < 0.05) return;
    const draw = drawFor(shooter, wish.draw, clock - duel.loaded), result = shoot(state), shot = result.events.find((e) => e.type === "shot");
    accept(one, result);
    if (!shot) return;
    stopWork(one);
    duel.loaded = clock + shooter.load * HASTE;
    duel.blow = { n: (duel.blow?.n ?? 0) + 1, x: wish.x, z: wish.z };
    const loosed = volley.loose(one.id, shot, state.dive ? { x: at.x, z: at.z, y: state.dive.y } : at, wish, wish.what && wish.id !== undefined ? { what: wish.what, key: wish.id } : null, draw, state.site);
    for (const all of live()) all.send?.({ t: "loosed", shot: loosed });
  };
  /** Pocisk doleciał: rana, strącony kokos i to, co zostaje na ziemi. */
  const arrive = ({ loosed, landed, by, shooter, prey, shot, lost }: Arrival): void => {
    const one = players[loosed.by];
    if (!one) return;
    const { site = null } = loosed, pack = site === null ? wild : dens.get(site), here = (one.own.site ?? null) === site;
    if (prey?.nut?.ripe) {
      const { nut } = prey, { vx, vz } = loosed.flight, end = rollOf(isle, { itemId: "coconut", x: nut.x, y: nut.y - 0.2, z: nut.z, vx: vx * 0.12, vy: -0.5, vz: vz * 0.12, roll: 0, time: 0 }).at(-1)!, dry = isle.land.heightAt(end.x, end.z) > 0.2 ? end : { ...one.own.position!, y: isle.walker.footing(one.own.position!) };
      accept(one, knockNut(view(one), { id: idInZone(nut.id), zone: zoneOf(nut.id) }, { x: dry.x, y: dry.y, z: dry.z }));
    } else if (prey?.animal?.spawn.kind === "reefShark") sharks.repel(prey.animal);
    else if (prey?.hazard) accept(one, harpoonHazard(view(one), seabedThing(prey.hazard.id, prey.hazard.kind)));
    else if (prey?.animal && pack && here) {
      const { animal } = prey;
      accept(one, hitCreature(view(one), pack.beast(animal), { ambush: animal.mood === "calm" || animal.mood === "tired", shot: { by, with: shot.itemId, pull: pullOf(shot.itemId === "bolt" ? 1 : loosed.flight.draw) } }));
      pack.sync(common());
      pack.herd.stagger(animal, one.own.position!);
      if (shooter.fire) pack.herd.frighten(animal);
    }
    accept(one, landShot(view(one), shot, { lost, struck: prey !== null }));
    if (!lost) pack?.herd.noise(shot);
    for (const all of live()) all.send?.({ t: "landed", shot: landed });
  };
  /** Pociski, na które gracz wszedł, same wracają do ręki albo do plecaka. */
  const collect = (one: Player): void => {
    if (one.work || one.arms || !common().dropped.some(({ quantity }) => quantity === undefined)) return;
    const state = view(one), index = lyingNear(state, state.dive?.y ?? floorOf(one).walker.footing(one.own.position!));
    if (index >= 0) accept(one, pickUp(state, index));
  };
  /** Rusza zwierzętami. Kto dosięgnie gracza, ten go rani i przerywa mu pracę albo sen. */
  const stir = (seconds: number): void => {
    const hunterOf = (one: Player): Hunter => {
      const { duel } = one;
      duel.pace += (duel.step / seconds - duel.pace) * Math.min(1, seconds * 6);
      duel.step = 0;
      return { id: one.id, state: view(one), at: one.own.position!, prey: clock >= duel.safe && !one.ride && !one.own.swimming && one.own.sailing == null, moving: duel.pace > 0.4, running: duel.pace > WALK_SPEED * 1.2, sneaking: duel.low };
    };
    const hunted = (pack: { update(seconds: number, state: GameState, hunters: readonly Hunter[]): readonly Animal[] }, site: number | null): void => {
      for (const beast of pack.update(seconds, common(), live().filter(({ own }) => (own.site ?? null) === site).map(hunterOf))) {
        const one = players[beast.rival ?? -1];
        // Po pierwszym ugryzieniu gracz mógł już obudzić się na plaży.
        if (!one?.send || clock < one.duel.safe || (one.own.site ?? null) !== site) continue;
        stopWork(one);
        accept(one, sufferBite(view(one), beast.spawn.kind));
      }
    };
    hunted(wild, null);
    const inside = new Set(live().flatMap(({ own: { site } }) => (site == null ? [] : [site])));
    for (const site of dens.keys()) if (!inside.has(site)) dens.delete(site);
    for (const site of inside) { const den = denOf(site); hunted({ update: (time, state, hunters) => den.update(time, state, hunters, () => false) }, site); }
    for (const id of sharks.update(seconds, live().map((one) => ({ id: one.id, at: one.own.position!, swimming: one.own.swimming === true && one.own.site == null && !one.own.dive && clock >= one.duel.safe })))) {
      const one = players[id]!;
      stopWork(one);
      accept(one, sufferBite(view(one), "reefShark"));
    }
  };
  /** Meduzy, rekiny i mureny z dna ranią nurka, który ich dotknie. */
  const sting = (one: Player): void => {
    const at = placeOf(one);
    if (!one.own.dive || clock < one.duel.safe) return;
    const hazard = depths.at(one.id, at).hazardAt(at, age);
    if (hazard) accept(one, stepOn(view(one), seabedThing(hazard.id, hazard.kind)));
  };
  /** Mówi telefonowi tylko o tych zwierzętach, które się zmieniły, a o dalekich rzadziej. */
  const tellWild = (one: Player): void => {
    const { duel } = one, at = one.own.position!, rows = one.own.site != null ? denOf(one.own.site).rows(one.id, at) : [...wild.rows(one.id, at), ...sharks.rows(one.id, at)], seen = new Set(rows.map(([key]) => key)), later = Math.floor(clock * 2.5) === Math.floor((clock - 1 / ROOM.rate) * 2.5);
    if (duel.fresh) duel.told.clear();
    const list = rows.filter((row) => {
      const text = JSON.stringify(row), was = duel.told.get(row[0]);
      if (was === text || (was !== undefined && later && Math.hypot(row[2] - at.x, row[3] - at.z) > FAR)) return false;
      duel.told.set(row[0], text);
      return true;
    });
    const lost = [...duel.told.keys()].filter((key) => !seen.has(key));
    for (const key of lost) duel.told.delete(key);
    if (list.length || lost.length || duel.fresh) one.send?.({ t: "wild", list, ...(lost.length && { gone: lost }), ...(duel.fresh && { new: true as const }) });
    duel.fresh = false;
  };
  /** Mówi telefonowi, gdzie gracz naprawdę stoi. */
  const pullBack = (one: Player): void => { const { x, z, level } = one.own.position!, y = one.own.dive?.y, { site } = one.own; one.send?.({ t: "pull", x, z, ...(site != null && { site }), ...(level && { level }), ...(y !== undefined && { y }) }); };
  /** Domy: plan z telefonu serwer sprawdza jeszcze raz, a dom poznaje po miejscu, bo ktoś mógł w tym czasie rozebrać inny. */
  const atHouse = (one: Player, wish: Extract<Wish, { t: "house" }>): void => {
    const now = () => view(one), here = one.own.position!, { x, z } = wish, cramped = () => one.send?.({ t: "cramped" });
    if (wish.do === "place") {
      const plan = tidy(wish.plan), place = { x, z, turn: wish.turn };
      // Plan rysuje się przy stole, ale stawia się go potem gdziekolwiek.
      if (!plan.rooms[0].length || !common().buildings.some(({ id }) => id === "drafting") || Math.hypot(x - here.x, z - here.z) > PLOT) return;
      if (isle.walker.siteProblem(plan, place)) return void cramped();
      return begin(one, said("Wytyczasz dom"), WORK.stakeOut, "hammer", place, () => (isle.walker.siteProblem(plan, place) ? { state: now(), events: [{ type: "actionRejected", reason: "badPlan" }] } : placeHouse(now(), plan, place)));
    }
    const same = () => common().houses.findIndex(({ place }) => Math.abs(place.x - x) < 0.01 && Math.abs(place.z - z) < 0.01), house = common().houses[same()];
    if (!house) return gone(one);
    switch (wish.do) {
      case "plan": {
        const plan = () => { const { joints } = common().houses[same()]?.plan ?? {}; return tidy({ ...wish.plan, ...(joints && { joints }) }); };
        if (!plan().rooms[0].length || isle.walker.siteProblem(plan(), house.place, house)) return void cramped();
        return begin(one, said("Przebudowujesz dom"), WORK.stakeOut, "hammer", house.place, () => changePlan(now(), same(), plan()));
      }
      case "build": return begin(one, said("Budujesz dom"), houseCost(house, nextPieces(now(), house)).work, "hammer", house.place, () => buildHouse(now(), same()));
      case "raze": return holdsCrowbar(now()) ? begin(one, said("Rozbierasz dom"), WORK.demolish, "crowbar", house.place, () => demolishHouse(now(), same())) : undefined;
      case "refit": {
        const { level, edge, kind } = wish;
        return begin(one, said(kind === "wall" ? "Zamurowujesz" : kind === "door" ? "Wstawiasz drzwi" : "Wstawiasz okno"), pieceType(kind, materialOf(house.plan)).work, "hammer", house.place, () => refit(now(), same(), level, edge, kind));
      }
    }
  };
  /** Łodzie: na brzegu wytycza się je, buduje i przerabia tak samo jak domy. */
  const atRaft = (one: Player, wish: Extract<Wish, { t: "raft" }>): void => {
    const now = () => view(one), here = one.own.position!, { x, z } = wish;
    if (wish.do === "place") {
      const { plan } = wish, place = { x, z, turn: wish.turn }, fits = () => shoreProblem(isle.land, plan, place, isle.walker.obstacles(place)) === null;
      if ((!plan.canoe && !common().buildings.some(({ id }) => id === "drafting")) || Math.hypot(x - here.x, z - here.z) > builtTraits(finished(plan)).radius + 7) return;
      if (!fits()) return void one.send?.({ t: "cramped" });
      return begin(one, said(plan.canoe ? "Wybierasz pień" : "Wytyczasz tratwę"), WORK.stakeOut, "hammer", place, () => (fits() ? placeRaft(now(), plan, place) : { state: now(), events: [{ type: "actionRejected", reason: "badPlan" }] }));
    }
    const same = () => common().boats.findIndex((raft) => !raft.crew && Math.abs(raft.x - x) < 0.02 && Math.abs(raft.z - z) < 0.02), raft = common().boats[same()];
    if (!raft) return gone(one);
    // Zasady biorą najbliższą łódź, więc musi to być ta, na którą patrzył gracz. Ktoś mógł nią w tym czasie odpłynąć.
    const mine = (run: () => TurnResult) => (): TurnResult => (boatNearby(now())?.index === same() ? run() : { state: now(), events: [{ type: "actionRejected", reason: "farFromBoat" }] });
    switch (wish.do) {
      case "plan": return begin(one, said("Przebudowujesz tratwę"), WORK.stakeOut, "hammer", raft, () => (same() < 0 ? { state: now(), events: [{ type: "actionRejected", reason: "farFromBoat" }] } : changeRaft(now(), wish.plan, same())));
      case "build": return begin(one, said(isCanoe(raft) ? "Dłubiesz łódkę" : "Budujesz tratwę"), raftCost(nextRaftPieces(now(), raft)).work, isCanoe(raft) ? "axe" : "hammer", raft, mine(() => buildRaft(now())));
      case "raze": return holdsCrowbar(now()) ? begin(one, said("Rozbierasz tratwę"), WORK.demolish, "crowbar", raft, mine(() => dismantleRaft(now()))) : undefined;
      case "mend": return begin(one, said("Naprawiasz tratwę"), WORK.repair, "hammer", raft, mine(() => repairBoat(now())));
    }
  };
  /** Z pomostu do wody, z wody na pomost albo z łodzi pod wodę. */
  const hop = (one: Player, turn: number): void => {
    const here = one.own.position!, piers = piersOf(common().buildings);
    if (one.own.dive || here.level) return;
    if (one.own.sailing != null) return fleet.leap(one.id, (at) => depths.seabed().spotAt(at), (at) => depths.canDuck(at));
    const under = pierUnder(piers, here), spot = under ? offEdge(isle.land, piers, here, { x: Math.sin(turn), z: Math.cos(turn) }) : PIER.deck - isle.walker.footing(here) < 0.5 ? null : ontoPier(piers, here, 2.4 + REACH_SLACK);
    if (spot) putAt(one, spot);
  };
  /** Brama, generator, winda i drabina w podziemiach. */
  const atMachine = (one: Player, task: MachineTask): void => {
    const cellar = cellarOf(one), here = one.own.position!, now = () => view(one), found = cellar && machineAt(cellar.land, now(), here, REACH_SLACK);
    if (!cellar || !found) return;
    const still = (run: () => TurnResult) => (): TurnResult => (one.own.site === cellar.site ? run() : { state: now(), events: [{ type: "actionRejected", reason: "notHere" }] });
    if (task === "gate" && found.do === "gate") return begin(one, said("Otwierasz bramę"), UNLOCK_WORK, null, found.at, still(() => unlock(now(), found.lock, found.inside)));
    if (task === "generator" && found.do === "generator") return begin(one, said("Uruchamiasz generator"), BUNKER_WORK.generator, null, found.at, still(() => startGenerator(now())));
    if (task === "hatch" && found.do === "hatch" && found.below && !goesDown(now(), "hatch")) return begin(one, said("Odsuwasz rygiel"), BUNKER_WORK.hatch, null, found.at, still(() => openHatch(now())));
    const what = task === "ladder" ? "hatch" : task;
    if ((what !== "lift" && what !== "hatch") || found.do !== what) return;
    if (!goesDown(now(), what)) return void one.send?.({ t: "events", list: [{ type: "actionRejected", reason: what === "lift" ? "liftDead" : "hatchBolted" }] });
    one.ride = startRide(cellar, here, what === "lift");
    one.send?.({ t: "ride", lift: one.ride.lift });
  };
  /** Dojeżdża na miejsce. Kto wyszedł z gry w połowie drogi, też wysiada na końcu. */
  const getOff = (one: Player): void => {
    if (!one.ride) return;
    const { to: { x, z } } = one.ride;
    one.ride = null;
    one.own = { ...one.own, position: { x, z } };
    chart(one);
    pullBack(one);
  };
  /** Przejście przez drzwi. Kiedy to się dzieje, mówi telefon, a serwer sprawdza, czy gracz naprawdę stoi przy tych drzwiach. */
  const crossDoor = (one: Player, to: { x: number; z: number }, site: number | null): void => {
    const from = one.own.position!, door = site ?? one.own.site ?? -1, state = view(one);
    if (one.work || one.ride || from.level || state.swimming || !cellars.byDoor(door, from) || !cellars.byDoor(door, to)) return pullBack(one);
    // Skrzynia zostaje na wyspie, bo pod ziemią nikt by jej nie znalazł.
    if (one.arms) { one.send?.({ t: "events", list: [{ type: "actionRejected", reason: "handsFull" }] }); return pullBack(one); }
    const { zone } = siteAt(door), result = site === null ? leaveSite(state) : enterSite(state.zone === zone ? state : enterZone(state, zone).state, site);
    if (reject(result)) return pullBack(one);
    accept(one, result);
    // Drogę od progu liczy już ta strona, na której gracz stanął.
    const { x, z } = cellars.doorOf(door), at = towards(floorOf(one), { x, z }, to, false);
    one.own = { ...one.own, position: { x: at.x, z: at.z } };
    one.duel.fresh = true;
    one.duel.aim = null;
    one.peek = null;
    if (Math.hypot(at.x - to.x, at.z - to.z) > STRAY) pullBack(one);
    if (site === null) settle(at);
    chart(one);
  };
  const doWish = (one: Player, wish: Wish): void => {
    if (wish.t === "steer") return fleet.steer(one.id, wish);
    if (one.ride) return;
    if (wish.t === "stop") return stopWork(one);
    if (one.own.sailing != null && !aboard.has(wish.t)) return;
    if (wish.t === "sneak") { one.duel.low = wish.on; return; }
    if (wish.t === "aim") { one.duel.aim = wish.turn; return; }
    if (wish.t === "shoot") return one.arms || one.work ? undefined : release(one, wish);
    if (wish.t === "dodge") return one.work ? undefined : evade(one);
    if (wish.t === "hit" && !one.arms) return strike(one, wish.id, wish.heavy);
    if (wish.t === "lift") return takeOff(one);
    const fishing = one.work?.angling;
    if (fishing && wish.t === "pull") { fishing.pulling = wish.on; return; }
    if (fishing && wish.t === "strike") {
      const before = fishing.now;
      fishing.now = strikeFish(before, fishing.rng);
      if ((before.phase === "wait" || before.phase === "nibble") && fishing.now !== before) one.send?.({ t: "early" });
      return stepFishing(one, 0);
    }
    if (one.work) return;
    if (wish.t === "machine") return one.own.swimming ? undefined : atMachine(one, wish.do);
    const cellar = cellarOf(one), { walker } = floorOf(one);
    if (cellar && (overground.has(wish.t) || (wish.t === "craft" && recipes[wish.recipe].result.kind !== "item"))) return void one.send?.({ t: "events", list: [{ type: "actionRejected", reason: "insideSite" }] });
    if (one.own.dive && !inDepths.has(wish.t) && onLand.has(wish.t) || one.own.swimming && !one.own.dive && wish.t !== "drop" && onLand.has(wish.t)) return void one.send?.({ t: "events", list: [{ type: "actionRejected", reason: "swimming" }] });
    const now = () => view(one), here = () => one.own.position!;
    if (one.arms && (!freeHands.has(wish.t) || (wish.t === "sling" && wish.index === -1))) return void one.send?.({ t: "events", list: [{ type: "actionRejected", reason: "handsFull" }] });
    const floor = () => (here().level ? { level: here().level! } : {});
    const free = (p: { x: number; z: number }, radius: number, except?: number) => Math.hypot(p.x - here().x, p.z - here().z) < radius + PLACING.reach && isle.isFree(common(), p, radius, except);
    switch (wish.t) {
      case "hit": return;
      case "dress": {
        const lying = laidNear(now(), walker.footing(here())), body = common().dropped[lying];
        if (!body || !isCarcass(body.itemId)) return gone(one);
        // Zanim nóż skończy pracę, numery rzeczy na ziemi mogły się zmienić.
        const same = () => common().dropped.findIndex(({ itemId, x, z }) => itemId === body.itemId && x === body.x && z === body.z);
        return begin(one, said("Oprawiasz zwierzę…"), HIDES.dress, null, body, () => dress(now(), same()));
      }
      case "put": case "take": case "move": case "box": return atBox(one, wish);
      case "shut": one.peek = null; return;
      case "setBox": {
        if (!one.arms) return;
        const { x, z, turn } = wish, { size } = stores[one.arms.kind];
        if (Math.hypot(x - here().x, z - here().z) > size + ARMS.gap + REACH_SLACK || !boxFits(isle.land, isle.walker, here(), { x, z, ...floor() }, size)) return void one.send?.({ t: "cramped" });
        return letGo(one, { x, z, turn, ...floor() });
      }
      case "packOff": {
        const { item, carry, turn } = wish, { hand, offhand, carrying } = now();
        if (!isPack(item)) return;
        if (carrying || (carry && (hand || offhand))) return void one.send?.({ t: "events", list: [{ type: "actionRejected", reason: "handsFull" }] });
        const spot = isle.walker.storeSpot(here(), { x: Math.sin(turn), z: Math.cos(turn) }, stores[item].size) ?? here(), result = takeOffPack(now(), { x: spot.x, z: spot.z, turn: turn + Math.PI, ...floor() }, item);
        accept(one, result);
        if (carry && !reject(result)) lift(one, common().stores.length - 1);
        return;
      }
      case "gather": {
        const { id } = wish;
        if (isSeabedId(id)) {
          const found = one.own.dive ? depths.find(id, placeOf(one)) : null;
          if (!found) return one.own.dive && depths.takenAt(spotOf(id)).includes(idInSpot(id)) ? gone(one) : undefined;
          const { action, name, work } = gatherNodes[found.kind], still = () => depths.find(id, placeOf(one)) !== null;
          return begin(one, said("{0}: {1}", action, name), work, null, found, () => (still() ? gather(now(), depths.thing(found)) : { state: now(), events: [{ type: "actionRejected", reason: "alreadyGathered" }] }));
        }
        if (cellar) {
          const thing = cellar.find(id), taken = () => (common().gathered[insideKey(cellar.site)] ?? []).includes(id);
          if (thing && taken()) return gone(one);
          if (!thing || !isNode(thing) || !cellar.inReach(thing, here(), REACH_SLACK) || Math.abs(walker.footing(thing) - walker.footing(here())) > 2) return;
          const { kind, x, z, turn } = thing, { action, name, work, needs } = gatherNodes[kind];
          return begin(one, said("{0}: {1}", action, name), work, needs === "pickaxe" || needs === "shovel" ? needs : null, thing, () => (taken() || one.own.site !== cellar.site ? { state: now(), events: [{ type: "actionRejected", reason: "alreadyGathered" }] } : gather(now(), { id, kind, at: { x, z, turn } })));
        }
        const item = isle.find(id);
        const present = () => item !== null && !(common().gathered[zoneOf(id)] ?? []).includes(idInZone(id)) && isle.inReach(item, here(), REACH_SLACK);
        if (item && (common().gathered[zoneOf(id)] ?? []).includes(idInZone(id))) return gone(one);
        if (!item || !present()) return;
        if (item.kind === "water") return begin(one, said("Pijesz…"), WORK.drink, null, item, () => (isMurky(now().zone) ? scoopBog(now()) : drink(now())));
        if (!isNode(item)) return;
        const { action, name, work, needs } = gatherNodes[item.kind], job: Job | null = treeKinds.has(item.kind) ? "axe" : needs === "pickaxe" || needs === "shovel" ? needs : null;
        return begin(one, said("{0}: {1}", action, name), work, job, item, () => (present() ? gather(now(), isle.node(item, here())) : { state: now(), events: [{ type: "actionRejected", reason: "alreadyGathered" }] }));
      }
      case "craft": {
        const { recipe, turn, set } = wish, { result } = recipes[recipe], way = { x: Math.sin(turn), z: Math.cos(turn) };
        if (!isTogether(recipe)) return;
        const raw = rawOf(recipe);
        if (raw) return startRoast(one, raw);
        // Dania z garnka gotują się na ogniu, a nie w rękach.
        if (inPot(recipe) && recipes[recipe].category === "food") return;
        const radius = result.kind === "item" ? 0 : sizeOf(result.id);
        const place = () => {
          if (result.kind === "item" || recipes[recipe].upgrades) return undefined;
          // Miejsce z cienia musi być blisko i wolne, bo telefon mógłby podać dowolne.
          const box = result.kind === "store", goal = wish.x !== undefined && wish.z !== undefined ? { x: wish.x, z: wish.z } : null;
          if (box && goal) return Math.hypot(goal.x - here().x, goal.z - here().z) < radius + PLACING.reach && isle.isRoom(here(), goal, radius) ? { ...goal, turn, ...floor() } : null;
          if (goal && isFence(result.id)) return Math.hypot(goal.x - here().x, goal.z - here().z) < radius + PLACING.reach && isle.fitsFence(now(), { ...goal, turn }) ? { ...goal, turn } : null;
          if (goal) return free(goal, radius) ? { ...goal, turn } : null;
          if (result.id === "pier") return pierSpot(isle.land, common().buildings, here(), isle.walker.obstacles(here()), true, way);
          const spot = box ? isle.walker.storeSpot(here(), way, radius) : isle.walker.clearSpot(here(), way, radius);
          return spot && { ...spot, turn: Math.atan2(here().x - spot.x, here().z - spot.z) };
        };
        const at = place();
        // Zbyt blisko morza woda w dołku byłaby słona.
        if (recipe === "waterHole" && at && isle.land.shoreAt(at.x, at.z) < WELL.inland) return void one.send?.({ t: "cramped", salty: true });
        if (at === null) return void one.send?.({ t: "cramped", ...(recipe === "pier" && { pier: true as const }) });
        return begin(one, said(result.kind === "item" ? "Pracujesz…" : "Budujesz…"), planCraft(now(), recipe, 1, set).work, result.kind === "item" ? null : "hammer", at ?? { x: here().x + way.x, z: here().z + way.z }, () => craft(now(), recipe, place() ?? undefined, 1, set, { ...here(), y: walker.footing(here()) }));
      }
      case "fold": case "place": {
        const thing = common().buildings[wish.index];
        if (!thing) return;
        const radius = SIZE[thing.id];
        // Ktoś inny mógł ją w tym czasie przestawić, więc przed końcem pracy trzeba poznać tę samą rzecz.
        const same = () => { const index = common().buildings.findIndex((o) => o.id === thing.id && o.x === thing.x && o.z === thing.z); return index < 0 ? Infinity : index; };
        if (wish.t === "fold" && canBreak(now(), thing.id)) return Math.hypot(thing.x - here().x, thing.z - here().z) < radius + REACH_SLACK + 2 ? begin(one, said("Rozbierasz: {0}", buildings[thing.id].name), foldWork(thing.id), "crowbar", thing, () => breakDown(now(), same())) : undefined;
        if (wish.t === "fold") return Math.hypot(thing.x - here().x, thing.z - here().z) < radius + REACH_SLACK + 2 ? begin(one, said("Składasz: {0}", buildings[thing.id].name), foldWork(thing.id), "hammer", thing, () => foldUp(now(), same())) : undefined;
        const { x, z, turn } = wish;
        if (isFence(thing.id) ? Math.hypot(x - here().x, z - here().z) > radius + PLACING.reach || !isle.fitsFence(now(), { x, z, turn }, wish.index) : !free({ x, z }, radius, wish.index)) return void one.send?.({ t: "cramped" });
        if (thing.id === "waterHole" && isle.land.shoreAt(x, z) < WELL.inland) return void one.send?.({ t: "cramped", salty: true });
        return begin(one, said("Rozstawiasz: {0}", buildings[thing.id].name), foldWork(thing.id), "hammer", { x, z }, () => setUp(now(), same(), { x, z, turn }));
      }
      case "house": return atHouse(one, wish);
      case "raft": return atRaft(one, wish);
      case "embark": return fleet.board(one.id);
      case "helm": return fleet.helm(one.id);
      case "dock": return fleet.dock(one.id);
      case "hop": return hop(one, wish.turn);
      case "fence": {
        const { fencePlan } = markFence(common(), wish.spots.filter((spot) => Math.hypot(spot.x - here().x, spot.z - here().z) < MARKS && isle.fitsFence(now(), spot))), { fencePlan: _, ...rest } = shared;
        shared = fencePlan ? { ...rest, fencePlan } : rest;
        stale = true;
        return;
      }
      case "mendWall": {
        const thing = common().buildings[wish.index];
        if (!thing?.hurt) return;
        const same = () => common().buildings.findIndex((o) => o.id === thing.id && o.x === thing.x && o.z === thing.z);
        return begin(one, said("Naprawiasz"), MEND, "hammer", thing, () => mendFence(now(), same()));
      }
      case "climb": {
        const rungs = isle.walker.rungsBy(here());
        if (rungs) { one.own = { ...one.own, position: rungs.to }; return pullBack(one); }
        const ladder = common().houses.flatMap((house) => ladderAt(house, here()) ?? [])[0];
        const towers = towersOf(common().buildings), up = towerBeside(towers, here()), on = towerUnder(towers, here());
        // Z wieży schodzi się tylko drabiną, więc ona liczy się pierwsza.
        if (on || up) {
          const { x, z, level } = on ? isle.walker.arrival(ladderFoot(on)) : onDeck(up!, up!);
          one.own = { ...one.own, position: { x, z, ...(level && { level }) } };
          return pullBack(one);
        }
        if (!ladder) return;
        const { x, z } = here();
        one.own = { ...one.own, position: { x, z, ...(ladder.level && { level: ladder.level }) } };
        return pullBack(one);
      }
      case "light": {
        const hearth = common().buildings[wish.index], source = fireSource(now());
        return hearth && begin(one, said(source === "sticks" ? "Pocierasz patyki…" : "Rozpalasz ogień…"), source ? KINDLE.work[source] : 0, null, hearth, () => lightHearth(now(), wish.index));
      }
      case "tend": {
        const thing = common().buildings[wish.index];
        if (!thing || Math.hypot(thing.x - here().x, thing.z - here().z) > SIZE[thing.id] + REACH_SLACK + 1.8) return;
        // Zanim praca się skończy, numery budowli mogły się zmienić.
        const { text, work } = choreWork(now(), wish), same = () => common().buildings.findIndex((o) => o.id === thing.id && o.x === thing.x && o.z === thing.z);
        return begin(one, said("{0}…", text), work, null, thing, () => doChore(now(), { ...wish, index: same() }));
      }
      case "pin": {
        const state = now(), index = (state.pins ?? []).findIndex(({ x, z }) => x === wish.x && z === wish.z);
        if (wish.do !== "add" && index < 0) return;
        const { pins } = wish.do === "add" ? addPin(state, wish, wish.text) : wish.do === "name" ? renamePin(state, index, wish.text) : removePin(state, index);
        if (pins === state.pins) return;
        shared = { ...shared, pins: pins ?? [] };
        stale = true;
        return;
      }
      case "sleep": return lieDown(one, wish.nap);
      case "feed": return instant(one, feedHearth(now(), wish.index, wish.log, wish.count));
      case "pot": { const { x, z } = here(); return instant(one, tendPot(now(), wish.index, wish.job, { x, y: isle.walker.footing(here()), z })); }
      case "roast": return startRoast(one, wish.item);
      case "eat": return instant(one, consume(now(), wish.item, wish.apart));
      case "hold": { const side = wish.side ?? sideOf(wish.item), was = side === "left" ? one.own.offhand : one.own.hand; return instant(one, hold(now(), was === wish.item && wish.apart === undefined && wish.index === undefined ? null : wish.item, side, wish.apart, false, wish.index)); }
      case "wear": return instant(one, putOn(now(), wish.index, { ...here(), turn: 0 }));
      case "unwear": return instant(one, undress(now(), wish.slot));
      case "sling": { const slung = slungOf(now()); return wish.index === -1 ? slung ? instant(one, hold(now(), slung.id, undefined, undefined, true)) : undefined : instant(one, sling(now(), wish.index)); }
      case "drop": {
        const { x, z } = here(), wet = one.own.swimming === true && !cellar, y = wet ? depths.restAt(depths.at(one.id, here()), placeOf(one)) : walker.footing(here());
        return instant(one, drop(now(), wish.item, { x, y, z }, wish.amount, wish.wet, { ...(wish.apart !== undefined && { apart: wish.apart }), ...(wish.index !== undefined && { index: wish.index }) }));
      }
      case "split": return instant(one, splitPile(now(), wish.item, wish.amount, { each: wish.each === true, ...(wish.index !== undefined && { index: wish.index }) }));
      case "stash": return instant(one, stash(now(), wish.item, wish.bin, { ...(wish.apart !== undefined && { apart: wish.apart }), ...(wish.index !== undefined && { index: wish.index }) }));
      case "hone": return begin(one, said("Ostrzysz kamieniem…"), UPKEEP.honeWork, null, here(), () => hone(now(), wish.index));
      case "mend": return begin(one, said("Naprawiasz…"), UPKEEP.mendWork, null, here(), () => mend(now(), wish.index));
      case "setDown": {
        const { x, z } = here(), at = { x: x + Math.sin(wish.turn) * 0.9, z: z + Math.cos(wish.turn) * 0.9, ...floor() }, spot = walker.stopsShot(at.x, walker.footing(at) + 0.3, at.z) ? here() : at;
        return instant(one, putDown(now(), { x: spot.x, z: spot.z, y: walker.footing(spot), turn: wish.turn + Math.PI / 2 }));
      }
      case "unite": return instant(one, joinPile(now(), wish.item, wish.apart));
      case "scoop": {
        // Serwer nie wie, dokąd patrzy gracz, więc szuka wody dookoła niego.
        const at = Array.from({ length: 12 }, (_, i) => bogNear(isle.land, here(), { x: Math.sin((i * Math.PI) / 6), z: Math.cos((i * Math.PI) / 6) })).find((spot) => spot !== null);
        return at ? begin(one, said("Nabierasz wodę…"), WORK.drink, null, at, () => scoopBog(now())) : undefined;
      }
      case "cast": return startFishing(one, wish.turn);
      case "crack": return walker.rockAt(here()) ? instant(one, crackShell(now())) : undefined;
      case "pick": {
        const index = laidNear(now(), now().dive?.y ?? walker.footing(here()));
        return index >= 0 ? instant(one, pickUp(now(), index)) : gone(one);
      }
    }
  };

  const mateOf = (one: Player): Mate => {
    const { position, hand = null, offhand = null, light = 0, inventory = [] } = one.own, { x, z } = position!, slung = inventory.find(({ back }) => back), clothes = wornIds(one.own), pack = wornPack(view(one));
    const { low, blow, aim } = one.duel, ride = one.ride && rideNow(one.ride);
    return { ...(one.own.site != null && { site: one.own.site }), ...(ride && { ride: { lift: one.ride!.lift, y: Math.round(ride.y * 100) / 100, up: Math.round(ride.up * 1000) / 1000 } }), ...(position!.level && { level: position!.level }), ...(one.own.sailing != null && { ship: true as const }), ...(one.own.swimming && { swims: true as const }), ...(one.own.dive && { y: Math.round(one.own.dive.y * 100) / 100, ...(one.own.dive.air && depths.at(one.id, position!).airAt(placeOf(one))?.floor != null && { dry: true as const }) }), ...(low && { low: true as const }), ...(aim !== null && !one.work && !one.arms && { aim: Math.round(aim * 100) / 100 }), ...(blow && { blow }), ...(one.own.ailments?.bleeding && { sore: true as const }), id: one.id, look: one.look, x: Math.round((ride?.x ?? x) * 100) / 100, z: Math.round((ride?.z ?? z) * 100) / 100, hand, offhand, ...(slung && { back: slung.id }), ...(Object.keys(clothes).length && { worn: clothes }), ...(pack && { pack }), ...(one.own.carrying && { load: one.own.carrying }), ...(one.arms && { box: one.arms.kind }), ...(one.peek && { peek: one.peek }), lit: offhand === "torch" && light > 0, ...(one.work?.sleep ? { lies: one.work.sleep.lie } : one.work && { work: { job: one.work.job, ...one.work.at, ...(one.work.roast && { roast: roastLook(one.work.roast.now, one.work.roast.raw), high: one.work.roast.high }), ...(one.work.angling && { fish: { tool: one.work.angling.now.tool, phase: one.work.angling.now.phase } }) } }), ...(!one.send && { away: true as const }) };
  };
  /** Wysyła każdemu tylko to, co się zmieniło: wspólne wszystkim, a własne tylko właścicielowi. Swoje miejsce telefon zna sam, a gdy się pomyli, dostaje `pull`. */
  const welcome = (one: Player): void => {
    one.work = null;
    one.duel = { ...calm(), blow: one.duel.blow, safe: clock + WAKING };
    const state = view(one);
    one.known = new Map(Object.entries(state).filter(([name, value]) => name !== "position" && value !== undefined).map(([name, value]) => [name, JSON.stringify(value)]));
    one.send?.({ t: "room", code, key: one.key, you: one.id, state });
    show(one);
  };
  const share = (): void => {
    if (!stale) return;
    stale = false;
    const texts = new Map(Object.entries(shared).map(([key, value]) => [key, JSON.stringify(value)]));
    for (const one of live()) {
      const now = new Map([...texts, ...Object.entries(one.own).filter(([key, value]) => key !== "position" && value !== undefined).map(([key, value]) => [key, JSON.stringify(value)] as const)]);
      const patch = Object.fromEntries([...now].filter(([key, text]) => one.known.get(key) !== text).map(([key]) => [key, view(one)[key as keyof GameState]])) as Partial<GameState>;
      const gone = [...one.known.keys()].filter((key) => !now.has(key));
      one.known = now;
      if (Object.keys(patch).length || gone.length) one.send?.({ t: "state", patch, ...(gone.length && { gone }) });
    }
  };
  const pass = (seconds: number): void => {
    // Podziemia, w których ktoś jest, nie odnawiają się o świcie na jego oczach.
    const occupied = [...new Set(live().flatMap(({ own: { site } }) => (site == null ? [] : [site])))].sort((a, b) => a - b);
    if (occupied.join() !== (common().occupied ?? []).join()) { const { occupied: _was, ...rest } = shared; shared = occupied.length ? { ...rest, occupied } : rest; }
    for (const one of live()) one.played[0] += seconds;
    shared = { ...shared, castaways: Math.max(1, players.filter(({ played: [today, yesterday] }) => today + yesterday >= ROOM.counts).length) };
    // Noc mija szybciej dopiero wtedy, gdy śpią wszyscy, którzy są na wyspie.
    const minutes = seconds * (live().every(({ work }) => work?.sleep) ? SLEEP.perSecond : CLOCK.perSecond), before = shared;
    // Zegar i wspólne rzeczy posuwa pierwszy gracz, a pozostałym ten sam czas zmienia tylko ich własne siły.
    live().forEach((one, nth) => {
      const state = view(one, nth === 0 ? shared : before), pace = one.walked / seconds, running = pace > WALK_SPEED * 1.2;
      const sleep = one.work?.sleep;
      if (sleep) {
        const result = doze(state, minutes, true);
        accept(one, result, nth === 0);
        if (sleep.nap !== undefined) sleep.nap -= minutes;
        if (wakesUp(result, sleep.nap !== undefined) || (sleep.nap ?? 1) <= 0) stopWork(one);
      } else if (state.sailing !== null && fleet.steers(one.id)) fleet.pass(state, seconds, nth === 0);
      else accept(one, state.dive ? swim(state, seconds) : state.swimming ? paddle(state, minutes, pace > 0.3) : one.work ? wait(state, minutes, true) : pace > 0.5 ? walk(state, minutes, running) : wait(state, minutes), nth === 0);
      one.walked = 0;
      // W zalanym tunelu liczy się oddech, a plan podziemi dorysowuje się też wtedy, gdy gracz zapali światło w miejscu.
      const cellar = cellarOf(one);
      if (cellar && one.own.tunnel) accept(one, holdBreath(view(one), seconds, cellar.land.isFlooded(one.own.position!)));
      if (one.own.site != null) chart(one);
    });
    if (shared.day !== before.day) for (const one of players) one.played = [0, one.played[0]];
  };

  return {
    code,
    age: () => age,
    // Pojemnik z rąk zapisuje się jako postawiony obok gracza, żeby nie zginął, gdy ten już nie wróci.
    pack: () => (isle.use(), { version: SAVE_VERSION, code, seed, age, shared: { ...shared, stores: [...common().stores, ...players.flatMap(({ arms, own: { position } }) => (arms && position ? [{ ...arms, x: position.x, z: position.z, zone: zoneUnder(position), ...(position.level && { level: position.level }) }] : []))] }, players: players.map(({ key, look, own, played }) => ({ key, look, own, played })) }),
    tell: (message) => { for (const one of live()) one.send?.(message); },
    load(saved) {
      isle.use();
      const before = common();
      ({ age, shared } = saved);
      // Kto dołączył dopiero po chwili, z której jest zapis, zostaje na końcu listy.
      const old = players.splice(0);
      for (const [id, one] of saved.players.entries()) {
        const same = old.findIndex(({ key }) => key === one.key), was = same >= 0 ? old.splice(same, 1)[0]! : null;
        players.push({ ...one, id, send: was?.send ?? null, budget: 0, walked: 0, strode: 0, sailed: { x: 1e6, z: 1e6 }, work: null, arms: null, lugged: 0, peek: null, known: new Map(), duel: calm(), ride: null, cell: "" });
      }
      for (const one of old) if (players.length < ROOM.players) players.push({ ...one, id: players.length, work: null, arms: null, peek: null });
      fleet.tidy();
      isle.sync(before, common());
      // Wyspy sprzed wspólnej mapy nie pamiętają drogi, więc rysują się na niej całe odwiedzone tereny.
      if (!common().seen?.length) { const { seen: _none, ...rest } = shared; shared = rest; }
      for (const one of players) { if (one.own.site == null) settle(one.own.position!); chart(one); }
      stale = true;
      for (const one of players) welcome(one);
    },
    awake: () => live().length,
    news: (key) => { const me = players.find((one) => one.key === key); return me ? { code, founder: me === players[0], mates: players.filter((one) => one !== me).map(({ look, send }) => ({ look, awake: send !== null })) } : null; },
    view: (id) => view(players[id]!),
    join(look, key, send) {
      isle.use();
      let one = players.find((o) => key !== null && o.key === key);
      if (!one) {
        if (players.length >= ROOM.players) return { why: "full" };
        if (players.some((o) => o.look === look)) return { why: "lookTaken" };
        const id = players.length, at = startOf(isle, 0, id);
        one = { id, key: newKey(), look, own: { ...ownOf(fresh as GameState), inventory: pocket(), look, heirs: 0, position: at }, send: null, budget: 0, walked: 0, strode: 0, sailed: { x: 1e6, z: 1e6 }, played: [0, 0], work: null, arms: null, lugged: 0, peek: null, known: new Map(), duel: calm(), ride: null, cell: "" };
        players.push(one);
        settle(at);
        chart(one);
        shared = { ...shared, dropped: [...common().dropped, ...washAshore(isle, at, id)] };
        stale = true;
      }
      // Kto wraca prosto pod wodę, ma czas, żeby gra się wczytała: pełne płuca i chwilę spokoju.
      one.duel.safe = Math.max(one.duel.safe, clock + WAKING);
      if (one.own.dive) one.own = { ...one.own, dive: { ...one.own.dive, breath: Math.max(one.own.dive.breath, DIVE.lungs) } };
      one.send = send;
      welcome(one);
      return { id: one.id };
    },
    leave(id, send) {
      const one = players[id];
      // Po ponownym połączeniu zamknięcie starego nie może wyrzucić gracza.
      if (one?.send !== send) return;
      one.send = null;
      one.work = null;
      one.peek = null;
      isle.use();
      getOff(one);
      letGo(one);
    },
    move(id, x, z, y, level, site) {
      const one = players[id];
      if (!one?.own.position) return;
      isle.use();
      // W łodzi miejsce gracza zna tylko serwer.
      if (one.own.sailing != null) return;
      // W windzie telefon tylko patrzy.
      if (one.ride) return;
      if ((site ?? null) !== (one.own.site ?? null)) return one.own.dive ? pullBack(one) : crossDoor(one, { x, z }, site ?? null);
      const from: Position = one.own.position, inside = one.own.site != null, place = floorOf(one), away = Math.hypot(x - from.x, z - from.z);
      if (one.own.dive) {
        // Nurek rusza się w trzech kierunkach, a droga w dół kosztuje tyle samo co w bok.
        const was = placeOf(one), goal = { x, y: y ?? was.y, z }, cost = Math.max(away, Math.abs(goal.y - was.y)), diver = depths.at(id, from), to = !one.work && cost <= one.budget ? depths.reach(diver, was, goal) : was;
        if (Math.hypot(goal.x - to.x, goal.y - to.y, goal.z - to.z) > STRAY) return void one.send?.({ t: "pull", ...was });
        one.budget -= cost;
        one.walked += cost;
        one.strode += away;
        const { air: _air, ...rest } = one.own.dive, air = diver.airAt(to);
        one.own = { ...one.own, position: { x: to.x, z: to.z }, dive: { ...rest, wreck: depths.seabed().spotAt(to), y: to.y, ...(air && { air: true as const }) } };
        if (y === undefined) { if (nearTop(to.y)) { if (fleet.surface(id)) return pullBack(one); accept(one, emerge(view(one))); } else one.send?.({ t: "pull", ...to }); }
        const zone = zoneUnder(to);
        if (zone !== one.own.zone && depthInZone(zone, to) > 3) accept(one, enterZone(view(one), zone));
        if (one.strode > 6) { one.strode = 0; settle(to); chart(one); }
        return;
      }
      if (y !== undefined && one.own.swimming && !one.work && !inside) {
        const spot = { x: from.x, z: from.z };
        if (depths.canDuck(spot)) accept(one, dive(view(one), depths.seabed().spotAt(spot)));
        return void (one.own.dive || one.send?.({ t: "pull", ...spot }));
      }
      if (away < 0.01) return void ((level ?? 0) !== (from.level ?? 0) && pullBack(one));
      const at = !one.work && away <= one.budget ? towards(place, from, { x, z }, !one.arms) : from;
      if (Math.hypot(x - at.x, z - at.z) > STRAY || (one.work && away > 0.3) || (level ?? 0) !== (at.level ?? 0)) one.send?.({ t: "pull", x: at.x, z: at.z, ...(at.level && { level: at.level }), ...(inside && { site: one.own.site! }) });
      const moved = Math.hypot(at.x - from.x, at.z - from.z);
      if (moved === 0) return;
      one.budget -= moved;
      one.walked += moved;
      one.duel.step += moved;
      one.strode += moved;
      one.peek = null;
      one.own = { ...one.own, position: at };
      if (place.isAfloat(at, one.own.swimming === true) !== (one.own.swimming === true)) accept(one, enterWater(view(one), !one.own.swimming));
      if (inside) {
        chart(one);
        const trap = place.walker.hazardAt(at);
        if (trap) accept(one, stepOn(view(one), { id: trap.id, kind: trap.kind }));
        return;
      }
      const zone = zoneUnder(at);
      if (zone !== one.own.zone && depthInZone(zone, at) > 3) accept(one, enterZone(view(one), zone));
      if (one.arms && (one.lugged += moved) >= ARMS.every) {
        one.lugged -= ARMS.every;
        accept(one, lug({ ...view(one), stores: [one.arms] }, 0), false);
      }
      if (one.strode > 6) { one.strode = 0; settle(at); chart(one); }
      const hazard = isle.walker.hazardAt(at);
      if (hazard) accept(one, stepOn(view(one), { id: idInZone(hazard.id), kind: hazard.kind, zone: zoneOf(hazard.id) }));
    },
    wish(id, wish) {
      const one = players[id];
      if (!one?.own.position) return;
      isle.use();
      doWish(one, wish);
    },
    tick(seconds) {
      if (!live().length) return;
      isle.use();
      age += seconds;
      clock += seconds;
      for (const one of live()) {
        const pace = one.own.dive ? SWIM_SPEED * (wears(view(one), "fins") ? DIVE.fins : 1) * SLACK : one.own.swimming ? WALK_SPEED * SWIM_PACE * (wears(view(one), "fins") ? DIVE.fins : 1) * ((one.own.stamina ?? 0) > 0 ? 1 : TIRED_SPEED) * SLACK : WALK_SPEED * ((one.own.stamina ?? 0) > 0 ? RUN.pace : TIRED_SPEED) * (one.arms ? armsPace(weightOf({ ...common(), stores: [one.arms] }, { kind: "store", index: 0 }) ?? 0) : 1) * SLACK;
        one.budget = Math.min(one.budget + pace * seconds, pace * BURST);
        if (one.ride && (one.ride.time += seconds) >= one.ride.seconds) getOff(one);
        if (!one.work) continue;
        const { roast, at } = one.work;
        if (one.work.angling) { stepFishing(one, seconds); continue; }
        if (roast) {
          roast.now = stoveOn(roast.now, seconds, roast.rng);
          roast.told += seconds;
          if (roast.told >= 0.4) { roast.told = 0; one.send?.({ t: "roast", item: roast.raw, ...at, high: roast.high, done: roast.now.done, pace: roast.now.pace * roast.now.gust }); }
          if (roast.now.done >= COOKING.end) takeOff(one);
          continue;
        }
        one.work.left -= seconds;
        if (one.work.left > 0) continue;
        const { run } = one.work;
        stopWork(one);
        accept(one, run());
      }
      fleet.update(seconds, clock);
      for (const one of live()) if (one.own.sailing != null && Math.hypot(one.own.position!.x - one.sailed.x, one.own.position!.z - one.sailed.z) > 6) { one.sailed = { ...one.own.position! }; settle(one.sailed); chart(one); }
      stir(seconds);
      for (const one of live()) if (one.own.dive) sting(one);
      for (const one of volley.step(seconds)) arrive(one);
      for (const one of live()) collect(one);
      beat += seconds;
      if (beat >= BEAT) { pass(beat); beat = 0; }
      share();
      for (const one of live()) tellWild(one);
      const list = players.map(mateOf), ships = fleet.rows();
      for (const one of live()) one.send?.({ t: "mates", now: Math.round(age * 100) / 100, ...(ships.length && { ships }), list: list.filter(({ id }) => id !== one.id) });
    },
  };
}
