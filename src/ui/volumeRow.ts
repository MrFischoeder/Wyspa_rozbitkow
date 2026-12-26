import type { Sound } from "../audio/sound";
import { VOLUME } from "../audio/volume";

/** Głośność z dużymi przyciskami − i +. Przy 0% gra milczy. */
export function createVolumeRow(sound: Sound): HTMLElement {
  const row = document.createElement("div"), name = document.createElement("b"), shown = document.createElement("output");
  const show = () => { const percent = Math.round(sound.volume() * 100); shown.textContent = percent ? `${percent}%` : "wyłączone"; };
  const knob = (sign: string, label: string, by: number) => {
    const one = document.createElement("button");
    one.type = "button";
    one.textContent = sign;
    one.setAttribute("aria-label", label);
    one.addEventListener("click", () => { sound.setVolume(sound.volume() + by); show(); sound.play({ id: "chest", gain: 0.8 }); });
    return one;
  };
  row.className = "volume";
  name.textContent = "Dźwięki";
  shown.setAttribute("aria-live", "polite");
  show();
  row.append(name, knob("−", "Ciszej", -VOLUME.step), shown, knob("+", "Głośniej", VOLUME.step));
  return row;
}
