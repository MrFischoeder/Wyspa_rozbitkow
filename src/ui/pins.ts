import { GRID_SIZE, isAdjacent, zoneAt, zones, type BiomeId } from "../game/data/zones";

const biomeIcon: Record<BiomeId, string> = {
  beach: "🏖️", palm: "🌴", jungle: "🌳", rocks: "🪨", waterfall: "💦", lake: "💧", hill: "⛰️",
  bamboo: "🎋", mangrove: "🌿", cave: "🕳️", meadow: "🌼", canyon: "🏜️", cliff: "🌊",
};

export interface Pins {
  /** Pokazuje znaczniki nad strefami, do których można przejść. Pusta lista je chowa. */
  show(from: number, discovered: boolean[], active: boolean): number[];
  /** Ustawia znaczniki nad ich strefami. Woła się co klatkę. */
  place(project: (zone: number) => { x: number; y: number; visible: boolean }): void;
  /** Wyróżnia znacznik strefy pod kursorem. */
  point(zone: number | null): void;
}

export function createPins(container: HTMLElement, onChoose: (zone: number) => void): Pins {
  let pins: { zone: number; button: HTMLButtonElement; label: HTMLElement }[] = [];
  return {
    show(from, discovered, active) {
      const targets = active ? zones.map((_, id) => id).filter((id) => isAdjacent(from, id)) : [];
      pins = targets.map((zone) => {
        const button = document.createElement("button"), label = document.createElement("span");
        const { name, biome } = zoneAt(zone), known = discovered[zone];
        button.type = "button";
        button.className = "pin";
        button.dataset.zone = String(zone);
        label.textContent = known ? name : "Nieznane miejsce";
        button.setAttribute("aria-label", `Idź na ${direction(from, zone)}: ${label.textContent}`);
        button.append(known ? biomeIcon[biome] : "?", label);
        button.addEventListener("click", () => onChoose(zone));
        return { zone, button, label };
      });
      container.replaceChildren(...pins.map((p) => p.button));
      return targets;
    },
    place(project) {
      const edge = 30, top = 84, bottom = 170;
      for (const { zone, button, label } of pins) {
        const p = project(zone);
        const x = clamp(p.x, edge, window.innerWidth - edge), y = clamp(p.y, top, window.innerHeight - bottom);
        button.hidden = !p.visible;
        button.style.transform = `translate(${(x - 24).toFixed(1)}px, ${(y - 24).toFixed(1)}px)`;
        // Podpis przy krawędzi przesuwamy do środka ekranu, żeby się nie ucinał.
        const half = label.offsetWidth / 2 + 6;
        label.style.marginLeft = `${(clamp(x, half, window.innerWidth - half) - x).toFixed(1)}px`;
      }
    },
    point(zone) {
      for (const pin of pins) pin.button.classList.toggle("pointed", pin.zone === zone);
    },
  };
}

function direction(from: number, to: number): string {
  if (to === from + 1) return "wschód";
  if (to === from - 1) return "zachód";
  return to >= from + GRID_SIZE ? "południe" : "północ";
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
