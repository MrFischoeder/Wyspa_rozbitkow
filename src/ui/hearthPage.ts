import { KETTLE } from "../game/data/balance";
import { items, type ItemId } from "../game/data/items";
import { buildings, recipes, type RecipeId } from "../game/data/recipes";
import { isStuck, roastFire, roastOf, roastSeconds, toRoast } from "../game/cooking";
import { ownedNow as countOwned } from "../game/crafting";
import { isCold } from "../game/fire";
import { burnsFor, isLog, type Log } from "../game/hearth";
import { dishOf, holdsPot, ingredients, inPot, nextFor, potMinutes, potProblem, potSize, type PotJob } from "../game/kettle";
import { needsList } from "../game/parts";
import type { GameState } from "../game/state";
import { countItem, hasTool, standIn, standsIn } from "../game/effects";
import { knows } from "../game/milestones";
import { createFuel } from "./fuel";
import { make, need, reason } from "./grid";
import { hoursOf, madeBy, recipeName } from "./hud";
import { atHand, byMake, createStrip } from "./strip";

// Okno ogniska, rusztu, trójnogu i kuchni: ogień, garnek i to, co nabija się na patyk. To samo w zwykłej grze i na wspólnej wyspie.

/** Z czego da się coś nabić na patyk, i receptura, która to robi. */
const skewers = (Object.keys(recipes) as RecipeId[]).filter((id) => { const { result } = recipes[id]; return result.kind === "item" && isStuck(result.id); });
const barbed = (id: RecipeId): ItemId[] => needsList(recipes[id].requirements).map(([item]) => item).filter((item) => item !== "sharpStick");

export interface HearthView {
  body: HTMLElement;
  button(key: string, label: string, onClick: () => void): HTMLButtonElement;
  redraw(): void;
  feed(index: number, log: Log, count: number): void;
  light(index: number): void;
  pot(index: number, job: PotJob): void;
  /** Układa tę rzecz na siatce craftingu. */
  lay(id: RecipeId): void;
  /** Kuca z patykiem, który gracz ma w ręce. */
  roast(): void;
  grab(id: ItemId): void;
}

