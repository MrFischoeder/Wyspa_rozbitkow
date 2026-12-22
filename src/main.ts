import "./ui/style.css";
import { consume, gather } from "./game/actions";
import { gatherNodes } from "./game/data/nodes";
import { endDay } from "./game/night";
import { newGame } from "./game/state";
import type { TurnResult } from "./game/turn";
import { createControls } from "./ui/controls";
import { createHud, describe } from "./ui/hud";
import { createField } from "./world/field";
import { scatterField } from "./world/fieldItems";
import { startField } from "./world/fields";
import { createFieldView } from "./world/fieldView";
import { nearestSide, sides, type Point } from "./world/hex";
import { createWalker, WALK_SPEED } from "./world/walker";

const DEFAULT_SEED = 7;
const EDGE_NOTICE = 9;

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Brak elementu #${id}`);
  return found as T;
}

element("version").textContent = __APP_VERSION__;

// Budowanie mapy zajmuje chwilę, więc najpierw pozwalamy narysować napis „Wczytuję wyspę…”.
requestAnimationFrame(() => setTimeout(() => {
  try {
    start();
  } catch (error) {
    console.error(error);
    element("place-name").textContent = "Nie udało się wyświetlić wyspy";
    element("day").textContent = "Ta przeglądarka nie potrafi pokazać grafiki 3D. Spróbuj w aktualnym Chrome.";
  }
}));

function start(): void {
  const params = new URLSearchParams(location.search);
  const number = (name: string, fallback: number) => { const n = Number(params.get(name) ?? NaN); return Number.isFinite(n) ? n : fallback; };
  let state = newGame(Math.trunc(number("seed", DEFAULT_SEED)));

  const field = createField(startField(state.seed));
  const items = scatterField(field), walker = createWalker(field, items);
  // ?x=..&z=..&kat=.. ustawia postać w dowolnym miejscu, do testów i zrzutów ekranu.
  let player: Point = { x: number("x", field.start.x), z: number("z", field.start.z) };
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = element<HTMLCanvasElement>("scene");
  const view = createFieldView(canvas, field, items, new Set(state.gathered[state.zone] ?? []), walker.insideRock, () => motion.matches, number("kat", 200) * (Math.PI / 180));
  const controls = createControls(canvas, element("stick"), element("knob"));
  const action = element<HTMLButtonElement>("action");
  let target: ReturnType<typeof walker.nearest> = null;
  let busy = false;

  const apply = (result: TurnResult): boolean => {
    state = result.state;
    for (const event of result.events) { const text = describe(event); if (text) hud.say(text); }
    hud.update(state);
    if (state.status === "lost") {
      element("end-text").textContent = `Twoja przygoda skończyła się w ${state.day}. dniu.`;
      element("end").hidden = false;
      element("again").focus();
    }
    return !result.events.some((e) => e.type === "actionRejected");
  };
  const hud = createHud(element, (id) => apply(consume(state, id)));

  async function act(): Promise<void> {
    if (!target || busy || state.status !== "playing") return;
    const item = target, result = gather(state, item);
    if (result.state === state) return void apply(result);
    if (gatherNodes[item.kind].energy > 0) {
      busy = true;
      action.disabled = true;
      await view.chop(item, player);
      action.disabled = false;
      busy = false;
    } else view.remove(item.id);
    walker.remove(item.id);
    apply(result);
  }
  action.addEventListener("click", () => void act());
  window.addEventListener("keydown", (e) => { if ((e.code === "KeyE" || e.code === "Space") && !e.repeat && !(e.target instanceof HTMLButtonElement)) void act(); });
  element("sleep").hidden = false;
  element("sleep").addEventListener("click", () => { if (!busy) apply(endDay(state)); });
  element("again").addEventListener("click", () => location.reload());

  const resize = () => view.resize(window.innerWidth, window.innerHeight);
  resize();
  window.addEventListener("resize", resize);
  hud.update(state);
  const touch = window.matchMedia("(pointer: coarse)").matches;
  let hint = touch ? "Lewy kciuk: chodzenie. Przeciągnij po prawej stronie, żeby się rozejrzeć." : "WASD: chodzenie. Mysz: rozglądanie. E: akcja.";

  const debug = element("debug");
  debug.hidden = !params.has("debug");
  let frames = 0, since = performance.now(), last = since, walked = 0;

  const loop = (now: number) => {
    const dt = Math.min(0.4, Math.max(0.001, (now - last) / 1000));
    last = now;
    const looked = controls.takeLook();
    view.look(-looked.x * 0.006, looked.y * 0.004);
    const wish = controls.direction(), from = player;
    if (!busy && state.status === "playing" && (wish.x !== 0 || wish.y !== 0)) {
      const direction = view.toWorld(wish.x, wish.y);
      // Krótkie kroki, żeby przy słabej płynności nie przeskakiwać przez przeszkody.
      for (let left = dt; left > 0; left -= 0.05) player = walker.step(player, direction, Math.min(left, 0.05));
    }
    const moved = Math.min(WALK_SPEED * dt, Math.hypot(player.x - from.x, player.z - from.z));
    walked += moved;
    if (walked > 12) hint = "";

    target = busy ? null : walker.nearest(player);
    view.setTarget(target);
    if (!busy) hud.setAction(target?.kind ?? null);
    const { side, distance } = nearestSide(player);
    hud.setNotice(distance < EDGE_NOTICE ? `Skraj mapy. Dalej, na ${sides[side]}, powstanie następny heks.` : hint);

    view.render(now / 1000, dt, player, moved);
    document.body.dataset.ready = "true";
    document.body.dataset.pos = `${player.x.toFixed(1)},${player.z.toFixed(1)}`;
    frames++;
    if (now - since >= 1000) {
      const { triangles, drawCalls } = view.stats();
      debug.textContent = `${Math.round((frames * 1000) / (now - since))} kl./s\n${triangles} trójkątów\n${drawCalls} draw calls\n${document.body.dataset.pos}`;
      frames = 0;
      since = now;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
