import { countItem } from "../game/turn";
import type { GameState } from "../game/state";

// Kompas na ekranie: widać go zawsze, gdy gracz ma go w plecaku. Północ to -z, a wschód to +x, tak samo jak w podpowiedziach i na mapie morza.

const names = ["północ", "północny wschód", "wschód", "południowy wschód", "południe", "południowy zachód", "zachód", "północny zachód"] as const;
const CIRCLE = 2 * Math.PI;
/** W którą stronę patrzy kamera, od 0 do 7, zgodnie z ruchem wskazówek od północy. Kąt kamery rośnie w lewo. */
export const facingName = (yaw: number): string => names[((Math.round((-yaw / CIRCLE) * 8) % 8) + 8) % 8]!;
/** Kąt na tarczy od północy, zgodnie z ruchem wskazówek, do miejsca oddalonego o (x, z). */
export const bearing = (x: number, z: number): number => Math.atan2(x, -z);

/** Najbliższy dom albo schronienie gracza, bo do niego zwykle się wraca. */
export function homeOf({ houses, buildings }: GameState, at: { x: number; z: number }): { x: number; z: number } | null {
  const away = (one: { x: number; z: number }) => Math.hypot(one.x - at.x, one.z - at.z);
  return [...houses.filter(({ built }) => built.length > 0).map(({ place }) => place), ...buildings.filter(({ id }) => id === "shelter")].sort((a, b) => away(a) - away(b))[0] ?? null;
}

const degrees = (angle: number) => ((angle * 180) / Math.PI).toFixed(1);
const ticks = Array.from({ length: 24 }, (_, i) => `<line x1="50" y1="13" x2="50" y2="${i % 6 ? 17 : 14}" transform="rotate(${i * 15} 50 50)"/>`).join("");

export function createCompass(element: HTMLElement) {
  element.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#2a170c"/><circle cx="50" cy="50" r="45" fill="#b98232"/><circle cx="50" cy="50" r="39" fill="#f0dfb4" stroke="#2a170c" stroke-width="2"/>
<g class="rose"><g stroke="#2a170c" stroke-width="2">${ticks}</g><g fill="#5a3517"><path d="M50 34 54 47 50 50 46 47Z" fill="#c23a1e"/><path d="M50 66 54 53 50 50 46 53Z"/><path d="M34 50 47 46 50 50 47 54Z"/><path d="M66 50 53 46 50 50 53 54Z"/></g>
<g font-size="17" text-anchor="middle" fill="#2a170c"><text x="50" y="33" fill="#a62c12" font-size="20">N</text><text x="50" y="33" transform="rotate(90 50 50)">E</text><text x="50" y="33" transform="rotate(180 50 50)">S</text><text x="50" y="33" transform="rotate(270 50 50)">W</text></g>
<g class="home"><path d="M50 1 58 9 55 9 55 15 45 15 45 9 42 9Z" fill="#ffc850" stroke="#2a170c" stroke-width="1.5"/></g></g><path d="M50 12 45 2 55 2Z" fill="#fff2d2" stroke="#2a170c" stroke-width="1.5"/></svg><b></b>`;
  const rose = element.querySelector<SVGGElement>(".rose")!, home = element.querySelector<SVGGElement>(".home")!, text = element.querySelector("b")!;
  let shown = "", last = "";
  return {
    /** Tarcza obraca się tak, że na górze jest to, na co patrzy gracz. */
    update(state: GameState, yaw: number, at: { x: number; z: number }) {
      const owned = countItem(state, "compass") > 0;
      if (element.hidden === owned) { element.hidden = !owned; document.body.classList.toggle("compass", owned); }
      if (!owned) return;
      const camp = homeOf(state, at), near = camp && Math.hypot(camp.x - at.x, camp.z - at.z) > 12 ? camp : null, next = `${degrees(yaw)}|${near ? degrees(bearing(near.x - at.x, near.z - at.z)) : ""}`;
      if (next === last) return;
      last = next;
      rose.setAttribute("transform", `rotate(${degrees(yaw)} 50 50)`);
      home.style.display = near ? "" : "none";
      if (near) home.setAttribute("transform", `rotate(${degrees(bearing(near.x - at.x, near.z - at.z))} 50 50)`);
      const name = facingName(yaw);
      if (name !== shown) { shown = name; text.textContent = name; element.setAttribute("aria-label", `Kompas: patrzysz na ${name}`); }
    },
  };
}
