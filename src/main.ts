import "./ui/style.css";
import { createStartScene } from "./world/startScene";

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Brak elementu #${id}`);
  return found as T;
}

element("version").textContent = __APP_VERSION__;

try {
  const view = createStartScene(element<HTMLCanvasElement>("scene"));
  const resize = () => view.resize(window.innerWidth, window.innerHeight);
  resize();
  window.addEventListener("resize", resize);

  const debug = element("debug");
  debug.hidden = !new URLSearchParams(location.search).has("debug");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frames = 0;
  let since = performance.now();

  const loop = (now: number) => {
    view.render(still.matches ? 0 : now / 1000);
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
} catch (error) {
  console.error(error);
  element("status").textContent = "Ta przeglądarka nie potrafi wyświetlić grafiki 3D. Spróbuj w aktualnym Chrome.";
}
