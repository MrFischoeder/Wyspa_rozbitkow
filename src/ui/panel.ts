import { raftFoodNeeded } from "../game/actions";
import { RAFT, raftMaterials, type RaftMaterial } from "../game/data/balance";
import { items, type ItemId } from "../game/data/items";
import { buildings, recipes, type Recipe, type RecipeId } from "../game/data/recipes";
import { zoneAt } from "../game/data/zones";
import type { GameState } from "../game/state";
import { countItem, type Rejection } from "../game/turn";
import { duration, rejections, useVerb } from "./hud";

/** Co panel może zlecić grze. */
export interface PanelActions {
  /** Powód, dla którego czegoś nie da się teraz zrobić, albo null. */
  craftProblem(id: RecipeId): Rejection | null;
  craft(id: RecipeId): void;
  supply(id: RaftMaterial): void;
  supplyProblem(id: RaftMaterial): Rejection | null;
  packFood(id: ItemId): void;
  packProblem(id: ItemId): Rejection | null;
  launch(): void;
  launchProblem(): Rejection | null;
  eat(id: ItemId): void;
  drop(id: ItemId): void;
  rest(): void;
  restProblem(): Rejection | null;
  restHeals(): number;
  newGame(): void;
}

export interface Panel {
  isOpen(): boolean;
  open(): void;
  close(): void;
  /** Odświeża treść, jeśli panel jest otwarty. */
  update(state: GameState): void;
}

type Tab = "craft" | "raft" | "bag";
const groups: readonly [Recipe["category"], string][] = [["tools", "Narzędzia"], ["building", "Obóz"], ["food", "Jedzenie"]];

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  if (className) made.className = className;
  made.append(...children);
  return made;
}