export function createHearthPage({ body, button, redraw, feed, light, pot: tend, lay, roast, grab }: HearthView) {
  const fire = createFuel({ body, button, redraw, feed, light });
  /** Danie, które gracz wybrał z listy: okno podpowiada, czego jeszcze brakuje. */
  let wish: RecipeId | null = null, bar: HTMLElement | null = null, clock: HTMLElement | null = null;
  const total = (s: GameState, index: number) => { const { pot, id } = s.buildings[index]!, dish = pot?.dish; const made = dish && (Object.keys(recipes) as RecipeId[]).find((one) => inPot(one) && recipes[one].result.id === dish.id); return potMinutes(made ?? null, id); };
  const act = (index: number, job: PotJob) => { tend(index, job); redraw(); };
  const waitText = (s: GameState, index: number) => { const one = s.buildings[index]!, left = one.pot?.left ?? 0; return isCold(one) ? "Ogień zgasł. Rozpal go, a danie dojdzie." : burnsFor(one) < left ? `Jeszcze ${hoursOf(left)}, ale drewna nie wystarczy. Dołóż do ognia.` : `Jeszcze ${hoursOf(left)}. Możesz tu poczekać albo wrócić później.`; };

  const put = (s: GameState, index: number, item: ItemId, spot: string | null) => {
    const { id, pot } = s.buildings[index]!;
    if (spot !== "pot" && (spot === "fire" || isLog(item) || !ingredients.includes(item)) && fire.put(s, index, item)) return;
    if (spot === "fire") return;
    if (item === "pot") { if (holdsPot(id) && !pot) act(index, { do: "hang" }); return; }
    if (pot && !pot.dish && ingredients.includes(item) && potSize(pot) < KETTLE.holds) act(index, { do: "fill", item, count: 1 });
  };

  const drawPot = (s: GameState, index: number) => {
    const { id, pot } = s.buildings[index]!, hangs = id === "tripod" || id === "spit";
    if (!holdsPot(id)) { body.append(make("p", "lead", "Na samych patykach garnek się nie utrzyma. Obłóż ognisko kamieniami, a postawisz go nad ogniem.")); return; }
    if (!pot) {
      const have = countOwned(s, "pot") > 0, slot = button("pot-slot", "", () => act(index, { do: "hang" }));
      slot.className = have ? "tile wanted" : "tile empty";
      slot.disabled = !have;
      slot.dataset.drop = "pot";
      slot.setAttribute("aria-label", hangs ? "Powieś garnek nad ogniem" : "Postaw garnek na ogniu");
      slot.append(make("span", "icon", items.pot.icon), make("small", "", hangs ? "Powieś garnek" : "Postaw garnek"));
      body.append(make("div", "hearth", slot, make("div", "about", make("p", "note", have ? "Przeciągnij garnek z plecaka nad ogień." : "Do gotowania potrzebne jest naczynie gliniane. Wypalisz je w piecu z gliny."))));
      return;
    }
    if (pot.dish) {
      const { dish } = pot, ready = !pot.left, card = make("div", ready ? "tile laid" : "tile lit", make("span", "icon", items[dish.id].icon), make("b", "", dish.count > 1 ? `× ${dish.count}` : ""), make("small", "", items[dish.id].name)), about = make("div", "about");
      card.dataset.drop = "pot";
      if (ready) {
        const go = button("pot-serve", "Zdejmij z ognia", () => act(index, { do: "serve" }));
        about.append(make("p", "note fine", "Gotowe! Nic się nie przypali, dopóki stoi w garnku."), go);
      } else {
        bar = make("i", "", "");
        clock = make("p", "note", waitText(s, index));
        about.append(make("div", "simmer", bar), clock);
        about.setAttribute("role", "status");
      }
      body.append(make("div", "hearth", card, about));
      return;
    }
    const spots = make("div", "tiles loads", ...pot.inside.map(({ id: item, quantity }) => {
      const tile = button(`pot-${item}`, "", () => act(index, { do: "empty", item }));
      tile.className = "tile laid";
      tile.setAttribute("aria-label", `Wyjmij z garnka: ${items[item].name}`);
      tile.append(make("span", "icon", items[item].icon), make("b", "", String(quantity)), make("small", "", items[item].name));
      return tile;
    }), ...(potSize(pot) < KETTLE.holds ? [make("div", "tile empty", make("small", "", pot.inside.length ? "Dołóż" : "Wrzuć składniki"))] : []));
    spots.dataset.drop = "pot";
    body.append(make("h3", "", `🍲 W garnku ${potSize(pot)}/${KETTLE.holds}`), spots);
    const dish = dishOf(pot.inside), problem = potProblem(s, s.buildings[index]!), recipe = dish && recipes[dish.id];
    if (potSize(pot) > 0) {
      const beside = dish ? needsList(dish.needs).filter(([item]) => !pot.inside.some((one) => one.id === item)).map(([item, count]) => need(item, countOwned(s, item), count)) : [];
      const tools = (recipe?.tools ?? []).filter((tool) => tool !== "pot").map((tool) => make("span", hasTool(s, tool) ? "need ok" : "need", `${items[standIn(s, tool)].icon} ${items[standIn(s, tool)].name}`));
      body.append(make("p", dish ? "note fine" : "note", dish ? `Wyjdzie: ${madeBy(dish.id).icon} ${recipeName(dish.id)}${recipe?.count ? ` × ${recipe.count}` : ""}, gotowe po ${hoursOf(potMinutes(dish.id, id))}.` : nextFor(pot.inside).length ? "Dołóż coś jeszcze." : "Z tego wyjdzie tylko breja."));
      if (beside.length || tools.length) body.append(make("div", "needs", ...beside, ...tools));
      const go = button("pot-go", "Gotuj", () => { wish = null; act(index, { do: "start" }); });
      go.classList.add("wide");
      go.disabled = problem !== null;
      body.append(go);
      if (problem && reason(problem)) body.append(make("p", "note", reason(problem)));
      else if (problem === "missingTools") body.append(make("p", "note", "Potrzebny jest nóż."));
      else if (!problem && isCold(s.buildings[index]!)) body.append(make("p", "note", "Zacznie się gotować, gdy rozpalisz ogień."));
    }
    const off = button("pot-take", "🏺 Zabierz garnek", () => act(index, { do: "take" }));
    body.append(off);
    drawIdeas(s, index);
  };
  /** Dania, które pasują do tego, co jest w garnku: najpierw te, na które gracz ma wszystko. */
  const drawIdeas = (s: GameState, index: number) => {
    const { id, pot } = s.buildings[index]!, seen = new Set<RecipeId>();
    if (!pot || dishOf(pot.inside)) return;
    const ideas = nextFor(pot.inside).map((one) => ({ ...one, ready: one.missing.every(([item, count]) => countOwned(s, item) >= count) })).sort((a, b) => Number(b.id === wish) - Number(a.id === wish) || Number(b.ready) - Number(a.ready)).filter((one) => !seen.has(one.id) && seen.add(one.id));
    const here = ideas.filter((one) => knows(s, one.id) && standsIn([{ id }], recipes[one.id].station!));
    if (!here.length) return;
    body.append(make("p", "lead", "Co można ugotować:"));
    for (const one of here) {
      const about = make("div", "about", make("h4", "", recipeName(one.id)), make("div", "needs", ...one.needs.map(([item, count]) => need(item, countOwned(s, item) + (pot.inside.find((slot) => slot.id === item)?.quantity ?? 0), count))));
      const go = button(`pot-all-${one.id}`, "Wrzuć", () => { for (const [item, count] of one.missing) tend(index, { do: "fill", item, count }); redraw(); });
      go.disabled = !one.ready;
      go.setAttribute("aria-label", `Wrzuć do garnka: ${recipeName(one.id)}`);
      body.append(make("div", "row", make("span", "icon", madeBy(one.id).icon), about, make("div", "side", go)));
    }
  };
  /** Pieczenie: patyk z jedzeniem trzeba najpierw złożyć i wziąć do ręki. */
  const drawStick = (s: GameState, index: number) => {
    const held = toRoast(s), dish = roastOf(held);
    body.append(make("h3", "", "🍢 Pieczenie na patyku"));
    if (held && dish) {
      const go = button("roast-go", `Upiecz: ${items[held].name}`, roast), over = roastFire(s);
      go.disabled = !over;
      body.append(make("p", "lead", over ? `Kucasz przy ogniu na około ${roastSeconds(over.id)} sekund. Zdejmij jedzenie w porę, bo się spali.` : isCold(s.buildings[index]!) ? "Najpierw rozpal ogień." : "Podejdź tuż do ognia."), go);
      return;
    }
    const spare = skewers.map((id) => recipes[id].result.id as ItemId).filter((id) => countItem(s, id) > 0);
    const ways = skewers.filter((id) => barbed(id).every((item) => countOwned(s, item) > 0));
    body.append(make("p", "lead", spare.length ? "Weź patyk z jedzeniem do ręki, żeby zacząć pieczenie." : "Nabij rybę, mięso albo warzywo na zaostrzony patyk, weź go do ręki i podejdź do ognia."));
    if (spare.length) body.append(make("div", "groups", ...spare.map((id) => button(`grab-${id}`, `${items[id].icon} Weź do ręki: ${items[id].name}`, () => { grab(id); redraw(); }))));
    if (!spare.length && ways.length) body.append(make("div", "groups", ...ways.map((id) => button(`stick-${id}`, `${madeBy(id).icon} Nabij: ${recipeName(id)}`, () => lay(id)))));
  };

  return {
    open(id: RecipeId | null) { wish = id; fire.close(); },
    draw(s: GameState, index: number): void {
      const one = s.buildings[index]!, { pot } = one, { name, icon } = buildings[one.id];
      bar = clock = null;
      body.append(make("h3", "", `${icon} ${name}`));
      fire.draw(s, index);
      drawPot(s, index);
      drawStick(s, index);
      const useful = (id: ItemId) => isLog(id) || (id === "pot" && holdsPot(one.id) && !pot) || (pot !== undefined && !pot.dish && ingredients.includes(id));
      body.append(createStrip({ button, key: "pack", verb: "Dołóż", things: byMake(s, atHand(s).map((id) => ({ id, count: countOwned(s, id), useful: useful(id) })).sort((a, b) => Number(b.useful) - Number(a.useful))), put: (id, spot) => put(s, index, id, spot) }));
      this.tick(s, index);
    },
    tick(s: GameState, index: number): void {
      fire.tick(s, index);
      if (clock) clock.textContent = waitText(s, index);
      if (bar) bar.style.width = `${Math.round(100 * (1 - (s.buildings[index]!.pot?.left ?? 0) / Math.max(1, total(s, index))))}%`;
    },
  };
}
