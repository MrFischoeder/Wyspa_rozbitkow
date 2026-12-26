import { containersNearby } from "../game/effects";
import { ownedNow as countOwned } from "../game/crafting";
import { items, type ItemId } from "../game/data/items";
import type { GameState } from "../game/state";
import { make } from "./grid";

// Plecak pod stanowiskiem: rząd rzeczy, które przeciąga się w górę do pieca, na warsztat albo do garnka. Dotknięcie kładzie rzecz bez przeciągania.
// W bok palec przewija rząd, a w górę ciągnie rzecz, więc jedno nie przeszkadza drugiemu.

/** Tyle pikseli ruchu odróżnia ciągnięcie od dotknięcia. */
const PULL = 8;

/** Wszystko, co gracz ma przy sobie i w pojemnikach obok, każda rzecz raz. */
export const atHand = (s: GameState): ItemId[] => [...new Set([...s.inventory.map(({ id }) => id), ...containersNearby(s).flatMap((box) => box.items.map(({ id }) => id))])].filter((id) => countOwned(s, id) > 0);

export interface StripView {
  button(key: string, label: string, onClick: () => void): HTMLButtonElement;
  /** Rzeczy po kolei: ile ich zostało i czy przydają się w tym miejscu. */
  things: readonly { id: ItemId; count: number; useful: boolean }[];
  key: string;
  verb: string;
  /** Rzecz położona: na którym miejscu (`data-drop`), a przy dotknięciu null. */
  put(id: ItemId, spot: string | null): void;
}
let scrolled = 0;

const spotAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop]") ?? null;

export function createStrip({ button, things, key, verb, put }: StripView): HTMLElement {
  const row = make("div", things.length > 5 ? "strip two" : "strip"), box = make("div", "stash", make("h3", "", "🎒 Plecak"), things.length ? row : make("p", "lead", "Nie masz nic przy sobie."));
  for (const { id, count, useful } of things) {
    let pulled = false;
    const tile = button(`${key}-${id}`, "", () => { if (!pulled) put(id, null); });
    tile.className = useful ? "tile" : "tile dull";
    tile.disabled = count < 1;
    tile.setAttribute("aria-label", `${verb}: ${items[id].name}`);
    tile.append(make("span", "icon", items[id].icon), make("b", "", String(count)), make("small", "", items[id].name));
    tile.addEventListener("dragstart", (event) => event.preventDefault());
    tile.addEventListener("pointerdown", (down) => {
      if (tile.disabled || down.button !== 0) return;
      pulled = false;
      let ghost: HTMLElement | null = null, over: HTMLElement | null = null;
      const watch = new AbortController(), only = (run: (event: PointerEvent) => void) => (event: PointerEvent) => { if (event.pointerId === down.pointerId) run(event); };
      const light = (next: HTMLElement | null) => { if (next === over) return; over?.classList.remove("over"); next?.classList.add("over"); over = next; };
      const end = () => { watch.abort(); ghost?.remove(); light(null); };
      window.addEventListener("pointermove", only((move) => {
        if (!ghost) {
          if (Math.hypot(move.clientX - down.clientX, move.clientY - down.clientY) < PULL) return;
          pulled = true;
          ghost = make("div", "pulled", make("span", "icon", items[id].icon));
          document.body.append(ghost);
        }
        ghost.style.transform = `translate(${move.clientX}px, ${move.clientY}px)`;
        light(spotAt(move.clientX, move.clientY));
      }), { signal: watch.signal });
      window.addEventListener("pointerup", only((up) => { const spot = ghost ? spotAt(up.clientX, up.clientY)?.dataset.drop : undefined; end(); if (spot !== undefined) put(id, spot); }), { signal: watch.signal });
      window.addEventListener("pointercancel", only(end), { signal: watch.signal });
    });
    row.append(tile);
  }
  row.addEventListener("scroll", () => { scrolled = row.scrollLeft; });
  requestAnimationFrame(() => { row.scrollLeft = scrolled; });
  return box;
}