export function createPanel(find: (id: string) => HTMLElement, actions: PanelActions): Panel {
  const root = find("panel"), body = find("panel-body");
  let tab: Tab = "craft", state: GameState | null = null;
  /** Przycisk, który czeka na drugie dotknięcie. */
  let asked: string | null = null;

  const button = (key: string, label: string, onClick: () => void, problem: Rejection | null = null) => {
    const made = make("button", "do", label);
    made.type = "button";
    made.dataset.key = key;
    made.disabled = problem !== null;
    made.addEventListener("click", () => { asked = null; onClick(); });
    return made;
  };
  /** Nieodwracalne rzeczy wymagają drugiego dotknięcia. */
  const careful = (key: string, label: string, question: string, onClick: () => void) => {
    const sure = asked === key;
    const made = button(key, sure ? question : label, () => {
      if (sure) return onClick();
      asked = key;
      draw();
    });
    made.classList.add("plain");
    made.classList.toggle("sure", sure);
    return made;
  };
  const need = (id: ItemId, have: number, wanted: number) => {
    const chip = make("span", have >= wanted ? "need ok" : "need", `${items[id].icon} ${items[id].name} ${Math.min(have, 99)}/${wanted}`);
    return chip;
  };
  const row = (icon: string, title: string, text: string, needs: Node[], side: Node[], note = "") => {
    const about = make("div", "about", make("h4", "", title));
    if (text) about.append(make("p", "", text));
    if (needs.length) about.append(make("div", "needs", ...needs));
    if (note) about.append(make("p", "note", note));
    return make("div", "row", make("span", "icon", icon), about, make("div", "side", ...side));
  };
  /** Brak materiałów widać już po liczbach, więc go nie powtarzamy. */
  const reason = (problem: Rejection | null) => (problem === null || problem === "missingMaterials" || problem === "missingItem" ? "" : rejections[problem] ?? "");

  const drawCraft = (s: GameState) => {
    for (const [category, title] of groups) {
      body.append(make("h3", "", title));
      for (const id of Object.keys(recipes) as RecipeId[]) {
        const recipe = recipes[id];
        if (recipe.category !== category) continue;
        const { name, icon } = recipe.result.kind === "item" ? items[recipe.result.id] : buildings[recipe.result.id];
        const owned = recipe.result.kind === "item" && items[recipe.result.id].category === "tool" ? countItem(s, recipe.result.id) : 0;
        const problem = actions.craftProblem(id);
        const needs = (Object.entries(recipe.requirements) as [ItemId, number][]).map(([item, wanted]) => need(item, countItem(s, item), wanted));
        const make_ = button(id, recipe.category === "building" ? "Zbuduj" : recipe.category === "food" ? "Ugotuj" : "Zrób", () => actions.craft(id), problem);
        make_.setAttribute("aria-label", `${make_.textContent}: ${name}`);
        body.append(row(icon, owned > 0 ? `${name} (masz)` : name, recipe.purpose, needs, [make_, make("small", "", duration(recipe.minutes))], reason(problem)));
      }
      if (category === "building") {
        const problem = actions.restProblem();
        const rest = button("rest", "Odpocznij", actions.rest, problem);
        body.append(row("💤", "Odpoczynek", `Zdrowie +${actions.restHeals()}. Przy schronieniu leczy dwa razy lepiej.`, [], [rest, make("small", "", duration(120))], reason(problem)));
      }
    }
  };
  const drawRaft = (s: GameState) => {
    body.append(make("p", "lead", s.raft.place
      ? `Tratwa czeka: ${zoneAt(s.raft.place.zone).name}. Przynoś tam materiały i zapas jedzenia. Do odpłynięcia potrzebne są też trzy narzędzia.`
      : "Tratwa to sposób, żeby wrócić do domu. Zacznij ją budować na plaży, przy samej wodzie. Materiały odkładasz po trochu."));
    for (const id of raftMaterials) {
      const problem = actions.supplyProblem(id);
      const done = s.raft[id] >= RAFT.materials[id];
      body.append(row(items[id].icon, `${items[id].name} ${s.raft[id]}/${RAFT.materials[id]}`, done ? "Gotowe." : `W ekwipunku: ${countItem(s, id)}.${id === "tar" ? " Smoły szukaj w jaskiniach i ruinach." : ""}`, [],
        done ? [] : [button(`supply-${id}`, "Dołóż", () => actions.supply(id), problem)], done ? "" : reason(problem)));
    }
    const durable = (Object.keys(items) as ItemId[]).filter((id) => items[id].restores?.hunger && !items[id].spoils), held = durable.filter((id) => countItem(s, id) > 0);
    const wantedFood = raftFoodNeeded(s), packed = s.raft.food >= wantedFood, far = held.map(actions.packProblem).find((problem) => problem !== null) ?? null;
    body.append(row("🧺", `Zapas na drogę ${s.raft.food}/${wantedFood}`, packed ? "Gotowe." : `${durable.map((id) => `${items[id].name} daje ${items[id].restores!.hunger}`).join(", ")}. Świeże ryby i jagody się psują.`, [],
      packed ? [] : held.map((id) => {
        const pack = button(`pack-${id}`, `${items[id].icon} Zapakuj`, () => actions.packFood(id), actions.packProblem(id));
        pack.setAttribute("aria-label", `Zapakuj: ${items[id].name}`);
        return pack;
      }), packed ? "" : reason(far)));
    body.append(row("🧰", "Narzędzia", "Muszą być w ekwipunku. Nie zużywają się.", RAFT.tools.map((id) => need(id, countItem(s, id), 1)), []));
    const problem = actions.launchProblem(), go = button("launch", "⛵ Odpłyń z wyspy", actions.launch, problem);
    go.classList.add("wide");
    body.append(go);
    if (reason(problem)) body.append(make("p", "note", reason(problem)));
  };
  const drawBag = (s: GameState) => {
    if (s.inventory.length === 0) body.append(make("p", "lead", "Nic nie masz przy sobie."));
    s.inventory.forEach(({ id, quantity }, index) => {
      const { name, icon, restores, stackable, purpose, spoils } = items[id];
      const gains = restores ? [restores.hunger && `sytość +${restores.hunger}`, restores.thirst && `napojenie +${restores.thirst}`, restores.health && `zdrowie +${restores.health}`].filter(Boolean).join(", ") + (spoils ? ". Zepsuje się w nocy." : "") : purpose ?? "";
      const side = [careful(`drop-${id}-${index}`, "Wyrzuć", "Na pewno?", () => actions.drop(id))];
      if (restores) side.unshift(button(`eat-${id}`, useVerb(id), () => actions.eat(id)));
      body.append(row(icon, !stackable ? name : `${name} × ${quantity}`, gains, [], side));
    });
    body.append(make("h3", "", "Gra"), make("p", "lead", "Gra zapisuje się sama w tej przeglądarce. Możesz zamknąć stronę i wrócić później."));
    const again = careful("new-game", "Nowa gra", "Na pewno? Obecna gra przepadnie.", actions.newGame);
    again.classList.add("wide");
    body.append(again);
  };

  function draw(): void {
    if (!state) return;
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.key : undefined, top = body.scrollTop;
    for (const name of ["craft", "raft", "bag"] as const) find(`tab-${name}`).setAttribute("aria-selected", String(name === tab));
    body.setAttribute("aria-labelledby", `tab-${tab}`);
    body.replaceChildren();
    ({ craft: drawCraft, raft: drawRaft, bag: drawBag })[tab](state);
    body.scrollTop = top;
    if (focused) body.querySelector<HTMLElement>(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  }
  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    asked = null;
    find("craft-open").focus({ preventScroll: true });
  };
  for (const name of ["craft", "raft", "bag"] as const) find(`tab-${name}`).addEventListener("click", () => {
    tab = name;
    asked = null;
    body.scrollTop = 0;
    draw();
  });
  find("panel-close").addEventListener("click", close);
  root.addEventListener("click", (e) => { if (e.target === root) close(); });
  window.addEventListener("keydown", (e) => { if (e.code === "Escape") close(); });
  return {
    isOpen: () => !root.hidden,
    open() {
      root.hidden = false;
      draw();
      find("panel-close").focus({ preventScroll: true });
    },
    close,
    update(next) {
      state = next;
      if (!root.hidden) draw();
    },
  };
}
