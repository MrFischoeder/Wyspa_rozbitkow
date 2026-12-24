import { captives, trades, type Trade } from "../game/data/captives";
import { CREW, orders, type Idle, type Order } from "../game/data/crew";
import { foodIn, granaryOf, present, roofs, bedOf, bedsUnderRoof, freeBeds } from "../game/crew";
import { MARKET, wanted, wares } from "../game/data/market";
import { leftOf, priceFor, purseOf } from "../game/trade";
import { gifts, TRIBE } from "../game/data/tribe";
import { giftsOf, isFriend } from "../game/tribe";
import { armourSlots, isArmour, isHeavy, protection } from "../game/armour";
import { conditionOf, honeProblem, mendNeeds, mendProblem, wearsOut, worthMending } from "../game/upkeep";
import { chapters, pageIds, pages, type ChapterId } from "../game/data/story";
import { goalsOf, nextGoal } from "../game/goals";
import { readPage } from "../game/journal";
import { items, type ArmourSlot, type ItemId } from "../game/data/items";
import { buildings, recipes, type Recipe, type RecipeId } from "../game/data/recipes";
import { GRID, hasPattern, isMastered, layoutOf, layoutsOf, readGrid, settledAt, type Layout } from "../game/bench";
import { AT_ONCE, inBulk, mostTimes, ownedNow as countOwned, planCraft, stationOf } from "../game/crafting";
import { milestoneIds, milestones, type MilestoneId } from "../game/data/milestones";
import { knows, taughtBy } from "../game/milestones";
import { rescueState } from "../game/radio";
import { needsList, type Needs } from "../game/parts";
import { isCrop } from "../game/data/crops";
import { emptyBed } from "../game/garden";
import { zoneAt, zoneCenter, biomes, zones, type BiomeId } from "../game/data/zones";
import { POWER, SEA } from "../game/data/balance";
import { hasEngine, homeNeeds, MAX_SPEED, oceanGoing, raftParts, seaworthy } from "../game/raftPlan";
import { burnsFor, fits, logs, type Log } from "../game/hearth";
import { hoursOf } from "./hud";
import { COOKING, cookProblem, dishOf, pantry } from "../game/cooking";
import { isFound, stores } from "../game/data/stores";
import { towedTraits } from "../game/towing";
import { boatNearby, missingRaftPieces, provisionsNeeded } from "../game/sailing";
import type { GameState, InventorySlot, Store } from "../game/state";
import { bagSlots, bagUsed, canHold, containersNearby, countItem, atStation, hasTool, girdersNearby, fullness, type ContainerRef, type Rejection } from "../game/turn";
import type { Point } from "../world/hex";
import type { IslandOutline } from "../world/outline";
import { createChart, type Landmark } from "./chart";
import { createLandMap, type Whereabouts } from "./landMap";
import { duration, madeBy, recipeName, rejections, useVerb } from "./hud";

/** Co panel może zlecić grze. */
export interface PanelActions {
  /** Pojemnik, który gracz niesie w obu rękach. */
  inArms(): Store | null;
  /** Najbliższy pojemnik, który da się wziąć w ręce. */
  boxNear(): Store | null;
  lift(): void;
  /** Odkłada na ziemię to, co gracz niesie w obu rękach. */
  setDown(): void;
  /** Miejsca nad wrakami na mapie morza. */
  wrecks: readonly Point[];
  /** Kształt każdej wyspy na mapę. */
  outlines: readonly IslandOutline[];
  /** Miejsca na lądzie, które pokazuje mapa albo radio. */
  landmarks(): readonly Landmark[];
  /** Gdzie na mapie jest gracz i w którą stronę patrzy. */
  whereabouts(): Whereabouts;
  /** Powód, dla którego czegoś nie da się teraz zrobić, albo null. */
  craftProblem(id: RecipeId, set?: number): Rejection | null;
  /** `times`: ile razy pod rząd, tylko dla materiałów. */
  /** `set` to zestaw składników, który gracz ułożył na siatce. */
  craft(id: RecipeId, times?: number, set?: number): void;
  /** Otwiera plan domu: nowego albo tego obok. */
  planHouse(): void;
  planProblem(): Rejection | null;
  /** Dom, przy którym stoi gracz: ile części już stoi. */
  /** Gotowa ściana, przy której stoi gracz, i co można z nią zrobić. */
  wallHere(): { kind: Opening; problem(kind: Opening): Rejection | null; needs(kind: Opening): Needs } | null;
  refit(kind: Opening): void;
  houseHere(): { built: number; all: number } | null;
  /** Otwiera plan tratwy: nowej albo tej obok. */
  planRaft(): void;
  raftProblem(): Rejection | null;
  /** Wypłynięcie, także niedokończoną tratwą. */
  embark(): void;
  repair(): void;
  /** Odwiązuje segment masztu od tratwy obok. */
  untie(): void;
  /** Czy obok leży druga tratwa, którą można dołączyć, i co w tym przeszkadza. Undefined, gdy nie ma żadnej. */
  joinProblem(): Rejection | null | undefined;
  joinRafts(): void;
  /** Stawia wybrane składniki na ogniu. */
  cook(pot: readonly ItemId[]): void;
  /** Ogień obok gracza: numer budowli albo -1. */
  hearth(): number;
  feed(log: Log): void;
  repairProblem(): Rejection | null;
  packFood(id: ItemId): void;
  packProblem(id: ItemId): Rejection | null;
  /** Radiostacja o tym numerze: nasłuch i wezwanie pomocy, które kończy grę. */
  listen(index: number): void;
  listenProblem(index: number): Rejection | null;
  /** Dary i gościna w osadzie tubylców. */
  giveProblem(id: ItemId): Rejection | null;
  give(id: ItemId): void;
  feastProblem(): Rejection | null;
  feast(): void;
  buyProblem(ware: number): Rejection | null;
  buy(ware: number): void;
  sellProblem(id: ItemId): Rejection | null;
  sell(id: ItemId): void;
  ransomProblem(who: number): Rejection | null;
  ransom(who: number): void;
  inviteProblem(who: number): Rejection | null;
  invite(who: number): void;
  assign(who: number, job: Trade | null, order?: Order): void;
  assignBed(who: number): void;
  sendAway(who: number): void;
  crewHere(): boolean;
  callRescue(index: number): void;
  callProblem(index: number): Rejection | null;
  sailHome(): void;
  homeProblem(): Rejection | null;
  eat(id: ItemId): void;
  /** `amount` to liczba sztuk. */
  drop(id: ItemId, amount?: number): void;
  /** Sadzi w wolnej grządce obok. */
  plant(id: ItemId): void;
  /** Ostrzenie kamieniem i naprawa w warsztacie. Numer to miejsce w ekwipunku. */
  hone(index: number): void;
  putOn(index: number): void;
  takeOff(slot: ArmourSlot): void;
  mend(index: number): void;
  /** Bierze broń albo światło do ręki. Null opróżnia rękę. */
  hold(id: ItemId | null): void;
  /** Przekładanie rzeczy między graczem a pojemnikiem obok. */
  putAway(ref: ContainerRef, id: ItemId, quantity: number): void;
  takeOut(ref: ContainerRef, id: ItemId, quantity: number): void;
  putMaterials(ref: ContainerRef): void;
  dismantleStore(index: number): void;
  /** Prosto z pojemnika do pojemnika. */
  moveBetween(from: ContainerRef, to: ContainerRef, id: ItemId, quantity: number): void;
  sip(ref: ContainerRef): void;
  newGame(): void;
}

export interface Panel {
  isOpen(): boolean;
  /** Z podaną zakładką albo tą, która była ostatnio. */
  /** `move` otwiera plecak od razu z przekładaniem do pojemnika obok. */
  open(tab?: Tab, category?: Recipe["category"], move?: boolean): void;
  /** Co mówi osoba, z którą gracz rozmawia. */
  speak(words: { name: string; role: string; line: string; captive?: number }): void;
  close(): void;
  /** Odświeża treść, jeśli panel jest otwarty. */
  update(state: GameState): void;
}

