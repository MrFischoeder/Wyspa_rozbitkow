import { boatTypes, type BoatId } from "../game/data/boats";
import { items, type ItemId } from "../game/data/items";
import { buildings, recipes, type Recipe, type RecipeId } from "../game/data/recipes";
import { zoneAt, zoneCenter } from "../game/data/zones";
import { boatNearby, provisionsNeeded, yardHere } from "../game/sailing";
import type { GameState } from "../game/state";
import { countItem, type Rejection } from "../game/turn";
import type { Point } from "../world/hex";
import { createChart } from "./chart";
import { duration, rejections, useVerb } from "./hud";

/** Co panel może zlecić grze. */
export interface PanelActions {
  /** Miejsca nad wrakami na mapie morza. */
  wrecks: readonly Point[];
  /** Powód, dla którego czegoś nie da się teraz zrobić, albo null. */
  craftProblem(id: RecipeId): Rejection | null;
  craft(id: RecipeId): void;
  /** Otwiera plan domu: nowego albo tego obok. */
  planHouse(): void;
  planProblem(): Rejection | null;
  /** Dom, przy którym stoi gracz: ile części już stoi. */
  houseHere(): { built: number; all: number } | null;
  startBoat(id: BoatId): void;
  startProblem(id: BoatId): Rejection | null;
  supply(id: ItemId): void;
  supplyProblem(id: ItemId): Rejection | null;
  dismantle(): void;
  dismantleProblem(): Rejection | null;
  repair(): void;
  repairProblem(): Rejection | null;
  packFood(id: ItemId): void;
  packProblem(id: ItemId): Rejection | null;
  sailHome(): void;
  homeProblem(): Rejection | null;
  eat(id: ItemId): void;
  drop(id: ItemId): void;
  rest(): void;
  restProblem(): Rejection | null;
  restGains(): { health: number; energy: number };
  newGame(): void;
}

export interface Panel {
  isOpen(): boolean;
  open(): void;
  close(): void;
  /** Odświeża treść, jeśli panel jest otwarty. */
  update(state: GameState): void;
}

/** Gdzie szukać rzadkich materiałów. */
const sources: Partial<Record<ItemId, string>> = { tar: " Smoły szukaj w jaskiniach i ruinach.", hardwood: " Rośnie na Wyspie Mahoniowej.", sailcloth: " Leży w hiszpańskich fortach i we wrakach." };

