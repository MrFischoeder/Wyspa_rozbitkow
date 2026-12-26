import { isMastered } from "../game/bench";
import { AT_ONCE, inBulk, madeAt, mostTimes, ownedNow as countOwned, planCraft } from "../game/crafting";
import { items, type ItemId } from "../game/data/items";
import { buildings, recipes, type BuildingId, type RecipeId } from "../game/data/recipes";
import { fireSource, isCold, kindlingOf } from "../game/fire";
import { burnsFor, fits, fuelIn, logs, type Log } from "../game/hearth";
import { knows } from "../game/milestones";
import { needsList } from "../game/parts";
import type { GameState } from "../game/state";
import { hasTool, isFurnace, standIn, type Rejection } from "../game/turn";
import { make, need, reason, steelChip } from "./grid";
import { hoursOf, madeBy, recipeName } from "./hud";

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
  feed(index: number, log: Log): void;
  light(index: number): void;
  /** Prowadzi do zrobienia brakującej rzeczy gdzie indziej: na siatce albo w księdze. Null, gdy się jej nie robi. */
  detour(state: GameState, part: ItemId, wanted: number): (() => void) | null;
}
export interface Station { draw(state: GameState): void; /** Zaczyna od listy albo od wybranej receptury. */ open(id?: RecipeId | null): void }

/** Czy przy tej budowli jest co robić. */
export const isStation = (id: BuildingId): boolean => madeAt(id).length > 0;

