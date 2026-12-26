import { conditionOf, mendNeeds, mendProblem, worthMending } from "../game/upkeep";
import { lookOf } from "./piles";
import { isMastered } from "../game/bench";
import { AT_ONCE, inBulk, madeAt, mostTimes, ownedNow as countOwned, ownedOf, planCraft } from "../game/crafting";
import { items, type ItemId } from "../game/data/items";
import { buildings, recipes, type BuildingId, type RecipeId } from "../game/data/recipes";
import { isCold, kindlingOf } from "../game/fire";
import { isLog, pileIn, type Log } from "../game/hearth";
import type { PotJob } from "../game/kettle";
import { knows } from "../game/milestones";
import { needsList } from "../game/parts";
import type { GameState } from "../game/state";
import { hasTool, isFurnace, isHearth, standIn, type Rejection } from "../game/turn";
import { createFuel } from "./fuel";
import { createHearthPage } from "./hearthPage";
import { make, need, reason, steelChip } from "./grid";
import { atHand, byMake, createStrip } from "./strip";
import { madeBy, recipeName } from "./hud";

// Okno stanowiska: otwiera się przy piecu, warsztacie czy krośnie i pokazuje tylko to, co się przy nim robi. To samo w zwykłej grze i na wspólnej wyspie.

/** Jak się nazywa praca przy danym stanowisku. */
const works: Partial<Record<BuildingId, string>> = { kiln: "Wypal", oven: "Upiecz", forge: "Wykuj", loom: "Utkaj", tailor: "Uszyj", dryer: "Ususz", refinery: "Przerób" };

export interface StationView {
  body: HTMLElement;
  button(key: string, label: string, onClick: () => void): HTMLButtonElement;
  redraw(): void;
  problemOf(id: RecipeId, set: number): Rejection | null;
  craft(id: RecipeId, set: number, times: number): void;
  allowed(id: RecipeId): boolean;
  /** Numer budowli, przy której stoi gracz, albo -1. */
  here(): number;
  feed(index: number, log: Log, count: number): void;
  /** Garnek na ogniu, pieczenie na patyku i układanie na siatce: tylko przy ognisku. */
  pot(index: number, job: PotJob): void;
  roast(): void;
  /** Bierze rzecz do ręki. */
  grab(id: ItemId): void;
  lay(id: RecipeId): void;
  /** Naprawia rzecz o tym numerze w plecaku. Bez tego warsztat nie pokazuje listy do naprawy. */
  mend?(index: number): void;
  light(index: number): void;
  /** Prowadzi do zrobienia brakującej rzeczy gdzie indziej: na siatce albo w księdze. Null, gdy się jej nie robi. */
  detour(state: GameState, part: ItemId, wanted: number): (() => void) | null;
}
export interface Station { draw(state: GameState): void; /** Zaczyna od listy albo od wybranej receptury. */ open(id?: RecipeId | null): void; /** Odświeża sam czas, gdy nic innego się nie zmieniło. Zwraca false, gdy okno trzeba ułożyć od nowa. */ tick(state: GameState): boolean; /** Czy gracz patrzy, jak coś się gotuje. */ watches(state: GameState): boolean }

/** Czy przy tej budowli jest co robić. */
export const isStation = (id: BuildingId): boolean => isHearth(id) || madeAt(id).length > 0;

