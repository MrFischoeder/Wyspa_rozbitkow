import "./ui/style.css";
import { consume, craft, drink, drop, enterSite, gather, isRaftReady, launchRaft, leaveSite, move, packFood, raftFoodNeeded, rest, stepOn, supplyRaft, walk } from "./game/actions";
import { CLOCK, MINUTES, RAFT, raftMaterials, REST, type RaftMaterial } from "./game/data/balance";
import { gatherNodes, type NodeKind } from "./game/data/nodes";
import { siteAt, sites } from "./game/data/sites";
import { neighborOf, sides, zoneAt, zones } from "./game/data/zones";
import { endDay, nightRisk } from "./game/night";
import { items, type ItemId } from "./game/data/items";
import { recipes, type BuildingId, type RecipeId } from "./game/data/recipes";
import { loadGame, saveGame, startNewGame, type SaveStore } from "./game/save";
import { newGame, placeKey, type Place } from "./game/state";
import { countItem, hasLight, hasNearby, isNight, type Rejection, type TurnResult } from "./game/turn";
import { createControls } from "./ui/controls";
import { causes, createHud, describe, describeRisk, duration } from "./ui/hud";
import { createPanel } from "./ui/panel";
import { createField, fieldOptions } from "./world/field";
import { scatterField } from "./world/fieldItems";
import { createFieldView, type World } from "./world/fieldView";
import { APOTHEM, nearestSide, normals, type Point } from "./world/hex";
import { createInterior, furnish } from "./world/interior";
import { createWalker, doorstep, isEntrance, WALK_SPEED, type Block, type Target } from "./world/walker";

const directions = ["wschodzie", "południowym wschodzie", "południu", "południowym zachodzie", "zachodzie", "północnym zachodzie", "północy", "północnym wschodzie"] as const;
const DEFAULT_SEED = 7;
/** Tak blisko krawędzi pojawia się przycisk przejścia. */
const EDGE = 7;
/** Od tylu minut czynność pokazuje pasek postępu. */
const LONG_WORK = 15;

/** Z tylu metrów duży przycisk proponuje pracę przy ognisku i tratwie. */
const AT_HAND = 4.5;
/** Tak blisko morza można zacząć tratwę. */
const BY_THE_SEA = 16;
/** Ile miejsca zajmują budowle, w metrach od środka. */
const SIZE: Record<BuildingId | "raft", number> = { shelter: 1.8, campfire: 0.75, raft: 2.1 };
/** Z tylu metrów gracz zauważa wejście do jaskini albo ruin. */
const SPOTTED = 75;
/** Tak daleko od drzwi staje gracz po wyjściu, żeby kamera zmieściła się za plecami. */
const OUTSIDE = 4.8;
const SAIL_SECONDS = 6;
/** Godzina ostrzeżenia przed nocą. */
const EVENING = CLOCK.dusk - 60;

/** Sama próba sięgnięcia do localStorage może się nie udać, więc robimy to dopiero w środku funkcji. */
const browserStore: SaveStore = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
};
const noStore: SaveStore = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Brak elementu #${id}`);
  return found as T;
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

element("version").textContent = __APP_VERSION__;

// Budowanie mapy zajmuje chwilę, więc najpierw pozwalamy narysować napis „Wczytuję wyspę…”.
requestAnimationFrame(() => setTimeout(() => {
  try {
    start();
  } catch (error) {
    console.error(error);
    element("fade-text").textContent = "Nie udało się wyświetlić wyspy. Ta przeglądarka nie potrafi pokazać grafiki 3D. Spróbuj w aktualnym Chrome.";
  }
}));

