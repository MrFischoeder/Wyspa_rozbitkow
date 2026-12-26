import { craft } from "../game/actions";
import { isMastered, layoutOf } from "../game/bench";
import { items, type ItemId } from "../game/data/items";
import { kindsIn, level, lookOf, pileKey, pileName, piles } from "../ui/piles";
import { buildings, recipes, type RecipeId } from "../game/data/recipes";
import { atWindow, benchFor, ownedNow, planCraft } from "../game/crafting";
import { knows } from "../game/milestones";
import { needsList } from "../game/parts";
import type { GameState } from "../game/state";
import { atStation, hasTool, standIn, standsIn } from "../game/effects";
import { inPot } from "../game/kettle";
import { toRoast } from "../game/cooking";
import { createGrid, make, partChip, sketch } from "../ui/grid";
import { createSearch, MOST_USES, search } from "../ui/search";
import { madeBy, recipeName, useVerb } from "../ui/hud";
import { footprints, isTogether } from "./isle";
import { stowed } from "../game/bins";
import { createStation, isStation } from "../ui/station";
import { splittable } from "../game/storage";
import { conditionOf, wearsOut } from "../game/upkeep";
import { inHand, sideOf, slings } from "../game/hands";
import { drawPalms, freeSides, gripLabel } from "../ui/palms";
import { drawWardrobe } from "../ui/wardrobe";
import { airText } from "../game/air";
import type { Wish } from "./protocol";

// Plecak wspólnej wyspy: co gracz niesie, co może zrobić (na tej samej siatce co w zwykłej grze) i zaproszenie dla drugiej osoby. Przyciski tylko wysyłają życzenia.

export interface Bag { open(): void; /** Otwiera okno stanowiska obok. */ atWork(): void; close(): void; isOpen(): boolean; update(state: GameState): void }

/** Stanowisko, przy którym stoi gracz: numer budowli albo -1. */
export const stationNear = ({ buildings: all, position }: GameState): number => (position ? all.map((one, index) => ({ index, away: Math.hypot(one.x - position.x, one.z - position.z) - (footprints[one.id] ?? 1), ok: isStation(one.id) })).filter(({ ok, away }) => ok && away <= 1.6).sort((a, b) => a.away - b.away)[0]?.index ?? -1 : -1);