export function createStation({ body, button, redraw, problemOf, craft, allowed, here, feed, light, pot, roast, grab, lay, mend, detour }: StationView): Station {
  let chosen: RecipeId | null = null, set = 0;
  const view = { body, button, redraw, feed, light }, fire = createFuel(view), hearth = createHearthPage({ ...view, pot, roast, grab, lay });
  /** Wszystko, od czego zależy wygląd okna, poza upływającym czasem. */
  const looks = (s: GameState) => { const one = s.buildings[here()]; return JSON.stringify([one && [one.id, one.cold, pileIn(one), one.pot && [one.pot.inside, one.pot.dish, !one.pot.left]], s.inventory, s.hand, s.offhand, s.stores.length]); };
  let drawn = "";
  /** Składniki, które gracz już dołożył. */
  const laid = new Set<ItemId>();
  const pick = (id: RecipeId | null) => { chosen = id; laid.clear(); body.scrollTop = 0; };
  const setsOf = (id: RecipeId) => [recipes[id].requirements, ...(recipes[id].or ?? [])];
  /** Zestaw, który gracz ma w całości, a gdy nie ma żadnego, ten podstawowy. */
  const bestSet = (s: GameState, id: RecipeId) => Math.max(0, setsOf(id).findIndex((one) => needsList(one).every(([item, wanted]) => countOwned(s, item) >= wanted)));
  const toolChips = (s: GameState, id: RecipeId) => (recipes[id].tools ?? []).map((tool) => make("span", hasTool(s, tool) ? "need ok" : "need", `${items[standIn(s, tool)].icon} ${items[standIn(s, tool)].name}`));
  const titleOf = (id: RecipeId) => `${recipeName(id)}${recipes[id].count ? ` × ${recipes[id].count}` : ""}`;

  /** Receptury stanowiska, do których pasuje wszystko, co gracz już położył. */
  const known = (s: GameState, at: BuildingId) => madeAt(at).filter((id) => allowed(id) && knows(s, id));
  const takes = (id: RecipeId, item: ItemId) => setsOf(id).some((one) => needsList(one).some(([need]) => need === item));
  const fitting = (s: GameState, at: BuildingId) => known(s, at).filter((id) => setsOf(id).some((one) => [...laid].every((item) => needsList(one).some(([need]) => need === item))));
  /** Gracz kładzie rzecz z plecaka: przeciąga ją na miejsce (`spot`) albo jej dotyka. */
  const put = (s: GameState, index: number, item: ItemId, spot: string | null) => {
    const one = s.buildings[index]!, furnace = isFurnace(one.id), list = known(s, one.id), wanted = chosen ? takes(chosen, item) && !laid.has(item) : list.some((id) => takes(id, item));
    const log = isLog(item);
    if (furnace && spot !== "work" && (spot === "fire" || !wanted || (!chosen && log))) {
      if (!fire.put(s, index, item)) redraw();
      return;
    }
    if (!list.some((id) => takes(id, item))) return;
    if (chosen && takes(chosen, item)) {
      if (!needsList(setsOf(chosen)[set]!).some(([need]) => need === item)) { set = setsOf(chosen).findIndex((each) => needsList(each).some(([need]) => need === item)); for (const old of [...laid]) if (!needsList(setsOf(chosen)[set]!).some(([need]) => need === old)) laid.delete(old); }
      laid.add(item);
    } else {
      // Do czegoś innego: zostaje to, co pasuje do nowej rzeczy.
      chosen = null;
      laid.add(item);
      if (!fitting(s, one.id).length) { laid.clear(); laid.add(item); }
      const [only, ...rest] = fitting(s, one.id);
      if (only && !rest.length) choose(only);
    }
    redraw();
  };
  /** Wybiera recepturę i zostawia na miejscu to, co do niej pasuje. */
  const choose = (id: RecipeId) => {
    chosen = id;
    const at = setsOf(id).findIndex((one) => laid.size > 0 && [...laid].every((item) => needsList(one).some(([need]) => need === item)));
    if (at < 0) laid.clear(); else set = at;
    body.scrollTop = 0;
  };

  /** Jedna rzecz: gracz dokłada po kolei to, z czego powstaje. */
  const drawChosen = (s: GameState, id: RecipeId, at: BuildingId) => {
    set = laid.size ? set : bestSet(s, id);
    const needs = needsList(setsOf(id)[set]!), { icon } = madeBy(id), sets = setsOf(id);
    for (const [item, wanted] of needs) if (countOwned(s, item) < wanted) laid.delete(item);
    const back = button("station-back", "←", () => { pick(null); redraw(); });
    back.setAttribute("aria-label", "Wszystko, co się tu robi");
    body.append(make("div", "chosen", back, make("h3", "", `${icon} ${titleOf(id)}`)));
    const spots = make("div", "tiles loads", ...needs.map(([item, wanted]) => {
      const have = countOwned(s, item), isIn = laid.has(item), go = have < wanted ? detour(s, item, wanted) : null;
      const tile = button(`load-${item}`, "", () => { if (go) return go(); if (isIn) laid.delete(item); else laid.add(item); redraw(); });
      tile.className = isIn ? "tile laid" : have >= wanted ? "tile wanted" : "tile";
      tile.disabled = have < wanted && !go;
      tile.setAttribute("aria-pressed", String(isIn));
      tile.setAttribute("aria-label", `${isIn ? "Wyjmij" : have >= wanted ? "Dołóż" : go ? "Zrób najpierw" : "Brakuje"}: ${items[item].name} ${wanted}`);
      tile.append(make("span", "icon", items[item].icon), make("b", "", isIn ? `✓ ${wanted}` : `${Math.min(have, 99)}/${wanted}`), make("small", "", items[item].name));
      return tile;
    }));
    spots.dataset.drop = "work";
    body.append(spots);
    const lacks = needs.filter(([item, wanted]) => countOwned(s, item) < wanted), full = needs.every(([item]) => laid.has(item)), problem = problemOf(id, set);
    const go = button("station-go", works[at] ?? "Zrób", () => { const now = set; pick(null); craft(id, now, 1); });
    go.classList.add("wide");
    go.disabled = !full || problem !== null;
    body.append(go);
    if (sets.length > 1) body.append(make("div", "groups", ...sets.map((one, i) => {
      const other = button(`station-set-${i}`, needsList(one).map(([item, wanted]) => `${items[item].icon} ${wanted}`).join(" "), () => { laid.clear(); set = i; for (const [item, wanted] of needsList(one)) if (countOwned(s, item) >= wanted) laid.add(item); redraw(); });
      other.setAttribute("aria-pressed", String(i === set));
      return other;
    })));
    const tools = toolChips(s, id), { girders } = recipes[id];
    if (girders) tools.push(steelChip(s, girders));
    if (tools.length) body.append(make("div", "needs", ...tools));
    body.append(make("p", full && !problem ? "note fine" : "note", lacks.length ? `Brakuje: ${lacks.map(([item, wanted]) => `${items[item].icon} ${items[item].name.toLowerCase()} ${wanted - countOwned(s, item)}`).join(", ")}.` : problem === "missingTools" ? "Brakuje narzędzia." : problem ? reason(problem) : full ? "Wszystko jest na miejscu." : "Przeciągnij rzeczy z plecaka na ich miejsca albo ich dotknij."));
  };

  /** Zużyte narzędzia, broń i pancerze z plecaka, od najbardziej zniszczonych. */
  const drawMends = (s: GameState, mend: (index: number) => void) => {
    const worn = s.inventory.map((slot, index) => ({ slot, index })).filter(({ slot }) => worthMending(slot)).sort((a, b) => conditionOf(a.slot) - conditionOf(b.slot));
    body.append(make("h3", "", "🔧 Do naprawy"));
    if (!worn.length) return void body.append(make("p", "lead", "Nic nie wymaga naprawy. Zużyte narzędzia, broń i pancerze z plecaka pojawią się tutaj."), make("h3", "", "🛠️ Wytwarzanie"));
    for (const { slot, index } of worn) {
      const { name, icon } = lookOf(slot.id, slot.make), go = button(`mend-${index}`, "Napraw", () => mend(index));
      go.disabled = mendProblem(s, index) !== null;
      go.setAttribute("aria-label", `Napraw: ${name}`);
      body.append(make("div", "row", make("span", "icon", icon), make("div", "about", make("h4", "", `${name} · stan ${Math.max(1, Math.floor(conditionOf(slot)))}`), make("div", "needs", ...needsList(mendNeeds(slot)!).map(([item, wanted]) => need(item, countOwned(s, item), wanted)))), make("div", "side", go)));
    }
    body.append(make("h3", "", "🛠️ Wytwarzanie"));
  };

  const drawList = (s: GameState, at: BuildingId) => {
    for (const item of [...laid]) if (countOwned(s, item) < 1) laid.delete(item);
    // Puste miejsce na materiały: to, co gracz położy, od razu zawęża listę.
    const spots = make("div", "tiles loads", ...[...laid].map((item) => { const tile = button(`load-${item}`, "", () => { laid.delete(item); redraw(); }); tile.className = "tile laid"; tile.setAttribute("aria-label", `Wyjmij: ${items[item].name}`); tile.append(make("span", "icon", items[item].icon), make("small", "", items[item].name)); return tile; }), make("div", "tile empty", make("small", "", laid.size ? "Dołóż coś jeszcze" : "Połóż tu materiał")));
    spots.dataset.drop = "work";
    body.append(spots, make("p", "lead", laid.size ? "Z tego można tu zrobić:" : "Przeciągnij materiał z plecaka albo wybierz z listy."));
    const list = fitting(s, at).map((id) => ({ id, best: bestSet(s, id) })).map((one) => ({ ...one, problem: problemOf(one.id, one.best) }));
    // To, co da się zrobić od razu, jest na górze.
    list.sort((a, b) => Number(a.problem !== null) - Number(b.problem !== null));
    for (const { id, best, problem } of list) {
      const learnt = isMastered(s, id), ready = problem === null, needs = needsList(setsOf(id)[best]!), owned = ownedOf(s, id);
      const about = make("div", "about", make("h4", "", `${titleOf(id)}${owned ? ` (masz ${owned})` : ""}`), make("div", "needs", ...needs.map(([item, wanted]) => need(item, countOwned(s, item), wanted)), ...toolChips(s, id), ...(recipes[id].girders ? [steelChip(s, recipes[id].girders!)] : [])));
      const side: HTMLElement[] = [], most = learnt && ready && inBulk(id) ? mostTimes(s, id, AT_ONCE) : 0;
      // Co gracz raz tu zrobił, robi potem jednym dotknięciem.
      if (learnt && ready) side.push(button(`station-${id}`, works[at] ?? "Zrób", () => craft(id, best, 1)));
      else side.push(button(`station-${id}`, "Wybierz", () => { choose(id); redraw(); }));
      side[0]!.setAttribute("aria-label", `${side[0]!.textContent}: ${recipeName(id)}`);
      if (most > 1) { const many = button(`station-${id}-many`, `× ${most}`, () => craft(id, best, most)); many.classList.add("plain"); many.setAttribute("aria-label", `${works[at] ?? "Zrób"} ${most} razy: ${recipeName(id)}`); side.push(many); }
      const plan = planCraft(s, id, 1, best), extra = plan.steps.slice(0, -1);
      if (learnt && ready && extra.length) about.append(make("p", "note fine", `Brakujące zrobi się samo: ${extra.map((step) => `${madeBy(step.id).icon} ${recipeName(step.id).toLowerCase()}`).join(", ")}.`));
      body.append(make("div", "row", make("span", "icon", madeBy(id).icon), about, make("div", "side", ...side)));
    }
  };

  return {
    open(id = null) { pick(id); fire.close(); hearth.open(id); },
    watches(s) { return Boolean(s.buildings[here()]?.pot?.left); },
    tick(s) {
      const index = here(), one = s.buildings[index];
      if (!one || !isHearth(one.id) || looks(s) !== drawn) return false;
      hearth.tick(s, index);
      return true;
    },
    draw(s) {
      const index = here(), one = s.buildings[index];
      if (!one) { body.append(make("p", "lead", "Podejdź do stanowiska.")); return; }
      drawn = looks(s);
      if (isHearth(one.id)) return hearth.draw(s, index);
      const { name, icon } = buildings[one.id];
      if (chosen && recipes[chosen].station !== one.id) pick(null);
      body.append(make("h3", "", `${icon} ${name}`));
      if (isFurnace(one.id)) fire.draw(s, index);
      if (chosen) drawChosen(s, chosen, one.id); else { if (mend && one.id === "workshop") drawMends(s, mend); drawList(s, one.id); }
      const list = known(s, one.id), needs = chosen ? needsList(setsOf(chosen)[set]!) : [], warm = isFurnace(one.id), under = kindlingOf(s);
      const things = atHand(s).map((id) => ({ id, count: countOwned(s, id) - (laid.has(id) ? needs.find(([item]) => item === id)?.[1] ?? 0 : 0), useful: (chosen ? takes(chosen, id) : list.some((each) => takes(each, id))) || (warm && (isLog(id) || (id === under && isCold(one)))) }));
      // Najpierw to, co się tu przyda.
      body.append(createStrip({ button, key: "pack", verb: "Dołóż", things: byMake(s, things.sort((a, b) => Number(b.useful) - Number(a.useful))), put: (id, spot) => put(s, index, id, spot) }));
    },
  };
}
