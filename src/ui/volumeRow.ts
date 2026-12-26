import type { Music } from "../audio/music";
import type { Sound } from "../audio/sound";
import type { Bus, Cue } from "../audio/mix";
import { STEP } from "../audio/volume";

function createRow(title: string, what: string, { volume, setVolume }: Pick<Music, "volume" | "setVolume">, tried?: () => void): HTMLElement {
  const row = document.createElement("div"), name = document.createElement("b"), shown = document.createElement("output");
  const show = () => { const percent = Math.round(volume() * 100); shown.textContent = percent ? `${percent}%` : "wyłączone"; };
  const knob = (sign: string, label: string, by: number) => {
    const one = document.createElement("button");
    one.type = "button";
    one.textContent = sign;
    one.setAttribute("aria-label", `${label}: ${what}`);
    one.addEventListener("click", () => { setVolume(volume() + by); show(); tried?.(); });
    return one;
  };
  row.className = "volume";
  name.textContent = title;
  shown.setAttribute("aria-live", "polite");
  show();
  row.append(name, knob("−", "Ciszej", -STEP), shown, knob("+", "Głośniej", STEP));
  return row;
}
/** Osobne głośności kroków, postaci, przyrody i muzyki z dużymi przyciskami − i +. Przy 0% dana rzecz milczy. */
export function createVolumeRows(sound: Sound, music: Music): HTMLElement {
  const both = document.createElement("div");
  const one = (bus: Bus, title: string, what: string, sample: Cue) => createRow(title, what, { volume: () => sound.volume(bus), setVolume: (to) => sound.setVolume(bus, to) }, () => sound.play(sample));
  both.append(one("steps", "Kroki", "kroki", { id: "stepGrass", gain: 0.4 }), one("body", "Postać i praca", "postać i praca", { id: "chest", gain: 0.8 }), one("nature", "Przyroda", "przyroda", { id: "birdcall", gain: 0.4 }), createRow("Muzyka", "muzyka", music));
  return both;
}
