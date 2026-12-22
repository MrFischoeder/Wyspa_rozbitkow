import { MAX_ENERGY } from "../game/data/balance";
import { items, type ItemId } from "../game/data/items";
import { weathers } from "../game/data/weather";
import { zoneAt } from "../game/data/zones";
import type { GameState } from "../game/state";
import type { GameEvent, Rejection } from "../game/turn";

const rejections: Partial<Record<Rejection, string>> = {
  noEnergy: "Brak sił. Prześpij się, żeby odzyskać energię.",
  inventoryFull: "Ekwipunek jest pełny.",
  noFreshWater: "Tu nie ma słodkiej wody.",
};
const causes = { snake: "wąż", storm: "burza", hunger: "głód", thirst: "pragnienie" } as const;

/** Tekst dla gracza albo null, gdy zdarzenia nie trzeba ogłaszać. */
export function describe(event: GameEvent): string | null {
  switch (event.type) {
    case "actionRejected": return rejections[event.reason] ?? null;
    case "itemFound": return `${items[event.itemId].icon} ${items[event.itemId].name} +${event.quantity}`;
    case "nothingFound": return "Tym razem się nie udało.";
    case "drank": return event.thirst > 0 ? `💧 Pragnienie +${event.thirst}` : "Nie chce ci się pić.";
    case "moved": return event.firstVisit ? `Nowe miejsce: ${zoneAt(event.to).name}` : null;
    case "consumed": return `Zjedzone: ${items[event.itemId].name}`;
    case "damaged": return event.cause === "snake" ? `🐍 Ukąsił cię wąż! Zdrowie −${event.amount}` : `Zdrowie −${event.amount} (${causes[event.cause]})`;
    case "dayStarted": return `Dzień ${event.day}: ${weathers[event.weather].name.toLowerCase()}`;
    default: return null;
  }
}

export interface Hud {
  update(state: GameState): void;
  /** Napis na dużym przycisku: co zrobić i z czym. Null chowa przycisk. */
  setAction(label: { verb: string; detail: string } | null): void;
  /** Czerwony błysk po utracie zdrowia. */
  flash(): void;
  /** Krótki komunikat, który sam znika. */
  say(text: string): void;
  setNotice(text: string): void;
}

export function createHud(find: (id: string) => HTMLElement, onEat: (id: ItemId) => void): Hud {
  const action = find("action") as HTMLButtonElement;
  let shown: string | undefined;
  return {
    update(state) {
      find("place-name").textContent = zoneAt(state.zone).name;
      find("day").textContent = `Dzień ${state.day} ${weathers[state.weather].icon}`;
      find("energy").textContent = `⚡ ${state.energy}/${MAX_ENERGY}`;
      find("health").textContent = `❤️ ${state.health}`;
      find("hunger").textContent = `🍖 ${state.hunger}`;
      find("thirst").textContent = `💧 ${state.thirst}`;
      find("bag").replaceChildren(...state.inventory.map(({ id, quantity }) => {
        const { name, icon, restores } = items[id];
        const slot = document.createElement(restores ? "button" : "span");
        slot.className = "slot";
        slot.title = name;
        slot.dataset.item = id;
        slot.setAttribute("aria-label", `${restores ? "Zjedz: " : ""}${name}, sztuk: ${quantity}`);
        if (!restores) slot.setAttribute("role", "img");
        const count = document.createElement("b");
        count.textContent = String(quantity);
        slot.append(icon, count);
        if (restores) slot.addEventListener("click", () => onEat(id));
        return slot;
      }));
    },
    setAction(label) {
      const text = label ? `${label.verb}|${label.detail}` : "";
      if (text === shown) return;
      shown = text;
      action.hidden = label === null;
      if (!label) return;
      find("action-verb").textContent = label.verb;
      find("action-name").textContent = label.detail;
    },
    flash() {
      const hurt = find("hurt");
      hurt.classList.remove("on");
      void hurt.offsetWidth;
      hurt.classList.add("on");
    },
    say(text) {
      const line = document.createElement("p");
      line.textContent = text;
      find("log").append(line);
      while (find("log").childElementCount > 3) find("log").firstElementChild!.remove();
      setTimeout(() => line.remove(), 3200);
    },
    setNotice(text) {
      const notice = find("notice");
      if (notice.textContent !== text) notice.textContent = text;
    },
  };
}
