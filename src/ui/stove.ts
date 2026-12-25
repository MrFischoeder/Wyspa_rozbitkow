import { COOKING, verdict, type Quality, type Stove } from "../game/cooking";

/** Pasek nad ogniem, ten sam w zwykłej grze i na wspólnej wyspie. */
export function createStoveBar(find: (id: string) => HTMLElement) {
  for (const [name, from, to] of [["ready", COOKING.ready, COOKING.burnt], ["best", ...COOKING.best], ["burnt", COOKING.burnt, COOKING.end]] as const) Object.assign(document.querySelector<HTMLElement>(`#stove-bar .${name}`)!.style, { left: `${(from! / COOKING.end) * 100}%`, width: `${((to! - from!) / COOKING.end) * 100}%` });
  return {
    show(now: Stove, roast: boolean): Quality | null {
      const state = verdict(now);
      find("stove").hidden = false;
      find("stove-stop").hidden = !roast;
      find("stove-text").textContent = state === null ? (roast ? "Jeszcze surowe… Pilnuj ognia." : "Jeszcze surowe…") : state === "good" ? "Gotowe, możesz zdejmować." : state === "best" ? "Teraz! Idealnie!" : "Spala się!";
      find("stove-mark").style.left = `${Math.min(100, (now.done / COOKING.end) * 100).toFixed(1)}%`;
      document.body.dataset.stove = state ?? "raw";
      return state;
    },
    hide() { find("stove").hidden = true; document.body.dataset.stove = ""; },
  };
}
