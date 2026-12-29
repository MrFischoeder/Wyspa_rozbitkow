import { stirFlames } from "../models/flames";
import type { LockId } from "../game/data/locks";
import { createHelicopter, createRotor } from "../models/helicopter";
import { AmbientLight, BackSide, BufferGeometry, CircleGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Material, PCFShadowMap, PerspectiveCamera, RingGeometry, Scene, InstancedMesh, Matrix4, Vector3, WebGLRenderer, BufferAttribute, Points, PointsMaterial } from "three";
import type { LookId } from "../game/data/looks";
import { loadBody } from "./bodies";
import { createMateView, type MateLook, type OnDeck } from "./mateView";
import { BOW, jobTime, PUSH_GAP, RELEASE, type Job } from "../models/moves";
import { type Bench, createBenchView } from "./benchView";
import { createCastaway, thrown, type DivingGear, type LightSource } from "../models/objects";
import type { Block, Walker } from "./walker";
import type { ItemId } from "../game/data/items";
import type { WornIds } from "../game/armour";
import type { AnimalId } from "../game/data/animals";
import { type ItemKind, worldId } from "./fieldItems";
import type { Building, Dropped, GameState, HousePlan, Place, Position, Raft, RaftPlan, Store } from "../game/state";
import { doorColor, standHouse, wholeHouse, type HouseMesh } from "./houseMesh";
import { createDoorView } from "./doorView";
import { gateLeaves } from "./fences";
import { createPalisade } from "../models/defences";
import { RAID } from "../game/data/raid";
import { levelGround, type Home, type Leaf } from "./home";
import { createAnimal } from "../models/animals";
import { deckHeight, createRaft, helmOf, wholeRaft } from "../models/boats";
import { builtTraits } from "../game/raftPlan";
import { lie } from "./shore";
import { stores, type StoreKind } from "../game/data/stores";
import { PIER } from "./pier";
import { openModels, storeModels } from "../models/stores";
import type { BuildingId } from "../game/data/recipes";
import { buildingModels, createCampView } from "./campView";
import { createTrap, SUNK, type TrapLook } from "../models/traps";
import { isPole, type Angling } from "../game/fishing";
import { daylightAt, type Daylight } from "./daylight";
import type { ConstellationId } from "../game/data/stars";
import { gazeAt } from "./heavens";
import { WADE_DEPTH, type Land } from "./field";
import { setWind } from "./sway";
import { windAngle, windAt } from "./wind";
import { createLandView, type LandView } from "./landMesh";
import type { FieldItem } from "./fieldItems";
import { vaultDrop, type Interior } from "./interior";
import { carve } from "./carve";
import { createInteriorMesh, type InteriorView } from "./interiorMesh";
import type { Animal } from "./creatures";
import { createCreatureView } from "./creatureView";
import type { Point } from "./hex";
import { itemModels, createItemMeshes, type ItemMeshes } from "./itemMeshes";
import { merge, part } from "../models/mesh";
import { LIGHT } from "../game/data/balance";
import { palette } from "./palette";
import type { Voyage } from "./ocean";
import { createSeaFloorView, type SeaFloorView } from "./seaFloorView";
import type { Seabed } from "./seabed";
import { createSky } from "./sky";
import { LEVEL, type Underwater } from "./underwater";
import type { Blood } from "./blood";
import { createBloodView } from "./bloodView";
import { createSeabirds, type Seabird } from "./seabirds";
import { createSeabirdView } from "./seabirdView";
import { createShotView } from "./shotView";
import type { HangingNut } from "./finds";
import type { Tumbler } from "./tumble";
import type { Flight, Spot } from "./projectiles";
import { createFishingLine } from "./fishingLine";
import { createVolcanoView } from "./volcanoView";
import type { VolcanoPhase } from "../game/eruption";
import type { Rock } from "./fallout";
import { createCanoe } from "../models/defences";
import { waterEye, waterRough, waterTime, createSpray, waveAt, type Spray } from "./water";
import { isAttached } from "./crates";
import { createCrateView } from "./crateView";
import { createWreckView } from "./wreckView";
import { roomAt, type Beached } from "./beached";
import { createLooseView } from "./looseView";
import { createRain, lightning, looks } from "./weatherView";
import type { WeatherId } from "../game/data/weather";

/** Cały archipelag, wnętrze albo dno morza. */
export interface World {
  field: Land | Interior | Underwater;
  items: readonly FieldItem[];
  walker: Walker;
}

/** Ujęcie wolnej kamery: gdzie stoi i na co patrzy. */
export interface FilmShot { eye: { x: number; y: number; z: number }; to: { x: number; y: number; z: number }; fov?: number; /** Czy widać rozbitka. */ cast?: boolean }
export interface CrewedShip { key: number; raft: Raft; voyage: Voyage; mine?: true; crew: { id: number; seat: { x: number; z: number } | null }[] }
export interface FieldView {
  /** Co gracz trzyma w ręce i czy to teraz świeci. */
  /** `fuel` to minuty palącej się pochodni: gdy się kończą, ogień przygasa. */
  setHand(id: ItemId | null, left: ItemId | null, lit: boolean, fuel?: number, /** Świeci latarka na głowie. */ lamp?: boolean): void;
  /** Pochodnia się wypaliła i zapala się od niej następna: światło gaśnie i rozbłyska na nowo. */
  swapTorch(): void;
  /** Pancerz widoczny na postaci. */
  /** Duże narzędzie albo broń na plecach. */
  setSlung(id: ItemId | null): void;
  setClothes(worn: WornIds): void;
  /** Dokłada rzeczy z kolejnego heksu i chowa te już zebrane. */
  populate(items: readonly FieldItem[], gathered: readonly number[]): void;
  /** Przywraca rzeczy, które odrosły. */
  restore(ids: readonly number[]): void;
  /** Pod którymi kauczukowcami wiszą kubki na sok. */
  setTaps(taps: GameState["taps"]): void;
  /** Usuwa rzeczy na dobre (wersja deweloperska). */
  erase(ids: readonly number[]): void;
  /** Pokazuje archipelag albo wnętrze. Kąt w radianach, 0 to patrzenie na północ. */
  /** Bez kąta kamera zostaje tam, gdzie była, bo przez drzwi podziemi przechodzi się płynnie. */
  enter(world: World, gathered: ReadonlySet<number>, player: Point, yaw: number | null): void;
  /** Podziemia pod najbliższymi drzwiami: ich schody widać już z powierzchni. */
  approach(interior: Interior | null): void;
  /** Winda i właz w bunkrze, w którym jest gracz: patrz `InteriorView.work`. */
  setMachines(lift: number, powered: boolean, unbolted: boolean): void;
  /** Otwarte bramy w lochach. */
  setGates(opened: (lock: LockId) => boolean): void;
  /** Pokazuje budowle i usuwa spod nich trawę. */
  /** Czy postać nosi plecak. */
  setBackpack(kind: ItemId | null): void;
  /** Mówi, kiedy drzwi domu albo brama ruszają i kiedy się zatrzaskują. */
  onDoor(heard: (leaf: Leaf, opens: boolean) => void): void;
  /** Krzyk mewy w miejscu na mapie. */
  onCry(heard: (at: Point, loud: number) => void): void;
  /** Ptaki morskie, które teraz są w pobliżu. */
  seabirds(): readonly Seabird[];
  setCamp(state: GameState, blocks: readonly Block[], ashore: Walker, ajar?: (store: Store) => boolean): void;
  /** Zaznacza obrysem skrzynię, na którą patrzy gracz. */
  setFocus(box: (Place & { kind: StoreKind; y: number; open: boolean }) | null): void;
  /** Rozświetla część wraku, którą gracz może teraz zdjąć. */
  setGlow(item: FieldItem | null): void;
  /** Podświetla budowlę, którą gracz złoży przyciskiem. Null gasi. */
  setFolding(building: Building | null): void;
  /** Przezroczysty podgląd domu na ziemi: zielony, gdy można go tu postawić. Null go chowa. */
  /** Rzecz, którą gracz właśnie pcha: osobna siatka zamiast tej w obozie. Null ją odkłada, a obóz trzeba potem pokazać od nowa. */
  /** Widok z góry do rysowania po ziemi. `center` to miejsce pod kamerą, a null wraca za plecy postaci. */
  setAbove(center: Point | null): void;
  /** Punkt na ziemi pod palcem. Współrzędne w pikselach ekranu. */
  groundUnder(clientX: number, clientY: number): Point | null;
  /** Podgląd rysowanej palisady. */
  setFenceDraft(spots: readonly { x: number; z: number; turn: number; ok: boolean }[]): void;
  setLoad(thing: { store: Store } | { raft: Raft } | null): void;
  /** Ile metrów brakuje postaci do pchanego pojemnika, żeby dotykała go dłońmi (mniej niż zero: stoi za blisko). */
  loadGap(from: Point): number;
  /** Cień miejsca, w którym stanie niesiony pojemnik. */
  setShade(box: { kind: StoreKind | BuildingId; place: Position & { turn: number }; ok: boolean } | null): void;
  preview(plan: HousePlan | RaftPlan | null, place?: Omit<Place, "zone">, ok?: boolean): void;
  /** Obraca kamerę w stronę punktu. */
  lookAt(from: Point, to: Point): void;
  /** Helikopter ratunkowy nadlatuje nad podane miejsce. `time` idzie od 0 do 1. */
  setRescue(at: Point & { y: number }, from: Point, time: number): void;
  /** Wulkan i spadające kamienie, wołane co klatkę. `gloom` od 0 do 1 mówi, jak bardzo popiół zasłania słońce. */
  setVolcano(phase: VolcanoPhase, rocks: readonly Rock[], gloom: number): void;
  /** Łodzie kanibali: płynące albo wyciągnięte na brzeg. */
  /** Łodzie wspólnej wyspy, w których ktoś siedzi. Własną (`mine`) rysuje `sail`, a stąd bierze tylko załogę. `seat` to miejsce na pokładzie, a jego brak oznacza sternika. */
  setShips(list: readonly CrewedShip[]): void;
  setCanoes(boats: readonly { x: number; z: number; turn: number; crewed: boolean }[]): void;
  /** Drżenie ziemi, od 0 do 1. Z `spot` także odłamki kamienia, który tam spadł. */
  quake(strength: number, spot?: Point & { y: number }): void;
  /** Gracz zszedł z łodzi na brzeg. */
  leaveBoat(): void;
  /** Łódź pod graczem, wołane co klatkę na morzu. */
  sail(raft: Raft, voyage: Voyage, onDeck?: Position | null, seat?: { x: number; z: number } | null): void;
  /** Sprzęt nurka i łódź czekająca na górze. Wołane przed `enter` i po każdej zmianie ekwipunku. */
  setDiving(gear: DivingGear): void;
  /** Nurek stoi w pokoju, w którym zostało powietrze. */
  setDry(on: boolean): void;
  /** Łowienie co klatkę: `at` to miejsce na wodzie, a `pulling` mówi, czy gracz ciągnie. */
  /** Pieczenie nad ogniskiem w tym miejscu. `high` to kuchnia, przy której się stoi. */
  setRoast(roast: { at: Point; high: boolean; item: ItemId } | null): void;
  setFishing(line: { now: Angling; at: Point; pulling: boolean } | null): void;
  /** Celowanie: kamera zza ramienia i postać zwrócona w stronę celownika. `draw` to naciąg od 0 do 1, a null kończy. */
  setAiming(hold: { item: ItemId; draw: number } | null): void;
  /** Oko kamery i kierunek przez środek ekranu. */
  sight(): { eye: Spot; way: Spot; reach: number };
  /** Skąd wylatuje pocisk. */
  muzzle(): Spot;
  setShots(flights: readonly Flight[], dropped: readonly Dropped[], site: number | null, rolling?: readonly Tumbler[], moving?: ReadonlySet<string>): void;
  /** Droga, po której poleci pocisk, a z `landed` także znacznik w miejscu trafienia. Null je chowa. */
  setArc(points: readonly Spot[] | null, landed?: boolean): void;
  /** Krople i ślady krwi, i to, czy rozbitek krwawi. */
  setBlood(blood: Blood, sore: boolean): void;
  setLugging(load: ItemId | null, box?: StoreKind | null): void;
  setNuts(nuts: readonly HangingNut[]): void;
  /** Rysuje klatkę. Pod wodą `player.y` to głębokość. `moved` to droga przebyta od poprzedniej klatki. */
  render(now: number, dt: number, player: Position & { y?: number }, moved: number): void;
  /** Wolna kamera do nagrywania intra (`tools/film`). Rozbitka wtedy nie widać. Null oddaje kamerę grze. */
  setFilm(shot: FilmShot | null): void;
  /** Nocny atak: zwierzę wybiega z ciemności i skacze na gracza. */
  attack(animal: AnimalId, from: Point, player: Point, onHit: () => void): Promise<void>;
  /** Ustawia godzinę. Światło i zegar dochodzą do niej płynnie, chyba że ma się zmienić od razu. */
  setTime(minute: number, day: number): void;
  /** Pogoda. `covered` chowa deszcz, gdy gracz jest pod dachem. */
  setWeather(weather: WeatherId, covered: boolean): void;
  /** Rzeczy po burzy i kokosy, które teraz leżą na wyspach. */
  setLoose(items: readonly FieldItem[]): void;
  /** Godzina widoczna teraz na ekranie. */
  shownMinute(): number;
  resize(width: number, height: number): void;
  /** Obrót kamery w radianach. */
  look(yaw: number, pitch: number): void;
  /** Widok z oczu postaci zamiast zza jej pleców. Scenki i sen zawsze widać z zewnątrz. */
  setOwnEyes(on: boolean): void;
  /** Przebudzenie z oczu rozbitka: `true` kładzie go na piasku, a `false` powoli go podnosi. */
  setWaking(on: boolean): void;
  /** Pozostali gracze na wspólnej wyspie. */
  setMates(list: readonly MateLook[]): void;
  /** Zmienia wygląd rozbitka. */
  setLook(look: LookId): Promise<void>;
  /** Pochylenie kamery: dodatnie patrzy w dół. */
  pitch(): number;
  /** Gwiazdozbiór, na który patrzy gracz, gdy uniesie wzrok w pogodną noc. */
  gazing(): ConstellationId | null;
  /** Kąt kamery w poziomie. Kamera patrzy w stronę (-sin, -cos). */
  yaw(): number;
  /** Kamera wraca do patrzenia prosto. */
  level(): void;
  /** Zamienia wychylenie joysticka na kierunek na mapie. */
  toWorld(x: number, y: number): Point;
  setTarget(item: FieldItem | null): void;
  /** Dno morza: co z niego zniknęło. */
  sea: Pick<SeaFloorView, "remove" | "setGone" | "setClock">;
  /** Postać schodzi pod wodę albo z niej wraca. Świat zostaje ten sam, zmienia się tylko ruch, światło i kamera. */
  setDive(diver: { solid(x: number, y: number, z: number): boolean } | null): void;
  /** Postać pracuje zwrócona do miejsca: rąbie albo robi coś rękami. Null kończy pracę. */
  /** Z `cage` postać wyciąga na linie klatkę z wody, przez `seconds` sekund. */
  setWork(work: { at: Point; job: Job | null; cage?: { look: TrapLook; turn: number; seconds: number } | null } | null, player?: Point): void;
  /** Przewraca ścięte drzewo i spełnia obietnicę, gdy upadnie. */
  fell(item: FieldItem, player: Point): Promise<void>;
  /** Cios w stronę punktu. */
  strike(from: Point, at: Point): void;
  /** Stworzenia w pobliżu gracza, wołane co klatkę przed `render`. */
  setSneaking(on: boolean): void;
  /** Skok: wysokość nad ziemią i prędkość w górę od 1 do -1. Null, gdy postać stoi na ziemi. */
  setLeap(leap: { lift: number; rise: number } | null): void;
  setCreatures(animals: readonly Animal[], fighting: boolean): void;
  /** Postać kładzie się spać albo wstaje. */
  /** Sen. Z `berth` postać leży na łóżku albo w schronieniu, a nie tam, gdzie stała. */
  setAsleep(on: boolean, berth?: { x: number; z: number; turn: number; level?: Position["level"]; high: number; along: boolean } | null): void;
  remove(id: number): void;
  stats(): { triangles: number; drawCalls: number };
}

