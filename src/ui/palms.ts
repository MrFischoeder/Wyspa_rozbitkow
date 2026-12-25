import { items, type ItemId } from "../game/data/items";
import { inHand, isHeld, sideOf, type Side } from "../game/hands";
import type { GameState } from "../game/state";
import { make } from "./grid";

// Dwa okienka na ręce, te same w zwykłej grze i na wspólnej wyspie: lewa na światło albo tarczę, prawa na broń i narzędzia.

const hands: Record<Side, { name: string; takes: string; stow: string }> = {
  left: { name: "Lewa ręka", takes: "światło, tarcza", stow: "hold-none-left" },
  right: { name: "Prawa ręka", takes: "broń, narzędzia", stow: "hold-none" },
};
export interface Palms {
  button(key: string, label: string, run: () => void): HTMLButtonElement;
  /** Rzecz wybrana w plecaku. Okienko, do którego pasuje, świeci. */
  picked: ItemId | null;
  hold(id: ItemId | null, side: Side): void;
  /** Dotknięto rzeczy, która już jest w ręce. */
  pick(id: ItemId): void;
}
/** Napis na przycisku, który bierze rzecz do ręki. */
export const gripLabel = (id: ItemId) => `✋ Do ${sideOf(id) === "left" ? "lewej" : "prawej"} ręki`;

export function drawPalms(state: GameState, { button, picked, hold, pick }: Palms): HTMLElement {
  return make("div", "palms", ...(["left", "right"] as const).map((side) => {
    const { name, takes, stow } = hands[side], id = inHand(state, side), blocked = side === "left" && state.hand !== null && items[state.hand].both === true;
    const ready = picked !== null && items[picked].hold !== undefined && sideOf(picked) === side && !isHeld(state, picked);
    const palm = button(`palm-${side}`, "", () => { if (ready) hold(picked, side); else if (id) pick(id); });
    palm.className = `palm${ready ? " ready" : ""}${id ? " full" : ""}`;
    palm.append(make("b", "", name), make("span", "icon", id ? items[id].icon : "✋"), make("small", "", id ? items[id].name : ready ? "Dotknij, żeby wziąć" : blocked ? "zajęta: oburącz" : takes));
    palm.setAttribute("aria-label", `${name}: ${id ? items[id].name : "pusta"}`);
    return make("div", "", palm, ...(id ? [button(stow, "Schowaj", () => hold(null, side))] : []));
  }));
}
