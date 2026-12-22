import "./ui/style.css";
import { consume, drink, gather, move, snakeBite, walk } from "./game/actions";
import { CLOCK, MINUTES } from "./game/data/balance";
import { gatherNodes } from "./game/data/nodes";
import { neighborOf, sides, zoneAt, zones } from "./game/data/zones";
import { endDay } from "./game/night";
import { newGame } from "./game/state";
import { isNight, type TurnResult } from "./game/turn";
import { createControls } from "./ui/controls";
import { createHud, describe, duration } from "./ui/hud";
import { createField, fieldOptions } from "./world/field";
import { scatterField } from "./world/fieldItems";
import { createFieldView, type World } from "./world/fieldView";
import { APOTHEM, nearestSide, normals, type Point } from "./world/hex";
import { createWalker, WALK_SPEED, type Target } from "./world/walker";

const DEFAULT_SEED = 7;
/** Tak blisko krawędzi pojawia się przycisk przejścia. */
const EDGE = 7;
/** Od tylu minut czynność pokazuje pasek postępu. */
const LONG_WORK = 15;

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
  let state = newGame(Math.trunc(number("seed", DEFAULT_SEED)));
  // ?heks=..&x=..&z=..&kat=..&godzina=.. ustawia postać w dowolnym miejscu i czasie, do testów i zrzutów ekranu.
  state = { ...state, minute: Math.min(CLOCK.dusk, Math.max(CLOCK.dawn, number("godzina", CLOCK.dawn / 60) * 60)) };
  const startZone = number("heks", state.zone);
  if (zones[startZone]) state = { ...state, zone: startZone, discovered: state.discovered.map((known, id) => known || id === startZone) };

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = element<HTMLCanvasElement>("scene");
  const view = createFieldView(canvas, () => motion.matches);
  const controls = createControls(canvas, element("stick"), element("knob"));
  const action = element<HTMLButtonElement>("action"), fade = element("fade");

  const maps = new Map<number, Pick<World, "field" | "items">>();
  /** Buduje heks. Odwiedzone zostają w pamięci, więc powrót jest szybszy. */
  const load = (zone: number): World => {
    let map = maps.get(zone);
    if (!map) {
      const field = createField(fieldOptions(state.seed, zone));
      map = { field, items: scatterField(field) };
      maps.set(zone, map);
    }
    const walker = createWalker(map.field, map.items);
    for (const id of state.gathered[zone] ?? []) walker.remove(id);
    return { ...map, walker };
  };
  const show = (yaw: number) => view.enter(world, new Set(state.gathered[state.zone] ?? []), player, yaw);

  let world = load(state.zone);
  let player: Point = { x: number("x", world.field.start.x), z: number("z", world.field.start.z) };
  show(number("kat", 200) * (Math.PI / 180));
  let target: Target | null = null;
  /** Heks, na który można stąd przejść. */
  let exit: number | null = null;
  let busy = false;

  const apply = (result: TurnResult): boolean => {
    state = result.state;
    for (const event of result.events) {
      const text = describe(event);
      if (text) hud.say(text);
      if (event.type === "damaged") hud.flash();
    }
    hud.update(state);
    view.setTime(state.minute);
    const night = isNight(state) && state.status === "playing";
    element("night").hidden = !night;
    element("sleep").hidden = night;
    element("stick").hidden = night;
    if (state.status === "lost") {
      element("end-text").textContent = `Twoja przygoda skończyła się w ${state.day}. dniu.`;
      element("end").hidden = false;
      element("again").focus();
    }
    return !result.events.some((e) => e.type === "actionRejected");
  };
  const hud = createHud(element, (id) => { if (!busy) apply(consume(state, id)); });

  async function travel(to: number): Promise<void> {
    const from = state.zone, side = sides.findIndex((_, i) => neighborOf(from, i) === to);
    if (!apply(move(state, to)) || state.status !== "playing") return;
    element("fade-text").textContent = zoneAt(to).name;
    fade.classList.add("on");
    await pause(motion.matches ? 30 : 400);
    world = load(to);
    // Ten sam punkt widziany z sąsiedniego heksu leży przy jego przeciwnym boku.
    const n = normals[side]!;
    player = world.walker.arrival({ x: player.x - n.x * 2 * APOTHEM, z: player.z - n.z * 2 * APOTHEM });
    show(Math.atan2(-n.x, -n.z));
    await pause(motion.matches ? 30 : 250);
    fade.classList.remove("on");
  }

  async function work(item: Target): Promise<void> {
    if (item.kind === "water") return void apply(drink(state));
    const { id, kind } = item, result = gather(state, { id, kind });
    // Zegar rusza razem z pracą, a nie dopiero po niej.
    if (result.state !== state) view.setTime(result.state.minute);
    const { action: verb, minutes } = gatherNodes[kind];
    if (result.state !== state && minutes >= LONG_WORK && kind !== "palm" && kind !== "tree") {
      hud.setWork(`${verb}… ${duration(minutes)}`);
      await pause(motion.matches ? 30 : 1300);
      hud.setWork(null);
    }
    const taken = result.state.gathered[state.zone]?.includes(item.id) ?? false;
    if (taken) {
      if (item.kind === "palm" || item.kind === "tree") await view.chop(item, player);
      else view.remove(item.id);
      world.walker.remove(item.id);
    }
    apply(result);
  }

  async function act(): Promise<void> {
    if (busy || state.status !== "playing" || (!target && exit === null)) return;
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
  async function sleep(): Promise<void> {
    if (busy || state.status !== "playing") return;
    busy = true;
    element("fade-text").textContent = "Noc na wyspie…";
    fade.classList.add("on");
    await pause(motion.matches ? 30 : 1500);
    apply(endDay(state));
    fade.classList.remove("on");
    busy = false;
  }
  // W dzień sen zabiera resztę dnia, więc prosimy o drugie dotknięcie.
  let sleepAsked = -Infinity;
  element("sleep").addEventListener("click", () => {
    if (performance.now() - sleepAsked < 4000) return void sleep();
    sleepAsked = performance.now();
    hud.say("Prześpisz resztę dnia. Dotknij jeszcze raz, żeby potwierdzić.");
  });
  element("night-sleep").addEventListener("click", () => void sleep());
  element("again").addEventListener("click", () => location.reload());

  const resize = () => view.resize(window.innerWidth, window.innerHeight);
  resize();
  window.addEventListener("resize", resize);
  apply({ state, events: [] });
  const touch = window.matchMedia("(pointer: coarse)").matches;
  let hint = touch ? "Lewy kciuk: chodzenie. Przeciągnij po prawej stronie, żeby się rozejrzeć." : "WASD: chodzenie. Mysz: rozglądanie. E: akcja.";

  /** Sprawdza, co jest w zasięgu, i ustawia przycisk oraz podpowiedź. */
  const lookAround = () => {
    const { side, distance } = nearestSide(player);
    const beyond = distance < EDGE ? neighborOf(state.zone, side) : null;
    target = world.walker.nearest(player);
    exit = beyond;
    view.setTarget(target);
    if (target?.kind === "water") hud.setAction({ verb: "Pij", detail: `Słodka woda · ${duration(MINUTES.drink)}` });
    else if (target) {
      const { action: verb, name, minutes } = gatherNodes[target.kind];
      hud.setAction({ verb, detail: `${name} · ${duration(minutes)}` });
    } else hud.setAction(beyond === null ? null : { verb: "Idź dalej", detail: duration(MINUTES.move) });
    const name = beyond === null ? "" : state.discovered[beyond] ? zoneAt(beyond).name : "nieznane miejsce";
    hud.setNotice(beyond === null ? hint : `Skraj mapy. Dalej na ${sides[side]}: ${name}.`);
    const snake = world.walker.snakeAt(player);
    if (snake) {
      world.walker.remove(snake.id);
      view.remove(snake.id);
      apply(snakeBite(state, snake.id));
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
    if (!busy && awake && (wish.x !== 0 || wish.y !== 0)) {
      const direction = view.toWorld(wish.x, wish.y);
      // Krótkie kroki, żeby przy słabej płynności nie przeskakiwać przez przeszkody.
      for (let left = dt; left > 0; left -= 0.05) player = world.walker.step(player, direction, Math.min(left, 0.05));
    }
    const moved = Math.min(WALK_SPEED * dt, Math.hypot(player.x - from.x, player.z - from.z));
    walked += moved;
    if (walked > 12) hint = "";
    // Zegar płynie tylko w marszu, więc można spokojnie stanąć i pomyśleć.
    if (moved > 0) walkedMinutes += dt * CLOCK.perWalkedSecond;
    if (walkedMinutes >= 1 && !busy) {
      apply(walk(state, walkedMinutes));
      walkedMinutes = 0;
    }
    if (!busy && awake) lookAround();
    else {
      view.setTarget(null);
      if (!busy) { hud.setAction(null); hud.setNotice(""); }
    }

    view.render(now / 1000, dt, player, moved);
    hud.setClock(view.shownMinute());
    if (!document.body.dataset.ready) {
      document.body.dataset.ready = "true";
      fade.classList.remove("on");
    }
    document.body.dataset.pos = `${player.x.toFixed(1)},${player.z.toFixed(1)}`;
    document.body.dataset.zone = String(state.zone);
    frames++;
    if (now - since >= 1000) {
      const { triangles, drawCalls } = view.stats();
      debug.textContent = `${Math.round((frames * 1000) / (now - since))} kl./s\n${triangles} trójkątów\n${drawCalls} draw calls\nheks ${state.zone}: ${document.body.dataset.pos}`;
      frames = 0;
      since = now;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
