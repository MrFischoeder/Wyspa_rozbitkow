import { GRID, hasPattern, layoutOf, layoutsOf, readGrid, settledAt, type Layout } from "../game/bench";
import { atWindow, ownedNow as countOwned } from "../game/crafting";
import { items, type ItemId } from "../game/data/items";
import { buildings, recipes, type RecipeId } from "../game/data/recipes";
import { stores } from "../game/data/stores";
import { knows } from "../game/milestones";
import { needsList } from "../game/parts";
import type { GameState } from "../game/state";
import { atStation, girdersNearby, hasTool, standIn, type Rejection } from "../game/turn";
import { madeBy, recipeName, rejections } from "./hud";

// Siatka craftingu w panelu, ta sama w zwykłej grze i na wspólnej wyspie.

/** Co może leżeć na siatce craftingu: narzędzia osobno, składniki osobno. */
const onGrid = (Object.keys(recipes) as RecipeId[]).filter((id) => hasPattern(id) && !atWindow(id));
const benchTools = [...new Set(onGrid.flatMap((id) => recipes[id].tools ?? []))], benchItems = [...new Set(onGrid.flatMap((id) => layoutsOf(id).flatMap(({ needs }) => needsList(needs).map(([item]) => item))))];

export const make = (tag: string, className = "", ...children: (Node | string)[]): HTMLElement => {
  const made = document.createElement(tag);
  if (className) made.className = className;
  made.append(...children);
  return made;
};
/** Ile czego trzeba, a ile gracz ma. */
export const need = (id: ItemId, have: number, wanted: number) => make("span", have >= wanted ? "need ok" : "need", `${items[id].icon} ${items[id].name} ${Math.min(have, 99)}/${wanted}`);
/** Półprodukt z siatki: gdy go brakuje, dotknięcie prowadzi do ułożenia go, a potem z powrotem. */
export const partChip = (button: GridView["button"], id: ItemId, have: number, wanted: number, go: (() => void) | null, ready = false): HTMLElement => {
  if (have >= wanted || !go) { const chip = need(id, have, wanted); if (ready) chip.classList.add("ok"); return chip; }
  const made = button(`make-${id}`, `${items[id].icon} ${items[id].name} ${have}/${wanted} 🔨`, go);
  made.className = ready ? "need part ok" : "need part";
  made.setAttribute("aria-label", `Zrób najpierw: ${items[id].name.toLowerCase()}, masz ${have} z ${wanted}`);
  return made;
};
export const reason = (problem: Rejection | null) => (problem === null || problem === "missingMaterials" || problem === "missingItem" ? "" : rejections[problem] ?? "");
export const steelChip = (s: GameState, wanted: number) => { const have = girdersNearby(s).length; return make("span", have >= wanted ? "need ok" : "need", `${stores.girder.icon} ${stores.girder.name} ${have}/${wanted}`); };
/** Mały rysunek układu w księdze. */
export const sketch = (layout: Layout) => {
  const made = make("div", "sketch", ...layout.cells.map((id) => make("i", "", id ? items[id].icon : "")));
  made.setAttribute("role", "img");
  made.setAttribute("aria-label", `Układ: ${[0, 1, 2].map((y) => layout.cells.slice(y * 3, y * 3 + 3).map((id) => (id ? items[id].name.toLowerCase() : "puste")).join(", ")).join("; ")}`);
  return made;
};

export interface GridView {
  body: HTMLElement;
  button(key: string, label: string, onClick: () => void): HTMLButtonElement;
  /** Rysuje okno jeszcze raz. */
  redraw(): void;
  problemOf(id: RecipeId, set: number): Rejection | null;
  /** `stay` znaczy, że to półprodukt i gracz wraca zaraz do siatki. */
  craft(id: RecipeId, set: number, stay: boolean): void;
  /** Wraca do księgi receptur. */
  book(): void;
  /** Czy tę rzecz da się zrobić w tym trybie gry. */
  allowed(id: RecipeId): boolean;
}
export interface Grid { draw(state: GameState): void; /** Czyści siatkę i pokazuje na niej wzór z księgi albo nic. */ lay(id: RecipeId | null, set?: number): void;
  /** Droga do półproduktu, który da się ułożyć na siatce. Po zrobieniu `wanted` sztuk siatka sama wraca do receptury `from`. Null, gdy tej rzeczy nie robi się na siatce. */
  detour(state: GameState, part: ItemId, wanted: number, from: RecipeId, set: number): (() => void) | null }