export function createStation({ body, button, redraw, problemOf, craft, allowed, here, feed, light, detour }: StationView): Station {
  let chosen: RecipeId | null = null, set = 0;
  /** Składniki, które gracz już dołożył. */
  const laid = new Set<ItemId>();
  const pick = (id: RecipeId | null) => { chosen = id; laid.clear(); body.scrollTop = 0; };
  const setsOf = (id: RecipeId) => [recipes[id].requirements, ...(recipes[id].or ?? [])];
  /** Zestaw, który gracz ma w całości, a gdy nie ma żadnego, ten podstawowy. */
  const bestSet = (s: GameState, id: RecipeId) => Math.max(0, setsOf(id).findIndex((one) => needsList(one).every(([item, wanted]) => countOwned(s, item) >= wanted)));
  const toolChips = (s: GameState, id: RecipeId) => (recipes[id].tools ?? []).map((tool) => make("span", hasTool(s, tool) ? "need ok" : "need", `${items[standIn(s, tool)].icon} ${items[standIn(s, tool)].name}`));
  const titleOf = (id: RecipeId) => `${recipeName(id)}${recipes[id].count ? ` × ${recipes[id].count}` : ""}`;

  /** Ogień w piecu: ile się jeszcze będzie palił, drewno i rozpalanie. */
  const drawFire = (s: GameState, index: number) => {
    const one = s.buildings[index]!, cold = isCold(one), empty = fuelIn(one) <= 0, under = kindlingOf(s);
    const chips = logs.map((log) => { const add = button(`log-${log}`, `${items[log].icon} Dołóż: ${items[log].name} (${countOwned(s, log)})`, () => { feed(index, log); redraw(); }); add.disabled = !fits(one, log) || countOwned(s, log) < 1; return add; });
    body.append(make("p", cold ? "note" : "note fine", cold ? (empty ? "🔥 Piec jest zimny. Włóż drewno, a potem je rozpal." : `🔥 Drewno leży w środku na ${hoursOf(burnsFor(one))}. Teraz je rozpal.`) : `🔥 Pali się. Drewna wystarczy na ${hoursOf(burnsFor(one))}.`), make("div", "groups", ...chips));
    if (!cold || empty) return;
    const go = button("station-light", `🔥 Rozpal${under ? ` (podpałka: ${items[under].name.toLowerCase()})` : ""}`, () => light(index));
    go.classList.add("wide");
    go.disabled = !under || !fireSource(s);
    body.append(go);
    if (!under) body.append(make("p", "note", "Potrzebna podpałka: liść palmowy, wióry, kora albo hubka."));
    else if (!fireSource(s)) body.append(make("p", "note", "Nie masz czym zapalić ognia. Najprościej dwoma patykami."));
  };

  /** Jedna rzecz: gracz dokłada po kolei to, z czego powstaje. */
  const drawChosen = (s: GameState, id: RecipeId, at: BuildingId) => {
    set = laid.size ? set : bestSet(s, id);
    const needs = needsList(setsOf(id)[set]!), { icon } = madeBy(id), sets = setsOf(id);
    for (const [item, wanted] of needs) if (countOwned(s, item) < wanted) laid.delete(item);
    body.append(button("station-back", "← Wszystko, co się tu robi", () => { pick(null); redraw(); }), make("h3", "", `${icon} ${titleOf(id)}`));
    if (recipes[id].purpose) body.append(make("p", "lead", recipes[id].purpose));
    body.append(make("div", "tiles loads", ...needs.map(([item, wanted]) => {
      const have = countOwned(s, item), isIn = laid.has(item), go = have < wanted ? detour(s, item, wanted) : null;
      const tile = button(`load-${item}`, "", () => { if (go) return go(); if (isIn) laid.delete(item); else laid.add(item); redraw(); });
      tile.className = isIn ? "tile laid" : have >= wanted ? "tile wanted" : "tile";
      tile.disabled = have < wanted && !go;
      tile.setAttribute("aria-pressed", String(isIn));
      tile.setAttribute("aria-label", `${isIn ? "Wyjmij" : have >= wanted ? "Dołóż" : go ? "Zrób najpierw" : "Brakuje"}: ${items[item].name} ${wanted}`);
      tile.append(make("span", "icon", items[item].icon), make("b", "", isIn ? `✓ ${wanted}` : `${Math.min(have, 99)}/${wanted}`), make("small", "", items[item].name));
      return tile;
    })));
    if (sets.length > 1) body.append(make("div", "groups", ...sets.map((one, i) => {
      const other = button(`station-set-${i}`, needsList(one).map(([item, wanted]) => `${items[item].icon} ${wanted}`).join(" "), () => { laid.clear(); set = i; for (const [item, wanted] of needsList(one)) if (countOwned(s, item) >= wanted) laid.add(item); redraw(); });
      other.setAttribute("aria-pressed", String(i === set));
      return other;
    })));
    const tools = toolChips(s, id), { girders } = recipes[id];
    if (girders) tools.push(steelChip(s, girders));
    if (tools.length) body.append(make("div", "needs", ...tools));
    const lacks = needs.filter(([item, wanted]) => countOwned(s, item) < wanted), full = needs.every(([item]) => laid.has(item)), problem = problemOf(id, set);
    body.append(make("p", full && !problem ? "note fine" : "note", lacks.length ? `Brakuje: ${lacks.map(([item, wanted]) => `${items[item].icon} ${items[item].name.toLowerCase()} ${wanted - countOwned(s, item)}`).join(", ")}.` : problem === "missingTools" ? "Brakuje narzędzia." : problem ? reason(problem) : full ? "Wszystko jest na miejscu." : "Dotknij rzeczy, żeby je dołożyć."));
    const go = button("station-go", works[at] ?? "Zrób", () => { const now = set; laid.clear(); craft(id, now, 1); });
    go.classList.add("wide");
    go.disabled = !full || problem !== null;
    body.append(go);
  };

  const drawList = (s: GameState, at: BuildingId) => {
    const list = madeAt(at).filter((id) => allowed(id) && knows(s, id)).map((id) => ({ id, best: bestSet(s, id) })).map((one) => ({ ...one, problem: problemOf(one.id, one.best) }));
    // To, co da się zrobić od razu, jest na górze.
    list.sort((a, b) => Number(a.problem !== null) - Number(b.problem !== null));
    for (const { id, best, problem } of list) {
      const learnt = isMastered(s, id), ready = problem === null, needs = needsList(setsOf(id)[best]!), { result } = recipes[id], owned = result.kind === "item" ? countOwned(s, result.id) : 0;
      const about = make("div", "about", make("h4", "", `${titleOf(id)}${owned ? ` (masz ${owned})` : ""}`), make("div", "needs", ...needs.map(([item, wanted]) => need(item, countOwned(s, item), wanted)), ...toolChips(s, id), ...(recipes[id].girders ? [steelChip(s, recipes[id].girders!)] : [])));
      const side: HTMLElement[] = [], most = learnt && ready && inBulk(id) ? mostTimes(s, id, AT_ONCE) : 0;
      // Co gracz raz tu zrobił, robi potem jednym dotknięciem.
      if (learnt && ready) side.push(button(`station-${id}`, works[at] ?? "Zrób", () => craft(id, best, 1)));
      else side.push(button(`station-${id}`, "Wybierz", () => { pick(id); redraw(); }));
      side[0]!.setAttribute("aria-label", `${side[0]!.textContent}: ${recipeName(id)}`);
      if (most > 1) { const many = button(`station-${id}-many`, `× ${most}`, () => craft(id, best, most)); many.classList.add("plain"); many.setAttribute("aria-label", `${works[at] ?? "Zrób"} ${most} razy: ${recipeName(id)}`); side.push(many); }
      const plan = planCraft(s, id, 1, best), extra = plan.steps.slice(0, -1);
      if (learnt && ready && extra.length) about.append(make("p", "note fine", `Brakujące zrobi się samo: ${extra.map((step) => `${madeBy(step.id).icon} ${recipeName(step.id).toLowerCase()}`).join(", ")}.`));
      body.append(make("div", "row", make("span", "icon", madeBy(id).icon), about, make("div", "side", ...side)));
    }
  };

  return {
    open(id = null) { pick(id); },
    draw(s) {
      const index = here(), one = s.buildings[index];
      if (!one) { body.append(make("p", "lead", "Podejdź do stanowiska.")); return; }
      const { name, icon } = buildings[one.id];
      if (chosen && recipes[chosen].station !== one.id) pick(null);
      body.append(make("h3", "", `${icon} ${name}`));
      if (isFurnace(one.id)) drawFire(s, index);
      if (chosen) drawChosen(s, chosen, one.id); else drawList(s, one.id);
    },
  };
}
