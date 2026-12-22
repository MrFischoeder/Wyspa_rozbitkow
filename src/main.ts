import "./ui/style.css";
import { move } from "./game/actions";
import { MAX_ENERGY, MAX_STAT } from "./game/data/balance";
import { isAdjacent, zoneAt, zones } from "./game/data/zones";
import { newGame, type GameState } from "./game/state";
import { createPins } from "./ui/pins";
import { createIslandView } from "./world/view";

const DEFAULT_SEED = 7;

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Brak elementu #${id}`);
  return found as T;
}

element("version").textContent = __APP_VERSION__;

// Budowanie wyspy zajmuje chwilę, więc najpierw pozwalamy narysować napis „Wczytuję wyspę…”.
requestAnimationFrame(() => setTimeout(() => {
  try {
    start();
  } catch (error) {
    console.error(error);
    element("place-name").textContent = "Nie udało się wyświetlić wyspy";
    element("place-text").textContent = "Ta przeglądarka nie potrafi pokazać grafiki 3D. Spróbuj w aktualnym Chrome.";
  }
}));

function start(): void {
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get("seed") ?? DEFAULT_SEED);
  let state = newGame(Number.isSafeInteger(seed) ? seed : DEFAULT_SEED);
  let walking = false;

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = element<HTMLCanvasElement>("scene");
  const view = createIslandView(canvas, state.seed, state.zone, () => motion.matches);
  const pins = createPins(element("pins"), (zone) => void go(zone));
  const hint = element("hint");

  const showPlace = () => {
    const { name, description } = zoneAt(state.zone);
    element("place-name").textContent = name;
    element("place-text").textContent = description;
    element("progress").textContent = `Odkryte miejsca: ${state.discovered.filter(Boolean).length} z ${zones.length}`;
    document.body.dataset.zone = String(state.zone);
    view.setTargets(pins.show(state.zone, state.discovered, !walking));
  };

  async function go(zone: number): Promise<void> {
    if (walking || zone === state.zone) return;
    if (!isAdjacent(state.zone, zone)) {
      hint.textContent = `${state.discovered[zone] ? zoneAt(zone).name : "To miejsce"}: za daleko na jeden marsz.`;
      return;
    }
    const from = state.zone;
    state = explore(state, zone);
    hint.textContent = "";
    walking = true;
    view.setTargets(pins.show(from, state.discovered, false));
    view.reveal(zone);
    await view.walk(from, zone);
    walking = false;
    showPlace();
  }

  // ?odkryta pokazuje od razu całą wyspę, żeby łatwo ocenić jej wygląd.
  if (params.has("odkryta")) state = { ...state, discovered: zones.map(() => true) };
  state.discovered.forEach((known, zone) => { if (known) view.reveal(zone); });
  showPlace();
  hint.textContent = "Dotknij znacznika, żeby tam pójść. Przeciągnij, żeby obrócić widok.";
  element("recenter").addEventListener("click", () => view.recenter());
  handleTaps(canvas, (x, y) => { const zone = view.pick(x, y); if (zone !== null) void go(zone); });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || e.buttons > 0) return;
    const zone = view.pick(e.clientX, e.clientY);
    pins.point(zone);
    canvas.style.cursor = !walking && zone !== null && isAdjacent(state.zone, zone) ? "pointer" : "";
  });

  const resize = () => view.resize(window.innerWidth, window.innerHeight);
  resize();
  window.addEventListener("resize", resize);

  const debug = element("debug");
  debug.hidden = !params.has("debug");
  let frames = 0;
  let since = performance.now();
  const loop = (now: number) => {
    view.render(now / 1000);
    pins.place(view.project);
    document.body.dataset.ready = "true";
    frames++;
    if (now - since >= 1000) {
      const { triangles, drawCalls } = view.stats();
      debug.textContent = `${Math.round((frames * 1000) / (now - since))} kl./s\n${triangles} trójkątów\n${drawCalls} draw calls`;
      frames = 0;
      since = now;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/** Etap 2 to zwiedzanie: przed każdym ruchem siły wracają, bo nie ma jeszcze przycisków do jedzenia i snu. */
function explore(state: GameState, zone: number): GameState {
  return move({ ...state, energy: MAX_ENERGY, health: MAX_STAT }, zone).state;
}

/** Odróżnia dotknięcie od przeciągania i gestu dwoma palcami. */
function handleTaps(canvas: HTMLCanvasElement, onTap: (x: number, y: number) => void): void {
  const down = new Map<number, { x: number; y: number }>();
  let gesture = false;
  canvas.addEventListener("pointerdown", (e) => {
    if (down.size === 0) gesture = false;
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (down.size > 1) gesture = true;
  });
  canvas.addEventListener("pointerup", (e) => {
    const from = down.get(e.pointerId);
    down.delete(e.pointerId);
    if (from && !gesture && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 10) onTap(e.clientX, e.clientY);
  });
  canvas.addEventListener("pointercancel", (e) => down.delete(e.pointerId));
}
