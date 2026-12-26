import { containersNearby } from "../game/effects";
import { ownedNow as countOwned } from "../game/crafting";
import { makes, type Make } from "../game/data/upkeep";
import { lookOf } from "./piles";
import { type ItemId } from "../game/data/items";
import type { GameState } from "../game/state";
import { make } from "./grid";

// Plecak pod stanowiskiem: rząd rzeczy, które przeciąga się w górę do pieca, na warsztat albo do garnka. Dotknięcie kładzie rzecz bez przeciągania.
// W bok palec przewija rząd, a w górę ciągnie rzecz, więc jedno nie przeszkadza drugiemu.

/** Tyle pikseli ruchu odróżnia ciągnięcie od dotknięcia. */
const PULL = 8;

/** Wszystko, co gracz ma przy sobie i w pojemnikach obok, każda rzecz raz. */
export const atHand = (s: GameState): ItemId[] => [...new Set([...s.inventory.map(({ id }) => id), ...containersNearby(s).flatMap((box) => box.items.map(({ id }) => id))])].filter((id) => countOwned(s, id) > 0);

interface Thing { id: ItemId; count: number; useful: boolean; make?: Make }
/** Noże i inne narzędzia z różnych materiałów pokazuje osobno, każde ze swoją ikoną i liczbą. */
export function byMake(s: GameState, things: readonly Thing[]): Thing[] {
  const own = [s.inventory, ...containersNearby(s).map((box) => box.items)].flat();
  return things.flatMap((thing) => {
    const all = own.filter(({ id }) => id === thing.id);
    if (!makes[thing.id] || !all.some(({ make }) => make)) return [thing];
    return [...new Set(all.map(({ make }) => make))].sort((a, b) => Number(Boolean(a)) - Number(Boolean(b))).map((kind) => ({ ...thing, count: all.filter(({ make }) => make === kind).length, ...(kind && { make: kind }) }));
  });
}
export interface StripView {
  button(key: string, label: string, onClick: () => void): HTMLButtonElement;
  /** Rzeczy po kolei: ile ich zostało i czy przydają się w tym miejscu. */
  things: readonly Thing[];
  key: string;
  verb: string;
  /** Rzecz położona: na którym miejscu (`data-drop`), a przy dotknięciu null. */
  put(id: ItemId, spot: string | null): void;
}
let scrolled = 0;

const spotAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop]") ?? null;

export function createStrip({ button, things, key, verb, put }: StripView): HTMLElement {
  const row = make("div", things.length > 5 ? "strip two" : "strip"), box = make("div", "stash", make("h3", "", "🎒 Plecak"), things.length ? row : make("p", "lead", "Nie masz nic przy sobie."));
  for (const { id, count, useful, make: kind } of things) {
    const { name, icon } = lookOf(id, kind);
    let pulled = false;
    const tile = button(`${key}-${id}${kind ? `-${kind}` : ""}`, "", () => { if (!pulled) put(id, null); });
    tile.className = useful ? "tile" : "tile dull";
    tile.disabled = count < 1;
    tile.setAttribute("aria-label", `${verb}: ${name}`);
    tile.append(make("span", "icon", icon), make("b", "", String(count)), make("small", "", name));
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
          ghost = make("div", "pulled", make("span", "icon", icon));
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