function start(): void {
  const params = new URLSearchParams(location.search);
  const number = (name: string, fallback: number) => { const n = Number(params.get(name) ?? NaN); return Number.isFinite(n) ? n : fallback; };
  // Adres testowy nie czyta ani nie psuje prawdziwego zapisu.
  const testing = ["seed", "heks", "miejsce", "x", "z", "kat", "godzina"].some((name) => params.has(name));
  const store = testing ? noStore : browserStore;
  const saved = loadGame(store);
  let state = saved ?? newGame(Math.trunc(number("seed", DEFAULT_SEED)));
  // ?heks=..&x=..&z=..&kat=..&godzina=.. ustawia postać w dowolnym miejscu i czasie, do testów i zrzutów ekranu.
  if (testing) state = { ...state, minute: Math.min(CLOCK.dusk, Math.max(CLOCK.dawn, number("godzina", CLOCK.dawn / 60) * 60)) };
  const startZone = number("heks", state.zone);
  // ?miejsce=.. zaczyna od razu we wnętrzu, z kilkoma pochodniami.
  const startSite = sites[number("miejsce", -1)];
  if (zones[startZone]) state = { ...state, zone: startZone, discovered: state.discovered.map((known, id) => known || id === startZone) };
  if (startSite) state = { ...state, zone: startSite.zone, site: sites.indexOf(startSite), light: params.has("ciemno") ? 0 : 60, inventory: [...state.inventory, { id: "torch", quantity: params.has("ciemno") ? 0 : 3 }].filter(({ quantity }) => quantity > 0) as typeof state.inventory };

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = element<HTMLCanvasElement>("scene");
  const view = createFieldView(canvas, () => motion.matches);
  const controls = createControls(canvas, element("stick"), element("knob"));
  const action = element<HTMLButtonElement>("action"), fade = element("fade");

  const maps = new Map<number, Pick<World, "field" | "items">>();
  /** Buduje heks albo wnętrze, w którym jest teraz gracz. Odwiedzone zostają w pamięci, więc powrót jest szybszy. */
  const load = (): World => {
    const key = placeKey(state);
    let map = maps.get(key);
    if (!map) {
      if (state.site === null) {
        const field = createField(fieldOptions(state.seed, state.zone));
        map = { field, items: scatterField(field) };
      } else {
        const field = createInterior(state.seed, state.site);
        map = { field, items: furnish(field) };
      }
      maps.set(key, map);
    }
    const walker = createWalker(map.field, map.items);
    for (const id of state.gathered[key] ?? []) walker.remove(id);
    return { ...map, walker };
  };
  /** Budowle z bieżącego heksu razem z tratwą. */
  const structures = (): (Place & Block & { id: BuildingId | "raft" })[] =>
    state.site !== null ? [] : [...state.buildings, ...(state.raft.place ? [{ ...state.raft.place, id: "raft" as const }] : [])]
      .filter((o) => o.zone === state.zone).map((o) => ({ ...o, radius: SIZE[o.id] }));
  const showCamp = () => {
    const blocks = structures();
    world.walker.setBlocks(blocks);
    view.setCamp(state, blocks);
  };
  const show = (yaw: number) => {
    view.enter(world, new Set(state.gathered[placeKey(state)] ?? []), player, yaw);
    showCamp();
  };

  let world = load();
  let player: Point = testing ? { x: number("x", world.field.start.x), z: number("z", world.field.start.z) } : world.field.start;
  if (saved?.position) {
    world.walker.setBlocks(structures());
    player = world.walker.arrival(saved.position);
  }
  state = { ...state, position: player };
  show(number("kat", state.site === null ? 200 : 0) * (Math.PI / 180));
  let target: Target | null = null;
  /** Heks, na który można stąd przejść. */
  let exit: number | null = null;
  /** Wejścia, o których gracz już wie. */
  const spotted = new Set<number>();
  /** Praca przy ognisku lub tratwie, którą proponuje duży przycisk. */
  let errand: (() => void) | null = null;
  let busy = false, saveWarned = false;
  let sailing: { from: Point; to: Point; turn: number; time: number } | null = null;

  const apply = (result: TurnResult): boolean => {
    if (state.minute < EVENING && result.state.minute >= EVENING && !isNight(result.state)) hud.say("Robi się późno. O 20:00 zapadnie noc, wracaj do obozu.");
    state = result.state;
    for (const event of result.events) {
      const text = describe(event);
      if (text) hud.say(text);
      if (event.type === "damaged") hud.flash();
    }
    hud.update(state);
    panel.update(state);
    if (!saveGame(store, state) && !saveWarned) {
      saveWarned = true;
      hud.say("Nie udało się zapisać gry. Po zamknięciu strony zacznie się od nowa.");
    }
    view.setTime(state.minute);
    view.setLight(state.site === null || !hasLight(state) ? null : countItem(state, "flashlight") > 0 ? "flashlight" : "torch");
    const night = isNight(state) && state.status === "playing";
    element("night").hidden = !night;
    element("sleep").hidden = night;
    element("craft-open").hidden = night;
    element("stick").hidden = night;
    if (night) {
      panel.close();
      element("night-text").textContent = `${describeRisk(nightRisk(state))} ${state.inventory.some(({ id }) => items[id].spoils) ? "Świeże ryby i jagody zepsują się do rana, zjedz je teraz." : "Możesz jeszcze coś zjeść."}`;
    }
    if (state.status !== "playing") {
      panel.close();
      const loss = result.events.find((e) => e.type === "gameLost");
      const won = state.status === "won", { itemsCrafted, distanceTraveled } = state.stats;
      element("end-title").textContent = won ? "Udało się! Wracasz do domu" : "Nie udało się przetrwać";
      element("end-text").textContent = won
        ? `Odpływasz z wyspy w ${state.day}. dniu.\nWykonane rzeczy: ${itemsCrafted}. Przejścia między heksami: ${distanceTraveled}.`
        : `Twoja przygoda skończyła się w ${state.day}. dniu.${loss ? `\nPrzyczyna: ${causes[loss.cause]}.` : ""}`;
      element("end").hidden = false;
      element("again").focus();
    }
    return !result.events.some((e) => e.type === "actionRejected");
  };
  const hud = createHud(element, (id) => { if (!busy) apply(consume(state, id)); });

  const problemOf = (result: TurnResult): Rejection | null => result.events.find((e) => e.type === "actionRejected")?.reason ?? null;
  const distanceTo = (o: Point) => Math.hypot(o.x - player.x, o.z - player.z);
  const inFront = () => view.toWorld(0, -1);
  /** Kierunek, w którym po kilkudziesięciu metrach jest najdalej w morze. */
  const seaward = (from: Point): Point => {
    let best = { x: 0, z: 1 }, lowest = Infinity;
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2, way = { x: Math.sin(angle), z: Math.cos(angle) };
      let height = 0;
      for (let d = 4; d <= 44; d += 4) height += Math.max(-3, world.field.heightAt(from.x + way.x * d, from.z + way.z * d));
      if (height < lowest) { lowest = height; best = way; }
    }
    return best;
  };

  /** Praca z paskiem postępu. Zegar rusza razem z nią. */
  async function toil(text: string, result: TurnResult): Promise<void> {
    busy = action.disabled = true;
    view.setTime(result.state.minute);
    hud.setWork(text);
    await pause(motion.matches ? 30 : 1300);
    hud.setWork(null);
    busy = action.disabled = false;
    apply(result);
  }

  async function make(id: RecipeId): Promise<void> {
    if (busy) return;
    const { result: made, minutes, category } = recipes[id];
    let spot: Omit<Place, "zone"> | undefined;
    if (made.kind === "building") {
      const way = inFront(), found = world.walker.clearSpot(player, way, SIZE[made.id]);
      panel.close();
      if (!found) return hud.say("Za ciasno na budowę. Znajdź równe, wolne miejsce.");
      // Wejście jest zwrócone do gracza.
      spot = { ...found, turn: Math.atan2(player.x - found.x, player.z - found.z) };
    }
    const result = craft(state, id, spot);
    if (problemOf(result)) return void apply(result);
    await toil(`${category === "building" ? "Budujesz" : category === "food" ? "Gotujesz" : "Pracujesz"}… ${duration(minutes)}`, result);
    if (!spot) return;
    showCamp();
    view.lookAt(player, spot);
  }

  const trySupply = (id: RaftMaterial) => supplyRaft(state, id);
  const supplyProblem = (id: RaftMaterial): Rejection | null =>
    problemOf(trySupply(id)) ?? (state.raft.place === null && world.field.shoreAt(player.x, player.z) > BY_THE_SEA ? "notOnBeach" : null);
  async function supply(id: RaftMaterial): Promise<void> {
    if (busy) return;
    let spot: Omit<Place, "zone"> | undefined;
    if (state.raft.place === null) {
      const way = seaward(player), found = world.walker.clearSpot(player, way, SIZE.raft);
      if (!found) {
        panel.close();
        return hud.say("Za ciasno na tratwę. Przejdź kawałek dalej wzdłuż wody.");
      }
      spot = { ...found, turn: Math.atan2(way.x, way.z) };
    }
    const result = supplyRaft(state, id, spot);
    if (problemOf(result)) return void apply(result);
    await toil(`Budujesz tratwę… ${duration(MINUTES.supplyRaft)}`, result);
    showCamp();
    if (spot) view.lookAt(player, spot);
  }

  function pack(id: ItemId): void {
    if (!busy && apply(packFood(state, id))) showCamp();
  }

  async function sail(): Promise<void> {
    const result = launchRaft(state), place = state.raft.place;
    if (busy || !place || problemOf(result)) return;
    busy = true;
    panel.close();
    element("fade-text").textContent = "Spychasz tratwę na wodę…";
    fade.classList.add("on");
    await pause(motion.matches ? 30 : 700);
    const way = seaward(place);
    world.walker.setBlocks([]);
    sailing = { from: { x: place.x + way.x * 8, z: place.z + way.z * 8 }, to: { x: place.x + way.x * 48, z: place.z + way.z * 48 }, turn: Math.atan2(way.x, way.z), time: 0 };
    view.lookAt(sailing.from, sailing.to);
    document.body.classList.add("cinematic");
    fade.classList.remove("on");
    await pause(motion.matches ? 30 : SAIL_SECONDS * 1000);
    apply(result);
  }

  const restart = () => {
    busy = true;
    // Najpierw podmieniamy stan, żeby zapis przy zamykaniu strony nie przywrócił starej gry.
    state = startNewGame(store, Math.floor(Math.random() * 1_000_000));
    location.reload();
  };

  const panel = createPanel(element, {
    craftProblem: (id) => problemOf(craft(state, id)),
    craft: (id) => void make(id),
    supplyProblem,
    supply: (id) => void supply(id),
    packProblem: (id) => problemOf(packFood(state, id)),
    packFood: pack,
    launchProblem: () => problemOf(launchRaft(state)),
    launch: () => void sail(),
    eat: (id) => { if (!busy) apply(consume(state, id)); },
    drop: (id) => { if (!busy) apply(drop(state, id)); },
    restProblem: () => problemOf(rest(state)),
    rest: () => { if (!busy) void toil(`Odpoczywasz… ${duration(MINUTES.rest)}`, rest(state)); },
    restHeals: () => (hasNearby(state, "shelter") ? REST.healthInShelter : REST.health),
    newGame: restart,
  });
  element("craft-open").addEventListener("click", () => { if (!busy) { explained = true; panel.open(); } });

  async function travel(to: number): Promise<void> {
    const from = state.zone, side = sides.findIndex((_, i) => neighborOf(from, i) === to);
    if (!apply(move(state, to)) || state.status !== "playing") return;
    element("fade-text").textContent = zoneAt(to).name;
    fade.classList.add("on");
    await pause(motion.matches ? 30 : 400);
    world = load();
    // Ten sam punkt widziany z sąsiedniego heksu leży przy jego przeciwnym boku.
    const n = normals[side]!;
    player = world.walker.arrival({ x: player.x - n.x * 2 * APOTHEM, z: player.z - n.z * 2 * APOTHEM });
    state = { ...state, position: player };
    show(Math.atan2(-n.x, -n.z));
    apply({ state, events: [] });
    await pause(motion.matches ? 30 : 250);
    fade.classList.remove("on");
  }

  /** Wejście do jaskini albo ruin i powrót na heks. */
  async function pass(item: Target): Promise<void> {
    const leaving = state.site, result = isEntrance(item) ? enterSite(state, item.site) : leaveSite(state);
    if (!apply(result)) return;
    const site = siteAt(state.site ?? leaving!);
    element("fade-text").textContent = state.site === null ? zoneAt(state.zone).name : site.name;
    fade.classList.add("on");
    await pause(motion.matches ? 30 : 500);
    world = load();
    let yaw = 0;
    if (leaving === null) player = world.field.start;
    else {
      const entrance = world.items.find((o) => o.site === leaving)!;
      player = world.walker.arrival(doorstep(entrance, OUTSIDE));
      spotted.add(leaving);
      yaw = entrance.turn + Math.PI;
    }
    state = { ...state, position: player };
    show(yaw);
    apply({ state, events: [] });
    await pause(motion.matches ? 30 : 250);
    fade.classList.remove("on");
  }

  async function work(item: Target): Promise<void> {
    if (item.kind === "water") return void apply(drink(state));
    if (item.kind === "exit" || isEntrance(item)) return pass(item);
    const { id } = item, kind = item.kind as NodeKind, result = gather(state, { id, kind });
    // Zegar rusza razem z pracą, a nie dopiero po niej.
    if (result.state !== state) view.setTime(result.state.minute);
    const { action: verb, minutes } = gatherNodes[kind];
    if (result.state !== state && minutes >= LONG_WORK && kind !== "palm" && kind !== "tree") {
      hud.setWork(`${verb}… ${duration(minutes)}`);
      await pause(motion.matches ? 30 : 1300);
      hud.setWork(null);
    }
    const taken = result.state.gathered[placeKey(state)]?.includes(item.id) ?? false;
    if (taken) {
      if (item.kind === "palm" || item.kind === "tree") await view.chop(item, player);
      else view.remove(item.id);
      world.walker.remove(item.id);
    }
    apply(result);
  }

  async function act(): Promise<void> {
    if (busy || panel.isOpen() || state.status !== "playing") return;
    if (!target && errand) return errand();
    if (!target && exit === null) return;
    busy = action.disabled = true;
    try {
      if (target) await work(target);
      else await travel(exit!);
    } finally {
      busy = action.disabled = false;
    }
  }
  action.addEventListener("click", () => void act());
  window.addEventListener("keydown", (e) => { if ((e.code === "KeyE" || e.code === "Space") && !e.repeat && !(e.target instanceof HTMLButtonElement)) void act(); });
  /** Skąd wybiega zwierzę: z przodu, trochę z boku, żeby gracz go nie zasłaniał. */
  function ambush(): Point {
    if (state.site !== null) {
      // W labiryncie zwierzę nadbiega korytarzem, więc najpierw patrzymy w jego stronę.
      const ways = [9, 6, 3.5].flatMap((away) => Array.from({ length: 24 }, (_, i) => ({ x: player.x + Math.sin((i * Math.PI) / 12) * away, z: player.z + Math.cos((i * Math.PI) / 12) * away })));
      const from = ways.find((spot) => world.walker.clearLine(player, spot)) ?? ways.at(-1)!;
      // Trochę z ukosa, żeby postać nie zasłaniała zwierzęcia.
      const angle = Math.atan2(from.x - player.x, from.z - player.z) + 0.4;
      view.lookAt(player, { x: player.x + Math.sin(angle), z: player.z + Math.cos(angle) });
      return from;
    }
    const way = inFront(), facing = Math.atan2(way.x, way.z);
    const spots = [11, 8, 5.5].flatMap((away) => [0.42, -0.42, 0.6, -0.6, 0.25, -0.25].map((side) => ({ x: player.x + Math.sin(facing + side) * away, z: player.z + Math.cos(facing + side) * away })));
    return spots.find((spot) => world.walker.clearLine(player, spot)) ?? spots.at(-6)!;
  }

  async function sleep(): Promise<void> {
    if (busy || state.status !== "playing") return;
    busy = true;
    element("fade-text").textContent = state.site !== null ? "Śpisz na zimnej podłodze…" : hasNearby(state, "shelter") ? "Śpisz w schronieniu…" : "Noc pod gołym niebem…";
    fade.classList.add("on");
    element("night").hidden = true;
    await pause(motion.matches ? 30 : 1500);
    const result = endDay(state), attack = result.events.find((e) => e.type === "attacked");
    if (attack) {
      view.setTime(CLOCK.dusk, true);
      document.body.classList.add("cinematic");
      fade.classList.remove("on");
      await view.attack(attack.animal, ambush(), player, () => {
        hud.flash();
        hud.say(describe(attack)!);
      });
      fade.classList.add("on");
      await pause(motion.matches ? 30 : 500);
      document.body.classList.remove("cinematic");
    }
    apply(result);
    // Jedzenie odrosło na tym heksie, więc ustawiamy je na nowo, póki trwa zaciemnienie.
    if (state.status === "playing" && result.events.some((e) => e.type === "foodRegrown" && e.zones.includes(placeKey(state)))) {
      const way = inFront();
      world = load();
      show(Math.atan2(-way.x, -way.z));
    }
    fade.classList.remove("on");
    busy = false;
  }
  // W dzień sen zabiera resztę dnia, więc prosimy o drugie dotknięcie.
  let sleepAsked = -Infinity;
  element("sleep").addEventListener("click", () => {
    if (performance.now() - sleepAsked < 4000) return void sleep();
    sleepAsked = performance.now();
    hud.say(`Prześpisz resztę dnia. ${describeRisk(nightRisk(state))} Dotknij jeszcze raz, żeby potwierdzić.`);
  });
  element("night-sleep").addEventListener("click", () => void sleep());
  element("again").addEventListener("click", restart);
  // Pozycja zmienia się co krok, więc ostatni zapis robimy przy wychodzeniu ze strony.
  window.addEventListener("pagehide", () => { saveGame(store, state); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) saveGame(store, state); });

  const resize = () => view.resize(window.innerWidth, window.innerHeight);
  resize();
  window.addEventListener("resize", resize);
  apply({ state, events: [] });
  if (saved) hud.say(`Wracasz do gry. Dzień ${state.day}.`);
  const touch = window.matchMedia("(pointer: coarse)").matches;
  let hint = touch ? "Lewy kciuk: chodzenie. Przeciągnij po prawej stronie, żeby się rozejrzeć." : "WASD: chodzenie. Mysz: rozglądanie. E: akcja.";

  const goal = "Zbieraj drewno i kamienie. Pod „Twórz” zrobisz z nich narzędzia, obóz i tratwę.";
  let explained = state.stats.itemsCrafted > 0;

  /** Praca przy budowli, obok której stoi gracz. */
  const findErrand = (): { verb: string; detail: string; run: () => void } | null => {
    for (const o of structures()) {
      if (distanceTo(o) > o.radius + AT_HAND) continue;
      if (o.id === "campfire" && countItem(state, "fish") > 0) return { verb: "Ugotuj", detail: `Ryba · ${duration(recipes.cookedFish.minutes)}`, run: () => void make("cookedFish") };
      if (o.id !== "raft") continue;
      if (isRaftReady(state)) return { verb: "Odpłyń", detail: "Tratwa gotowa", run: () => void sail() };
      const id = raftMaterials.find((id) => state.raft[id] < RAFT.materials[id] && countItem(state, id) > 0);
      if (id) return { verb: "Dołóż", detail: `${items[id].name} · ${duration(MINUTES.supplyRaft)}`, run: () => void supply(id) };
      // Jedzenie proponujemy na końcu, bo wcześniej może się bardziej przydać graczowi.
      const food = (["cookedFish", "cannedFood", "coconut"] as const).find((id) => countItem(state, id) > 0);
      if (food && state.raft.food < raftFoodNeeded(state) && raftMaterials.every((id) => state.raft[id] >= RAFT.materials[id])) return { verb: "Zapakuj", detail: `${items[food].name} · zapas ${state.raft.food}/${raftFoodNeeded(state)}`, run: () => pack(food) };
    }
    return null;
  };

  /** Sprawdza, co jest w zasięgu, i ustawia przycisk oraz podpowiedź. */
  const lookAround = () => {
    const { side, distance } = nearestSide(player);
    const beyond = state.site === null && distance < EDGE ? neighborOf(state.zone, side) : null;
    target = world.walker.nearest(player);
    exit = beyond;
    view.setTarget(target);
    const job = target ? null : findErrand();
    errand = job?.run ?? null;
    if (target?.kind === "water") hud.setAction({ verb: "Pij", detail: `Słodka woda · ${duration(MINUTES.drink)}` });
    else if (target?.kind === "exit") hud.setAction({ verb: "Wyjdź", detail: `${zoneAt(state.zone).name} · ${duration(MINUTES.site)}` });
    else if (target && isEntrance(target)) hud.setAction({ verb: "Wejdź", detail: siteAt(target.site).name });
    else if (target) {
      const { action: verb, name, minutes } = gatherNodes[target.kind as NodeKind];
      hud.setAction({ verb, detail: `${name} · ${duration(minutes)}` });
    } else if (job) hud.setAction(job);
    else hud.setAction(beyond === null ? null : { verb: "Idź dalej", detail: duration(MINUTES.move) });
    const name = beyond === null ? "" : state.discovered[beyond] ? zoneAt(beyond).name : "nieznane miejsce";
    const inside = world.field.place === "site" ? world.field : null;
    if (inside) hud.setNotice(`${countItem(state, "flashlight") > 0 ? "🔦 Latarka świeci" : state.light > 0 ? `🔥 Światło: ${Math.ceil(state.light)} min` : "🌑 Ciemno, łatwo się potknąć"} · ${inside.wayOut(player) < 5 ? "wyjście tuż obok" : `do wyjścia ${Math.round(inside.wayOut(player) / 5) * 5} m`}`);
    else hud.setNotice(beyond === null ? hint : `Skraj mapy. Dalej na ${sides[side]}: ${name}.`);
    const hazard = world.walker.hazardAt(player);
    if (hazard) {
      world.walker.remove(hazard.id);
      view.remove(hazard.id);
      apply(stepOn(state, hazard));
    }
    if (world.field.place === "hex") for (const o of world.field.entrances) {
      if (spotted.has(o.site) || distanceTo(o) > SPOTTED) continue;
      spotted.add(o.site);
      const side = (Math.round(Math.atan2(o.z - player.z, o.x - player.x) / (Math.PI / 4)) + 8) % 8;
      hud.say(`👀 Na ${directions[side]} coś widać: ${siteAt(o.site).name}`);
    }
  };

  const debug = element("debug");
  debug.hidden = !params.has("debug");
  let frames = 0, since = performance.now(), last = since, walked = 0, walkedMinutes = 0;

  const loop = (now: number) => {
    const dt = Math.min(0.4, Math.max(0.001, (now - last) / 1000));
    last = now;
    const looked = controls.takeLook();
    view.look(-looked.x * 0.006, looked.y * 0.004);
    const wish = controls.direction(), from = player;
    const awake = state.status === "playing" && !isNight(state);
    const free = !busy && awake && !panel.isOpen();
    if (free && (wish.x !== 0 || wish.y !== 0)) {
      const direction = view.toWorld(wish.x, wish.y);
      // Krótkie kroki, żeby przy słabej płynności nie przeskakiwać przez przeszkody.
      for (let left = dt; left > 0; left -= 0.05) player = world.walker.step(player, direction, Math.min(left, 0.05));
    }
    const moved = Math.min(WALK_SPEED * dt, Math.hypot(player.x - from.x, player.z - from.z));
    walked += moved;
    if (walked > 12) hint = explained ? "" : goal;
    if (moved > 0) state = { ...state, position: player };
    // Zegar płynie tylko w marszu, więc można spokojnie stanąć i pomyśleć.
    if (moved > 0) walkedMinutes += dt * CLOCK.perWalkedSecond;
    if (walkedMinutes >= 1 && !busy) {
      apply(walk(state, walkedMinutes));
      walkedMinutes = 0;
    }
    if (sailing) {
      sailing.time = Math.min(1, sailing.time + dt / SAIL_SECONDS);
      const t = sailing.time * sailing.time, { from: a, to: b } = sailing;
      player = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
      view.sail(player, sailing.turn, now / 1000);
    }
    if (free) lookAround();
    else {
      view.setTarget(null);
      if (!busy) { hud.setAction(null); hud.setNotice(""); }
    }

    view.render(now / 1000, dt, player, sailing ? 0 : moved);
    hud.setClock(view.shownMinute());
    if (!document.body.dataset.ready) {
      document.body.dataset.ready = "true";
      fade.classList.remove("on");
    }
    document.body.dataset.pos = `${player.x.toFixed(1)},${player.z.toFixed(1)}`;
    document.body.dataset.zone = String(state.zone);
    document.body.dataset.site = String(state.site ?? "");
    frames++;
    if (now - since >= 1000) {
      const { triangles, drawCalls } = view.stats();
      debug.textContent = `${Math.round((frames * 1000) / (now - since))} kl./s\n${triangles} trójkątów\n${drawCalls} draw calls\nheks ${state.zone}${state.site === null ? "" : `, miejsce ${state.site}`}: ${document.body.dataset.pos}`;
      frames = 0;
      since = now;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