const DISTANCE = 6.4;
/** Niżej kamera zza pleców nie schodzi. Dalszy ruch unosi ją ku niebu. */
const GROUND = -0.12;
const BEFORE_SHELTER = 2.6;
/** Na morzu kamera jest dalej, żeby było widać całą łódź i skały przed dziobem. */
const SEA_DISTANCE = 13;
/** Z tej wysokości patrzy się przy rysowaniu palisady. */
const ABOVE = 25;
const EYE = 1.7;
/** Tak daleko kamera może się cofnąć w głąb ściany we wnętrzu. */
const WALL_VIEW = 3.6;
/** W walce kamera przesuwa się w bok, żeby postać nie zasłaniała przeciwnika. */
const SHOULDER = 1.15;
const BLOW_SECONDS = 0.46;
/** Kamera zza ramienia przy celowaniu, po tej stronie, po której postać trzyma broń. */
const AIM = { distance: 3.1, shoulder: -0.85 };
const FALL_SECONDS = 1.1;
/** Sekundy kolejnych części nocnego ataku. */
const ATTACK = { stare: 0.9, run: 1.5, retreat: 1.1 };
const SHADOW_REACH = 42;
/** W środku nocy pod gołym niebem dalej niż tyle metrów nic nie widać. Na morzu widać dalej. */
/** Na tylu metrach schodów światło dnia zmienia się w ciemność. */
const DAYLIGHT = 14;
const NIGHT_SIGHT = { land: 120, sea: 600 };
/** Światło we wnętrzu: siła, zasięg i odległość, z której nic już nie widać. Bez niego widać tylko najbliższe kroki. */
const GLOW = {
  torch: { color: palette.torchLight, power: 18, reach: 26, sight: 26 },
  flashlight: { color: palette.flashlight, power: 19, reach: 34, sight: 34 },
  none: { color: palette.moonlight, power: 3, reach: 8, sight: 9 },
};

/** Tyle kropek pokazuje łuk rzutu. */
const ARC_DOTS = 60;