export function createGrid({ body, button, redraw: draw, problemOf, craft, book, allowed }: GridView): Grid {
  /** Siatka craftingu: dwa narzędzia i dziewięć pól. Wzór z księgi (`hint`) widać na niej jako cień. */
  const cells: (ItemId | null)[] = Array.from({ length: GRID.cells }, () => null), held: (ItemId | null)[] = Array.from({ length: GRID.tools }, () => null);
  let hint: RecipeId | null = null, hintSet = 0, picked: ItemId | null = null;
  /** Receptury, do których gracz wróci, gdy zrobi brakujące półprodukty. */
  let trail: { id: RecipeId; set: number; part: ItemId; wanted: number }[] = [];
  const isLoose = () => cells.every((id) => !id) && held.every((id) => !id);
  /** Kładzie na siatce cały wzór z tego, co gracz ma. */
  const fill = (s: GameState, id: RecipeId, set: number) => {
    cells.fill(null); held.fill(null); picked = null; hint = id; hintSet = set;
    (recipes[id].tools ?? []).filter((tool) => hasTool(s, tool)).slice(0, held.length).forEach((tool, i) => { held[i] = tool; });
    const have = new Map<ItemId, number>();
    layoutOf(id, set)?.cells.forEach((one, i) => { if (!one) return; const left = have.get(one) ?? countOwned(s, one); if (left > 0) { cells[i] = one; have.set(one, left - 1); } });
  };
  /** Receptura na półprodukt i ten jej zestaw, na który brakuje najmniej. */
  const wayTo = (s: GameState, part: ItemId): { id: RecipeId; set: number } | null => onGrid.filter((id) => { const { result } = recipes[id]; return result.kind === "item" && result.id === part && allowed(id) && knows(s, id); })
    .flatMap((id) => layoutsOf(id).map(({ needs, set }) => ({ id, set, lacks: needsList(needs).reduce((sum, [one, count]) => sum + Math.max(0, count - countOwned(s, one)), 0) + (recipes[id].tools ?? []).filter((tool) => !hasTool(s, tool)).length })))
    .sort((a, b) => a.lacks - b.lacks)[0] ?? null;
  const detour: Grid["detour"] = (s, part, wanted, from, set) => {
    const way = wayTo(s, part);
    // Tej samej rzeczy nie szuka się w kółko.
    if (!way || way.id === from || trail.some((one) => one.id === way.id)) return null;
    return () => { trail.push({ id: from, set, part, wanted }); fill(s, way.id, way.set); };
  };
  const drawGrid = (s: GameState) => {
    // Półprodukt gotowy: siatka wraca do poprzedniej receptury i układa ją z tego, co już jest.
    for (let last = trail.at(-1); last && countOwned(s, last.part) >= last.wanted; last = trail.at(-1)) { trail.pop(); fill(s, last.id, last.set); }
    const laid = (id: ItemId) => cells.filter((one) => one === id).length, left = (id: ItemId) => countOwned(s, id) - laid(id);
    // Czego już nie ma, to znika z siatki.
    cells.forEach((id, i) => { if (id && left(id) < 0) cells[i] = null; });
    held.forEach((id, i) => { if (id && !hasTool(s, id)) held[i] = null; });
    if (picked && left(picked) <= 0) picked = null;
    const pattern = hint ? layoutOf(hint, hintSet) : null, wanted = hint ? recipes[hint].tools ?? [] : [], ghosts = wanted.filter((id) => !held.includes(id));
    const field = (key: string, id: ItemId | null, ghost: ItemId | null, count: number, where: string, tap: () => void) => {
      const made = button(key, "", () => { tap(); draw(); }), shown = id ? standIn(s, id) : ghost;
      made.className = id ? "cell" : "cell ghost";
      made.append(make("span", "icon", shown ? items[shown].icon : ""), make("b", "", count > 1 ? `×${count}` : ""));
      made.setAttribute("aria-label", `${where}: ${id ? items[shown!].name : ghost ? `tu połóż: ${items[ghost].name}` : "puste"}`);
      return made;
    };
    const reading = readGrid(cells, held.filter((id) => id !== null)), match = reading.kind === "match" ? reading.layout : null, known = match && knows(s, match.id) && allowed(match.id), offset = match ? settledAt(cells) : 0;
    if (hint) body.append(make("p", "lead", `Wzór: ${madeBy(hint).icon} ${recipeName(hint)}. ${isLoose() ? "Dotykaj rzeczy na dole, a same trafią na swoje pola." : ""}`));
    else body.append(make("p", "lead", "Dotknij rzeczy na dole, a potem pól, na których ma leżeć. Dotknięcie pełnego pola ją zabiera. Rzecz z ręki też się liczy."));
    const before = trail.at(-1);
    if (before) body.append(button("grid-back", `← Wróć do: ${recipeName(before.id)}`, () => { trail.pop(); fill(s, before.id, before.set); draw(); }), make("p", "note fine", `Potrzebujesz: ${items[before.part].icon} ${items[before.part].name.toLowerCase()} ${Math.min(countOwned(s, before.part), before.wanted)}/${before.wanted}. Potem wrócisz do poprzedniej receptury.`));
    // Czego brakuje do wzoru. Półprodukt robi się od razu, jednym dotknięciem.
    const wants = hint ? needsList(layoutOf(hint, hintSet)?.needs ?? {}).filter(([id, count]) => countOwned(s, id) < count) : [];
    if (hint && wants.length) { const from = hint; body.append(make("div", "needs", ...wants.map(([id, count]) => { const go = detour(s, id, count, from, hintSet); return partChip(button, id, countOwned(s, id), count, go && (() => { go(); draw(); })); }))); }
    let ghost = 0;
    const isTool = (id: ItemId) => benchTools.includes(id), wantedAt = (slot: number) => ghosts[held.slice(0, slot).filter((one) => !one).length];
    const slots = held.map((id, i) => field(`hold-${i}`, id, id ? null : (ghosts[ghost++] ?? null), 1, `Narzędzie ${i + 1}`, () => {
      // Kamień bywa i materiałem, i narzędziem. Narzędziem zostaje dopiero, gdy gracz położy go na tym polu.
      const put = id ? null : picked && isTool(picked) ? picked : (wantedAt(i) ?? null);
      held[i] = put && hasTool(s, put) && !held.includes(put) ? put : null;
    }));
    const squares = cells.map((id, i) => field(`cell-${i}`, id, pattern?.cells[i] ?? null, match && known && id ? match.counts[i - offset]! : 1, `Pole ${i + 1}`, () => {
      const put = picked ?? pattern?.cells[i] ?? null;
      if (id) cells[i] = null;
      else if (put && left(put) > 0) cells[i] = put;
    }));
    body.append(make("div", "bench", make("div", "holds", make("small", "", "Narzędzia"), ...slots), make("div", "grid", ...squares)));
    const problem = match && known ? (needsList(match.needs).some(([id, count]) => countOwned(s, id) < count) ? "missingMaterials" : problemOf(match.id, match.set)) : null;
    const text = { empty: "Połóż coś na siatce.", nothing: "Z tego nic nie wyjdzie.", order: "To dobre rzeczy, ale ułóż je inaczej.", tools: "Układ się zgadza. Zmień narzędzia.", match: "" }[reading.kind];
    body.append(make("p", "outcome", match ? (known ? `${madeBy(match.id).icon} Wyjdzie: ${recipeName(match.id)}${recipes[match.id].count ? ` × ${recipes[match.id].count}` : ""}` : "🤔 Coś z tego będzie, ale jeszcze nie umiesz tego zrobić. Zajrzyj do kroków w księdze.") : text));
    if (match && known) {
      const { station, girders } = recipes[match.id], chips = needsList(match.needs).map(([id, count]) => need(id, countOwned(s, id), count));
      if (station) chips.push(make("span", atStation(s, station) ? "need ok" : "need", `${buildings[station].icon} ${buildings[station].name}`));
      if (girders) chips.push(steelChip(s, girders));
      body.append(make("div", "needs", ...chips));
      if (reason(problem)) body.append(make("p", "note", reason(problem)));
    }
    const go = button("grid-go", match && known && recipes[match.id].result.kind !== "item" ? "Zbuduj" : "Zrób", () => { if (match) craft(match.id, match.set, trail.length > 0); });
    go.disabled = !match || !known || problem !== null;
    const clear = button("grid-clear", hint ? "Bez wzoru" : "Zdejmij wszystko", () => { cells.fill(null); held.fill(null); hint = null; picked = null; trail = []; draw(); });
    clear.classList.add("plain");
    body.append(make("div", "ends", go, clear));
    const near = (list: readonly ItemId[], tools: boolean) => list.map((id) => {
      const ofHint = tools ? ghosts.includes(id) : ghosts.includes(id) || !!pattern?.cells.some((one, i) => one === id && !cells[i]), count = tools ? 1 : left(id);
      const made = button(`${tools ? "tool" : "item"}-${id}`, "", () => {
        if (tools) { const at = held.indexOf(id), free = held.indexOf(null); if (at >= 0) held[at] = null; else held[free < 0 ? held.length - 1 : free] = id; }
        else {
          const spot = pattern ? pattern.cells.findIndex((one, i) => one === id && !cells[i]) : -1;
          // Dotknięta rzecz zajmuje od razu wszystkie swoje pola we wzorze, a potem dopiero miejsce na narzędzie.
          const free = held.indexOf(null);
          if (spot >= 0) pattern!.cells.forEach((one, i) => { if (one === id && !cells[i] && left(id) > 0) cells[i] = id; });
          else if (free >= 0 && ghosts.includes(id)) held[free] = id;
          else picked = picked === id ? null : id;
        }
        draw();
      });
      made.className = ofHint ? "tile wanted" : "tile";
      made.setAttribute("aria-pressed", String(tools ? held.includes(id) : picked === id));
      const { icon, name } = items[tools ? standIn(s, id) : id];
      made.setAttribute("aria-label", `${tools ? "Narzędzie" : "Przedmiot"}: ${name}`);
      made.append(make("span", "icon", icon), make("b", "", count > 1 ? String(count) : ""), make("small", "", name));
      return made;
    });
    const tools = benchTools.filter((id) => hasTool(s, id) && !benchItems.includes(id)), things = benchItems.filter((id) => left(id) > 0);
    // Najpierw to, czego chce wzór.
    if (pattern) things.sort((a, b) => Number(pattern.cells.includes(b)) - Number(pattern.cells.includes(a)));
    body.append(make("h3", "", "Twoje narzędzia"), tools.length ? make("div", "tiles picks", ...near(tools, true)) : make("p", "lead", "Nie masz jeszcze narzędzi. Kamienne ostrze i nóż zrobisz bez nich."));
    body.append(make("h3", "", "Przedmioty"), things.length ? make("div", "tiles picks", ...near(things, false)) : make("p", "lead", "Nie masz nic, z czego da się coś zrobić."));
    body.append(button("grid-book", "📖 Wzory w księdze", () => { trail = []; book(); }));
  };
  return { draw: drawGrid, detour, lay(id, set = 0) { trail = []; hint = id; hintSet = set; if (id) { cells.fill(null); held.fill(null); picked = null; } } };
}
