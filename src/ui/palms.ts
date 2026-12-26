import { items, type ItemId } from "../game/data/items";
import { eitherHand, fits, inHand, slings, type Side } from "../game/hands";
import { holdable, pieceOf, slungOf } from "../game/effects";
import type { GameState } from "../game/state";
import { make } from "./grid";
import { heldWater, lookOf, pileName } from "./piles";

// Dwa okienka na ręce, te same w zwykłej grze i na wspólnej wyspie: lewa na światło albo tarczę, prawa na broń i narzędzia.

const hands: Record<Side, { name: string; takes: string; stow: string }> = {
  left: { name: "Lewa ręka", takes: "światło, tarcza, rzeczy", stow: "hold-none-left" },
  right: { name: "Prawa ręka", takes: "broń, narzędzia, rzeczy", stow: "hold-none" },
};
export interface Palms {
  button(key: string, label: string, run: () => void): HTMLButtonElement;
  /** Rzecz wybrana w plecaku. Okienko, do którego pasuje, świeci. */
  picked: ItemId | null;
  hold(id: ItemId | null, side: Side): void;
  /** Dotknięto rzeczy, która już jest w ręce. */
  pick(id: ItemId): void;
  /** Wiesza na plecach rzecz wybraną w plecaku. */
  sling?(): void;
  /** Bierze rzecz z pleców do ręki. */
  unsling(): void;
}
/** Napis na przycisku, który bierze rzecz do ręki. */
export const gripLabel = (side: Side) => `✋ Do ${side === "left" ? "lewej" : "prawej"} ręki`;
/** Ręce, do których gracz może teraz wziąć tę rzecz. */
export const freeSides = (state: GameState, id: ItemId): Side[] => !holdable(id) ? [] : (["left", "right"] as const).filter((side) => fits(id, side) && inHand(state, side) !== id);
/** Znaczek na rzeczy, która pasuje tylko do jednej ręki. */
export const handMark = (id: ItemId) => (!holdable(id) || eitherHand(id) ? null : fits(id, "left") ? "L" : "P");

export function drawPalms(state: GameState, { button, picked, hold, pick, sling, unsling }: Palms): HTMLElement {
  const slung = slungOf(state), hangs = sling !== undefined && picked !== null && slings(picked) && slung?.id !== picked;
  const back = button("palm-back", "", () => { if (hangs) sling(); else if (slung) pick(slung.id); });
  back.className = `palm${hangs ? " ready" : ""}${slung ? " full" : ""}`;
  back.append(make("b", "", "Plecy"), make("span", "icon", slung ? lookOf(slung.id, slung.make).icon : "🎒"), make("small", "", slung ? lookOf(slung.id, slung.make).name : hangs ? "Dotknij, żeby powiesić" : "duże narzędzie albo broń"));
  back.setAttribute("aria-label", `Plecy: ${slung ? lookOf(slung.id, slung.make).name : "puste"}`);
  return make("div", "palms", ...(["left", "right"] as const).map((side) => {
    const { name, takes, stow } = hands[side], id = inHand(state, side), held = id ? pieceOf(state.inventory, id, true) : undefined, blocked = side === "left" && state.hand !== null && items[state.hand].both === true;
    const ready = picked !== null && freeSides(state, picked).includes(side);
    const palm = button(`palm-${side}`, "", () => { if (ready) hold(picked, side); else if (id) pick(id); });
    palm.className = `palm${ready ? " ready" : ""}${id ? " full" : ""}`;
    palm.append(make("b", "", name), make("span", "icon", id ? lookOf(id, held?.make).icon : "✋"), make("small", "", id ? pileName({ id, inside: heldWater(state, id), slot: held }) : ready ? "Dotknij, żeby wziąć" : blocked ? "zajęta: oburącz" : takes));
    palm.setAttribute("aria-label", `${name}: ${id ? lookOf(id, held?.make).name : "pusta"}`);
    return make("div", "", palm, ...(id ? [button(stow, "Schowaj", () => hold(null, side))] : []));
  }), make("div", "", back, ...(slung ? [button("unsling", "Do ręki", unsling)] : [])));
}