type Tab = "craft" | "boats" | "bag";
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
        const here = actions.houseHere(), blocked = actions.planProblem(), plan = button("house", here ? "Przebuduj" : "Narysuj plan", actions.planHouse, blocked);
        body.append(row("🏠", here ? `Twój dom ${here.built}/${here.all}` : "Dom", here ? (here.built < here.all ? "Stań obok i buduj dużym przyciskiem." : "Możesz dodać pokoje, ściany albo piętro.") : "Pokoje, ściany i piętro według twojego planu. W zamkniętym domu śpisz bezpiecznie.", [], [plan], reason(blocked)));
        const problem = actions.restProblem();
        const rest = button("rest", "Odpocznij", actions.rest, problem);
        body.append(row("💤", "Odpoczynek", `Energia +${actions.restGains().energy}, zdrowie +${actions.restGains().health}. Przy schronieniu działa lepiej, a sen jeszcze lepiej.`, [], [rest, make("small", "", duration(120))], reason(problem)));
      }
    }
  };
  const chart = createChart(true);
  chart.mark(actions.wrecks);
  /** Cecha łodzi jako pasek, w porównaniu z najlepszą. */
  const trait = (label: string, value: number, best: number) => {
    const bar = make("i"), fill = make("b");
    fill.style.width = `${Math.round((value / best) * 100)}%`;
    bar.append(fill);
    return make("div", "trait", make("span", "", label), bar);
  };
  const best = (pick: "hull" | "speed" | "turning") => Math.max(...Object.values(boatTypes).map((type) => type[pick]));
  const drawBoats = (s: GameState) => {
    const near = boatNearby(s);
    if (s.boats.length + s.yards.filter((other) => other !== yardHere(s)).length > 0) body.append(make("h3", "", "Twoje łodzie"));
    s.boats.forEach((boat, index) => {
      const { name, icon, hull } = boatTypes[boat.id], here = near?.index === index, problem = here ? actions.repairProblem() : null;
      const where = s.sailing === index ? "Właśnie nią płyniesz." : here ? "Stoi obok." : `Czeka: ${zoneAt(boat.zone).name}.`;
      body.append(row(icon, name, `${where} Kadłub ${Math.ceil(boat.hull)}/${hull}.${here && boat.hull < hull ? " Naprawa zużywa 1 drewno." : ""}`, [], here && boat.hull < hull ? [button("repair", "Napraw", actions.repair, problem)] : [], problem === "missingItem" ? "Brakuje drewna." : ""));
    });
    for (const other of s.yards) if (other !== yardHere(s)) body.append(row("🚧", `${boatTypes[other.boat].name} w budowie`, `Czeka: ${zoneAt(other.place.zone).name}.`, [], []));
    const ship = boatNearby(s, true);
    if (ship) drawHome(s, ship.boat.food);
    const yard = yardHere(s);
    if (yard) {
      const { boat, place, stored } = yard, type = boatTypes[boat];
      body.append(make("h3", "", `W budowie: ${type.name}`), make("p", "lead", `Miejsce budowy: ${zoneAt(place.zone).name}. Przynoś tam materiały.`));
      for (const [id, wanted] of Object.entries(type.materials) as [ItemId, number][]) {
        const has = stored[id] ?? 0, done = has >= wanted, problem = actions.supplyProblem(id);
        body.append(row(items[id].icon, `${items[id].name} ${has}/${wanted}`, done ? "Gotowe." : `W ekwipunku: ${countItem(s, id)}.${sources[id] ?? ""}`, [],
          done ? [] : [button(`supply-${id}`, "Dołóż", () => actions.supply(id), problem)], done ? "" : reason(problem)));
      }
      const apart = careful("dismantle", "Rozbierz łódź", "Na pewno? Materiały wrócą do ciebie.", actions.dismantle), problem = actions.dismantleProblem();
      apart.disabled = problem !== null;
      apart.classList.add("wide");
      body.append(apart);
    } else {
      body.append(make("h3", "", "Zbuduj łódź"), make("p", "lead", "Stań przy samej wodzie i wybierz łódź. Materiały dołożysz po trochu."));
      for (const id of Object.keys(boatTypes) as BoatId[]) {
        const { name, icon, purpose, materials, tools, hull, speed, turning } = boatTypes[id], problem = actions.startProblem(id);
        const start = button(`boat-${id}`, "Zacznij", () => actions.startBoat(id), problem);
        start.setAttribute("aria-label", `Zacznij: ${name}`);
        const made = row(icon, name, purpose, (Object.entries(materials) as [ItemId, number][]).map(([item, wanted]) => need(item, countItem(s, item), wanted)).concat(tools.map((tool) => need(tool, countItem(s, tool), 1))), [start], reason(problem));
        made.querySelector(".needs")!.before(make("div", "traits", trait("Wytrzymałość", hull, best("hull")), trait("Szybkość", speed, best("speed")), trait("Zwrotność", turning, best("turning"))));
        body.append(made);
      }
    }
    const { x, z } = s.position && s.site === null && !s.dive ? s.position : zoneCenter(s.zone);
    chart.update(s, { x, z, heading: Math.PI });
    body.append(make("h3", "", "Mapa morza"), make("p", "lead", "Krzyżyki to zatopione wraki. Podpłyń łodzią i zanurkuj."), chart.element);
  };
  /** Powrót do domu kutrem. */
  const drawHome = (s: GameState, food: number) => {
    const wanted = provisionsNeeded(s), packed = food >= wanted;
    const durable = (Object.keys(items) as ItemId[]).filter((id) => items[id].restores?.hunger && !items[id].spoils);
    body.append(row("🧺", `Zapas na powrót ${food}/${wanted}`, packed ? "Gotowe." : `${durable.map((id) => `${items[id].name} daje ${items[id].restores!.hunger}`).join(", ")}. Świeże ryby i jagody się psują.`, [],
      packed ? [] : durable.filter((id) => countItem(s, id) > 0).map((id) => {
        const pack = button(`pack-${id}`, `${items[id].icon} Zapakuj`, () => actions.packFood(id), actions.packProblem(id));
        pack.setAttribute("aria-label", `Zapakuj: ${items[id].name}`);
        return pack;
      })));
    const problem = actions.homeProblem(), go = button("home", "🏠 Wróć do domu", actions.sailHome, problem);
    go.classList.add("wide");
    body.append(go);
    if (reason(problem)) body.append(make("p", "note", reason(problem)));
  };
  const drawBag = (s: GameState) => {
    if (s.inventory.length === 0) body.append(make("p", "lead", "Nic nie masz przy sobie."));
    s.inventory.forEach(({ id, quantity }, index) => {
      const { name, icon, restores, stackable, purpose, spoils } = items[id];
      const gains = restores ? [restores.hunger && `sytość +${restores.hunger}`, restores.thirst && `napojenie +${restores.thirst}`, restores.health && `zdrowie +${restores.health}`, restores.energy && `energia +${restores.energy}`].filter(Boolean).join(", ") + (spoils ? ". Zepsuje się w nocy." : "") : purpose ?? "";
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
    for (const name of ["craft", "boats", "bag"] as const) find(`tab-${name}`).setAttribute("aria-selected", String(name === tab));
    body.setAttribute("aria-labelledby", `tab-${tab}`);
    body.replaceChildren();
    ({ craft: drawCraft, boats: drawBoats, bag: drawBag })[tab](state);
    body.scrollTop = top;
    if (focused) body.querySelector<HTMLElement>(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  }
  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    asked = null;
    find("craft-open").focus({ preventScroll: true });
  };
  for (const name of ["craft", "boats", "bag"] as const) find(`tab-${name}`).addEventListener("click", () => {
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
