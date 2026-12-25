import { craft } from "../game/actions";
import { isMastered, layoutOf } from "../game/bench";
import { items, type ItemId } from "../game/data/items";
import { waters } from "../game/data/liquids";
import { buildings, recipes, type RecipeId } from "../game/data/recipes";
import { ownedNow, planCraft } from "../game/crafting";
import { knows } from "../game/milestones";
import { needsList } from "../game/parts";
import type { GameState } from "../game/state";
import { atStation, hasTool } from "../game/turn";
import { createGrid, heldIn, make, need, sketch } from "../ui/grid";
import { madeBy, recipeName, useVerb } from "../ui/hud";
import { isTogether } from "./isle";
import { countIn, packed } from "../game/effects";
import { inHand, isHeld } from "../game/hands";
import { drawPalms, gripLabel } from "../ui/palms";
import type { Wish } from "./protocol";

// Plecak wspólnej wyspy: co gracz niesie, co może zrobić (na tej samej siatce co w zwykłej grze) i zaproszenie dla drugiej osoby. Przyciski tylko wysyłają życzenia.

export interface Bag { open(): void; close(): void; isOpen(): boolean; update(state: GameState): void }

export function createBag(find: (id: string) => HTMLElement, ask: (wish: Wish) => void, facing: () => number, isleTab: () => Node[]): Bag {
  const panel = find("panel"), body = find("panel-body"), tabs = { bag: find("tab-bag"), craft: find("tab-craft"), isle: find("tab-isle") };
  let tab: keyof typeof tabs | "grid" = "bag", state: GameState | null = null, drawn = "";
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
    body.append(make("div", "grip", make("h3", "", "✋ W rękach"), drawPalms(s, { button, picked: null, hold: (id, side) => ask({ t: "hold", item: id ?? inHand(s, side)! }), pick: () => {} })));
    const seen = new Set<ItemId>(), inBag = packed(s);
    for (const { id } of inBag) {
      if (seen.has(id)) continue;
      seen.add(id);
      const { icon, name, restores, hold } = items[id], many = countIn(inBag, id);
      body.append(row(icon, many > 1 ? `${name} ×${many}` : name, waters.includes(id) ? [make("p", "", heldIn(s))] : [], [
        ...(restores ? [button(`eat-${id}`, useVerb(id), () => ask({ t: "eat", item: id }))] : []),
        ...(hold && !isHeld(s, id) ? [button(`hold-${id}`, gripLabel(id), () => ask({ t: "hold", item: id }))] : []),
        ...(many > 1 ? [button(`drop-one-${id}`, "Połóż 1", () => ask({ t: "drop", item: id, amount: 1 }), true)] : []),
        button(`drop-${id}`, many > 1 ? "Połóż wszystko" : "Połóż", () => ask({ t: "drop", item: id, amount: many }), true),
      ]));
    }
    body.append(make("p", "lead", "Położoną rzecz może podnieść druga osoba."));
  };
  const show = (next: typeof tab) => { tab = next; drawn = ""; body.scrollTop = 0; draw(); };
  const send = (id: RecipeId, set?: number) => { ask({ t: "craft", recipe: id, turn: facing(), ...(set !== undefined && { set }) }); close(); };
  const grid = createGrid({
    body, button, allowed: isTogether, craft: send, book: () => show("craft"),
    redraw() { drawn = ""; draw(); },
    problemOf(id, set) { const no = craft(state!, id, undefined, 1, set).events.find((e) => e.type === "actionRejected"); return no?.type === "actionRejected" ? no.reason : null; },
  });
  const drawCraft = (s: GameState) => {
    const bench = button("grid", "🔨 Siatka craftingu", () => { grid.lay(null); show("grid"); });
    body.append(make("p", "lead", "Kwadraty pokazują, jak ułożyć rzeczy na siatce. Co raz ułożysz, to oboje robicie potem jednym przyciskiem."), bench);
    const list = (Object.keys(recipes) as RecipeId[]).filter((id) => isTogether(id) && knows(s, id)).map((id) => {
      const { station, upgrades, requirements, or = [] } = recipes[id], plan = planCraft(s, id), missing = needsList(plan.missing), place = (!station || atStation(s, station)) && (!upgrades || s.buildings.some((one) => one.id === upgrades));
      // Zestaw, który jest w całości, a gdy nie ma żadnego, ten podstawowy.
      const sets = [requirements, ...or], set = Math.max(0, sets.findIndex((one) => needsList(one).every(([item, wanted]) => ownedNow(s, item) >= wanted)));
      return { id, plan, missing, place, needs: sets[set]!, set, ready: place && !missing.length && !plan.tools.length };
    }).sort((a, b) => Number(b.ready) - Number(a.ready) || Number(b.place) - Number(a.place) || a.missing.length - b.missing.length);
    const names = (all: readonly [ItemId, number][]) => all.map(([one, count]) => `${items[one].icon} ${items[one].name.toLowerCase()} ${count}`).join(", ");
    for (const { id, plan, missing, place, needs, set, ready } of list) {
      const { station, upgrades, result, tools = [], purpose } = recipes[id], at = station ?? upgrades, learnt = isMastered(s, id), layout = layoutOf(id, set);
      const between = plan.steps.slice(0, -1).map(({ id: step, times }): [ItemId, number] => [recipes[step].result.id as ItemId, times * (recipes[step].count ?? 1)]);
      const note = missing.length ? `Nazbieraj: ${names(missing)}.` : between.length ? (learnt ? `Brakujące zrobi się samo: ${names(between)}.` : `Najpierw zrób osobno: ${names(between)}. Masz na to materiały.`) : "";
      const made = row(madeBy(id).icon, recipeName(id), [
        ...(purpose ? [make("p", "", purpose)] : []),
        make("div", "needs", ...needsList(needs).map(([one, wanted]) => { const chip = need(one, ownedNow(s, one), wanted); if (learnt && !missing.length) chip.classList.add("ok"); return chip; }),
          ...tools.map((one) => make("span", hasTool(s, one) ? "need ok" : "need", `${items[one].icon} ${items[one].name}`)),
          ...(at ? [make("span", place ? "need ok" : "need", `${buildings[at].icon} Stań obok: ${buildings[at].name.toLowerCase()}`)] : [])),
        ...(note ? [make("p", learnt && !missing.length ? "note fine" : "note", note)] : []),
        ...(layout ? [sketch(layout)] : []),
      ], learnt ? (ready ? [button(`craft-${id}`, result.kind === "building" ? "Zbuduj" : "Zrób", () => send(id))] : []) : [button(`lay-${id}`, "Ułóż", () => { grid.lay(id, set); show("grid"); })]);
      body.append(made);
    }
  };
  const draw = () => {
    if (panel.hidden || !state) return;
    // Stan przychodzi co sekundę, a przerysowanie zabrałoby przycisk spod palca.
    const now = JSON.stringify([tab, tab === "isle" && isleTab().map((one) => one.textContent), state.inventory, state.hand, state.offhand, state.buildings.length, state.milestones.length, state.mastered.length, state.position && state.buildings.map((one) => Math.hypot(one.x - state!.position!.x, one.z - state!.position!.z) < 5)]);
    if (now === drawn) return;
    drawn = now;
    const top = body.scrollTop;
    for (const [id, one] of Object.entries(tabs)) one.setAttribute("aria-selected", String(id === (tab === "grid" ? "craft" : tab)));
    body.replaceChildren();
    if (tab === "bag") drawBag(state); else if (tab === "craft") drawCraft(state); else if (tab === "grid") grid.draw(state); else body.append(...isleTab());
    body.scrollTop = top;
  };
  const close = () => { panel.hidden = true; };
  for (const id of ["bag", "craft", "isle"] as const) tabs[id].addEventListener("click", () => show(id));
  find("panel-close").addEventListener("click", close);
  panel.addEventListener("click", (e) => { if (e.target === panel) close(); });
  return { open() { panel.hidden = false; drawn = ""; draw(); }, close, isOpen: () => !panel.hidden, update(next) { state = next; draw(); } };
}