export function createFieldView(canvas: HTMLCanvasElement, isles: Land, reducedMotion: () => boolean, seabed: Seabed): FieldView {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new Scene();
  // Lekkie zamglenie działa dopiero za krawędzią heksu i łączy morze z niebem.
  const fog = new Fog(palette.skyHorizon, 500, 2300), horizon = new Color(palette.skyHorizon), gloom = new Color(palette.darkness);
  scene.fog = fog;

  const sun = new DirectionalLight(palette.sun, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 220 });
  sun.shadow.normalBias = 0.08;
  const dome = new HemisphereLight(palette.skyLight, palette.groundLight, 1.5), ambient = new AmbientLight(0xffffff, 0.35);
  scene.add(dome, ambient, sun, sun.target);
  const light: Daylight = { sky: new Color(), sun: new Color(), sunPower: 0, ambient: 0, dark: 0, direction: { x: 0, y: 1, z: 0 }, turn: 0, sunAt: { x: 0, y: 1, z: 0 }, moonAt: { x: 0, y: -1, z: 0 }, moonAge: 0 };
  let minute = 0, today = 1, shown = Infinity;

  const sky = createSky(7);
  scene.add(sky.object);
  /** Podziemia, do których prowadzą najbliższe drzwi. Schody widać już z powierzchni. */
  let cellar: { site: number; view: InteriorView } | null = null;
  const approach = (interior: Interior | null) => {
    if (cellar?.site === interior?.site) return;
    if (cellar) { scene.remove(cellar.view.object); cellar.view.dispose(); }
    cellar = interior && { site: interior.site, view: createInteriorMesh(interior) };
    if (cellar) scene.add(cellar.view.object);
    carve(interior);
  };
  let field: Land | Interior | Underwater, walker: Walker, meshes: ItemMeshes, land: Group | null = null;

  const camp = createCampView(isles.stations.filter(({ kind }) => kind === "village").map(({ x, y, z }) => ({ x, y: y + 0.6, z })));
  scene.add(camp.object);
  let carried: LightSource | null = null, inHand = "", floating = false;
  const archipelago: LandView = createLandView(isles);
  scene.add(archipelago.object);
  const seaFloor = createSeaFloorView(isles, seabed);
  scene.add(seaFloor.object);
  /** Nurek pod wodą i to, co mu zagradza drogę. `dip` rośnie do 1, gdy kamera schodzi za nim pod powierzchnię, a `below` mówi, że już tam jest. */
  let submerged: { solid(x: number, y: number, z: number): boolean } | null = null, dip = 0, below = false, gearOn: DivingGear = { fins: false }, tilt = 0, depthBefore = 0, dry = false;
  const domeAir = new Color(palette.skyLight), domeSea = new Color(palette.seaShallow), waterNear = new Color(palette.waterNear), waterFar = new Color(palette.waterFar);
  /** Miejsce postaci na pokładzie, gdy nie stoi przy sterze, i jej ostatni krok. */
  let aboard: Position | null = null, strolled: Position | null = null;
  /** Miejsce pasażera na własnej łodzi. */
  let seated: { x: number; z: number } | null = null;
  let crewed: readonly CrewedShip[] = [];
  const hulls = new Map<number, { shape: string; mesh: Mesh }>();
  let ship: { raft: Raft; helm: ReturnType<typeof helmOf>; size: number; mesh: Mesh; voyage: Voyage; lean: number; spray: Spray } | null = null;
  let copter: Group | null = null, load: { mesh: Mesh; at: Place; /** Połowy boków, wysokość i czy to beczka albo kosz. */ shape?: { x: number; z: number; height: number; round: boolean } } | null = null;
  let shade: { kind: StoreKind | BuildingId; mesh: Mesh } | null = null, trod = 0, tread = 0;
  const shadeMaterial = new MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false }), hauledWay: [number, number] = [0, 1];
  /** Ile jest od gracza do ściany pchanego pojemnika na wprost, a z `aside` tyle metrów w lewo. */
  const faceAhead = (from: Point, aside: number): number => {
    const { at, shape } = load!, far = Math.hypot(at.x - from.x, at.z - from.z) || 1, way = { x: (at.x - from.x) / far, z: (at.z - from.z) / far };
    if (shape!.round) return far - Math.sqrt(Math.max(0, shape!.x ** 2 - aside ** 2));
    const cos = Math.cos(at.turn), sin = Math.sin(at.turn), px = from.x + way.z * aside - at.x, pz = from.z - way.x * aside - at.z;
    const x = px * cos - pz * sin, z = px * sin + pz * cos, dx = way.x * cos - way.z * sin, dz = way.x * sin + way.z * cos;
    const enter = (p: number, d: number, half: number) => (Math.abs(d) < 1e-6 ? (Math.abs(p) < half ? [-Infinity, Infinity] : [Infinity, -Infinity]) : [(-Math.sign(d) * half - p) / d, (Math.sign(d) * half - p) / d]) as [number, number];
    const [a, b] = enter(x, dx, shape!.x), [c, d] = enter(z, dz, shape!.z), near = Math.max(a, c);
    // Przy samym rogu dłoń trafiłaby obok, więc trzyma tak daleko, jak druga.
    return near <= Math.min(b, d) ? near : aside ? faceAhead(from, 0) : far;
  };
  const hullMaterial = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const leaveShip = () => {
    if (!ship) return;
    scene.remove(ship.mesh, ship.spray.object);
    ship.spray.dispose();
    ship.mesh.geometry.dispose();
    ship = null;
  };

  const beasts = createCreatureView();
  scene.add(beasts.object);
  let animals: readonly Animal[] = [], blow = Infinity, shoulder = 0, leaning = 0;

  const castaway = createCastaway();
  castaway.group.scale.setScalar(0.92);
  // Rozbitka widać dopiero z właściwym modelem. Prosta figurka zostaje tylko wtedy, gdy modelu nie da się wczytać.
  let guise: LookId | null = null, dressing: Promise<void> = Promise.resolve();
  const setLook = (next: LookId): Promise<void> => {
    if (guise !== next) { guise = next; dressing = dressUp(next); }
    // Kto wybierze tę samą postać drugi raz, też czeka, aż się wczyta.
    return dressing;
  };
  const dressUp = async (next: LookId): Promise<void> => {
    delete document.body.dataset.body;
    try {
      const model = await loadBody(next);
      // Gracz mógł w tym czasie wybrać już kogoś innego.
      if (guise === next) castaway.embody(model, 0.92, next);
    } catch (error) { console.warn("Nie udało się wczytać postaci", error); }
    if (guise !== next) return;
    scene.add(castaway.group);
    document.body.dataset.body = "ready";
  };
  const blob = new Mesh(new CircleGeometry(0.45, 14).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
  blob.position.y = 0.07;
  castaway.group.add(blob);
  let leaping: { lift: number; rise: number } | null = null;
  const mates = createMateView();
  /** Przed drugą osobą drzwi też się otwierają. */
  let others: readonly MateLook[] = [];
  scene.add(mates.object);
  const bench = createBenchView();
  scene.add(bench.object);

  const markerMaterial = new MeshBasicMaterial({ color: palette.marker, transparent: true, depthWrite: false, depthTest: false });
  const marker = new Mesh(new RingGeometry(0.82, 1, 28).rotateX(-Math.PI / 2), markerMaterial);
  marker.visible = false;
  scene.add(marker);
  const haloMaterial = new MeshBasicMaterial({ color: palette.marker, side: BackSide });
  const glowMaterial = new MeshBasicMaterial({ color: palette.marker, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  /** Złożenie zabiera całą rzecz, więc świeci ona mocniej, na złoto, żeby nie zlewała się z jasnym drewnem. */
  const foldMaterial = glowMaterial.clone();
  foldMaterial.color.set("#ffb41f");
  let halo: Mesh | null = null, focused = "";
  const fishing = createFishingLine();
  scene.add(fishing.object);
  const shots = createShotView();
  scene.add(shots.object);
  const bloodied = createBloodView((at) => walker.footing(at));
  scene.add(bloodied.object);
  const wings = createSeabirdView();
  let flock: ReturnType<typeof createSeabirds> | null = null, cried: ((at: Point, loud: number) => void) | null = null;
  scene.add(wings.object);
  let bog = 0;
  const fire = createVolcanoView(), haze = new Color(), volcano: { phase: VolcanoPhase; rocks: readonly Rock[]; gloom: number } = { phase: "calm", rocks: [], gloom: 0 };
  scene.add(fire.object);
  let shaking = 0, dimmed = 0;
  let filming: FilmShot | null = null;
  const crates = createCrateView(isles.heightAt), ofCrate: ReadonlySet<ItemKind> = new Set(["seaCrate", "crateWall", "cratePlate", "crateDoor"]);
  scene.add(crates.object);
  const wreckage = createWreckView();
  scene.add(wreckage.object);
  const loose = createLooseView(), rain = createRain(), air = { ...looks.sunny };
  /** Poziom falującej wody w tym miejscu, z uwzględnieniem dna. */
  const swellAt = (x: number, z: number) => waveAt(x, z, waterTime.value, -field.heightAt(x, z));
  let weather: WeatherId | null = null, roofed = false;
  scene.add(loose.object, rain.object);
  const arc = new Points(new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(ARC_DOTS * 3), 3)), new PointsMaterial({ color: 0xfff1c9, size: 0.13, transparent: true, opacity: 0.9, fog: false }));
  arc.frustumCulled = false;
  arc.visible = false;
  scene.add(arc);
  // Krążek z krzyżykiem w miejscu, w które trafi pocisk. Widać go też za trawą.
  const landing = new Mesh(merge([new RingGeometry(0.75, 1, 14), new RingGeometry(0, 0.2, 4)].map((ring) => part(ring, 0xffffff))), new MeshBasicMaterial({ color: 0xffb02e, transparent: true, opacity: 0.95, fog: false, depthTest: false }));
  landing.visible = false;
  landing.renderOrder = 5;
  scene.add(landing);
  /** Zakładanie strzały na cięciwę, w sekundach. */
  let nocking = 0;
  let aiming: { item: ItemId; draw: number } | null = null, blaze: Dropped | null = null;

  const camera = new PerspectiveCamera(58, 1, 0.3, 5200), gaze = new Vector3();
  /** Ile nieba zasłaniają chmury albo popiół i gwiazdozbiór, na który patrzy gracz. */
  const sight = new Vector3();
  let veil = 0, gazing: ConstellationId | null = null;
  let yaw = 0, pitch = 0.24, eyeLine = 1.62, crouched = false, stride = 0, reach = DISTANCE;
  let work: { job: Job | null; time: number } | null = null, asleep = false, berth: { x: number; z: number; turn: number; level?: Position["level"]; high: number; along: boolean } | null = null;
  let falling: { item: FieldItem; time: number; tree: Mesh; axis: Vector3; done: () => void } | null = null;
  let hung: GameState["taps"];
  const drawn = { x: Infinity, z: 0, yaw: 0 }, shaded = { x: Infinity, z: 0, minute: 0 };
  /** Widok z oczu: włączony przez gracza, w tej klatce, kąt, w który obraca się praca albo cios, i wstawanie po przebudzeniu od 0 do 1. */
  let ownEyes = false, first = false, facing: number | null = null, low = false, rising: number | null = null;
  const eye = new Vector3(), look = new Vector3(), forward = new Vector3();
  const height = (p: Position) => Math.max(walker.footing(p), (field.waterAt?.(p.x, p.z) ?? 0) - 0.7);
  let above: Point | null = null, draft: InstancedMesh | null = null;
  const houses: { home: Home; made: HouseMesh }[] = [], doors = createDoorView();
  scene.add(doors.object);
  /** Drzwi domów i bram, a do tego drzwi wraków w pobliżu gracza. */
  let ownLeaves: Leaf[] = [], nearDoors = "";
  const hangDoors = (player: Position) => {
    const near = field.place === "land" ? walker.wrecks().filter((wreck) => Math.hypot(wreck.x - player.x, wreck.z - player.z) < 45) : [], key = near.map(({ x, z }) => `${x.toFixed()},${z.toFixed()}`).join("|") || "-";
    if (key === nearDoors) return;
    nearDoors = key;
    doors.set([...ownLeaves, ...near.flatMap((wreck) => walker.hatches(wreck))]);
  };
  const clearHouses = () => { for (const { made } of houses.splice(0)) { scene.remove(made.mesh); made.dispose(); } };
  const ghostMaterial = new MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false });
  let ghost: { plan: HousePlan | RaftPlan; mesh: Mesh; dispose(): void } | null = null, stood = 0;
  const turnTo = (angle: number, amount: number) => {
    const turn = angle - castaway.group.rotation.y;
    castaway.group.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * amount;
  };

  /** Łowienie: ile sekund trwa etap (czas zasad cofa się przy każdym szarpnięciu) i jak mocno ciągną gracz i ryba, płynnie. */
  let angler: { now: Angling; at: Point; pulling: boolean } | null = null, angled = "", since = 0, tugged = 0, pulled = 0;
  let hoist: { mesh: Mesh; at: Point; seconds: number } | null = null;
  let rowed = 0, rowing = false, ebb = 1, swapped = Infinity;
  /** Siła ognia pochodni od 0 do 1, a tuż po zmianie trochę więcej. */
  const torchFire = (now: number) => {
    if (swapped < 0.8) return 0.45 - (swapped / 0.8) * 0.37;
    if (swapped < 2) { const t = (swapped - 0.8) / 1.2; return 0.08 + Math.min(1, t * 1.8) * 0.92 + Math.sin(t * Math.PI) * 0.3; }
    return 0.45 + 0.55 * ebb - (reducedMotion() ? 0 : (1 - ebb) * 0.12 * Math.max(0, Math.sin(now * 5.1) * Math.sin(now * 3.3)));
  };
  let roast: { at: Point; high: boolean; item: ItemId } | null = null, roasted = 0;
  const tip = new Vector3();
  const share = () => (angler ? Math.min(1, angler.now.time / angler.now.until) : 0);
  /** Miejsce przed postacią: tyle metrów dalej i wyżej. */
  const before = (ahead: number, up: number): Spot => { const { position: p, rotation: { y } } = castaway.group; return { x: p.x + Math.sin(y) * ahead, y: p.y + up, z: p.z + Math.cos(y) * ahead }; };
  const toward = (a: Spot, b: Spot, t: number): Spot => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
  const poseAngler = (dt: number) => {
    if (!angler || isPole(angler.now.tool)) return;
    const { now, pulling } = angler;
    if (angled !== now.phase) { angled = now.phase; since = 0; }
    since += dt;
    tugged += ((now.phase === "reel" && now.tugging ? 1 : 0) - tugged) * Math.min(1, dt * 8);
    pulled += ((pulling ? 1 : 0) - pulled) * Math.min(1, dt * 5);
    // Kto nie ciągnie pełnej sieci, ten tylko trzyma linę.
    if (now.phase === "haul" && now.hit && !pulling) since -= dt;
    castaway.fish(now.tool as "fishingRod" | "castNet", now.phase, since, share(), pulled, tugged);
  };
  /** Żyłka, spławik, sieć i lina: dopiero gdy ręce są już na miejscu. */
  const drawLines = () => {
    if (hoist && work) {
      const t = Math.min(1, work.time / hoist.seconds), rise = t * t * (3 - 2 * t), hands = before(0.5, 1.02), low = { ...hoist.at, y: -SUNK };
      // Klatka najpierw sunie pod wodą do gracza, a potem wychodzi nad powierzchnię.
      const spot = toward(low, before(1.05, 0), rise * 0.75);
      hoist.mesh.position.set(spot.x, low.y + (hands.y - 0.35 - low.y) * Math.max(0, rise * 1.5 - 0.5), spot.z);
      hoist.mesh.rotation.z = Math.sin(work.time * 3) * 0.08;
      return fishing.set({ from: hands, to: { x: spot.x, y: hoist.mesh.position.y + 0.25, z: spot.z }, sag: 0.02, end: "rope" });
    }
    if (!angler || isPole(angler.now.tool)) return fishing.hide();
    const { now, at } = angler, t = share(), water = (p: Point, under: number): Spot => ({ x: p.x, y: waveAt(p.x, p.z, waterTime.value) - under, z: p.z }), flown = Math.max(0, (t - RELEASE) / (0.96 - RELEASE));
    if (now.tool === "castNet") {
      const hands = before(0.5, 1.05), far = water(at, 0.12);
      if (now.phase === "cast") {
        if (t < RELEASE) return fishing.hide();
        const fly = Math.min(1, flown), spot = toward(hands, far, fly);
        // Sieć otwiera się w locie i spada płasko na wodę.
        spot.y += Math.sin(fly * Math.PI) * 1.3;
        return fishing.set({ from: hands, to: spot, sag: 0.2, end: "net", wide: 0.3 + Math.min(1, fly * 1.4) * 1.4 });
      }
      if (now.phase !== "haul") return fishing.hide();
      const near = now.progress, spot = toward(far, before(0.95, 0), near);
      // Pod wodą sieć się zaciska, a na końcu wychodzi z wody razem z rybami.
      spot.y = far.y - Math.sin(Math.min(1, near * 1.3) * Math.PI) * 0.25 + Math.max(0, near - 0.75) * 4 * Math.max(0.3, hands.y - 0.75 - far.y);
      return fishing.set({ from: hands, to: spot, sag: 0.05, end: "net", wide: 1.7 - Math.min(1, near * 1.6) * 1.3, full: now.hit === true && near > 0.5 });
    }
    castaway.rodTip(tip);
    const from = { x: tip.x, y: tip.y, z: tip.z };
    if (now.phase === "cast") {
      const fly = Math.min(1, flown), spot = toward(from, water(at, -0.05), fly);
      // Przed wyrzutem spławik wisi pod szczytówką.
      spot.y += fly > 0 ? Math.sin(fly * Math.PI) * 1.1 : -0.55;
      return fishing.set({ from, to: spot, sag: fly > 0 ? 0.25 : 0, end: "float" });
    }
    const close = before(2.1, 0), near = water(toward({ ...at, y: 0 }, close, Math.max(0, now.progress - 0.15)), 0);
    if (now.phase === "land") return fishing.set({ from, to: toward({ ...near, y: near.y + 0.1 }, before(0.62, 1.36), Math.min(1, t * 1.5)), sag: 0, end: "fish" });
    // Skubnięcie: spławik podryguje i znowu stoi. Branie: znika pod wodą, a żyłka się napina.
    const dip = now.phase === "bite" ? 0.42 - Math.exp(-since * 9) * 0.4 : now.phase === "nibble" ? Math.max(0, Math.sin(since * 15)) * 0.13 : 0;
    const drift = now.phase === "bite" ? Math.sin(since * 7) * 0.12 : 0, spot = water({ x: at.x + drift, z: at.z + drift }, dip - 0.05);
    if (now.phase !== "reel") return fishing.set({ from, to: spot, sag: now.phase === "bite" ? 0.03 : now.phase === "nibble" ? 0.3 : 0.4, end: "float", stir: now.phase === "bite" ? 0.35 + (since * 1.3) % 1 : now.phase === "nibble" ? (since * 2.2) % 1 : 0, level: spot.y + dip - 0.05 });
    return fishing.set({ from, to: { x: near.x + Math.sin(since * 5) * 0.12 * (1 + tugged * 2), y: near.y - 0.05, z: near.z + Math.cos(since * 4) * 0.12 * (1 + tugged * 2) }, sag: 0, end: "float" });
  };

  const stepWork = (dt: number) => {
    if (work) {
      work.time += dt;
      if (work.job) castaway.swing((work.time / jobTime(work.job)) % 1, work.job);
      else castaway.tinker(work.time);
    }
    if (!falling) return;
    falling.time += reducedMotion() ? 10 : dt;
    const t = Math.min(1, falling.time / FALL_SECONDS);
    falling.tree.setRotationFromAxisAngle(falling.axis, t * t * 1.5);
    falling.tree.rotateY(falling.item.turn);
    if (t >= 1) {
      scene.remove(falling.tree);
      const { done } = falling;
      falling = null;
      done();
    }
  };

  let beastAttack: { beast: Group; from: Point; player: Point; time: number; hit: boolean; onHit: () => void; done: () => void } | null = null;
  const stepAttack = (dt: number) => {
    if (!beastAttack) return;
    const { beast, from, player } = beastAttack;
    beastAttack.time += dt;
    // Chwila grozy w miejscu, bieg, skok i odwrót.
    const { time } = beastAttack, run = Math.min(1, Math.max(0, time - ATTACK.stare) / ATTACK.run), away = Math.min(1, Math.max(0, time - ATTACK.stare - ATTACK.run) / ATTACK.retreat);
    const length = Math.hypot(player.x - from.x, player.z - from.z), near = 1 - 1.5 / length;
    // Przy ograniczonych animacjach zwierzę od razu stoi obok.
    const at = reducedMotion() ? near : near * run * run - away * 0.12;
    beast.position.set(from.x + (player.x - from.x) * at, 0, from.z + (player.z - from.z) * at);
    const leap = reducedMotion() ? 0 : run < 0.8 ? Math.abs(Math.sin(run * 16)) * 0.16 * (run > 0 ? 1 : 0) : Math.sin(((run - 0.8) / 0.2) * Math.PI) * 0.7;
    beast.position.y = height(beast.position) + leap;
    beast.rotation.x = run > 0.8 && run < 1 && !reducedMotion() ? -0.35 : 0;
    if (run >= 1 && !beastAttack.hit) { beastAttack.hit = true; beastAttack.onHit(); }
    if (away >= 1) {
      const { done } = beastAttack;
      beastAttack = null;
      done();
    }
  };

  const last = { x: Infinity, z: 0 };
  /** Gdzie na pokładzie jest druga osoba. */
  const onDeckOf = (id: number): OnDeck | null => {
    for (const { key, raft, voyage: { heading, speed, x, z }, mine, crew } of crewed) {
      const one = crew.find((o) => o.id === id);
      if (!one) continue;
      const hull = mine ? ship?.mesh : hulls.get(key)?.mesh, helm = helmOf(raft), spot = one.seat ?? { x: helm.aside, z: helm.along }, from = hull?.position ?? { x, y: swellAt(x, z) + 0.06, z };
      return { x: from.x + Math.sin(heading) * spot.z + Math.cos(heading) * spot.x, y: from.y + (one.seat ? deckHeight(raft, one.seat) : helm.deck), z: from.z + Math.cos(heading) * spot.z - Math.sin(heading) * spot.x, turn: heading, rows: raft.plan.canoe === true, moving: speed > 0.4 };
    }
    return null;
  };
  const canoes: Mesh[] = [], canoeSkin = new MeshLambertMaterial({ vertexColors: true, flatShading: true }), canoeShapes: { full?: BufferGeometry; empty?: BufferGeometry } = {};
  return {
    approach,
    setGates: (opened) => cellar?.view.unlock(opened),
    setMachines: (lift, powered, unbolted) => cellar?.view.work(lift, powered, unbolted),
    enter(world, gathered, player, startYaw) {
      // Przez powierzchnię wody przepływa się bez zmiany pozy i kamery.
      if (land) {
        scene.remove(land);
        meshes.dispose();
        land.traverse((o) => { if (o instanceof Mesh && o.parent !== meshes.object) { o.geometry.dispose(); (o.material as Material).dispose(); } });
        land = null;
      }
      ({ field, walker } = world);
      if (field.place === "land") {
        meshes = archipelago;
        archipelago.stream(player, true);
      } else {
        meshes = createItemMeshes(world.items, gathered);
        land = new Group().add(meshes.object);
        scene.add(land);
      }
      if (field.place === "site") approach(field);
      castaway.dryOff();
      castaway.group.rotation.x = tilt = 0;
      floating = false;
      if (field.place !== "land") leaveShip();
      blob.visible = true;
      // Przez drzwi przechodzi się płynnie, więc kamera zostaje tam, gdzie była.
      if (startYaw !== null) {
        yaw = startYaw;
        reach = DISTANCE;
        castaway.group.rotation.y = yaw + Math.PI;
      }
      marker.visible = false;
      drawn.x = shaded.x = Infinity;
      Object.assign(last, player);
    },
    setDive(next) {
      const was = submerged !== null;
      submerged = next;
      if (was === (next !== null)) return;
      if (next && ship) leaveShip();
      depthBefore = -0.9;
      floating = !next;
      blob.visible = false;
      drawn.x = shaded.x = Infinity;
    },
    sea: seaFloor,
    setBackpack: (on) => castaway.carry(on),
    setSlung: (id) => castaway.sling(id),
    setClothes: (worn) => castaway.dress(worn),
    swapTorch() { swapped = 0; },
    setHand(id, left, lit, fuel = LIGHT.torch, lamp = false) {
      ebb = Math.min(1, fuel / LIGHT.low);
      const now = `${id} ${left} ${lit} ${lamp}`;
      if (now === inHand) return;
      inHand = now;
      carried = !lit ? null : left === "torch" && fuel > 0 ? "torch" : lamp || left === "flashlight" ? "flashlight" : null;
      castaway.hold(id, left, lit);
    },
    onDoor(heard) { doors.onMove = heard; },
    onCry(heard) { cried = heard; },
    seabirds: () => flock?.birds() ?? [],
    setCamp(state, blocks, ashore, ajar = () => false) {
      camp.show(isles, state, ashore.footing, ajar);
      clearHouses();
      const homes = ashore.homes();
      archipelago.cover([
        ...blocks.map((b) => ({ x: b.x, z: b.z, reach: b.radius + 0.5, hides: ({ kind }: FieldItem) => kind === "grass" || kind === "flowers" || kind === "bush" })),
        ...homes.map((home) => ({ x: home.house.place.x, z: home.house.place.z, reach: 13, hides: (item: FieldItem) => home.distance(item) < 0.6 })),
      ]);
      for (const home of homes) {
        const made = standHouse(home, isles.heightAt);
        houses.push({ home, made });
        scene.add(made.mesh);
      }
      ownLeaves = [...homes.flatMap((home) => home.leaves.map(({ made, ...leaf }) => ({ ...leaf, color: doorColor(made) }))), ...gateLeaves(state.buildings, (p) => Math.max(0, isles.heightAt(p.x, p.z))).map((leaf) => ({ ...leaf, color: palette.trunk }))];
      nearDoors = "";
      drawn.x = shaded.x = Infinity;
    },
    setAbove(center) {
      if (!center === !above) { if (above && center) Object.assign(above, center); return; }
      above = center && { x: center.x, z: center.z };
      camera.near = above ? ABOVE - 5 : first ? 0.12 : 0.3;
      camera.updateProjectionMatrix();
      drawn.x = shaded.x = Infinity;
    },
    groundUnder(clientX, clientY) {
      const { left, top, width, height: tall } = renderer.domElement.getBoundingClientRect();
      camera.updateMatrixWorld();
      const from = camera.position, way = new Vector3(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / tall) * 2, 0.5).unproject(camera).sub(from).normalize();
      if (way.y > -0.05) return null;
      // Najpierw na poziomie gruntu pod środkiem kamery, a potem coraz dokładniej na prawdziwej wysokości.
      let p = { x: 0, z: 0 }, ground = above ? field.heightAt(above.x, above.z) : 0;
      for (let i = 0; i < 6; i++) { const t = (ground - from.y) / way.y; p = { x: from.x + way.x * t, z: from.z + way.z * t }; ground = field.heightAt(p.x, p.z); }
      return p;
    },
    setFenceDraft(spots) {
      if (!spots.length && !draft) return;
      if (!draft) { draft = new InstancedMesh(createPalisade(), new MeshBasicMaterial({ transparent: true, opacity: 0.75 }), RAID.plan); draft.frustumCulled = false; scene.add(draft); }
      draft.count = Math.min(RAID.plan, spots.length);
      draft.visible = draft.count > 0;
      spots.slice(0, RAID.plan).forEach(({ x, z, turn, ok }, i) => {
        draft!.setMatrixAt(i, new Matrix4().makeRotationY(turn).setPosition(x, Math.max(0, field.heightAt(x, z)), z));
        draft!.setColorAt(i, new Color(ok ? palette.planOk : palette.planBad));
      });
      draft.instanceMatrix.needsUpdate = true;
      if (draft.instanceColor) draft.instanceColor.needsUpdate = true;
    },
    setLoad(next) {
      if (!next) {
        if (load) { scene.remove(load.mesh); load.mesh.geometry.dispose(); load = null; castaway.relax(); shaded.x = Infinity; }
        return;
      }
      const raft = "raft" in next ? next.raft : null, place = raft ?? (next as { store: Store }).store;
      if (!load) {
        load = { mesh: new Mesh(raft ? createRaft(raft, true) : storeModels[(place as Store).kind](), hullMaterial), at: place };
        load.mesh.castShadow = load.mesh.receiveShadow = true;
        if (!raft) {
          load.mesh.geometry.computeBoundingBox();
          const { min, max } = load.mesh.geometry.boundingBox!, { kind } = place as Store;
          load.shape = { x: (max.x - min.x) / 2, z: (max.z - min.z) / 2, height: kind === "basket" ? 0.5 : kind === "woodBarrel" ? 0.94 : max.y, round: kind === "basket" || kind === "woodBarrel" || kind === "metalBarrel" };
        }
        scene.add(load.mesh);
      }
      if (load.at.x !== place.x || load.at.z !== place.z) shaded.x = Infinity;
      load.at = place;
      const laid = raft ? lie(field, raft.plan, raft) : null;
      load.mesh.position.set(place.x, laid?.y ?? walker.footing(place), place.z);
      load.mesh.rotation.set(laid?.pitch ?? 0, place.turn, laid?.roll ?? 0, "YXZ");
    },
    loadGap: (from) => (load?.shape ? faceAhead(from, 0) - PUSH_GAP : 0),
    setShade(next) {
      if (shade && shade.kind !== next?.kind) { scene.remove(shade.mesh); shade.mesh.geometry.dispose(); shade = null; }
      if (!next) return;
      const { kind, place, ok } = next;
      if (!shade) { shade = { kind, mesh: new Mesh(kind in storeModels ? storeModels[kind as StoreKind]() : buildingModels[kind as BuildingId](), shadeMaterial) }; scene.add(shade.mesh); }
      shadeMaterial.color.set(ok ? palette.planOk : palette.planBad);
      shade.mesh.position.set(place.x, (kind === "pier" ? PIER.deck : Math.max(0, walker.footing(place))) + 0.02, place.z);
      shade.mesh.rotation.y = place.turn;
    },
    preview(plan, place, ok) {
      if (ghost && ghost.plan !== plan) {
        scene.remove(ghost.mesh);
        ghost.dispose();
        ghost = null;
      }
      if (!plan || !place) return;
      if (!ghost) {
        if ("rooms" in plan) {
          const made = wholeHouse(plan);
          made.reveal(null, 0);
          (made.mesh.material as Material).dispose();
          ghost = { plan, mesh: made.mesh, dispose: () => made.dispose() };
        } else {
          const geometry = wholeRaft(plan);
          ghost = { plan, mesh: new Mesh(geometry), dispose: () => geometry.dispose() };
        }
        ghost.mesh.material = ghostMaterial;
        ghost.mesh.castShadow = ghost.mesh.receiveShadow = false;
        scene.add(ghost.mesh);
      }
      ghostMaterial.color.set(ok ? palette.planOk : palette.planBad);
      if ("rooms" in plan) {
        ghost.mesh.position.set(place.x, levelGround(field, plan, place).base, place.z);
        ghost.mesh.rotation.y = place.turn;
      } else {
        const { y, pitch, roll } = lie(field, plan, place);
        ghost.mesh.position.set(place.x, y, place.z);
        ghost.mesh.rotation.set(pitch, place.turn, roll, "YXZ");
      }
    },
    setDiving(gear) { gearOn = gear; },
    setDry(on) { dry = on; },
    setRescue(at, from, time) {
      if (!copter) {
        copter = new Group();
        const rotor = new Mesh(createRotor(), hullMaterial), hull = new Mesh(createHelicopter(), hullMaterial);
        rotor.position.y = 1.85;
        hull.castShadow = true;
        copter.add(hull, rotor);
        scene.add(copter);
      }
      const left = (1 - time) ** 2, dx = at.x - from.x, dz = at.z - from.z, away = Math.hypot(dx, dz) || 1;
      // Na końcu staje bokiem, z drabinką od strony gracza.
      copter.position.set(at.x + (dx / away) * left * 110, at.y + 5.2 + left * 34 + (reducedMotion() ? 0 : Math.sin(waterTime.value * 2) * 0.12), at.z + (dz / away) * left * 110);
      copter.rotation.set(-left * 0.2, Math.atan2(-dx, -dz) + (1 - left) ** 6 * 1.35, 0, "YXZ");
      copter.children[1]!.rotation.y = reducedMotion() ? 0.4 : time * 160;
    },
    setShips(list) {
      crewed = list;
      for (const [key, { shape, mesh }] of hulls) if (!list.some((one) => one.key === key && !one.mine && one.raft.built.join() === shape)) { scene.remove(mesh); mesh.geometry.dispose(); hulls.delete(key); }
      for (const { key, raft, mine } of list) {
        if (mine || hulls.has(key)) continue;
        const mesh = new Mesh(createRaft(raft), hullMaterial);
        mesh.castShadow = mesh.receiveShadow = true;
        hulls.set(key, { shape: raft.built.join(), mesh });
        scene.add(mesh);
      }
    },
    setCanoes(boats) {
      while (canoes.length < boats.length) { const mesh = new Mesh(undefined, canoeSkin); mesh.castShadow = true; canoes.push(mesh); scene.add(mesh); }
      for (const [i, mesh] of canoes.entries()) {
        const boat = boats[i];
        mesh.visible = boat !== undefined && Math.hypot(boat.x - camera.position.x, boat.z - camera.position.z) < 480;
        if (!boat || !mesh.visible) continue;
        mesh.geometry = canoeShapes[boat.crewed ? "full" : "empty"] ??= createCanoe(boat.crewed);
        const rock = boat.crewed && !reducedMotion() ? Math.sin(waterTime.value * 2.2 + i * 2) : 0;
        mesh.position.set(boat.x, boat.crewed ? swellAt(boat.x, boat.z) - 0.05 : Math.max(0, field.heightAt(boat.x, boat.z)) + 0.05, boat.z);
        mesh.rotation.set(rock * 0.04, boat.turn, rock * 0.05, "YXZ");
      }
    },
    setVolcano(phase, rocks, gloom) { Object.assign(volcano, { phase, rocks, gloom }); },
    quake(strength, spot) {
      shaking = Math.max(shaking, strength);
      if (spot) fire.burst(spot);
    },
    lookAt(from, to) { yaw = Math.atan2(from.x - to.x, from.z - to.z); },
    populate(items, gathered) {
      for (const id of gathered) archipelago.remove(id);
      archipelago.add(items);
      drawn.x = shaded.x = Infinity;
    },
    setLoose(items) { loose.set(items.filter(({ kind }) => !ofCrate.has(kind))); crates.set(items); },
    setMates(list) { others = list.filter(({ away }) => !away); mates.set(list); },
    setWeather(next, covered) { if (!weather) Object.assign(air, looks[next]); weather = next; roofed = covered; },
    restore(ids) { archipelago.restore(ids); drawn.x = Infinity; },
    setTaps(taps) {
      if (taps === hung) return;
      hung = taps;
      archipelago.tap(new Set((taps ?? []).map(({ zone, id }) => worldId(zone, id))));
      drawn.x = Infinity;
    },
    erase(ids) { archipelago.erase(ids); drawn.x = shaded.x = Infinity; },
    leaveBoat: leaveShip,
    sail(raft, voyage, onDeck = null, seat = null) {
      aboard = onDeck;
      seated = seat;
      // Stan gry kopiuje się przy każdej zmianie, a na morzu części nie przybywa.
      if (!ship || (ship.raft !== raft && (ship.raft.built.join() !== raft.built.join() || ship.raft.tow !== raft.tow))) {
        leaveShip();
        ship = { raft, helm: helmOf(raft), size: builtTraits(raft).radius, mesh: new Mesh(createRaft(raft), hullMaterial), voyage, lean: 0, spray: createSpray() };
        ship.mesh.castShadow = ship.mesh.receiveShadow = true;
        scene.add(ship.mesh, ship.spray.object);
        castaway.pose(null);
      }
      ship.raft = raft;
      ship.voyage = voyage;
    },
    setFilm(shot) { filming = shot; },
    render(now, dt, awake, moved) {
      // Śpiący w łóżku jest na nim, a nie tam, gdzie stał przed chwilą.
      const player = asleep && berth ? { x: berth.x, z: berth.z, ...(berth.level && { level: berth.level }), ...(awake.y !== undefined && { y: awake.y }) } : awake;
      if (!reducedMotion()) waterTime.value = now;
      waterEye.value.set(player.x, player.z);
      // Pierwsza godzina i cofnięcie zegara przychodzą od razu. O północy zegar wraca do zera.
      shown = minute < shown + 0.5 || reducedMotion() ? minute : shown + (minute - shown) * Math.min(1, dt * 2.2);
      daylightAt(shown, today, light);
      dimmed += (volcano.gloom - dimmed) * Math.min(1, reducedMotion() ? 1 : dt * 0.8);
      light.sky.multiply(haze.setRGB(1 - dimmed * 0.28, 1 - dimmed * 0.52, 1 - dimmed * 0.62));
      light.sunPower *= 1 - dimmed * 0.55;
      // Pogoda zmienia się powoli, tak jak naprawdę nadciągają chmury.
      for (const key of ["grey", "rain", "wind", "sea"] as const) air[key] += (looks[weather ?? "sunny"][key] - air[key]) * (reducedMotion() ? 1 : Math.min(1, dt * 0.25));
      const breeze = windAt(now, air.wind);
      setWind(breeze, reducedMotion() ? 0 : now);
      waterRough.value = reducedMotion() ? 0 : air.sea;
      const flash = weather === "storm" && field.place === "land" && !reducedMotion() ? lightning(now) * air.grey : 0;
      light.sky.multiply(haze.setRGB(1 - air.grey * 0.5, 1 - air.grey * 0.54, 1 - air.grey * 0.64));
      if (flash) light.sky.lerp(haze.setRGB(0.8, 0.86, 0.95), flash * 0.5);
      light.sunPower *= 1 - air.grey * 0.78;
      light.ambient = light.ambient * (1 - air.grey * 0.15) + flash * 0.8;
      const share = field.place === "land" && !ship ? (isles.blend(player.x, player.z).find((one) => one.field.biome === "swamp")?.weight ?? 0) * Math.min(1, Math.max(0, isles.shoreAt(player.x, player.z) / 60)) : 0;
      bog += (share - bog) * (reducedMotion() ? 1 : Math.min(1, dt * 0.6));
      light.sky.multiply(haze.setRGB(1 - bog * 0.3, 1 - bog * 0.24, 1 - bog * 0.42));
      light.sunPower *= 1 - bog * 0.38;
      sky.setTint(light.sky);
      veil = Math.max(air.grey, dimmed);
      sky.setLamps(light, veil);
      fog.color.copy(horizon).lerp(haze.setHex(palette.bogHaze), bog * 0.8).multiply(light.sky);
      sun.color.copy(light.sun);
      sun.intensity = light.sunPower;
      dome.intensity = 1.5 * light.ambient;
      ambient.intensity = 0.35 * light.ambient;
      const under = submerged;
      dip = Math.max(0, Math.min(1, dip + ((under ? 1 : -1) * dt) / (reducedMotion() ? 0.01 : 0.45)));
      below = field.place === "land" && dip > 0 && camera.position.y < -0.3;
      // Kto się wynurzył, patrząc w górę, widziałby samo niebo, więc kamera łagodnie wraca do poziomu.
      if (!under && dip > 0 && !first && pitch < 0.12) pitch += (0.12 - pitch) * Math.min(1, dt * 7);
      // Na wieży celuje się z oczu, bo zza pleców cel zasłaniają słupki i daszek.
      const onTower = Boolean(player.level) && field.place === "land" && !houses.some(({ home }) => home.cellAt(player) >= 0) && !walker.aboard(player);
      const eyesNow = ((ownEyes || rising !== null) && !asleep && !beastAttack) || (aiming !== null && onTower);
      if (eyesNow !== first) {
        first = eyesNow;
        // Po wyjściu z oczu kamera odjeżdża od postaci, zamiast przeskoczyć.
        if (!first) { castaway.ownEyes(null); castaway.group.visible = true; reach = 0.6; if (!floating && !under) castaway.group.rotation.x = tilt = 0; }
        pitch = first ? Math.min(1, pitch - LEVEL) : pitch + LEVEL;
        camera.near = first ? 0.12 : 0.3;
        camera.updateProjectionMatrix();
        drawn.x = Infinity;
      }
      if (first && facing !== null) yaw += Math.atan2(Math.sin(facing + Math.PI - yaw), Math.cos(facing + Math.PI - yaw)) * Math.min(1, dt * 7);
      let y = under ? player.y ?? -1 : player.y ?? height(player);
      const onRuin = !under && !ship && walker.footing(player) > field.heightAt(player.x, player.z) + 0.1;
      if ((houses.length || onRuin) && !under && !ship) {
        // Próg i schodki przed drzwiami postać pokonuje płynnie.
        const gap = y - stood;
        if (Math.abs(gap) < 2.9 && Math.abs(gap) > 0.04) y = stood + gap * Math.min(1, dt * 12);
        camp.upstairs(Boolean(player.level) || !houses.some(({ home }) => home.cellAt(player) >= 0 && home.floorAt(player) !== null));
        const inside = houses.find(({ home }) => home.cellAt(player) >= 0 && home.floorAt(player) !== null)?.home;
        // Połączone domy odsłaniają się razem.
        for (const { home, made } of houses) made.reveal(inside && (home === inside || (inside.house.plan.joints && home.house.plan.joints && home.base === inside.base && home.distance(player) < 12)) && !first ? player : null, yaw);
      }
      stood = y;
      const hold = field.place === "land" && !under && !ship ? walker.aboard(player) : null, cabin = hold && roomAt(hold.kind as Beached, hold.inside(player), player.level ?? 0) >= 0 ? hold : null;
      {
        hangDoors(player);
        const home = !first && houses.find(({ home }) => home.cellAt(player) >= 0 && home.floorAt(player) !== null)?.home;
        doors.update(dt, under ? null : player, [...animals.filter(({ spawn, hidden }) => !hidden && (spawn.captive !== undefined || spawn.base)), ...others], yaw, home ? (leaf) => home.cellAt(leaf.middle) >= 0 || home.distance(leaf.middle) < 0.2 : cabin && !first ? (leaf) => cabin.within(leaf.middle, 0) : null, reducedMotion());
      }
      // Na głębokiej wodzie postać płynie po powierzchni.
      const cave = field.place === "site" ? field : null, water = field.waterAt?.(player.x, player.z) ?? 0;
      // Na schodach światło dnia słabnie po trochu, a wyspy widać przez drzwi jeszcze kilka metrów w głąb.
      const outdoors = cave ? Math.max(0, 1 - Math.max(0, cave.fromDoor(player)) / DAYLIGHT) : 1, open = outdoors > 0;
      archipelago.object.visible = sky.object.visible = open;
      camp.reveal(open);
      sky.object.visible &&= !below;
      // Spod wody lądu i tak nie widać przez mgłę.
      if (below && isles.shoreAt(player.x, player.z) < -60) archipelago.object.visible = false;
      if (field.place === "land") seaFloor.update(player, now, reducedMotion(), { below, diver: under && !dry ? { x: player.x, y: player.y ?? -1, z: player.z } : null, sky: light.sky, afloat: under !== null || ship !== null || floating, eye: camera.position, forward: camera.getWorldDirection(gaze), half: Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) }); else seaFloor.object.visible = false;
      dome.color.copy(below ? domeSea : domeAir);
      for (const { made } of houses) made.mesh.visible = open;
      if (cellar) { cellar.view.object.visible = !below; cellar.view.update(outdoors, !cave, light.sky); }
      const sunken = cave?.isFlooded(player) ?? false;
      const afloat = !under && (field.place === "land" || cave !== null) && !ship && walker.footing(player) < water + WADE_DEPTH;
      if (floating && !afloat && !under) {
        castaway.dryOff();
        castaway.group.rotation.x = tilt = 0;
      }
      if (floating !== afloat) blob.visible = !afloat && !under;
      floating = afloat;
      if (afloat) y = cave ? Math.min(water - 0.12, cave.ceilingAt(player.x, player.z) - 1.4) : swellAt(player.x, player.z) - 0.12;
      const sailor = { x: player.x, z: player.z };
      if (ship) {
        const { voyage: { heading, speed }, mesh, helm: { deck, along, aside } } = ship, still = reducedMotion();
        const turned = heading - mesh.rotation.y;
        ship.lean += ((still ? 0 : Math.max(-0.22, Math.min(0.22, (Math.atan2(Math.sin(turned), Math.cos(turned)) / dt) * speed * 0.02))) - ship.lean) * Math.min(1, dt * 3);
        // Przy spychaniu i wciąganiu na brzeg łódź sunie po piasku.
        mesh.position.set(player.x, Math.max(swellAt(player.x, player.z) + 0.06, field.heightAt(player.x, player.z) + 0.05), player.z);
        ship.spray.update({ x: player.x, z: player.z, heading, speed }, waterTime.value);
        // Na dużej fali tratwa wspina się i opada razem z wodą.
        const slope = (dx: number, dz: number) => (still || waterRough.value < 0.05 ? 0 : Math.atan2(swellAt(player.x + dx * 4, player.z + dz * 4) - swellAt(player.x - dx * 4, player.z - dz * 4), 8) * waterRough.value);
        mesh.rotation.set((still ? 0 : Math.sin(now * 1.2) * 0.025 - speed * 0.004) - slope(Math.sin(heading), Math.cos(heading)), heading, ship.lean + (still ? 0 : Math.sin(now * 0.9) * 0.03) + slope(Math.cos(heading), -Math.sin(heading)), "YXZ");
        y = mesh.position.y + deck;
        const spot = aboard ?? seated ?? { x: aside, z: along };
        if (aboard || seated) y = mesh.position.y + deckHeight(ship.raft, spot);
        sailor.x += Math.sin(heading) * spot.z + Math.cos(heading) * spot.x;
        sailor.z += Math.cos(heading) * spot.z - Math.sin(heading) * spot.x;
        if (!aboard) castaway.group.rotation.y = heading;
        // Kamera sama ustawia się za rufą, tym szybciej, im szybciej płynie łódź.
        const behind = heading + Math.PI - yaw;
        yaw += Math.atan2(Math.sin(behind), Math.cos(behind)) * (aboard ? 0 : Math.min(1, dt * 0.9) * Math.min(1, speed / 3));
      }
      if (!reducedMotion()) stirFlames(now);
      const flare = carried === "torch" ? torchFire(now) : 1;
      castaway.burn(flare);
      camp.update(now, light.dark, player, reducedMotion());
      castaway.group.position.set(sailor.x, y, sailor.z);
      if (below) {
        // Im głębiej, tym ciemniej i tym mniej widać.
        const down = Math.min(1, Math.max(0, -y) / 24);
        fog.color.copy(waterNear).lerp(waterFar, 0.25 + down * 0.75).multiply(light.sky);
        fog.near = 5;
        fog.far = 46 - down * 14;
        sun.intensity *= 0.75 - down * 0.5;
        dome.intensity = (1.45 - down * 0.7) * light.ambient;
        ambient.intensity = 0.3;
        camp.light.color.set(palette.flashlight);
        // Z latarką w ręce albo na głowie widać dużo dalej.
        const beam = carried === "flashlight";
        camp.light.distance = beam ? 19 : 12;
        // Pod niskim sufitem statku pełna latarka prześwietlałaby ściany.
        const indoors = [1.2, 1.7, 2.2, 2.6].some((up) => under?.solid(player.x, y + up, player.z) ?? false);
        camp.light.intensity = (5 + down * 13) * (indoors ? 0.3 : 1) * (beam ? 1.2 : 0.6);
        camp.light.position.set(player.x + Math.sin(yaw) * 1.2, y + 1, player.z + Math.cos(yaw) * 1.2);
      } else if (field.place === "site") {
        const glow = GLOW[carried ?? "none"], flicker = carried === "torch" && !reducedMotion() ? 1 + Math.sin(now * 11) * 0.06 + Math.sin(now * 7.3) * 0.05 : 1;
        const dusk = outdoors ** 1.5, far = 2300 + (NIGHT_SIGHT.land - 2300) * light.dark ** 0.35;
        sun.intensity *= dusk;
        dome.intensity = 0.1 + (dome.intensity - 0.1) * dusk;
        ambient.intensity = 0.06 + (ambient.intensity - 0.06) * dusk;
        fog.color.lerp(gloom, 1 - dusk);
        fog.near = glow.sight * 0.25 * (far / glow.sight) ** (dusk * 0.7);
        fog.far = glow.sight * (far / glow.sight) ** dusk;
        // Kamera pod wodą zalanego tunelu: woda jest mętna, więc widać tylko kilka metrów.
        if (cave && floating && camera.position.y < water + 0.05) {
          fog.color.set(palette.tunnelDeep);
          fog.near = 0.5;
          fog.far = carried ? 15 : 7;
          dome.intensity = 0.3;
        }
        camp.light.color.set(glow.color);
        camp.light.distance = glow.reach;
        camp.light.intensity = glow.power * flicker * flare * Math.max(light.dark, 1 - dusk);
        // Trochę bliżej kamery, żeby oświetlało też postać i nie wchodziło w ścianę przed nią.
        if (blaze && !carried) {
          camp.light.color.set(GLOW.torch.color);
          camp.light.distance = GLOW.torch.reach;
          camp.light.intensity = GLOW.torch.power;
          fog.near = 4;
          fog.far = 24;
          camp.light.position.set(blaze.x, blaze.y + 1.4, blaze.z);
        } else camp.light.position.set(player.x + Math.sin(yaw) * 1.5, Math.min(y + 2.8, (cave?.ceilingAt(player.x, player.z) ?? 99) - 0.4), player.z + Math.cos(yaw) * 1.5);
      } else {
        const sight = ship ? NIGHT_SIGHT.sea : NIGHT_SIGHT.land, dark = light.dark ** 0.35;
        fog.near = 500 + (sight * 0.12 - 500) * dark;
        fog.far = 2300 + (sight - 2300) * dark;
        // Nad bagnami wisi zielonkawa mgła i jest ponuro.
        fog.near *= 1 - bog * 0.94;
        fog.far *= 1 - bog * 0.86 * (1 - dark * 0.8);
        // Deszcz i burza zasłaniają dal.
        fog.near *= 1 - air.rain * 0.93;
        fog.far *= 1 - air.rain * 0.7;
        camp.light.color.set(palette.flame);
        camp.light.distance = 22;
        const fire = camp.light.intensity > 0 ? Math.hypot(camp.light.position.x - player.x, camp.light.position.z - player.z) : Infinity;
        // Rzucona pochodnia oświetla swoje miejsce.
        if (blaze && !carried && fire > 13) {
          camp.light.intensity = GLOW.torch.power * light.dark;
          camp.light.position.set(blaze.x, blaze.y + 1.6, blaze.z);
        }
        // Światło jest jedno, więc z dala od ogniska dostaje je pochodnia w ręce.
        // Tuż przy ognisku świeci ono samo, a im dalej od niego, tym bardziej światło przechodzi do pochodni.
        if (carried && fire > 3) {
          const glow = GLOW[carried], flicker = carried === "torch" && !reducedMotion() ? 1 + Math.sin(now * 11) * 0.06 + Math.sin(now * 7.3) * 0.05 : 1;
          camp.light.color.set(glow.color);
          camp.light.distance = glow.reach;
          const hand = Math.min(1, (fire - 3) / 10), { position } = camp.light;
          // W dzień blask widać tylko odrobinę, tuż wokół postaci.
          camp.light.intensity = glow.power * flicker * flare * Math.max(light.dark, carried === "torch" ? 0.18 : 0);
          const x = player.x + Math.sin(yaw) * 1.5, z = player.z + Math.cos(yaw) * 1.5;
          if (hand < 1) position.set(position.x + (x - position.x) * hand, position.y + (y + 2.8 - position.y) * hand, position.z + (z - position.z) * hand);
          else position.set(x, y + 2.8, z);
        }
      }
      renderer.setClearColor(fog.color);
      if (asleep) {
        // Leży skulony na prawym boku, środkiem ciała tam, gdzie stał, twarzą w stronę, w którą był obrócony.
        const { y: turned } = castaway.group.rotation;
        castaway.group.rotation.order = "YXZ";
        castaway.group.rotation.x = 0;
        castaway.group.rotation.z = Math.PI / 2;
        castaway.group.position.set(sailor.x + Math.cos(turned) * 0.95, y + (berth?.high ?? 0) + 0.24, sailor.z - Math.sin(turned) * 0.95);
        castaway.lie(reducedMotion() ? 0 : now);
      } else if (under && dry) {
        // W pokoju z powietrzem postać stoi na podłodze i chodzi jak na lądzie.
        const way = Math.atan2(player.x - last.x, player.z - last.z), stepped = Math.hypot(player.x - last.x, player.z - last.z);
        if (stepped > 0.001) turnTo(way, Math.min(1, dt * 10));
        tilt += (0 - tilt) * Math.min(1, dt * 8);
        castaway.group.rotation.x = tilt;
        castaway.group.position.set(player.x, y - 0.95, player.z);
        stride += stepped * 2.6;
        castaway.pose(stepped > 0.001 ? stride : null);
        depthBefore = y;
        const behind = castaway.group.rotation.y + Math.PI - yaw, turn = Math.atan2(Math.sin(behind), Math.cos(behind));
        if (!aiming && !first && stepped > 0.001 && Math.abs(turn) < 2.2) yaw += turn * Math.min(1, dt * 0.9) * Math.min(1, stepped / dt / 3);
      } else if (under) {
        const facing = Math.atan2(player.x - last.x, player.z - last.z), sideways = Math.hypot(player.x - last.x, player.z - last.z), lift = y - depthBefore;
        if (sideways > 0.001) turnTo(facing, Math.min(1, dt * 8));
        // W ruchu postać kładzie się w wodzie, a przy schodzeniu w dół i w górę pochyla się w tę stronę.
        const lying = sideways > 0.001 ? Math.PI / 2 - Math.max(-0.9, Math.min(0.9, Math.atan2(lift, sideways))) : lift < -0.001 ? 2.7 : 0.35;
        tilt += (lying - tilt) * Math.min(1, dt * 4);
        castaway.group.rotation.order = "YXZ";
        castaway.group.rotation.x = tilt;
        // Punkt ruchu jest w środku ciała, a nie w stopach.
        const turned = castaway.group.rotation.y;
        castaway.group.position.set(player.x - Math.sin(turned) * Math.sin(tilt) * 0.95, y - Math.cos(tilt) * 0.95, player.z - Math.cos(turned) * Math.sin(tilt) * 0.95);
        stride += Math.max(dt * 1.6, Math.hypot(sideways, lift) * 2.2);
        castaway.swim(stride, sideways > 0.001 || Math.abs(lift) > 0.001, gearOn, true);
        depthBefore = y;
        const behind = turned + Math.PI - yaw, turn = Math.atan2(Math.sin(behind), Math.cos(behind));
        if (!aiming && !first && sideways > 0.001 && Math.abs(turn) < 2.2) yaw += turn * Math.min(1, dt * 0.9) * Math.min(1, sideways / dt / 3);
      } else if ((moved > 0.001 || afloat) && !ship) {
        const facing = Math.atan2(player.x - last.x, player.z - last.z), moving = moved > 0.001;
        if (moving && !load && Number.isFinite(facing) && last.x !== Infinity) turnTo(facing, Math.min(1, dt * (afloat ? 6 : 12)));
        if (afloat) {
          // W ruchu postać leży na wodzie, a w miejscu utrzymuje się na niej prawie pionowo, z głową nad powierzchnią.
          tilt += ((moving ? 1.3 : 0.25) - tilt) * Math.min(1, dt * 4);
          const turned = castaway.group.rotation.y, sunk = 1.38 * Math.cos(tilt) - 0.17 * Math.sin(tilt);
          castaway.group.rotation.order = "YXZ";
          castaway.group.rotation.x = tilt;
          castaway.group.position.set(player.x - Math.sin(turned) * Math.sin(tilt) * 0.95, y - sunk, player.z - Math.cos(turned) * Math.sin(tilt) * 0.95);
          stride += Math.max(dt * 1.6, moved * 2.6);
          castaway.swim(stride, moving, gearOn, false);
        } else {
          stride += moved * 2.6;
          castaway.pose(stride);
        }
        // Kamera sama powoli wraca za plecy, więc da się grać jednym kciukiem.
        const behind = castaway.group.rotation.y + Math.PI - yaw, turn = Math.atan2(Math.sin(behind), Math.cos(behind));
        if (!aiming && !first && Math.abs(turn) < 2.2) yaw += turn * Math.min(1, dt * 0.9) * Math.min(1, moved / dt / 3);
      } else if (ship && aboard && strolled && Math.hypot(aboard.x - strolled.x, aboard.z - strolled.z) > 0.001) {
        const dx = aboard.x - strolled.x, dz = aboard.z - strolled.z;
        turnTo(Math.atan2(dx, dz) + ship.voyage.heading, Math.min(1, dt * 12));
        stride += Math.hypot(dx, dz) * 2.6;
        castaway.pose(stride);
      } else if (!work) castaway.pose(null);
      if (leaping && !afloat && !load) castaway.vault(leaping.rise);
      strolled = ship && aboard;
      if (load && moved <= 0.001) castaway.pose(null);
      if (load) {
        turnTo(Math.atan2(load.at.x - player.x, load.at.z - player.z), Math.min(1, dt * 10));
        const ahead = castaway.group.rotation.y, dx = player.x - last.x, dz = player.z - last.z;
        if (moved > 0.001 && moved < 1) {
          hauledWay[0] += ((dx * Math.cos(ahead) - dz * Math.sin(ahead)) / moved - hauledWay[0]) * Math.min(1, dt * 9);
          hauledWay[1] += ((dx * Math.sin(ahead) + dz * Math.cos(ahead)) / moved - hauledWay[1]) * Math.min(1, dt * 9);
          trod += moved;
        }
        tread += ((moved > 0.001 ? 1 : 0) - tread) * Math.min(1, dt * 8);
        const side = (i: number) => (load!.shape ? Math.min(PUSH_GAP + 0.3, Math.max(0.3, faceAhead(player, i))) : 0.62);
        castaway.shove({ height: load.shape ? load.shape.height - 0.05 : 0.8, reach: [side(-0.25), side(0.25)] }, trod, hauledWay, tread);
      }
      poseAngler(dt);
      swapped += dt;
      const canoe = ship?.raft.plan.canoe === true && !aboard;
      if (canoe && !roast) {
        if (ship!.voyage.speed > 0.4) rowed += dt;
        castaway.paddle(rowed, ship!.voyage.speed > 0.4);
      } else if (rowing) castaway.relax();
      rowing = canoe;
      if (roast) {
        const from = castaway.group.position;
        castaway.roast(roast.item, Math.max(0.5, Math.min(1.7, Math.hypot(roast.at.x - from.x, roast.at.z - from.z) - 0.5)), roast.high, roasted += dt);
      }
      if (aiming) { castaway.group.rotation.y = yaw + Math.PI; castaway.aim(aiming.item, aiming.draw, (first ? 0 : LEVEL) - pitch, Math.min(1, (nocking += dt) / BOW.cycle)); }
      last.x = player.x; last.z = player.z;
      stepWork(dt);
      stepAttack(dt);
      if (blow < BLOW_SECONDS) {
        blow += dt;
        castaway.strike(Math.min(1, blow / BLOW_SECONDS));
        if (blow >= BLOW_SECONDS && !work) facing = null;
      }
      beasts.update(animals, now, height, reducedMotion(), camera);
      // Ptaki żyją tylko nad mapą. W podziemiach i pod wodą czekają tam, gdzie były.
      wings.object.visible = field.place === "land" && !cave && !under;
      if (wings.object.visible) {
        flock ??= createSeabirds({ shoreAt: (x, z) => field.shoreAt(x, z), floorAt: (x, z) => field.heightAt(x, z), waveAt: (x, z) => waveAt(x, z, waterTime.value) }, field.seed);
        const angle = windAngle(now);
        for (const cry of flock.update(Math.min(dt, 0.1), { player: { ...player, y }, fair: light.dark < 0.5 && weather !== "storm", wind: { x: Math.sin(angle), z: Math.cos(angle) } })) if (!filming) cried?.(cry, cry.loud);
        wings.set(flock.birds());
      }

      const roof = cave?.ceilingAt(player.x, player.z) ?? 99;
      const center = ship && (aboard || aiming) ? castaway.group.position : player;
      look.set(center.x, Math.min(roof - 0.6, y + (dry && under ? 0.7 : asleep ? 0.5 : EYE + (0.35 - EYE) * dip)), center.z);
      leaning += ((aiming ? AIM.shoulder : shoulder) - leaning) * Math.min(1, dt * (aiming ? 7 : 3));
      look.x += Math.cos(yaw) * leaning;
      look.z -= Math.sin(yaw) * leaning;
      // Kto patrzy w niebo, ma kamerę dalej za plecami, tylko uniesioną, bo inaczej weszłaby w ziemię.
      const lifted = !first && !under && !aiming && pitch < GROUND ? GROUND - pitch : 0, slope = pitch + lifted;
      eye.set(Math.sin(yaw) * Math.cos(slope), Math.sin(slope), Math.cos(yaw) * Math.cos(slope));
      // Gdy za plecami jest skała, kamera podjeżdża bliżej, a potem powoli wraca.
      // We wnętrzu może wjechać w ścianę, bo ściany z tyłu są przezroczyste. Bez tego postać zasłaniałaby cały ekran.
      const blocked = (d: number) => (under ? under.solid(look.x + eye.x * d, look.y + eye.y * d, look.z + eye.z * d) : walker.insideRock(look.x + eye.x * d, look.y + eye.y * d, look.z + eye.z * d, cabin ?? (hold && !player.level && y > hold.y + 0.3 ? hold : null))) || houses.some(({ home }) => home.cellAt(player) < 0 && home.solid(look.x + eye.x * d, look.y + eye.y * d, look.z + eye.z * d)), inside = field.place === "site";
      const farthest = ship && !aboard && !aiming ? SEA_DISTANCE + ship.size * 0.7 : aiming ? AIM.distance : DISTANCE;
      // Szałas liczy się jak skała, więc kamera zaczyna dopiero przed jego wylotem.
      let free = inside || under ? 0.6 : asleep && berth?.along ? BEFORE_SHELTER : 1.6;
      // Pień tuż przed kamerą zasłoniłby cały ekran, więc kamera staje przed nim. Pień przy samej postaci nie przeszkadza.
      const behindTrunk = (d: number) => !cave && d > farthest * 0.4 && walker.insideTrunk(look.x + eye.x * d, look.z + eye.z * d);
      while (free < farthest && !blocked(free + 0.3) && !behindTrunk(free + 0.3)) free += 0.3;
      // Za murem może być następny korytarz, a jego ściany już zasłaniają, więc nie wychodzimy na drugą stronę.
      const nearest = free;
      if (inside) while (free < WALL_VIEW && blocked(free + 0.6)) free += 0.3;
      reach = Math.min(free, farthest, Math.max(free > nearest ? free : under ? 0.6 : 1.6, reach + dt * 5));
      // Kto mierzy w górę, ma kamerę bliżej, bo inaczej weszłaby w ziemię i nie dało się wyżej podnieść celownika.
      if (aiming && pitch < 0 && !under) reach = Math.max(1, Math.min(reach, (EYE - 0.45) / Math.sin(-pitch)));
      if (first) {
        // Oczy są tuż przed środkiem głowy, a po przebudzeniu najpierw nisko nad piaskiem.
        const up = rising === null ? 1 : rising * rising * (3 - 2 * rising), ahead = yaw + Math.PI;
        const tall = under ? (dry ? 0.67 : 0.15) : floating ? 0.32 : (load ? 1.45 : crouched ? 1.2 : 1.62) * up + 0.3 * (1 - up);
        const bob = moved > 0.001 && !floating && !under && !reducedMotion() ? Math.abs(Math.cos(stride)) * 0.05 : 0;
        eyeLine += (tall - eyeLine) * (rising === null ? Math.min(1, dt * 9) : 1);
        eye.set(center.x + Math.sin(ahead) * 0.1, Math.min(roof - 0.2, y + eyeLine + bob), center.z + Math.cos(ahead) * 0.1);
        castaway.group.visible = rising === null;
        castaway.group.rotation.set(0, ahead, 0);
        castaway.group.position.set(eye.x - Math.sin(ahead) * 0.1, eye.y - 1.62, eye.z - Math.cos(ahead) * 0.1);
        const rest = !aiming && !work && blow >= BLOW_SECONDS && !load && !floating && !under;
        castaway.ownEyes({ spread: Math.min(0.36, 0.06 + 0.25 * camera.aspect), pitch, rest });
      } else eye.multiplyScalar(reach).add(look);
      // Przy ścianach sklepienie jaskini jest niżej, więc kamera schodzi razem z nim.
      if (cave && !first && cave.fromDoor(player) === Infinity) eye.y = Math.min(eye.y, roof - 0.45 - vaultDrop(cave, eye.x, eye.z, roof - cave.heightAt(player.x, player.z)));
      meshes.uncover(cave && !first ? reach : 0);
      const near = cave && Math.abs(cave.heightAt(eye.x, eye.z) - cave.heightAt(player.x, player.z)) > 5 ? player : eye;
      if (first) { /* Oczy są już tam, gdzie głowa. */ }
      else if (dip > 0) {
        // Kamera schodzi pod powierzchnię i wraca nad nią jednym ruchem, więc widać, że to wciąż to samo miejsce.
        const high = Math.max(eye.y, Math.max(0, field.heightAt(eye.x, eye.z)) + 0.7), deep = Math.min(-0.45, Math.max(eye.y, seabed.heightAt(eye.x, eye.z) + 0.6)), ease = dip * dip * (3 - 2 * dip);
        eye.y = under && y < -3 ? deep : high + (deep - high) * ease;
      }
      else if (cave && player.y !== undefined) eye.y = Math.max(eye.y, cave.heightAt(player.x, player.z) + 0.7);
      // Kamera w ścianie między poziomami bunkra trzyma się poziomu, na którym jest gracz.
      else if (cave) eye.y = Math.min(cave.ceilingAt(near.x, near.z) - 0.35, Math.max(eye.y, cave.heightAt(near.x, near.z) + 0.7, sunken || !floating ? -Infinity : water + 0.25));
      else eye.y = Math.max(eye.y, Math.max(0, field.heightAt(eye.x, eye.z)) + 0.7);
      camera.position.copy(eye);
      shaking = Math.max(0, shaking - dt * 0.55);
      if (shaking > 0 && !reducedMotion()) {
        const by = shaking ** 2 * 0.16;
        camera.position.x += Math.sin(now * 47) * by;
        camera.position.y += Math.sin(now * 61 + 1) * by * 0.7;
        camera.position.z += Math.sin(now * 53 + 2) * by;
      }
      look.y = Math.min(roof - 0.4, look.y + (dip > 0.5 ? 0.3 : aiming ? 0.2 : 0.75));
      if (first) {
        look.set(camera.position.x - Math.sin(yaw) * Math.cos(pitch), camera.position.y - Math.sin(pitch), camera.position.z - Math.cos(yaw) * Math.cos(pitch));
        camera.lookAt(look);
        if (rising !== null) {
          // Leży z policzkiem na piasku, więc najpierw widzi świat bokiem.
          if (!reducedMotion()) camera.rotateZ(1.1 * (1 - rising * rising * (3 - 2 * rising)));
          if (!low) rising += dt / (reducedMotion() ? 0.01 : 2.4);
          if (rising >= 1) rising = null;
        }
      } else {
        camera.lookAt(look);
        if (lifted) camera.rotateX(lifted * 1.4);
      }
      if (filming) {
        const { eye: at, to, fov = 50 } = filming;
        camera.position.set(at.x, at.y, at.z);
        eye.copy(camera.position);
        camera.fov = fov;
        camera.updateProjectionMatrix();
        camera.lookAt(to.x, to.y, to.z);
        castaway.group.visible = filming.cast === true;
        marker.visible = false;
        if (halo) halo.visible = false;
        drawn.x = Infinity;
      }
      if (above) {
        // Bliska płaszczyzna kamery odcina korony drzew i dachy, więc widać ziemię pod nimi.
        const ground = Math.max(0, field.heightAt(above.x, above.z));
        camera.position.set(above.x + Math.sin(yaw) * 3, ground + ABOVE, above.z + Math.cos(yaw) * 3);
        camera.lookAt(above.x, ground, above.z);
      }
      sky.object.position.set(eye.x, 0, eye.z);
      if (sky.object.visible) {
        camera.getWorldDirection(sight);
        const starry = !filming && !asleep && light.dark * (1 - veil) > 0.4 && sight.y > 0.05;
        gazing = starry ? gazeAt(sight, light.turn) : null;
        sky.setGaze(starry ? sight : null, reducedMotion() ? 1 : dt);
      } else gazing = null;
      loose.object.visible = crates.object.visible = wreckage.object.visible = field.place === "land";
      // W kabinie i ładowni nie widać skrzyń z pokładu ani blach wiszących na burtach.
      archipelago.veil(cabin && ((item) => cabin.within(item, 0.8) && (isAttached(item.kind) || (!player.level && item.y > cabin.y + 3.2))));
      if (wreckage.object.visible) wreckage.update(walker.wrecks(), player, camera.position);
      if (crates.object.visible) crates.update(player, camera.position);
      if (halo?.material === foldMaterial) foldMaterial.opacity = reducedMotion() ? 0.6 : 0.55 + Math.sin(now * 0.005) * 0.2;
      if (halo?.material === glowMaterial) glowMaterial.opacity = reducedMotion() ? 0.35 : 0.32 + Math.sin(now * 0.005) * 0.16;
      rain.update(field.place !== "land" || below || roofed || reducedMotion() ? 0 : air.rain, air.wind, breeze.way, camera.position, now, dt);
      fire.object.visible = open;
      if (open) fire.update(now, dt, volcano.phase, volcano.rocks, eye, height, reducedMotion(), fog);

      if (field.place === "land" && archipelago.stream(player, false)) drawn.x = Infinity;
      if (Math.hypot(player.x - drawn.x, player.z - drawn.z) > 1.5 || Math.abs(yaw - drawn.yaw) > 0.05) {
        Object.assign(drawn, { x: player.x, z: player.z, yaw });
        const halfWidth = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
        if (field.place === "land") loose.update(player);
        meshes.update(player, camera.position, camera.getWorldDirection(forward), halfWidth + 0.2);
        if (cave && open) archipelago.update(player, camera.position, forward, halfWidth + 0.2);
      }
      // Cienie obejmują tylko okolicę gracza i odświeżają się co kilka kroków.
      if (Math.hypot(player.x - shaded.x, player.z - shaded.z) > 4 || Math.abs(shown - shaded.minute) > 10) {
        Object.assign(shaded, { x: player.x, z: player.z, minute: shown });
        sun.target.position.set(player.x, y, player.z);
        sun.position.set(player.x + light.direction.x * 110, y + light.direction.y * 110, player.z + light.direction.z * 110);
        renderer.shadowMap.needsUpdate = true;
      }
      const benches: Bench[] = beasts.benches();
      if (work && (work.job === "saw" || work.job === "split") && !ship && !under) {
        const turn = facing ?? castaway.group.rotation.y;
        benches.push({ x: player.x, y, z: player.z, turn, job: work.job, phase: (work.time / jobTime(work.job)) % 1 });
      }
      bench.update(benches);
      markerMaterial.opacity = reducedMotion() ? 0.85 : 0.65 + Math.sin(now * 4) * 0.25;
      castaway.settle(dt, reducedMotion());
      for (const { key, voyage: { x, z, heading, speed } } of crewed) {
        const mesh = hulls.get(key)?.mesh, still = reducedMotion();
        if (!mesh) continue;
        mesh.visible = Math.hypot(x - camera.position.x, z - camera.position.z) < 480;
        mesh.position.set(x, Math.max(swellAt(x, z) + 0.06, field.heightAt(x, z) + 0.05), z);
        mesh.rotation.set(still ? 0 : Math.sin(now * 1.2 + key) * 0.025 - speed * 0.004, heading, still ? 0 : Math.sin(now * 0.9 + key) * 0.03, "YXZ");
      }
      if (mates.object.children.length) mates.step(now, dt, height, reducedMotion(), swellAt, onDeckOf);
      drawLines();
      renderer.render(scene, camera);
    },
    attack(id, from, player, onHit) {
      const { body, eyes } = createAnimal(id), fur = new MeshLambertMaterial({ vertexColors: true, flatShading: true }), glow = new MeshBasicMaterial({ vertexColors: true, fog: false });
      const beast = new Group().add(new Mesh(body, fur), new Mesh(eyes, glow));
      beast.scale.setScalar(1.15);
      beast.rotation.y = Math.atan2(player.x - from.x, player.z - from.z);
      castaway.group.rotation.y = beast.rotation.y + Math.PI;
      scene.add(beast);
      return new Promise((done) => {
        beastAttack = { beast, from, player, time: 0, hit: false, onHit, done: () => {
          scene.remove(beast);
          for (const thing of [body, eyes, fur, glow]) thing.dispose();
          done();
        } };
      });
    },
    setTime(next, day) {
      minute = next;
      today = day;
    },
    shownMinute: () => shown,
    resize(width, heightPx) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, heightPx, false);
      camera.aspect = width / heightPx;
      camera.fov = width < heightPx ? 66 : 54;
      camera.updateProjectionMatrix();
      drawn.x = Infinity;
    },
    look(dYaw, dPitch) {
      yaw += dYaw;
      if (rising !== null) return;
      if (first) pitch = Math.min(1.3, Math.max(-1.3, pitch + dPitch));
      else pitch = Math.min(1.1, Math.max(submerged ? -1.1 : aiming ? -0.8 : field.place === "land" ? -0.95 : GROUND, pitch + dPitch));
    },
    setOwnEyes(on) { ownEyes = on; },
    setLook,
    setWaking(on) {
      low = on;
      if (on) { rising = 0; pitch = LEVEL + 0.02; }
    },
    // Widok zza pleców patrzy w poziomie, gdy kamera jest trochę wyżej, a z oczu, gdy patrzy na wprost.
    yaw: () => yaw,
    gazing: () => gazing,
    pitch: () => (first ? pitch + LEVEL : pitch),
    level() { pitch = first ? 0 : 0.24; },
    toWorld: (x, y) => ({ x: x * Math.cos(yaw) + y * Math.sin(yaw), z: -x * Math.sin(yaw) + y * Math.cos(yaw) }),
    setFocus(box) {
      const next = box ? `${box.kind}|${box.open}|${box.x}|${box.y}|${box.z}|${box.turn}` : "";
      if (next === focused || (!box && /^(glow|fold)/.test(focused))) return;
      focused = next;
      if (halo) { scene.remove(halo); halo.geometry.dispose(); halo = null; }
      if (!box) return;
      // Obrys to ten sam kształt odrobinę napęczniały i odwrócony na lewą stronę.
      const shape = ((box.open && openModels[box.kind]) || storeModels[box.kind])(), points = shape.getAttribute("position"), { size } = stores[box.kind], swell = 0.05;
      for (let i = 0; i < points.count; i++) {
        const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)];
        points.setXYZ(i, x * (1 + swell / size), y * 1.05 - 0.01, z * (1 + (swell * 1.5) / size));
      }
      halo = new Mesh(shape, haloMaterial);
      halo.position.set(box.x, box.y, box.z);
      halo.rotation.y = box.turn;
      scene.add(halo);
    },
    setGlow(item) {
      const next = item ? `glow${item.id}` : "";
      if (next === focused || (!item && !focused.startsWith("glow"))) return;
      focused = next;
      if (halo) { scene.remove(halo); halo.geometry.dispose(); halo = null; }
      if (!item) return;
      halo = new Mesh(itemModels[item.kind]()[0]!.near, glowMaterial);
      halo.position.set(item.x, item.y - (ofCrate.has(item.kind) ? 0 : 0.05), item.z);
      halo.rotation.y = item.turn;
      scene.add(halo);
    },
    setFolding(building) {
      const next = building ? `fold${building.id}|${building.x}|${building.z}` : "";
      if (next === focused || (!building && !focused.startsWith("fold"))) return;
      focused = next;
      if (halo) { scene.remove(halo); halo.geometry.dispose(); halo = null; }
      if (!building) return;
      halo = new Mesh(buildingModels[building.id](), foldMaterial);
      halo.position.set(building.x, building.id === "pier" ? PIER.deck : building.id === "cage" ? -SUNK : Math.max(0, field.heightAt(building.x, building.z)), building.z);
      halo.rotation.y = building.turn;
      scene.add(halo);
    },
    setTarget(item) {
      marker.visible = item !== null;
      if (!item) return;
      marker.position.set(item.x, item.y + 0.12, item.z);
      marker.scale.setScalar(item.radius > 0 ? item.radius + 0.45 : 0.6);
    },
    setWork(next, player) {
      if (work) castaway.relax();
      work = next && { job: next.job, time: 0 };
      if (hoist) { scene.remove(hoist.mesh); hoist.mesh.geometry.dispose(); hoist = null; }
      if (next?.cage) {
        hoist = { mesh: new Mesh(createTrap("cage", next.cage.look), hullMaterial), at: next.at, seconds: next.cage.seconds };
        hoist.mesh.rotation.y = next.cage.turn;
        hoist.mesh.position.set(next.at.x, -SUNK, next.at.z);
        scene.add(hoist.mesh);
      }
      // W wodzie i na tratwie postać ma już swój kierunek.
      if (next && player && !ship && !submerged && Math.hypot(next.at.x - player.x, next.at.z - player.z) > 0.1) castaway.group.rotation.y = Math.atan2(next.at.x - player.x, next.at.z - player.z);
      facing = next && player && Math.hypot(next.at.x - player.x, next.at.z - player.z) > 0.1 ? Math.atan2(next.at.x - player.x, next.at.z - player.z) : null;
    },
    setRoast(next) {
      if (!next && roast) castaway.relax();
      if (next && !roast) {
        const from = castaway.group.position, way = Math.atan2(next.at.x - from.x, next.at.z - from.z);
        castaway.group.rotation.y = way;
        roasted = 0;
        // Z boku widać i ogień, i postać. Za plecami zasłaniałaby jedzenie.
        yaw = way + Math.PI + (first ? 0 : 0.75);
      }
      roast = next;
    },
    setFishing(next) {
      if (!next && angler) castaway.relax();
      angler = next;
      if (!next) { angled = ""; return; }
      const from = castaway.group.position, way = Math.atan2(next.at.x - from.x, next.at.z - from.z);
      castaway.group.rotation.y = way;
      if (first) yaw = way + Math.PI;
    },
    setAiming(next) {
      // Przy celowaniu kamera patrzy prawie poziomo, a potem wraca trochę wyżej.
      if (next && !aiming && !first) pitch = 0.1;
      if (next && next.item !== aiming?.item) nocking = BOW.cycle * BOW.reach;
      if (!next && aiming) { if (!first) pitch = Math.max(pitch, 0.24); castaway.pose(null); }
      aiming = next;
    },
    sight() {
      camera.getWorldDirection(forward);
      return { eye: { ...camera.position }, way: { x: forward.x, y: forward.y, z: forward.z }, reach: first ? 0 : reach };
    },
    muzzle() {
      const from = castaway.group.position, ahead = yaw + Math.PI;
      // Pływak wystawia nad wodę tylko głowę, a w wodzie środek postaci jest wyżej niż jej stopy.
      return { x: from.x + Math.sin(ahead) * 0.5 - Math.cos(yaw) * 0.25, y: from.y + 1.5, z: from.z + Math.cos(ahead) * 0.5 + Math.sin(yaw) * 0.25 };
    },
    setBlood(blood, sore) { bloodied.set(blood); castaway.bleed(sore); },
    setLugging(load, box = null) { castaway.lug(load, box); },
    setNuts(nuts) { loose.setNuts(nuts); },
    setArc(points, landed = false) {
      arc.visible = points !== null && points.length > 1;
      landing.visible = arc.visible && landed;
      if (landing.visible) {
        const end = points!.at(-1)!;
        landing.position.set(end.x, end.y, end.z);
        landing.scale.setScalar(0.12 + landing.position.distanceTo(camera.position) * 0.017);
        landing.quaternion.copy(camera.quaternion);
      }
      if (!points || !arc.visible) return;
      const spots = arc.geometry.getAttribute("position") as BufferAttribute, count = Math.min(points.length, ARC_DOTS);
      for (let i = 0; i < count; i++) spots.setXYZ(i, points[i]!.x, points[i]!.y, points[i]!.z);
      spots.needsUpdate = true;
      arc.geometry.setDrawRange(0, count);
    },
    setShots(flights, dropped, site, rolling, moving) {
      const { x, y, z } = castaway.group.position;
      shots.setFlying(flights, { x, y: y + 1.2, z }, rolling);
      shots.setLying(dropped, site, moving);
      blaze = dropped.find((one) => one.burns && one.site === site && Math.hypot(one.x - x, one.z - z) < 40) ?? null;
    },
    strike(from, at) {
      // Strzał to nie cios: łuk sam pokazuje, jak dłoń puszcza cięciwę, a kusza zostaje przy ramieniu.
      if (aiming && !thrown.has(aiming.item)) { nocking = 0; return; }
      blow = 0;
      castaway.group.rotation.y = facing = Math.atan2(at.x - from.x, at.z - from.z);
    },
    setLeap(next) { leaping = next; blob.position.y = 0.07 - (next?.lift ?? 0) / 0.92; },
    setSneaking(on) { crouched = on; castaway.crouch(on); },
    setCreatures: (next, fighting) => { animals = next; shoulder = fighting ? (field.place === "site" ? 0.75 : SHOULDER) : 0; },
    setAsleep(on, next = null) {
      if (asleep === on) return;
      asleep = on;
      berth = on ? next : null;
      castaway.group.rotation.x = castaway.group.rotation.z = tilt = 0;
      // Kładzie się przodem do kamery, żeby było ją widać w całości.
      if (berth) {
        // Głową na poduszce. Na łóżko patrzy się z boku, a do schronienia przez otwarty wylot.
        castaway.group.rotation.y = berth.along ? berth.turn - Math.PI / 2 : berth.turn;
        const { x, z, turn, along } = berth, angle = pitch = along ? 0.24 : 0.5, low = (berth.level ? stood : walker.footing({ x, z })) + 0.5;
        // Kamera staje po tej stronie, po której nie zasłoni jej drzewo ani skała.
        const clear = (way: number) => { for (let d = along ? BEFORE_SHELTER : 1.2; d < DISTANCE + 0.4; d += 0.3) { const px = x + Math.sin(way) * d * Math.cos(angle), pz = z + Math.cos(way) * d * Math.cos(angle); if (walker.insideTrunk(px, pz) || walker.insideRock(px, low + Math.sin(angle) * d, pz)) return false; } return true; };
        const ways = (along ? [0.35, -0.35, Math.PI + 0.35, Math.PI - 0.35] : [-0.35, 0.35, 0.8, -0.8, Math.PI]).map((off) => turn + off);
        yaw = ways.find(clear) ?? ways[0]!;
      } else if (on && !ship) castaway.group.rotation.y = yaw + 0.35;
      blob.visible = !on;
      if (!on) { castaway.dryOff(); castaway.pose(null); }
    },
    fell(item, player) {
      // Drzewo upada od gracza: oś obrotu jest prostopadła do kierunku uderzenia.
      const axis = new Vector3(item.z - player.z, 0, -(item.x - player.x)).normalize();
      const tree = meshes.single(item);
      meshes.remove(item.id);
      scene.add(tree);
      drawn.x = shaded.x = Infinity;
      return new Promise((done) => { falling = { item, time: 0, tree, axis, done }; });
    },
    remove(id) {
      meshes.remove(id);
      loose.remove(id);
      seaFloor.remove(id);
      drawn.x = shaded.x = Infinity;
    },
    stats: () => ({ triangles: renderer.info.render.triangles, drawCalls: renderer.info.render.calls }),
  };
}
