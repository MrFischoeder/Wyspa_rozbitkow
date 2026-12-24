import { items, type ItemId } from "../game/data/items";
import { buildings, recipes, type RecipeId } from "../game/data/recipes";
import { planCraft } from "../game/crafting";
import { knows } from "../game/milestones";
import { needsList } from "../game/parts";
import type { GameState } from "../game/state";
import { atStation } from "../game/turn";
import { madeBy, recipeName, useVerb } from "../ui/hud";
import { isTogether } from "./isle";
import type { Wish } from "./protocol";

// Prosty plecak wspólnej wyspy: co gracz niesie i co może zrobić. Przyciski tylko wysyłają życzenia.

export interface Bag { open(): void; close(): void; isOpen(): boolean; update(state: GameState): void }

export function createBag(find: (id: string) => HTMLElement, ask: (wish: Wish) => void, facing: () => number): Bag {
  const panel = find("panel"), body = find("panel-body"), tabs = { bag: find("tab-bag"), craft: find("tab-craft") };
  let tab: keyof typeof tabs = "bag", state: GameState | null = null, drawn = "";
  const make = (tag: string, name: string, ...inside: (Node | string)[]) => { const one = document.createElement(tag); if (name) one.className = name; one.append(...inside); return one; };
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
    const seen = new Set<ItemId>();
    for (const { id } of s.inventory) {
      if (seen.has(id)) continue;
      seen.add(id);
      const { icon, name, restores, hold } = items[id], many = s.inventory.filter((one) => one.id === id).reduce((sum, one) => sum + one.quantity, 0);
      body.append(row(icon, many > 1 ? `${name} ×${many}` : name, [], [
        ...(restores ? [button(`eat-${id}`, useVerb(id), () => ask({ t: "eat", item: id }))] : []),
        ...(hold ? [button(`hold-${id}`, s.hand === id ? "Schowaj" : "Do ręki", () => ask({ t: "hold", item: id }))] : []),
        ...(many > 1 ? [button(`drop-one-${id}`, "Połóż 1", () => ask({ t: "drop", item: id, amount: 1 }), true)] : []),
        button(`drop-${id}`, many > 1 ? "Połóż wszystko" : "Połóż", () => ask({ t: "drop", item: id, amount: many }), true),
      ]));
    }
    body.append(make("p", "lead", "Położoną rzecz może podnieść druga osoba."));
  };
  const drawCraft = (s: GameState) => {
    const list = (Object.keys(recipes) as RecipeId[]).filter((id) => isTogether(id) && knows(s, id)).map((id) => {
      const { station, upgrades } = recipes[id], plan = planCraft(s, id), missing = needsList(plan.missing), place = (!station || atStation(s, station)) && (!upgrades || s.buildings.some((one) => one.id === upgrades));
      return { id, plan, missing, place, ready: place && !missing.length && !plan.tools.length };
    }).sort((a, b) => Number(b.ready) - Number(a.ready) || Number(b.place) - Number(a.place) || a.missing.length - b.missing.length);
    for (const { id, plan, missing, place, ready } of list) {
      const { station, upgrades } = recipes[id], at = station ?? upgrades;
      body.append(row(madeBy(id).icon, recipeName(id), [make("div", "needs",
        ...needsList(plan.spent).map(([one, count]) => make("span", "need ok", `${items[one].icon} ${items[one].name} ${count}`)),
        ...missing.map(([one, count]) => make("span", "need", `${items[one].icon} brakuje: ${items[one].name.toLowerCase()} ${count}`)),
        ...plan.tools.map((one) => make("span", "need", `${items[one].icon} ${items[one].name}`)),
        ...(!place && at ? [make("span", "need", `${buildings[at].icon} Stań obok: ${buildings[at].name.toLowerCase()}`)] : []))],
      ready ? [button(`craft-${id}`, recipes[id].result.kind === "building" ? "Zbuduj" : "Zrób", () => { ask({ t: "craft", recipe: id, turn: facing() }); close(); })] : []));
    }
  };
  const draw = () => {
    if (panel.hidden || !state) return;
    // Stan przychodzi co sekundę, a przerysowanie zabrałoby przycisk spod palca.
    const now = JSON.stringify([tab, state.inventory, state.hand, state.buildings.length, state.milestones.length, state.position && state.buildings.map((one) => Math.hypot(one.x - state!.position!.x, one.z - state!.position!.z) < 5)]);
    if (now === drawn) return;
    drawn = now;
    const top = body.scrollTop;
    for (const [id, one] of Object.entries(tabs)) one.setAttribute("aria-selected", String(id === tab));
    body.replaceChildren();
    if (tab === "bag") drawBag(state); else drawCraft(state);
    body.scrollTop = top;
  };
  const close = () => { panel.hidden = true; };
  for (const id of ["bag", "craft"] as const) tabs[id].addEventListener("click", () => { tab = id; body.scrollTop = 0; draw(); });
  find("panel-close").addEventListener("click", close);
  panel.addEventListener("click", (e) => { if (e.target === panel) close(); });
  return { open() { panel.hidden = false; drawn = ""; draw(); }, close, isOpen: () => !panel.hidden, update(next) { state = next; draw(); } };
}