export function createBag(find: (id: string) => HTMLElement, ask: (wish: Wish) => void, facing: () => number, isleTab: () => Node[]): Bag {
  const panel = find("panel"), body = find("panel-body"), tabs = { bag: find("tab-bag"), clothes: find("tab-clothes"), craft: find("tab-craft"), isle: find("tab-isle") };
  let tab: keyof typeof tabs | "grid" | "station" = "bag", state: GameState | null = null, drawn = "";
  const button = (key: string, label: string, run: () => void, plain = false) => {
    const one = make("button", plain ? "do plain" : "do", label) as HTMLButtonElement;
    one.type = "button";
    one.dataset.key = key;
    one.addEventListener("click", run);
    return one;
  };
  const row = (icon: string, title: string, inside: Node[], side: Node[]) => make("div", "row", make("span", "icon", icon), make("div", "about", make("h4", "", title), ...inside), make("div", "side", ...side));
  const drawBag = (s: GameState) => {
    if (!s.inventory.length) body.append(make("p", "lead", "Plecak jest pusty. Zbieraj patyki, kamienie i liście."));
    body.append(make("div", "grip", make("h3", "", "✋ W rękach"), drawPalms(s, { button, picked: null, hold: (id, side) => ask({ t: "hold", item: id ?? inHand(s, side)!, side }), pick: () => {}, unsling: () => ask({ t: "sling", index: -1 }) })));
    for (const pile of piles(stowed(s))) {
      const { id, count, wet, inside } = pile, { icon, restores } = items[id], key = pileKey(pile), own = pile.apart !== undefined ? { apart: pile.apart } : {}, side = { ...(wet && { wet }), ...own }, worn = pile.slot && wearsOut(id) && items[id].stack === 1 ? ` · stan ${Math.max(1, Math.floor(conditionOf(pile.slot)))}/100` : "";
      body.append(row(pile.slot?.make ? lookOf(id, pile.slot.make).icon : icon, `${pileName(pile)}${count > 1 ? ` ×${count}` : ""}${worn}`, wet ? [make("p", "", `W środku: ${level(pile)}.`)] : [], [
        ...(restores ? [button(pile.apart === undefined ? `eat-${id}` : `eat-${key}`, useVerb(id), () => ask({ t: "eat", item: id, ...own }))] : []),
        ...kindsIn(inside).map((kind) => button(`eat-${kind}`, useVerb(kind), () => ask({ t: "eat", item: kind }))),
        // Z kilku noży w różnym stanie gracz wskazuje ten, który chce wziąć.
        ...(count > 1 && items[id].stack === 1 && wearsOut(id) ? s.inventory.flatMap((slot, index) => (slot.id !== id || slot.apart !== undefined || slot.held || slot.back ? [] : [button(`hold-${key}-${index}`, `${gripLabel(sideOf(id))} · stan ${Math.max(1, Math.floor(conditionOf(slot)))}`, () => ask({ t: "hold", item: id, side: sideOf(id), index }))])) : freeSides(s, id).map((hand) => button(hand === sideOf(id) ? `hold-${key}` : `hold-left-${key}`, gripLabel(hand), () => ask({ t: "hold", item: id, side: hand, ...own })))),
        ...(slings(id) ? [button(`sling-${key}`, "🎒 Na plecy", () => ask({ t: "sling", index: s.inventory.findIndex((one) => one.id === id && one.apart === pile.apart && !one.back) }))] : []),
        ...(count > 1 ? [button(`drop-one-${key}`, "Połóż 1", () => ask({ t: "drop", item: id, amount: 1, ...side }), true)] : []),
        ...(pile.slot?.make ? [] : own.apart !== undefined ? [button(`unite-${key}`, "Na wspólny stos", () => ask({ t: "unite", item: id, apart: own.apart! }), true)] : count > 1 && splittable(id) ? [button(`split-${key}`, "Wydziel 1", () => ask({ t: "split", item: id }), true)] : []),
        button(`drop-${key}`, count > 1 ? "Połóż wszystko" : "Połóż", () => ask({ t: "drop", item: id, amount: count, ...side }), true),
      ]));
    }
    body.append(make("p", "lead", "Położoną rzecz może podnieść druga osoba."));
  };
  const drawClothes = (s: GameState) => body.append(...drawWardrobe(s, {
    button, row: (icon, title, text, side) => row(icon, title, text ? [make("p", "", text)] : [], side),
    stateOf: (slot) => (slot.id === "airTank" ? airText([slot]) : wearsOut(slot.id) ? `stan ${Math.max(1, Math.floor(conditionOf(slot)))}` : ""),
    putOn: (index) => ask({ t: "wear", index }), takeOff: (slot) => ask({ t: "unwear", slot }), hold: (id) => ask({ t: "hold", item: id ?? s.offhand!, side: "left" }),
    packs: { own: [], near: [] }, redraw: () => { drawn = ""; draw(); },
  }));
  const show = (next: typeof tab) => { tab = next; drawn = ""; body.scrollTop = 0; draw(); };
  const send = (id: RecipeId, set?: number, stay = false) => { ask({ t: "craft", recipe: id, turn: facing(), ...(set !== undefined && { set }) }); if (!stay) close(); };
  /** Najbliższe stanowisko z własnym oknem. */
  const station = createStation({
    body, button, allowed: isTogether, redraw() { drawn = ""; draw(); }, here: () => (state ? stationNear(state) : -1),
    problemOf(id, set) { const no = craft(state!, id, undefined, 1, set).events.find((e) => e.type === "actionRejected"); return no?.type === "actionRejected" ? no.reason : null; },
    craft: (id, set) => send(id, set), feed: (index, log, count) => ask({ t: "feed", index, log, count }), pot: (index, job) => ask({ t: "pot", index, job }), roast() { const raw = toRoast(state!); if (raw) ask({ t: "roast", item: raw }); close(); }, grab: (id) => ask({ t: "hold", item: id }), lay: (id) => { grid.lay(id); show("grid"); }, light: (index) => { ask({ t: "light", index }); close(); },
    detour: (_, part) => { const way = benchFor(part); return way ? () => { grid.lay(way); show("grid"); } : null; },
  });
  const grid = createGrid({
    body, button, allowed: isTogether, craft: send, book: () => show("craft"),
    redraw() { drawn = ""; draw(); },
    problemOf(id, set) { const no = craft(state!, id, undefined, 1, set).events.find((e) => e.type === "actionRejected"); return no?.type === "actionRejected" ? no.reason : null; },
  });
  const drawCraft = (s: GameState) => {
    body.append(seek.bar, shelf);
    fillCraft(s);
  };
  /** Robi się to w oknie stanowiska albo w garnku na ogniu, a nie z księgi. */
  const windowed = (id: RecipeId) => atWindow(id) || (inPot(id) && recipes[id].category === "food");
  const inPlace = (s: GameState, id: RecipeId) => { const at = s.buildings[stationNear(s)]?.id, { station: wanted } = recipes[id]; return at !== undefined && wanted !== undefined && (at === wanted || (inPot(id) && standsIn([{ id: at }], wanted))); };
  const shelf = make("div", "found"), seek = createSearch(() => { body.scrollTop = 0; if (state) fillCraft(state); });
  const fillCraft = (s: GameState) => {
    const bench = button("grid", "🔨 Siatka craftingu", () => { grid.lay(null); show("grid"); }), found = search(seek.text(), (id) => isTogether(id) && knows(s, id));
    const wanted = found && [...found.exact, ...found.parts, ...found.uses.slice(0, MOST_USES)];
    shelf.replaceChildren();
    if (wanted && !wanted.length) shelf.append(make("p", "lead", "Nic takiego nie ma w księdze wspólnej wyspy. Wpisz krótsze słowo, na przykład „nóż” albo „ogień”."));
    if (!wanted) shelf.append(make("p", "lead", "Kwadraty pokazują, jak ułożyć rzeczy na siatce. Co raz ułożysz, to oboje robicie potem jednym przyciskiem."), bench);
    const list = (wanted ?? (Object.keys(recipes) as RecipeId[]).filter((id) => isTogether(id) && knows(s, id))).map((id) => {
      const { station, upgrades, requirements, or = [] } = recipes[id], plan = planCraft(s, id), missing = needsList(plan.missing), place = (!station || atStation(s, station)) && (!upgrades || s.buildings.some((one) => one.id === upgrades));
      // Zestaw, który jest w całości, a gdy nie ma żadnego, ten podstawowy.
      const sets = [requirements, ...or], set = Math.max(0, sets.findIndex((one) => needsList(one).every(([item, wanted]) => ownedNow(s, item) >= wanted)));
      return { id, plan, missing, place, needs: sets[set]!, set, ready: place && !missing.length && !plan.tools.length };
    });
    if (!wanted) list.sort((a, b) => Number(b.ready) - Number(a.ready) || Number(b.place) - Number(a.place) || a.missing.length - b.missing.length);
    const names = (all: readonly [ItemId, number][]) => all.map(([one, count]) => `${items[one].icon} ${items[one].name.toLowerCase()} ${count}`).join(", ");
    for (const { id, plan, missing, place, needs, set, ready } of list) {
      const { station: station_, upgrades, requirements, or = [], result, tools = [], purpose } = recipes[id], at = station_ ?? upgrades, learnt = isMastered(s, id), layout = layoutOf(id, set);
      const between = plan.steps.slice(0, -1).map(({ id: step, times }): [ItemId, number] => [recipes[step].result.id as ItemId, times * (recipes[step].count ?? 1)]);
      const note = missing.length ? `Nazbieraj: ${names(missing)}.` : between.length ? (learnt ? `Brakujące zrobi się samo: ${names(between)}.` : `Najpierw zrób osobno: ${names(between)}. Masz na to materiały.`) : "";
      const made = row(madeBy(id).icon, recipeName(id), [
        ...(purpose ? [make("p", "", purpose)] : []),
        make("div", "needs", ...needsList(needs).map(([one, wanted]) => { const go = layout && !atWindow(id) ? grid.detour(s, one, wanted, id, set) : null; return partChip(button, one, ownedNow(s, one), wanted, go && (() => { grid.lay(null); go(); show("grid"); }), learnt && !missing.length); }),
          ...tools.map((one) => make("span", hasTool(s, one) ? "need ok" : "need", `${items[standIn(s, one)].icon} ${items[standIn(s, one)].name}`)),
          ...(at ? [make("span", place ? "need ok" : "need", `${buildings[at].icon} Stań obok: ${buildings[at].name.toLowerCase()}`)] : [])),
        ...(wanted && or.length ? [make("p", "", `Albo zamiast tego: ${[requirements, ...or].filter((one) => one !== needs).map((one) => names(needsList(one))).join("; ")}.`)] : []),
        ...(note ? [make("p", learnt && !missing.length ? "note fine" : "note", note)] : []),
        ...(layout && !atWindow(id) ? [sketch(layout)] : []),
      ], windowed(id) ? (inPlace(s, id) ? [button(`at-${id}`, "Przejdź", () => { station.open(id); show("station"); })] : []) : learnt ? (ready ? [button(`craft-${id}`, result.kind === "building" ? "Zbuduj" : "Zrób", () => send(id))] : []) : [button(`lay-${id}`, "Ułóż", () => { grid.lay(id, set); show("grid"); })]);
      shelf.append(made);
    }
  };
  const draw = () => {
    if (panel.hidden || !state) return;
    // Stan przychodzi co sekundę, a przerysowanie zabrałoby przycisk spod palca.
    const now = JSON.stringify([tab, tab === "isle" && isleTab().map((one) => one.textContent), state.inventory, state.hand, state.offhand, state.buildings.map((one) => [one.id, one.cold, Math.round((one.fuel ?? 0) / 30), one.pot && [one.pot.inside, one.pot.dish, !one.pot.left]]), state.milestones.length, state.mastered.length, state.position && state.buildings.map((one) => Math.hypot(one.x - state!.position!.x, one.z - state!.position!.z) < 5)]);
    if (tab === "station" && drawn && station.tick(state)) return;
    if (now === drawn) return;
    drawn = now;
    // Póki gracz pisze, zmieniają się tylko wyniki, żeby klawiatura nie znikała.
    if (tab === "craft" && seek.typing()) return fillCraft(state);
    const top = body.scrollTop;
    for (const [id, one] of Object.entries(tabs)) one.setAttribute("aria-selected", String(id === (tab === "grid" || tab === "station" ? "craft" : tab)));
    body.replaceChildren();
    if (tab === "bag") drawBag(state); else if (tab === "clothes") drawClothes(state); else if (tab === "craft") drawCraft(state); else if (tab === "grid") grid.draw(state); else if (tab === "station") station.draw(state); else body.append(...isleTab());
    body.scrollTop = top;
  };
  const close = () => { panel.hidden = true; };
  for (const id of ["bag", "craft", "isle"] as const) tabs[id].addEventListener("click", () => show(id));
  find("panel-close").addEventListener("click", close);
  panel.addEventListener("click", (e) => { if (e.target === panel) close(); });
  return { atWork() { station.open(); tab = "station"; this.open(); }, open() { if (tab === "station" && state && stationNear(state) < 0) tab = "bag"; panel.hidden = false; drawn = ""; draw(); }, close, isOpen: () => !panel.hidden, update(next) { state = next; draw(); } };
}