/** Radio nie ma własnej zakładki: otwiera się z plecaka albo przy radiostacji. */
export type Opening = "wall" | "door" | "window";
export type Tab = "craft" | "grid" | "boats" | "bag" | "radio" | "cook" | "journal" | "tribe" | "crew" | "map";
/** Co może leżeć na siatce craftingu: narzędzia osobno, składniki osobno. */
const onGrid = (Object.keys(recipes) as RecipeId[]).filter(hasPattern);
const benchTools = [...new Set(onGrid.flatMap((id) => recipes[id].tools ?? []))], benchItems = [...new Set(onGrid.flatMap((id) => layoutsOf(id).flatMap(({ needs }) => needsList(needs).map(([item]) => item))))];
const groups: readonly [Recipe["category"], string][] = [["tools", "Narzędzia"], ["materials", "Materiały"], ["building", "Obóz"], ["stations", "Warsztaty"], ["storage", "Skrzynie i meble"], ["traps", "Pułapki"], ["defence", "Obrona"], ["medicine", "Leki"], ["food", "Jedzenie"]];

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  if (className) made.className = className;
  made.append(...children);
  return made;
}

export function createPanel(find: (id: string) => HTMLElement, actions: PanelActions): Panel {
  const root = find("panel"), body = find("panel-body");
  let tab: Tab = "bag", group: Recipe["category"] | "steps" = "tools", state: GameState | null = null;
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

  /** Czego brakuje: jedno się zbiera, a drugie robi przy stanowisku. */
  const lacking = (missing: readonly [ItemId, number][], names: (list: readonly [ItemId, number][]) => string) => {
    const made = missing.filter(([id]) => stationOf(id) && id !== "sailcloth" && id !== "tar"), loose = missing.filter((one) => !made.includes(one));
    // Każde stanowisko osobno, bo płótno robi krosno, a węgiel ognisko.
    const places = [...new Set(made.map(([id]) => stationOf(id)!))].map((station) => `${names(made.filter(([id]) => stationOf(id) === station))} (${buildings[station].icon} ${buildings[station].name.toLowerCase()})`);
    return [loose.length ? `Nazbieraj: ${names(loose)}.` : "", places.length ? `Najpierw zrób: ${places.join(", ")}.` : ""].filter(Boolean).join(" ");
  };
  /** Kroki milowe: najpierw te do zrobienia, z ikonami tego, co odkryją. */
  const drawSteps = (s: GameState) => {
    const isDone = (id: MilestoneId) => s.milestones.includes(id);
    body.append(make("p", "lead", "Każdy krok to nowe narzędzie albo budowla i odkrywa następne receptury. Rzeczy ze znalezisk się nie liczą."));
    for (const id of [...milestoneIds].sort((a, b) => Number(isDone(a)) - Number(isDone(b)))) {
      const { icon, goal, unlocks } = milestones[id], done = isDone(id);
      const made = row(done ? "✅" : icon, goal, "", unlocks.map((recipe) => make("span", done ? "need ok" : "need locked", `${madeBy(recipe).icon} ${recipeName(recipe)}`)), []);
      body.append(made);
    }
  };
  /** Ile segmentów masztu leży obok gracza. */
  const steelChip = (s: GameState, wanted: number) => { const have = girdersNearby(s).length; return make("span", have >= wanted ? "need ok" : "need", `${stores.girder.icon} ${stores.girder.name} ${have}/${wanted}`); };
  const drawCraft = (s: GameState) => {
    // Receptur jest dużo, więc widać jedną grupę naraz.
    body.append(make("div", "groups", ...[...groups, ["steps", `🏁 Kroki ${s.milestones.length}/${milestoneIds.length}`] as const].map(([category, title]) => {
      const pick = button(`group-${category}`, title, () => { group = category; body.scrollTop = 0; draw(); });
      pick.setAttribute("aria-pressed", String(category === group));
      return pick;
    })));
    if (group === "steps") return drawSteps(s);
    const bench = button("grid", "🔨 Siatka craftingu", () => { hint = null; show("grid"); });
    body.append(make("div", "ends halves", bench, button("rescue", "📻 Ratunek przez radio", () => show("radio"))));
    for (const category of [group]) {
      if (category === "building") {
        const here = actions.houseHere(), blocked = actions.planProblem(), plan = button("house", here ? "Przebuduj" : "Narysuj plan", actions.planHouse, blocked);
        body.append(row("🏠", here ? `Twój dom ${here.built}/${here.all}` : "Dom", here ? (here.built < here.all ? "Stań obok i buduj dużym przyciskiem." : "Możesz dodać pokoje, piętra, schody i drabiny.") : "Do czterech poziomów według twojego planu. Postawiony obok innego domu połączy się z nim. W zamkniętym domu śpisz bezpiecznie.", [], [plan], reason(blocked)));
        const wall = blocked ? null : actions.wallHere();
        if (wall) {
          const names: Record<Opening, string> = { door: "Wstaw drzwi", window: "Wstaw okno", wall: "Zabuduj" }, choices = (["door", "window", "wall"] as const).filter((kind) => kind !== wall.kind);
          const why = choices.map((kind) => wall.problem(kind)), chips = needsList(wall.needs(choices[0]!)).map(([id, count]) => need(id, countOwned(s, id), count));
          body.append(row("🚪", wall.kind === "wall" ? "Ściana obok ciebie" : wall.kind === "door" ? "Drzwi obok ciebie" : "Okno obok ciebie", "Wymienisz tylko ten kawałek. Wraca połowa materiałów.", chips, choices.map((kind, i) => button(`refit-${kind}`, names[kind], () => actions.refit(kind), why[i])), why.every((one) => one === "badPlan") ? "Tego kawałka nie da się zmienić: do domu trzeba mieć którędy wejść, a drabina stoi przy ścianie." : undefined));
        }
      }
      for (const id of Object.keys(recipes) as RecipeId[]) {
        const recipe = recipes[id];
        if (recipe.category !== category || !knows(s, id)) continue;
        const { name, icon } = madeBy(id);
        const owned = recipe.result.kind === "item" ? countOwned(s, recipe.result.id) : 0, plan = planCraft(s, id), problem = actions.craftProblem(id);
        // Pokazujemy zestaw, który gracz ma w całości, a gdy nie ma żadnego, ten podstawowy.
        const sets = [recipe.requirements, ...(recipe.or ?? [])], shown = sets.find((set) => needsList(set).every(([item, wanted]) => countOwned(s, item) >= wanted)) ?? sets[0]!;
        const needs = needsList(shown).map(([item, wanted]) => {
          const chip = need(item, countOwned(s, item), wanted);
          // Półprodukt, który powstanie po drodze, też wystarcza. Na siatce trzeba go mieć gotowego.
          if (isMastered(s, id) && needsList(plan.missing).length === 0) chip.classList.add("ok");
          return chip;
        });
        const tools = (recipe.tools ?? []).map((tool) => make("span", hasTool(s, tool) ? "need ok" : "need", `${items[tool].icon} ${items[tool].name}`));
        if (recipe.station) tools.push(make("span", atStation(s, recipe.station) ? "need ok" : "need", `${buildings[recipe.station].icon} ${buildings[recipe.station].name}`));
        if (recipe.girders) tools.push(steelChip(s, recipe.girders));
        const label = recipe.result.kind !== "item" ? "Zbuduj" : recipe.category === "food" ? "Ugotuj" : "Zrób", go = button(id, label, () => actions.craft(id), problem);
        go.setAttribute("aria-label", `${label}: ${recipe.name ?? name}`);
        const learnt = isMastered(s, id), lay = button(`lay-${id}`, "Ułóż", () => { hint = id; hintSet = sets.indexOf(shown); cells.fill(null); held.fill(null); picked = null; show("grid"); });
        lay.setAttribute("aria-label", `Ułóż: ${recipe.name ?? name}`);
        const side: Node[] = [learnt ? go : lay, make("small", "", duration(plan.work))], most = learnt && inBulk(id) && !problem ? mostTimes(s, id, AT_ONCE) : 0;
        if (most > 1) {
          const many = button(`${id}-many`, `× ${most}`, () => actions.craft(id, most));
          many.classList.add("plain");
          many.setAttribute("aria-label", `${label} ${most} razy: ${name}`);
          side.push(many);
        }
        const names = (list: readonly [ItemId, number][]) => list.map(([item, count]) => `${items[item].icon} ${items[item].name.toLowerCase()} ${count}`).join(", ");
        const between = plan.steps.slice(0, -1).map(({ id: step, times }): [ItemId, number] => [recipes[step].result.id as ItemId, times * (recipes[step].count ?? 1)]);
        const note = needsList(plan.missing).length ? lacking(needsList(plan.missing), names) : between.length && !problem ? (learnt ? `Brakujące zrobi się samo: ${names(between)}.` : `Najpierw zrób osobno: ${names(between)}. Masz na to materiały.`) : plan.tools.length ? "" : reason(problem);
        const made = row(icon, `${recipe.name ?? name}${recipe.count ? ` × ${recipe.count}` : ""}${owned > 0 ? ` (masz${owned > 1 ? ` ${owned}` : ""})` : ""}`, recipe.purpose, [...needs, ...tools], side, note);
        // Czerwony jest tylko prawdziwy brak.
        if (learnt && between.length && !problem) made.querySelector(".note")?.classList.add("fine");
        const layout = layoutOf(id, sets.indexOf(shown));
        if (layout) made.querySelector(".about")!.append(sketch(layout));
        body.append(made);
      }
      // Czego jeszcze nie ma w tej grupie i jaki krok to odkryje.
      const hidden = (Object.keys(recipes) as RecipeId[]).filter((id) => recipes[id].category === category && !knows(s, id));
      const steps = milestoneIds.map((step) => [step, hidden.filter((id) => taughtBy(id) === step).length] as const).filter(([, count]) => count > 0);
      if (hidden.length) body.append(row("🔒", `Nieodkryte: ${hidden.length}`, steps.map(([step]) => milestones[step].goal).join(" "), [], [button("steps", "Kroki", () => { group = "steps"; body.scrollTop = 0; draw(); })]));
    }
  };
  /** Mały rysunek układu w księdze. */
  const sketch = (layout: Layout) => {
    const made = make("div", "sketch", ...layout.cells.map((id) => make("i", "", id ? items[id].icon : "")));
    made.setAttribute("role", "img");
    made.setAttribute("aria-label", `Układ: ${[0, 1, 2].map((y) => layout.cells.slice(y * 3, y * 3 + 3).map((id) => (id ? items[id].name.toLowerCase() : "puste")).join(", ")).join("; ")}`);
    return made;
  };
  /** Siatka craftingu: dwa narzędzia i dziewięć pól. Wzór z księgi (`hint`) widać na niej jako cień. */
  const cells: (ItemId | null)[] = Array.from({ length: GRID.cells }, () => null), held: (ItemId | null)[] = Array.from({ length: GRID.tools }, () => null);
  let hint: RecipeId | null = null, hintSet = 0, picked: ItemId | null = null;
  const drawGrid = (s: GameState) => {
    const laid = (id: ItemId) => cells.filter((one) => one === id).length, left = (id: ItemId) => countOwned(s, id) - laid(id);
    // Czego już nie ma, to znika z siatki.
    cells.forEach((id, i) => { if (id && left(id) < 0) cells[i] = null; });
    held.forEach((id, i) => { if (id && !hasTool(s, id)) held[i] = null; });
    if (picked && left(picked) <= 0) picked = null;
    const pattern = hint ? layoutOf(hint, hintSet) : null, wanted = hint ? recipes[hint].tools ?? [] : [], ghosts = wanted.filter((id) => !held.includes(id));
    const field = (key: string, id: ItemId | null, ghost: ItemId | null, count: number, where: string, tap: () => void) => {
      const made = button(key, "", () => { tap(); draw(); }), shown = id ?? ghost;
      made.className = id ? "cell" : "cell ghost";
      made.append(make("span", "icon", shown ? items[shown].icon : ""), make("b", "", count > 1 ? `×${count}` : ""));
      made.setAttribute("aria-label", `${where}: ${id ? items[id].name : ghost ? `tu połóż: ${items[ghost].name}` : "puste"}`);
      return made;
    };
    const reading = readGrid(cells, held.filter((id) => id !== null)), match = reading.kind === "match" ? reading.layout : null, known = match && knows(s, match.id), offset = match ? settledAt(cells) : 0;
    if (hint) body.append(make("p", "lead", `Wzór: ${madeBy(hint).icon} ${recipeName(hint)}. Dotykaj rzeczy na dole, a same trafią na swoje pola.`));
    else body.append(make("p", "lead", "Dotknij rzeczy na dole, a potem pól, na których ma leżeć. Dotknięcie pełnego pola ją zabiera. Rzecz z ręki też się liczy."));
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
    const problem = match && known ? (needsList(match.needs).some(([id, count]) => countOwned(s, id) < count) ? "missingMaterials" : actions.craftProblem(match.id, match.set)) : null;
    const text = { empty: "Połóż coś na siatce.", nothing: "Z tego nic nie wyjdzie.", order: "To dobre rzeczy, ale ułóż je inaczej.", tools: "Układ się zgadza. Zmień narzędzia.", match: "" }[reading.kind];
    body.append(make("p", "outcome", match ? (known ? `${madeBy(match.id).icon} Wyjdzie: ${recipeName(match.id)}${recipes[match.id].count ? ` × ${recipes[match.id].count}` : ""}` : "🤔 Coś z tego będzie, ale jeszcze nie umiesz tego zrobić. Zajrzyj do kroków w księdze.") : text));
    if (match && known) {
      const { station, girders } = recipes[match.id], chips = needsList(match.needs).map(([id, count]) => need(id, countOwned(s, id), count));
      if (station) chips.push(make("span", atStation(s, station) ? "need ok" : "need", `${buildings[station].icon} ${buildings[station].name}`));
      if (girders) chips.push(steelChip(s, girders));
      body.append(make("div", "needs", ...chips));
      if (reason(problem)) body.append(make("p", "note", reason(problem)));
    }
    const go = button("grid-go", match && known && recipes[match.id].result.kind !== "item" ? "Zbuduj" : "Zrób", () => { if (match) actions.craft(match.id, 1, match.set); });
    go.disabled = !match || !known || problem !== null;
    const clear = button("grid-clear", hint ? "Bez wzoru" : "Zdejmij wszystko", () => { cells.fill(null); held.fill(null); hint = null; picked = null; draw(); });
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
      made.setAttribute("aria-label", `${tools ? "Narzędzie" : "Przedmiot"}: ${items[id].name}`);
      made.append(make("span", "icon", items[id].icon), make("b", "", count > 1 ? String(count) : ""), make("small", "", items[id].name));
      return made;
    });
    const tools = benchTools.filter((id) => hasTool(s, id) && !benchItems.includes(id)), things = benchItems.filter((id) => left(id) > 0);
    // Najpierw to, czego chce wzór.
    if (pattern) things.sort((a, b) => Number(pattern.cells.includes(b)) - Number(pattern.cells.includes(a)));
    body.append(make("h3", "", "Twoje narzędzia"), tools.length ? make("div", "tiles picks", ...near(tools, true)) : make("p", "lead", "Nie masz jeszcze narzędzi. Kamienne ostrze i nóż zrobisz bez nich."));
    body.append(make("h3", "", "Przedmioty"), things.length ? make("div", "tiles picks", ...near(things, false)) : make("p", "lead", "Nie masz nic, z czego da się coś zrobić."));
    body.append(button("grid-book", "📖 Wzory w księdze", () => show("craft")));
  };
  const chart = createChart(true, actions.outlines);
  chart.mark(actions.wrecks);
  /** Cecha łodzi jako pasek, w porównaniu z najlepszą. */
  const trait = (label: string, value: number, best: number) => {
    const bar = make("i"), fill = make("b");
    fill.style.width = `${Math.round((value / best) * 100)}%`;
    bar.append(fill);
    return make("div", "trait", make("span", "", label), bar);
  };
  const landMap = createLandMap(actions.outlines);
  const drawMap = (s: GameState) => {
    landMap.update(s, actions.whereabouts(), actions.landmarks());
    const zoom = (key: string, label: string, step: number) => { const made = button(key, label, () => { landMap.zoom(step); draw(); }); made.disabled = !landMap.canZoom(step); return made; };
    body.append(landMap.element, make("div", "ends", zoom("map-in", "Bliżej", -1), zoom("map-out", "Dalej", 1), button("map-me", "Gdzie jestem", () => landMap.center())));
    body.append(make("p", "lead", `Strzałka to ty. Mapa rysuje się sama wzdłuż twojej drogi. ${countItem(s, "map") || s.charted ? "🕳️ to jaskinie, 🏛️ ruiny, a 🔩 wraki." : "Zwinięta mapa ze statku zaznaczy też jaskinie, ruiny i wraki."}`), legend(s));
  };
  const drawBoats = (s: GameState) => {
    const near = boatNearby(s), problem = actions.raftProblem();
    if (s.boats.length) body.append(make("h3", "", s.boats.length > 1 ? "Twoje tratwy" : "Twoja tratwa"));
    s.boats.forEach((raft, index) => {
      const here = near?.index === index, { hull, speed, turning } = towedTraits(raft), left = missingRaftPieces(raft).length, floats = seaworthy(raft), hurt = here && raft.hull < hull;
      const where = s.sailing === index ? "Właśnie nią płyniesz." : here ? "Stoi obok." : `Czeka: ${zoneAt(raft.zone).name}.`;
      const joins = here ? actions.joinProblem() : undefined;
      const side = here ? [button("raft", "Przebuduj", actions.planRaft, problem), ...(floats ? [button("embark", "Wypłyń", actions.embark)] : []), ...(raft.tow ? [button("untie", "Odwiąż", actions.untie)] : []), ...(joins !== undefined ? [button("couple", "Połącz tratwy", actions.joinRafts, joins)] : []), ...(hurt ? [button("repair", "Napraw", actions.repair, actions.repairProblem())] : [])] : [];
      const made = row("🛶", left ? `Tratwa ${raft.built.length}/${raft.built.length + left}` : "Tratwa", `${where} ${raft.built.length ? `Kadłub ${Math.ceil(raft.hull)}/${hull}.` : "Czeka na materiały."}${hasEngine(raft) ? ((raft.fuel ?? 0) > 0 ? ` Paliwo ${Math.ceil(((raft.fuel ?? 0) / SEA.tank) * 100)}%.` : " Bak jest pusty: weź kanister na pokład.") : ""}${raft.tow ? ` Ciągnie segmenty masztu: ${raft.tow}.` : ""}${here && left ? " Stań obok i buduj dużym przyciskiem." : ""}${joins !== undefined ? " Obok leży druga tratwa. Połączenie kosztuje 2 liny." : ""}`, [], side, !hurt ? "" : actions.repairProblem() ? "Do naprawy brakuje kłody." : "Naprawa zużywa 1 kłodę.");
      if (floats) made.querySelector(".about")!.append(make("div", "traits", trait("Wytrzymałość", hull, 400), trait("Szybkość", speed, MAX_SPEED), trait("Zwrotność", turning, 2)));
      body.append(made);
    });
    if (!near) body.append(make("h3", "", s.boats.length ? "Nowa tratwa" : "Zbuduj tratwę"), row("🛶", "Tratwa z części", "Narysuj pokład, wiosła, żagle i kajutę, a potem wybierz miejsce przy samej wodzie. Potrzebna siekiera i młotek.", [], [button("raft", "Narysuj plan", actions.planRaft, problem)], reason(problem)));
    drawHome(s);
    const { x, z } = s.position && !s.dive ? s.position : zoneCenter(s.zone);
    chart.update(s, { x, z, heading: Math.PI }, actions.landmarks());
    body.append(make("h3", "", "Mapa morza"), make("p", "lead", "Krzyżyki to zatopione wraki. Podpłyń tratwą i zanurkuj."+(countItem(s, "map") || s.charted ? " 🕳️ to jaskinie, 🏛️ ruiny, a 🔩 wraki na lądzie." : " Mapa archipelagu zaznaczy tu jaskinie, ruiny i wraki na lądzie.")), chart.element, legend(s));
  };
  /** Kolory terenów na odkrytych wyspach. */
  const legend = (s: GameState) => {
    const seen = new Set(zones.filter((zone) => s.charted || zones.some((one, id) => one.island === zone.island && s.discovered[id])).map(({ biome }) => biome)), list = make("div", "legend");
    for (const biome of Object.keys(biomes) as BiomeId[]) if (seen.has(biome)) list.append(make("span", biome, biomes[biome].name));
    return list;
  };
  /** Droga do domu: czego brakuje tratwie, a potem zapas jedzenia. */
  const drawHome = (s: GameState) => {
    const ship = boatNearby(s, true) ?? boatNearby(s);
    body.append(make("h3", "", "Powrót do domu"));
    const list = homeNeeds(ship?.boat ?? { plan: { deck: [], strong: [], tops: {} }, built: [] }).map(({ kind, have, wanted }) => make("span", have >= wanted ? "need ok" : "need", `${raftParts[kind].icon} ${kind === "strong" ? "Mocny pokład" : raftParts[kind].name} ${Math.min(have, wanted)}/${wanted}`));
    if (!ship || !oceanGoing(ship.boat)) {
      body.append(row("🏠", "Tratwa na ocean", "Mocny pokład albo kadłub łodzi wymaga twardego drewna z Wyspy Mahoniowej i smoły z jaskiń. Płótno na żagiel leży w hiszpańskich fortach i we wrakach.", list, []));
      return;
    }
    const { food } = ship.boat;
    const wanted = provisionsNeeded(s), packed = food >= wanted;
    const durable = (Object.keys(items) as ItemId[]).filter((id) => items[id].restores?.hunger && !items[id].spoils && !items[id].poisons);
    body.append(row("🧺", `Zapas na powrót ${food}/${wanted}`, packed ? "Gotowe." : `${durable.map((id) => `${items[id].name} daje ${items[id].restores!.hunger}`).join(", ")}. Świeże ryby i jagody się psują.`, [],
      packed ? [] : durable.filter((id) => countOwned(s, id) > 0).map((id) => {
        const pack = button(`pack-${id}`, `${items[id].icon} Zapakuj`, () => actions.packFood(id), actions.packProblem(id));
        pack.setAttribute("aria-label", `Zapakuj: ${items[id].name}`);
        return pack;
      })));
    const problem = actions.homeProblem(), go = button("home", "🏠 Wróć do domu", actions.sailHome, problem);
    go.classList.add("wide");
    body.append(go);
    if (reason(problem)) body.append(make("p", "note", reason(problem)));
  };
  /** Pojemnik, do którego gracz teraz zagląda, gdy obok jest ich kilka. */
  let chosen: string | null = null;
  /** Rzecz wybrana w plecaku i to, czy dotknięcie przekłada rzeczy do pojemnika obok. */
  let taken: ItemId | null = null, shifting = false;
  /** Ile sztuk wybranej rzeczy gracz chce wyrzucić. Null oznacza, że jeszcze o tym nie myśli. */
  let tossing: { id: ItemId; count: number } | null = null;
  const refKey = ({ kind, index }: ContainerRef) => `${kind}${index}`;
  /** Rzeczy jako kafelki, po jednym na każde zajęte miejsce. Dotknięcie przekłada cały stos. */
  /** Po ile sztuk przechodzi za jednym dotknięciem. */
  const portions = [["one", "1", () => 1], ["five", "5", () => 5], ["half", "Połowa", (count: number) => Math.ceil(count / 2)], ["all", "Cały stos", (count: number) => count]] as const;
  let portion: (typeof portions)[number][0] = "all", upper = "bag";
  const share = (count: number) => Math.min(count, portions.find(([key]) => key === portion)![2](count));
  const tiles = (from: "in" | "out", list: readonly InventorySlot[], move: (id: ItemId, quantity: number) => void) => {
    const seen = new Map<ItemId, number>();
    return make("div", "tiles", ...list.flatMap(({ id, quantity }) => Array.from({ length: Math.ceil(quantity / items[id].stack) }, (_, i) => {
      const count = Math.min(items[id].stack, quantity - i * items[id].stack), n = seen.get(id) ?? 0, tile = button(`${from}-${id}-${n}`, "", () => move(id, share(count)));
      seen.set(id, n + 1);
      tile.className = "tile";
      tile.append(make("span", "icon", items[id].icon), make("b", "", count > 1 ? String(count) : ""), make("small", "", items[id].name));
      tile.setAttribute("aria-label", `${from === "in" ? "Schowaj" : "Wyjmij"}: ${items[id].name}, sztuk: ${count}`);
      return tile;
    })));
  };
  /** Pojemnik obok: jego zawartość i przyciski. */
  const drawBox = (s: GameState, box: ReturnType<typeof containersNearby>[number], into?: ContainerRef) => {
    const { ref } = box, raft = ref.kind === "raft";
    if (box.slots === 0) return body.append(make("h3", "", `${box.icon} ${box.name}`), make("p", "lead", "Śpij obok, pod dachem, a szybciej odzyskasz siły."), make("div", "ends", careful("store-raze", "Rozbierz", "Na pewno?", () => actions.dismantleStore(ref.index))));
    body.append(make("h3", "", `${box.icon} ${box.name} ${fullness(box).join("/")}`));
    body.append(box.items.length ? tiles("out", box.items, (id, quantity) => (into ? actions.moveBetween(ref, into, id, quantity) : actions.takeOut(ref, id, quantity))) : make("p", "lead", box.holds ? "Pusto. Dotknij wody albo paliwa wyżej, żeby je tu przelać." : raft ? "Pusto. Gdy tratwa zatonie, ładunek przepadnie." : "Pusto. Rzeczy stąd zużyjesz też przy budowaniu i wytwarzaniu obok."));
    const everything = button("stash", "Schowaj materiały", () => actions.putMaterials(ref));
    everything.disabled = !s.inventory.some(({ id }) => items[id].category === "material");
    const gulp = button("sip", "Napij się", () => actions.sip(ref));
    gulp.disabled = !box.items.some(({ id }) => id === "water" || id === "rawWater");
    const end = make("div", "ends", box.holds ? gulp : everything);
    if (!raft && ["granary", "woodshed"].includes(s.stores[ref.index]!.kind)) end.append(button("crew", "👥 Ludzie", () => show("crew")));
    if (!raft && box.items.length === 0 && !isFound(s.stores[ref.index]!.kind)) end.append(careful("store-raze", "Rozbierz", "Na pewno?", () => actions.dismantleStore(ref.index)));
    body.append(end);
  };
  const tileOf = (key: string, id: ItemId, count: number, label: string, onClick: () => void) => {
    const tile = button(key, "", onClick);
    tile.className = "tile";
    tile.append(make("span", "icon", items[id].icon), make("b", "", count > 1 ? String(count) : ""), make("small", "", items[id].name));
    tile.setAttribute("aria-label", label);
    return tile;
  };
  /** Wybór, ile sztuk wyrzucić. */
  const tossRow = (id: ItemId, count: number, owned: number) => {
    const set = (key: string, label: string, to: number) => { const next = Math.min(owned, Math.max(1, to)), made = button(key, label, () => { tossing = { id, count: next }; draw(); }); made.classList.add("plain"); made.disabled = next === count; return made; };
    const step = owned > 10, go = button("toss-go", `Wyrzuć ${count}`, () => { tossing = null; actions.drop(id, count); draw(); }), back = button("toss-back", "Anuluj", () => { tossing = null; draw(); });
    back.classList.add("plain");
    return make("div", "toss",
      make("div", "count", ...(step ? [set("toss-less5", "−5", count - 5)] : []), set("toss-less", "−1", count - 1), make("b", "", `${count} z ${owned}`), set("toss-more", "+1", count + 1), ...(step ? [set("toss-more5", "+5", count + 5)] : [])),
      make("div", "ends", set("toss-half", "Połowa", Math.ceil(owned / 2)), set("toss-all", "Wszystko", owned)), make("div", "ends", go, back));
  };
  /** Wybrana rzecz: opis i wszystko, co da się z nią zrobić. Karta trzyma się dołu okna, więc nie trzeba jej szukać pod listą. */
  const drawPicked = (s: GameState) => {
    const id = taken, lit = id === "torch" && s.light > 0;
    if (!id || !(s.inventory.some((one) => one.id === id) || lit)) return;
    const card = make("div", "picked"), { name, icon, restores, stack, purpose, spoils, guard, hold } = items[id];
    const gains = restores ? [restores.hunger && `sytość +${restores.hunger}`, restores.thirst && `napojenie +${restores.thirst}`, restores.health && `zdrowie +${restores.health}`].filter(Boolean).join(", ") + (spoils ? ". Zepsuje się w nocy." : "") + (purpose ? `. ${purpose}` : "") : guard ? `Rany mniejsze o ${guard.blocks}%.` : purpose ?? "";
    const held = s.hand === id, weapon = held && typeof hold === "number" && hold < 1 ? `Zwierzęta ranią cię słabiej o ${Math.round((1 - hold) * 100)}%.` : held && hold === "light" ? "Świeci w ciemności i odstrasza zwierzęta." : "";
    const grip = canHold(s, id) && !held ? [button(`grip-${id}`, "Weź do ręki", () => actions.hold(id))] : [];
    s.inventory.forEach((slot, index) => {
      if (slot.id !== id) return;
      const { quantity, wear = 0 } = slot, mending = wearsOut(id) && worthMending(slot) ? mendNeeds(slot) : null, side = grip.splice(0);
      if (restores) side.push(button(`eat-${id}`, useVerb(id), () => actions.eat(id)));
      if (isArmour(id)) side.push(button(`on-${index}`, "Załóż", () => actions.putOn(index)));
      if (honeProblem(s, index) === null) side.push(button(`hone-${index}`, "Naostrz", () => actions.hone(index)));
      if (mending) {
        const go = button(`mend-${index}`, "Napraw", () => actions.mend(index));
        go.disabled = mendProblem(s, index) !== null;
        side.push(go);
      }
      const owned = countItem(s, id), many = stack > 1 && owned > 1;
      if (tossing && (tossing.id !== id || !many)) tossing = null;
      // Z kilku sztuk gracz wybiera, ile wyrzuca. Jedną potwierdza drugim dotknięciem.
      if (!many) side.push(careful(`drop-${id}-${index}`, "Wyrzuć", "Na pewno?", () => actions.drop(id)));
      else if (!tossing) { const start = button(`drop-${id}-${index}`, "Wyrzuć", () => { tossing = { id, count: 1 }; draw(); }); start.classList.add("plain"); side.push(start); }
      const one = row(icon, stack === 1 ? `${name}${wearsOut(id) ? ` · stan ${Math.max(1, Math.floor(conditionOf(slot)))}${wear < 0 ? ", mocne ostrze" : "/100"}` : ""}` : `${name} × ${quantity}`, [gains, weapon].filter(Boolean).join(" "),
        mending ? needsList(mending).map(([one, count]) => need(one, countOwned(s, one), count)) : [], [], mending && mendProblem(s, index) === "needsWorkshop" ? "Naprawisz w warsztacie." : "");
      one.querySelector(".side")!.replaceWith(button("unpick", "✕", () => { taken = null; draw(); }));
      card.append(one, make("div", "ends", ...side));
      if (tossing && card.querySelector(".toss") === null) card.append(tossRow(id, Math.min(tossing.count, owned), owned));
    });
    if (!card.childElementCount) card.append(row(icon, name, `Pali się w ręce. ${weapon}`, [], []), make("div", "ends", ...grip));
    body.append(card);
  };
  const drawWorn = (s: GameState) => {
    body.append(make("h3", "", "Na sobie"));
    for (const slot of armourSlots) {
      const one = s.worn?.[slot];
      if (one) body.append(row(items[one.id].icon, `${items[one.id].name} · stan ${Math.max(1, Math.floor(conditionOf(one)))}/100`, "", [], [button(`off-${slot}`, "Zdejmij", () => actions.takeOff(slot))]));
    }
    body.append(make("p", "lead", s.worn ? `Rany są mniejsze o ${Math.round(protection(s))}%.${isHeavy(s) ? " Blacha jest ciężka, więc zdejmij ją przed pływaniem." : ""}` : "Nic. Pancerz zrobisz z kory, skór albo blachy."));
  };
  /** Trzy budowle, które kończą grę. */
  const rescueNeeds = (s: GameState) => {
    const { panel, power, mast, radio } = rescueState(s), chip = (ok: boolean, text: string) => make("span", ok ? "need ok" : "need", text);
    return [chip(panel, "🔆 Zasilanie"), chip(mast, "📡 Maszt"), chip(radio, "📻 Radiostacja"), chip(power >= POWER.call, `🔋 Prąd ${Math.floor(power)}/${POWER.call}%`)];
  };
  const drawRadio = (s: GameState) => {
    const { station, panel, mast } = rescueState(s), at = Math.max(0, station);
    body.append(row("📻", "Ratunek przez radio", "Panel z akumulatorem, maszt i radiostacja muszą stać do 25 m od siebie. Części leżą przy wrakach samolotów i statków, a trzy stalowe segmenty masztu trzeba przyholować tratwą z innych wysp: są przy frachtowcu w Zatoce Cieśli, przy kutrze na Żółwiej Plaży i przy kontenerach na Przylądku Santa Cruz i Betonowym Brzegu.", rescueNeeds(s), []));
    for (const [id, done] of [["solar", panel], ["tower", mast], ["radio", station >= 0]] as const) {
      if (done) continue;
      const known = knows(s, id), { requirements, girders } = recipes[id];
      body.append(row(buildings[id].icon, buildings[id].name, known ? recipes[id].purpose ?? "" : `Receptura jest jeszcze nieodkryta. ${milestones.electrics.goal}`, known ? (Object.keys(requirements) as ItemId[]).map((one) => need(one, countOwned(s, one), requirements[one]!)).concat(girders ? [steelChip(s, girders)] : []) : [], []));
    }
    if (station >= 0) {
      const calling = actions.callProblem(at), listening = actions.listenProblem(at), call = careful("call", "📻 Wezwij pomoc", "To zakończy grę. Wzywasz?", () => actions.callRescue(at)), hear = button("listen", "📡 Posłuchaj pogody", () => actions.listen(at), listening);
      call.disabled = calling !== null;
      call.classList.remove("plain");
      for (const one of [call, hear]) one.classList.add("wide");
      const why = calling === "notHere" ? "Podejdź do radiostacji." : reason(calling);
      body.append(call, ...(why ? [make("p", "note", why)] : []), hear);
    }
    body.append(make("p", "lead", "Możesz też wrócić sam, dużą tratwą z zapasem jedzenia."));
  };
  /** Składniki wybrane do garnka. */
  let pot: ItemId[] = [];
  const drawCook = (s: GameState) => {
    const owned = new Map(pantry(s)), left = (id: ItemId) => (owned.get(id) ?? 0) - pot.filter((one) => one === id).length;
    // Czego już nie ma, to wypada z garnka.
    for (const id of [...new Set(pot)]) while (left(id) < 0) pot.splice(pot.lastIndexOf(id), 1);
    const tile = (key: string, id: ItemId, count: number, label: string, run: () => void) => {
      const one = button(key, "", () => { run(); draw(); });
      one.className = "tile";
      one.append(make("span", "icon", items[id].icon), make("b", "", count > 1 ? String(count) : ""), make("small", "", items[id].name));
      one.setAttribute("aria-label", `${label}: ${items[id].name}`);
      return one;
    };
    const near = s.buildings[actions.hearth()];
    if (near) {
      body.append(make("h3", "", `🔥 ${buildings[near.id].name}`), make("p", "lead", near.cold ? `Ogień się nie pali. Drewna jest na ${hoursOf(burnsFor(near))}.` : `Ogień będzie się palił jeszcze ${hoursOf(burnsFor(near))}.`));
      body.append(make("div", "groups", ...logs.map((log) => { const one = button(`log-${log}`, `${items[log].icon} Dołóż: ${items[log].name} (${countOwned(s, log)})`, () => actions.feed(log)); one.disabled = !fits(near, log) || countOwned(s, log) < 1; return one; })));
    }
    const dish = dishOf(pot), known = dish && knows(s, dish.id), problem = cookProblem(s, pot);
    body.append(make("h3", "", `🍲 Na ogniu ${pot.length}/${COOKING.pot}`));
    body.append(pot.length ? make("div", "tiles pot", ...pot.map((id, i) => tile(`pot-${i}`, id, 1, "Wyjmij z garnka", () => pot.splice(i, 1)))) : make("p", "lead", "Dotknij składników, które chcesz ugotować. Jedna rzecz się upiecze, a z kilku wyjdzie danie."));
    if (pot.length) {
      const name = dish ? (known ? `${madeBy(dish.id).icon} Wyjdzie: ${recipeName(dish.id)}` : "🤔 Wygląda na przepis, którego jeszcze nie znasz.") : pot.length > 1 ? "🫕 Z tego wyjdzie tylko breja." : "Dołóż coś jeszcze.", go = button("cook-go", "Na ogień", () => { const chosen = pot; pot = []; actions.cook(chosen); }, problem);
      go.classList.add("wide");
      const extra = dish ? needsList(dish.needs).filter(([id]) => !pot.includes(id)).map(([id, count]) => need(id, countOwned(s, id), count)) : [];
      body.append(make("p", "lead", name), ...extra, go);
      if (reason(problem)) body.append(make("p", "note", reason(problem)));
      else if (problem === "missingTools") body.append(make("p", "note", "Brakuje garnka albo noża."));
    }
    const free = [...owned.keys()].filter((id) => left(id) > 0);
    body.append(make("h3", "", "Składniki"), free.length ? make("div", "tiles", ...free.map((id) => tile(`add-${id}`, id, left(id), "Do garnka", () => { if (pot.length < COOKING.pot) pot.push(id); }))) : make("p", "lead", "Nie masz nic więcej do ugotowania."));
    body.append(make("p", "lead", "Zdejmij danie, gdy znacznik jest na zielonym polu. Na żółtym wyjdzie dodatkowa porcja, a na czerwonym się przypali."));
  };
  const show = (next: Tab) => { tab = next; asked = null; body.scrollTop = 0; draw(); };
  /** Rzeczy z plecaka są na samej górze: najpierw to, co bierze się do ręki, potem reszta. Wszystko inne jest pod nimi. */
  type Box = ReturnType<typeof containersNearby>[number];
  const boxChips = (boxes: readonly Box[], box: Box) => make("div", "boxes", ...boxes.map((one) => {
    const pick = button(`box-${refKey(one.ref)}`, one.slots ? `${one.icon} ${fullness(one).join("/")}` : one.icon, () => { chosen = refKey(one.ref); if (upper === chosen) upper = "bag"; draw(); });
    pick.setAttribute("aria-pressed", String(one === box));
    pick.setAttribute("aria-label", `${one.name}, zajęte ${fullness(one).join(" z ")}`);
    return pick;
  }));
  const drawBag = (s: GameState) => {
    const boxes = containersNearby(s), box = boxes.find(({ ref }) => refKey(ref) === chosen) ?? boxes[0], moving = shifting && box !== undefined && box.slots > 0;
    if (box) {
      const mode = (key: string, label: string, on: boolean) => { const made = button(key, label, () => { shifting = on; draw(); }); made.setAttribute("aria-pressed", String(on === moving)); return made; };
      if (boxes.some(({ slots }) => slots > 0)) body.append(make("div", "boxes", mode("mode-use", "Używaj", false), mode("mode-move", "Przekładaj", true),
        ...(!moving && boxes.some(({ ref }) => ref.kind === "store" && ["granary", "woodshed"].includes(s.stores[ref.index]!.kind)) ? [button("crew", "👥 Ludzie", () => show("crew"))] : [])));
      if (boxes.length > 1 && !moving && box.slots === 0) body.append(boxChips(boxes, box));
    }
    if (moving) {
      // U góry plecak albo inny pojemnik, na dole wybrany pojemnik. Dotknięta rzecz przechodzi na drugą stronę.
      const others = box.holds ? [] : boxes.filter((one) => one !== box && one.slots > 0 && !one.holds), other = others.find(({ ref }) => refKey(ref) === upper) ?? null;
      const pick = (key: string, label: string, name: string, on: boolean, run: () => void) => { const made = button(key, label, () => { run(); draw(); }); made.setAttribute("aria-pressed", String(on)); made.setAttribute("aria-label", name); return made; };
      body.append(make("p", "lead", "Ile przenieść jednym dotknięciem:"), make("div", "boxes portions", ...portions.map(([key, label]) => pick(`portion-${key}`, label, `Przenoś: ${label}`, portion === key, () => { portion = key; }))));
      body.append(make("h3", "", other ? `${other.icon} ${other.name} ${fullness(other).join("/")}` : `🎒 Plecak ${bagUsed(s)}/${bagSlots(s)}`));
      if (others.length) body.append(make("div", "boxes", pick("upper-bag", "🎒 Plecak", "Z plecaka", !other, () => { upper = "bag"; }), ...others.map((one) => pick(`upper-${refKey(one.ref)}`, `${one.icon} ${fullness(one).join("/")}`, `Z pojemnika: ${one.name}`, one === other, () => { upper = refKey(one.ref); }))));
      const list = other ? other.items : s.inventory;
      body.append(list.length ? tiles("in", list, (id, quantity) => (other ? actions.moveBetween(other.ref, box.ref, id, quantity) : actions.putAway(box.ref, id, quantity))) : make("p", "lead", other ? "Pusto." : "Nic nie masz przy sobie."));
      body.append(make("p", "swap", "⇅ Dotknij rzeczy, żeby ją przenieść"));
      if (boxes.length > 1) body.append(boxChips(boxes, box));
      return void drawBox(s, box, other?.ref);
    }
    const isGear = (id: ItemId) => canHold(s, id) && (items[id].category === "tool" || (items[id].strike ?? 0) > 9), gear = (Object.keys(items) as ItemId[]).filter(isGear);
    // Ręce mają osobne okienko: co teraz trzymają i co można do nich wziąć.
    const arms = actions.inArms(), both = arms ? stores[arms.kind] : s.carrying ? items[s.carrying] : null, beside = both ? null : actions.boxNear(), grip = make("div", "grip");
    grip.append(make("h3", "", "✋ W rękach"));
    if (both) grip.append(row(both.icon, both.name, arms ? "Obie ręce są zajęte. Do środka możesz sięgać jak zwykle." : "Obie ręce są zajęte.", [], [button("set-down", "Połóż", () => actions.setDown())]));
    else if (s.hand) grip.append(row(items[s.hand].icon, items[s.hand].name, "", [], [button("hold-none", "Schowaj", () => actions.hold(null))]));
    else grip.append(make("p", "lead", "Ręce są puste."));
    if (beside) { const go = button("lift", `${stores[beside.kind].icon} Weź w ręce: ${stores[beside.kind].name.toLowerCase()}`, () => actions.lift()); go.classList.add("wide"); grip.append(go); }
    body.append(grip);
    if (gear.length && !both) grip.append(make("p", "lead", "Dotknij, żeby wziąć do ręki."), make("div", "tiles hands", ...gear.map((id) => {
      const tile = tileOf(`hold-${id}`, id, countItem(s, id), `Weź do ręki: ${items[id].name}`, () => { taken = id; if (s.hand === id) draw(); else actions.hold(id); });
      tile.setAttribute("aria-pressed", String(s.hand === id));
      return tile;
    })));
    body.append(make("h3", "", `🎒 Plecak ${bagUsed(s)}/${bagSlots(s)}`));
    const order = ["food", "tool", "material"], rest = [...new Set(s.inventory.map(({ id }) => id))].filter((id) => !gear.includes(id)).sort((a, b) => order.indexOf(items[a].category) - order.indexOf(items[b].category));
    if (rest.length) body.append(make("p", "lead", "Dotknij, żeby użyć albo wyrzucić."), make("div", "tiles picks", ...rest.map((id) => {
      const tile = tileOf(`pick-${id}`, id, countItem(s, id), `${items[id].name}, sztuk: ${countItem(s, id)}`, () => { taken = taken === id ? null : id; draw(); });
      tile.setAttribute("aria-pressed", String(taken === id));
      if (s.hand === id) tile.classList.add("wanted");
      return tile;
    })));
    if (!gear.length && !rest.length) body.append(make("p", "lead", "Nic nie masz przy sobie."));
    const seeds = emptyBed(s) >= 0 ? s.inventory.flatMap(({ id }) => (isCrop(id) ? [button(`plant-${id}`, `🌱 Posadź: ${items[id].name.toLowerCase()}`, () => actions.plant(id))] : [])) : [];
    if (seeds.length) body.append(make("div", "ends", ...seeds));
    drawPicked(s);
    drawWorn(s);
    body.append(row("📜", "Dziennik", `${nextGoal(s) ? `Następny cel: ${nextGoal(s)!.text} ` : ""}Znalezione strony: ${s.journal.length} z ${pageIds.length}.${s.heart === "carried" ? " Masz przy sobie Serce Góry." : ""}`, [], [button("journal", "Otwórz", () => show("journal"))]));
    if (box && box.slots === 0) drawBox(s, box);
    body.append(make("h3", "", "Gra"), make("p", "lead", "Gra zapisuje się sama w tej przeglądarce. Możesz zamknąć stronę i wrócić później."));
    const guide = make("a", "do wide", "📘 Poradnik: receptury, mapa i fabuła");
    guide.href = "poradnik/";
    guide.target = "_blank";
    guide.rel = "noopener";
    body.append(guide);
    const again = careful("new-game", "Nowa gra", "Na pewno? Obecna gra przepadnie.", actions.newGame);
    again.classList.add("wide");
    body.append(again);
  };

  const ofBag = () => tab === "cook" || tab === "journal" || tab === "tribe" || tab === "crew" || tab === "map";
  /** Rozmowa w osadzie: słowa, zaufanie, dary i gościna. */
  let words: { name: string; role: string; line: string; captive?: number } | null = null;
  const drawTribe = (s: GameState) => {
    if (words) body.append(make("h3", "", `🛖 ${words.name}`), make("p", "lead", `${words.role.charAt(0).toUpperCase()}${words.role.slice(1)}`), make("article", "page", make("blockquote", "polish", words.line)));
    if (words?.captive !== undefined && !s.freed.includes(words.captive)) {
      const who = words.captive, { price, skill } = captives[who]!, problem = actions.ransomProblem(who), go = careful("ransom", `🕊️ Wykup za ${price} monet`, "Na pewno?", () => actions.ransom(who));
      go.disabled = problem !== null;
      go.classList.add("wide");
      go.classList.remove("plain");
      body.append(make("p", "lead", `Najlepiej zna się na ${trades[skill]}. Wykupiony od razu jest wolny.`), go, ...(problem ? [make("p", "note", problem === "notHere" ? "Podejdź bliżej." : reason(problem) ?? "")] : []), make("p", "lead", purse(s)));
    }
    if (words?.captive !== undefined && s.freed.includes(words.captive) && !s.crew.some(({ who }) => who === words!.captive)) {
      const who = words.captive, { skill } = captives[who]!, problem = actions.inviteProblem(who), go = button("invite", "🏕️ Zaproś do bazy", () => actions.invite(who), problem);
      go.classList.add("wide");
      body.append(make("p", "lead", `Najlepiej zna się na ${trades[skill]}. Będzie pracować za jedzenie ze spichlerza i dach nad głową.`), go, ...(problem ? [make("p", "note", problem === "notHere" ? "Podejdź bliżej." : reason(problem))] : []));
    }
    const { trust, angry } = s.tribe, bar = make("div", "trust"), fill = make("i");
    fill.style.width = `${trust}%`;
    bar.append(fill);
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", `Zaufanie osady ${Math.round(trust)} na ${TRIBE.most}`);
    body.append(make("h3", "", `🤝 Zaufanie ${Math.round(trust)}/${TRIBE.most}`), bar, make("p", "lead", angry ? "Osada jest na ciebie zła." : isFriend(s) ? "Uważają cię za przyjaciela." : `Od ${TRIBE.friend} uznają cię za przyjaciela. Przynoś dary, jeden dziennie.`));
    if (isFriend(s)) body.append(row("🍲", "Zjedz z nami", "Miska gulaszu z garnka na placu, raz dziennie.", [], [button("feast", "Zjedz", () => actions.feast(), actions.feastProblem())]));
    const list = giftsOf(s);
    body.append(make("h3", "", "🎁 Dar"));
    if (!list.length) body.append(make("p", "lead", "Nie masz przy sobie nic, co by ich ucieszyło. Lubią perły, złoto, skóry, tkaniny, owoce i dobre jedzenie."));
    else if (actions.giveProblem(list[0]!) === "giftToday") body.append(make("p", "lead", "Dzisiejszy dar już przyjęli. Wróć jutro."));
    else for (const id of list) body.append(row(items[id].icon, `${items[id].name} × ${countItem(s, id)}`, `Zaufanie +${gifts[id]}`, [], [button(`give-${id}`, "Podaruj", () => actions.give(id), actions.giveProblem(id))]));
    body.append(make("h3", "", "🪙 Handel"));
    if (trust < MARKET.from) return void body.append(make("p", "lead", `Osada handluje od zaufania ${MARKET.from}.`));
    body.append(make("p", "lead", `${purse(s)}${isFriend(s) ? " Przyjaciele płacą mniej." : ""}`));
    wares.forEach(({ id, count, price }, ware) => { const left = leftOf(s, ware); body.append(row(items[id].icon, `${items[id].name} × ${count}`, `Cena ${priceFor(s, price)} 🪙 · ${left ? `zostało ${left}` : "na dziś koniec"}`, [], [button(`buy-${ware}`, "Kup", () => actions.buy(ware), actions.buyProblem(ware))])); });
    const goods = (Object.keys(wanted) as ItemId[]).filter((id) => countItem(s, id) > 0);
    body.append(make("h3", "", "Sprzedaj"), make("p", "lead", goods.length ? `Osada ma dziś jeszcze ${purseOf(s)} 🪙.` : "Kupią od ciebie dobre jedzenie, skóry, płótno, metal i apteczki."));
    for (const id of goods) body.append(row(items[id].icon, `${items[id].name} × ${countItem(s, id)}`, `Dostaniesz ${wanted[id]} 🪙`, [], [button(`sell-${id}`, "Sprzedaj", () => actions.sell(id), actions.sellProblem(id))]));
  };
  const jobs: readonly [Trade, string][] = [["garden", "🌱 Ogród"], ["traps", "🪤 Pułapki"], ["wood", "🪓 Drewno"], ["cook", "🍲 Kuchnia"], ["fire", "🔥 Ogień"], ["craft", "🛠️ Warsztat"]];
  const idles: Record<Idle, string> = {
    noBeds: "Nie ma tu żadnej grządki.", noSeeds: "Brakuje sadzonek. Włóż do spichlerza bataty, kukurydzę albo ananasy.", noTraps: "Nie ma pułapek w pobliżu.", noWoodshed: "Nie ma gdzie odkładać drewna. Zbuduj składzik.", full: "Nie ma już miejsca w spichlerzu albo w składziku.",
    noFire: "Nie ma się przy czym gotować: ogień zgasł albo nie ma ogniska. Ktoś może go pilnować.", noHearth: "Nie ma tu żadnego ogniska.", noFuel: "Brakuje drewna do ognia. Włóż patyki do składziku albo do spichlerza.", nothingToCook: "W spichlerzu nie ma nic do ugotowania.", noOrder: "Czeka, aż powiesz, co robić.", noStation: "Brakuje w bazie stanowiska do tej pracy.", noMaterials: "Brakuje materiałów w składziku i w spichlerzu.", enough: "Zapas jest już pełny.",
  };
  /** Ludzie w bazie: kto co robi, czego brakuje i co dziś powstało. */
  const drawCrew = (s: GameState) => {
    const heart = granaryOf(s), all = s.crew.length, days = heart && all ? Math.floor(foodIn(heart.items) / (CREW.eats * all)) : 0, here = actions.crewHere();
    body.append(make("h3", "", `👥 Ludzie w bazie ${all}`));
    if (!heart) return body.append(make("p", "lead", "Zbuduj spichlerz. To z niego jedzą pracownicy i on wyznacza środek bazy."));
    body.append(make("div", "needs", make("span", all && days < 2 ? "need" : "need ok", all ? `🍽️ Jedzenie na ${days} ${days === 1 ? "dzień" : "dni"}` : `🍽️ Sytość w spichlerzu ${foodIn(heart.items)}`), make("span", roofs(s).length >= all ? "need ok" : "need", `🛖 Miejsca pod dachem ${roofs(s).length}`), make("span", bedsUnderRoof(s).length >= all ? "need ok" : "need", `🛏️ Łóżka pod dachem ${bedsUnderRoof(s).length}`)));
    body.append(make("p", "lead", all ? "Biorą i odkładają rzeczy tylko w spichlerzu i w składziku. Twoich skrzyń nie ruszają." : "Nikt tu jeszcze nie pracuje. Wykup jeńca w osadzie na Wyspie Ognia, a potem zaproś go do siebie."));
    if (all && !here) body.append(make("p", "note", "Pracę rozdzielisz tylko w bazie."));
    for (const one of s.crew) {
      const { name, skill } = captives[one.who]!, there = present(s).includes(one);
      const state = !there ? "Przypłynie o świcie." : one.sulk ? `⚠️ ${one.why === "bed" ? "Nie ma łóżka pod dachem i nie pracuje." : `${one.why === "food" ? "Głoduje" : "Nie ma gdzie spać"} i nie pracuje. Odejdzie za ${CREW.patience - one.sulk} dni.`}` : !one.job ? "Odpoczywa." : one.idle ? idles[one.idle] : "Pracuje.";
      const chips = one.made.map(({ id, quantity }) => make("span", "need ok", `${items[id].icon} ${quantity}`)), card = row("🧑‍🌾", name, `Najlepiej zna się na ${trades[skill]}.`, chips, [], state);
      if (there && !one.sulk && !one.idle) card.querySelector(".note")?.classList.add("fine");
      body.append(card);
      const pick = (key: string, title: string, on: boolean, run: () => void) => { const made = button(key, title, run); made.setAttribute("aria-pressed", String(on)); made.disabled = !here; return made; };
      body.append(make("div", "groups", ...jobs.map(([job, title]) => pick(`job-${one.who}-${job}`, title, one.job === job, () => actions.assign(one.who, one.job === job ? null : job)))));
      if (one.job === "craft") body.append(make("div", "groups", ...orders.filter((id) => knows(s, id)).map((id) => pick(`order-${one.who}-${id}`, `${madeBy(id).icon} ${recipeName(id)}`, one.order === id, () => actions.assign(one.who, "craft", id)))));
      const bed = button(`bed-${one.who}`, bedOf(s, one.who) ? "🛏️ Inne łóżko" : "🛏️ Przydziel łóżko", () => actions.assignBed(one.who));
      bed.disabled = !here || !freeBeds(s).length;
      const away = careful(`away-${one.who}`, "Odeślij do osady", "Na pewno?", () => actions.sendAway(one.who));
      away.disabled = !here;
      body.append(make("div", "ends", bed, away));
    }
  };
  const purse = (s: GameState) => `Masz ${countItem(s, "gold")} 🪙 i ${countItem(s, "pearl")} ⚪. Perła jest warta ${MARKET.pearl} monet.`;
  /** Dziennik: strony według ludzi, którzy byli tu przed graczem. Czego nie umie przeczytać, widzi jako znaki albo po hiszpańsku. */
  const drawJournal = (s: GameState) => {
    // Najpierw to, co zostało do zrobienia. Ukończone cele idą na koniec.
    const all = goalsOf(s), left = all.filter(({ done }) => !done), past = all.filter(({ done }) => done);
    body.append(make("h3", "", `🎯 Cele ${past.length}/${all.length}`), ...left.map(({ icon, text, how }, i) => row(icon, i === 0 ? `Teraz: ${text.toLowerCase()}` : text, how, [], [])));
    if (past.length) body.append(make("div", "needs", ...past.map(({ text }) => make("span", "need ok", `✅ ${text}`))));
    body.append(make("h3", "", "📜 Zapiski"), make("p", "lead", s.journal.length ? `Znalezione strony: ${s.journal.length} z ${pageIds.length}.` : "Na razie pusto. Ślady tych, którzy byli tu wcześniej, leżą na plażach, w świątyniach, w fortach, w bunkrach i pod wulkanem."));
    if (s.heart) body.append(row("❤️‍🔥", "Serce Góry", s.heart === "carried" ? "Masz je przy sobie. Zanieś je na brzeg krateru na Wyspie Ognia i oddaj górze." : "Oddane górze. Zmarli odpoczywają.", [], []));
    for (const id of Object.keys(chapters) as ChapterId[]) {
      const found = pageIds.filter((page) => pages[page].chapter === id && s.journal.includes(page));
      if (!found.length) continue;
      body.append(make("h3", "", `${chapters[id].icon} ${chapters[id].name}`));
      for (const page of found) {
        const { language, text } = readPage(s, page), entry = make("article", "page", make("h4", "", pages[page].title), make("blockquote", language, text));
        if (language === "spanish") entry.querySelector("blockquote")!.lang = "es";
        if (language !== "polish") entry.append(make("p", "note", language === "signs" ? "Nieznane pismo. Ktoś musiał kiedyś spisać słownik tego języka." : "To po hiszpańsku. Przydałby się słownik hiszpańsko-polski."));
        body.append(entry);
      }
    }
  };

  function draw(): void {
    if (!state) return;
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.key : undefined, top = body.scrollTop;
    for (const name of ["bag", "craft", "boats"] as const) find(`tab-${name}`).setAttribute("aria-selected", String(name === (ofBag() ? "bag" : tab === "grid" || tab === "radio" ? "craft" : tab)));
    body.setAttribute("aria-labelledby", `tab-${ofBag() ? "bag" : tab === "grid" || tab === "radio" ? "craft" : tab}`);
    body.replaceChildren();
    ({ craft: drawCraft, grid: drawGrid, boats: drawBoats, bag: drawBag, radio: drawRadio, cook: drawCook, journal: drawJournal, tribe: drawTribe, crew: drawCrew, map: drawMap })[tab](state);
    body.scrollTop = top;
    if (focused) body.querySelector<HTMLElement>(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  }
  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    asked = null;
    find("bag-open").focus({ preventScroll: true });
  };
  for (const name of ["bag", "craft", "boats"] as const) find(`tab-${name}`).addEventListener("click", () => show(name));
  find("panel-close").addEventListener("click", close);
  root.addEventListener("click", (e) => { if (e.target === root) close(); });
  window.addEventListener("keydown", (e) => { if (e.code === "Escape") close(); });
  return {
    isOpen: () => !root.hidden,
    speak(next) { words = next; },
    open(next, category, move = false) {
      if (next === "bag") { shifting = move; taken = null; body.scrollTop = 0; }
      if (category) group = category;
      if (next && next !== tab) { tab = next; body.scrollTop = 0; }
      root.hidden = false;
      draw();
      if (tab === "map") landMap.center();
      find("panel-close").focus({ preventScroll: true });
    },
    close,
    update(next) {
      state = next;
      if (!root.hidden) draw();
    },
  };
}
