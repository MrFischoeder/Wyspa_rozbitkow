import { airIn, airText, tanksIn, tanksOn } from "../game/air";
import { tells } from "../game/mode";
import { deckPacks, packProblem } from "../game/packs";
import { bins, canStash, pouches, pouchItem, stowed, type Pouch } from "../game/bins";
import { drawWardrobe } from "./wardrobe";
import { canDesign } from "../game/house";
import { piecesOf } from "../game/plan";
import { apartIn, countCommon, countIn, roomInBox, holdable, holdsCrowbar, packed, pileSize, slotsUsed, wornPack, type Water, type Wet } from "../game/effects";
import { splittable } from "../game/storage";
import { fits as fitsHand, inHand, isHeld, sideOf, type Side, slings } from "../game/hands";
import { drawPalms, freeSides, gripLabel, handMark } from "./palms";
import { captives, trades, type Trade } from "../game/data/captives";
import { CREW, orders, type Idle, type Order } from "../game/data/crew";
import { foodIn, granaryOf, present, roofs, bedOf, bedsUnderRoof, freeBeds } from "../game/crew";
import { MARKET, wanted, wares } from "../game/data/market";
import { leftOf, priceFor, purseOf } from "../game/trade";
import { gifts, TRIBE } from "../game/data/tribe";
import { giftsOf, isFriend } from "../game/tribe";
import { placeOn } from "../game/armour";
import { conditionOf, honeProblem, mendNeeds, mendProblem, wearsOut, worthMending } from "../game/upkeep";
import { chapters, pageIds, pages, type ChapterId } from "../game/data/story";
import { goalsOf, nextGoal } from "../game/goals";
import { readPage } from "../game/journal";
import { items, type ArmourSlot, type ItemId } from "../game/data/items";
import { buildings, recipes, type Recipe, type RecipeId } from "../game/data/recipes";
import { isMastered, layoutOf } from "../game/bench";
import { atWindow, benchFor, AT_ONCE, inBulk, mostTimes, ownedNow as countOwned, planCraft, stationOf } from "../game/crafting";
import { milestoneIds, milestones, TECH_TREE, type MilestoneId } from "../game/data/milestones";
import { knows, taughtBy } from "../game/milestones";
import { rescueState } from "../game/radio";
import { needsList, type Needs } from "../game/parts";
import { isSown } from "../game/data/crops";
import { emptyBed } from "../game/garden";
import { zoneAt, zoneCenter, biomes, zones, type BiomeId } from "../game/data/zones";
import { POWER, SEA } from "../game/data/balance";
import { canoePlan, isCanoe, raftCost, raftPieces, hasEngine, homeNeeds, MAX_SPEED, oceanGoing, raftParts, seaworthy } from "../game/raftPlan";
import { burnsFor, fits, logs, type Log } from "../game/hearth";
import { hoursOf } from "./hud";
import { COOKING, cookProblem, dishOf, pantry, roastFire, roastOf, roastSeconds, toRoast } from "../game/cooking";
import { isPack, stores } from "../game/data/stores";
import { towedTraits } from "../game/towing";
import { boatNearby, missingRaftPieces, provisionsNeeded } from "../game/sailing";
import type { Bin, GameState, InventorySlot, Store } from "../game/state";
import { bagSlots, bagUsed, canHold, containersNearby, countItem, atStation, hasTool, standIn, fullness, type ContainerRef, type Rejection } from "../game/turn";
import type { Point } from "../world/hex";
import type { Interior } from "../world/interior";
import { siteAt } from "../game/data/sites";
import type { IslandOutline } from "../world/outline";
import { createChart, type Landmark } from "./chart";
import { vessels } from "../game/data/liquids";
import { kindsIn, level, pileKey, pileName, piles, type Pile } from "./piles";
import { createGrid, need, partChip, reason, sketch, steelChip } from "./grid";
import { isSeen, PINS } from "../game/explore";
import { createStation } from "./station";
import { createStrip } from "./strip";
import { createSearch, groups, MOST_USES, search } from "./search";
import { createCaveMap } from "./caveMap";
import { createLandMap, type Whereabouts } from "./landMap";
import { duration, madeBy, recipeName, useVerb } from "./hud";

/** Co panel może zlecić grze. */
export interface PanelActions {
  /** Pojemnik, który gracz niesie w obu rękach. */
  inArms(): Store | null;
  /** Najbliższy pojemnik, który da się wziąć w ręce. */
  boxNear(): Store | null;
  /** Plecaki: zdjąć (na ziemię albo od razu do rąk) i założyć ten z podanego pojemnika. */
  packOff(id: ItemId, carry: boolean): void;
  packOn(index: number): void;
  /** Zakłada plecak, który leży na pokładzie tratwy. */
  deckOn(boat: number, index: number): void;
  /** Wkłada rzecz do kieszeni kurtki albo worka w ręce, a null z powrotem do plecaka. */
  stash(id: ItemId, bin: Bin | null, which: { apart?: number | undefined; index?: number }): void;
  /** Numer pojemnika niesionego w rękach albo -1. */
  armsIndex(): number;
  lift(): void;
  /** Gracz zagląda do pojemnika o tym numerze, więc jego wieko się otwiera. */
  peek(index: number): void;
  /** Odkłada na ziemię to, co gracz niesie w obu rękach. */
  setDown(): void;
  /** Miejsca nad wrakami na mapie morza. */
  wrecks: readonly Point[];
  /** Własne znaki na mapie: nowy, zmiana podpisu i zabranie. */
  addPin(at: Point, text: string): void;
  renamePin(index: number, text: string): void;
  removePin(index: number): void;
  /** Kształt każdej wyspy na mapę. */
  outlines: readonly IslandOutline[];
  /** Wejścia do podziemi i wnętrze o danym numerze. */
  entrances(): readonly (Point & { site: number })[];
  interiorOf(site: number): Interior;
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
  /** Rysuje plan przy stole. Null to nowy dom albo nowa tratwa, a liczba to numer przebudowywanych. */
  planHouse(index: number | null): void;
  /** Rozbiera dom obok gracza. */
  demolishHouse(): void;
  /** Rysowanie po ziemi, którędy ma biec palisada. */
  drawFence(): void;
  planProblem(): Rejection | null;
  /** Dom, przy którym stoi gracz: ile części już stoi. */
  /** Gotowa ściana, przy której stoi gracz, i co można z nią zrobić. */
  wallHere(): { kind: Opening; problem(kind: Opening): Rejection | null; needs(kind: Opening): Needs } | null;
  refit(kind: Opening): void;
  houseHere(): { built: number; all: number } | null;
  /** Otwiera plan tratwy: nowej albo tej obok. */
  planRaft(index: number | null): void;
  planCanoe(): void;
  dismantleRaft(): void;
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
  /** Stanowisko z własnym oknem, przy którym stoi gracz: numer budowli albo -1. */
  stationHere(): number;
  feedAt(index: number, log: Log): void;
  lightAt(index: number): void;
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
  eat(id: ItemId, apart?: number): void;
  /** `amount` to liczba sztuk. */
  drop(id: ItemId, amount?: number, wet?: Wet, which?: { apart?: number; index?: number }): void;
  /** Wydziela rzeczy do osobnego okienka albo odkłada je z powrotem na stos. */
  split(id: ItemId, quantity: number, how?: { index?: number; each?: boolean }): void;
  join(id: ItemId, apart: number): void;
  /** Sadzi w wolnej grządce obok. */
  plant(id: ItemId): void;
  /** Ostrzenie kamieniem i naprawa w warsztacie. Numer to miejsce w ekwipunku. */
  hone(index: number): void;
  putOn(index: number): void;
  takeOff(slot: ArmourSlot): void;
  mend(index: number): void;
  /** Bierze broń albo światło do ręki. Null opróżnia rękę. */
  hold(id: ItemId | null, side?: Side, apart?: number): void;
  /** Wiesza na plecach rzecz o tym numerze w ekwipunku, a null chowa ją do plecaka. */
  sling(index: number | null): void;
  unsling(): void;
  /** Przekładanie rzeczy między graczem a pojemnikiem obok. */
  putAway(ref: ContainerRef, id: ItemId, quantity: number, wet?: Wet, apart?: number): void;
  takeOut(ref: ContainerRef, id: ItemId, quantity: number, wet?: Wet, apart?: number): void;
  putMaterials(ref: ContainerRef): void;
  dismantleStore(index: number): void;
  /** Prosto z pojemnika do pojemnika. */
  moveBetween(from: ContainerRef, to: ContainerRef, id: ItemId, quantity: number, wet?: Wet, apart?: number): void;
  sip(ref: ContainerRef): void;
  pourAll(ref: ContainerRef, kind?: Water): void;
  menu(): void;
}

export interface Panel {
  isOpen(): boolean;
  /** Z podaną zakładką albo tą, która była ostatnio. */
  /** `move` otwiera plecak od razu z przekładaniem do pojemnika obok. */
  open(tab?: Tab, category?: Recipe["category"], move?: boolean, into?: ContainerRef): void;
  /** Okno stanowiska obok: od listy, od nowa. */
  atWork(): void;
  /** Co mówi osoba, z którą gracz rozmawia. */
  speak(words: { name: string; role: string; line: string; captive?: number }): void;
  close(): void;
  /** Odświeża treść, jeśli panel jest otwarty. */
  update(state: GameState): void;
}

/** Radio, łodzie i plany nie mają własnych zakładek: otwierają się przy radiostacji, przy łodzi albo z mapy i przy stole projektowym. */
export type Opening = "wall" | "door" | "window";
export type Tab = "craft" | "grid" | "boats" | "plans" | "bag" | "radio" | "cook" | "journal" | "tribe" | "crew" | "map" | "clothes" | "station";

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  if (className) made.className = className;
  made.append(...children);
  return made;
}

/** Kiedy zepsuje się świeże jedzenie z tego stosu. */
const spoilText = ({ quantity, old = 0 }: { quantity: number; old?: number } = { quantity: 0 }) => (old === 0 ? "Wytrzyma jeszcze jedną noc, po drugiej się zepsuje." : old >= quantity ? "Zepsuje się tej nocy." : `Tej nocy zepsuje się ${old} szt., a reszta po następnej.`);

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
  const row = (icon: string, title: string, text: string, needs: Node[], side: Node[], note = "") => {
    const about = make("div", "about", make("h4", "", title));
    if (text) about.append(make("p", "", text));
    if (needs.length) about.append(make("div", "needs", ...needs));
    if (note) about.append(make("p", "note", note));
    return make("div", "row", make("span", "icon", icon), about, make("div", "side", ...side));
  };
  /** Brak materiałów widać już po liczbach, więc go nie powtarzamy. */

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

  /** Księga: pole wyszukiwania, a pod nim działy albo wyniki. Przy pisaniu zmieniają się tylko wyniki. */
  const drawCraft = (s: GameState) => {
    body.append(seek.bar, shelf);
    fillCraft(s);
  };
  const seek = createSearch(() => { body.scrollTop = 0; if (state) fillCraft(state); }), shelf = make("div", "found");
  const drawHouse = (s: GameState) => {
    const here = actions.houseHere(), blocked = actions.planProblem(), table = atStation(s, "drafting");
    const raze = button("raze-house", asked === "house" ? "Na pewno?" : "Rozbierz", () => { if (asked === "house") { asked = null; actions.demolishHouse(); } else { asked = "house"; draw(); } });
    const side = table ? [button("plans", "Do stołu", () => show("plans"))] : [];
    if (here && holdsCrowbar(s)) side.push(raze);
    const about = here ? (here.built < here.all ? "Stań obok i buduj dużym przyciskiem." : "Pokoje, piętra i schody dodasz przy stole projektowym.") : "Plan domu i tratwy rysuje się przy stole projektowym: jest w dziale „Warsztaty”.";
    shelf.append(row(here ? "🏠" : "📐", here ? `Twój dom ${here.built}/${here.all}` : "Dom i tratwa według planu", about, here ? [] : [make("span", table ? "need ok" : "need", `${buildings.drafting.icon} ${buildings.drafting.name}`)], side));
    const wall = blocked ? null : actions.wallHere();
    if (wall) {
      const names: Record<Opening, string> = { door: "Wstaw drzwi", window: "Wstaw okno", wall: "Zabuduj" }, choices = (["door", "window", "wall"] as const).filter((kind) => kind !== wall.kind);
      const why = choices.map((kind) => wall.problem(kind)), chips = needsList(wall.needs(choices[0]!)).map(([id, count]) => need(id, countOwned(s, id), count));
      shelf.append(row("🚪", wall.kind === "wall" ? "Ściana obok ciebie" : wall.kind === "door" ? "Drzwi obok ciebie" : "Okno obok ciebie", "Wymienisz tylko ten kawałek. Wraca połowa materiałów.", chips, choices.map((kind, i) => button(`refit-${kind}`, names[kind], () => actions.refit(kind), why[i])), why.every((one) => one === "badPlan") ? "Tego kawałka nie da się zmienić: do domu trzeba mieć którędy wejść, a drabina stoi przy ścianie." : undefined));
    }
  };
  /** Jedna receptura. W wynikach wyszukiwania widać też wszystkie zamienniki. */
  const drawRecipe = (s: GameState, id: RecipeId, others = false) => {
    const recipe = recipes[id];
    const { name, icon } = madeBy(id);
    const owned = recipe.result.kind === "item" ? countOwned(s, recipe.result.id) : 0, plan = planCraft(s, id), problem = actions.craftProblem(id);
    // Pokazujemy zestaw, który gracz ma w całości, a gdy nie ma żadnego, ten podstawowy.
    const sets = [recipe.requirements, ...(recipe.or ?? [])], shown = sets.find((set) => needsList(set).every(([item, wanted]) => countOwned(s, item) >= wanted)) ?? sets[0]!;
    const needs = needsList(shown).map(([item, wanted]) => {
      // Półprodukt, który powstanie po drodze, też wystarcza. Na siatce trzeba go mieć gotowego, więc dotknięcie prowadzi do ułożenia go.
      const go = layoutOf(id, sets.indexOf(shown)) ? grid.detour(s, item, wanted, id, sets.indexOf(shown)) : null;
      return partChip(button, item, countOwned(s, item), wanted, go && (() => { grid.lay(null); go(); show("grid"); }), isMastered(s, id) && needsList(plan.missing).length === 0);
    });
    const tools = (recipe.tools ?? []).map((tool) => make("span", hasTool(s, tool) ? "need ok" : "need", `${items[standIn(s, tool)].icon} ${items[standIn(s, tool)].name}`));
    if (recipe.station) tools.push(make("span", atStation(s, recipe.station) ? "need ok" : "need", `${buildings[recipe.station].icon} ${buildings[recipe.station].name}`));
    if (recipe.girders) tools.push(steelChip(s, recipe.girders));
    const label = recipe.result.kind !== "item" ? "Zbuduj" : recipe.category === "food" ? "Ugotuj" : "Zrób", go = button(id, label, () => actions.craft(id), problem);
    go.setAttribute("aria-label", `${label}: ${recipe.name ?? name}`);
    const learnt = isMastered(s, id), lay = button(`lay-${id}`, "Ułóż", () => { grid.lay(id, sets.indexOf(shown)); show("grid"); });
    lay.setAttribute("aria-label", `Ułóż: ${recipe.name ?? name}`);
    // Przy piecu, warsztacie i innych stanowiskach pracuje się w ich oknie, a księga tylko tam prowadzi.
    const window = atWindow(id), here = window ? s.buildings[actions.stationHere()] : undefined, near = here?.id === recipe.station;
    const lead = button(`at-${id}`, near ? "Przejdź" : `Zrobisz tam: ${buildings[recipe.station ?? "workshop"].name.toLowerCase()}`, () => { station.open(id); show("station"); });
    lead.disabled = !near;
    lead.setAttribute("aria-label", `${near ? "Przejdź do okna" : "Podejdź do stanowiska"}: ${recipe.name ?? name}`);
    const side: Node[] = [window ? lead : learnt ? go : lay, make("small", "", duration(plan.work))], most = !window && learnt && inBulk(id) && !problem ? mostTimes(s, id, AT_ONCE) : 0;
    if (most > 1) {
      const many = button(`${id}-many`, `× ${most}`, () => actions.craft(id, most));
      many.classList.add("plain");
      many.setAttribute("aria-label", `${label} ${most} razy: ${name}`);
      side.push(many);
    }
    const names = (list: readonly [ItemId, number][]) => list.map(([item, count]) => `${items[item].icon} ${items[item].name.toLowerCase()} ${count}`).join(", ");
    const between = plan.steps.slice(0, -1).map(({ id: step, times }): [ItemId, number] => [recipes[step].result.id as ItemId, times * (recipes[step].count ?? 1)]);
    const note = needsList(plan.missing).length ? lacking(needsList(plan.missing), names) : between.length && !problem ? (learnt ? `Brakujące zrobi się samo: ${names(between)}.` : `Najpierw zrób osobno: ${names(between)}. Masz na to materiały.`) : plan.tools.length ? "" : reason(problem);
    const made = row(icon, `${recipe.name ?? name}${recipe.count ? ` × ${recipe.count}` : ""}${owned > 0 ? ` (masz${owned > 1 ? ` ${owned}` : ""})` : ""}`, tells(s) ? recipe.purpose : "", [...needs, ...tools], side, note);
    // Czerwony jest tylko prawdziwy brak.
    if (learnt && between.length && !problem) made.querySelector(".note")?.classList.add("fine");
    const layout = layoutOf(id, sets.indexOf(shown));
    if (layout && !window) made.querySelector(".about")!.append(sketch(layout));
    const rest = others ? sets.filter((set) => set !== shown) : [];
    if (rest.length) made.querySelector(".needs")!.after(make("p", "", `Albo zamiast tego: ${rest.map((set) => names(needsList(set))).join("; ")}.`));
    shelf.append(made);
  };
  const drawFound = (s: GameState, found: NonNullable<ReturnType<typeof search>>) => {
    const { exact, parts, uses, loose, house, raft } = found, part = (title: string, ids: readonly RecipeId[]) => { if (ids.length) shelf.append(make("h3", "", title)); for (const id of ids) drawRecipe(s, id, true); };
    if (house) drawHouse(s);
    if (raft) {
      if (!house) shelf.append(row("🛶", "Tratwa", "Powstaje z części, według planu ze stołu projektowego.", [make("span", atStation(s, "drafting") ? "need ok" : "need", `${buildings.drafting.icon} ${buildings.drafting.name}`)], atStation(s, "drafting") ? [button("plans", "Do stołu", () => show("plans"))] : []));
      drawCanoe(s);
    }
    for (const id of exact) drawRecipe(s, id, true);
    if (loose.length) shelf.append(row("🧭", "Tego się nie wytwarza", "Szukaj na wyspach, przy wrakach albo na zwierzętach.", loose.map((id) => make("span", countOwned(s, id) ? "need ok" : "need", `${items[id].icon} ${items[id].name}`)), []));
    part("Potrzebne do tego", parts);
    part("Do czego się przyda", uses.slice(0, MOST_USES));
    if (uses.length > MOST_USES) shelf.append(make("p", "lead", `I jeszcze ${uses.length - MOST_USES}. Wpisz dokładniejszą nazwę.`));
    if (!shelf.childElementCount) shelf.append(make("p", "lead", "Nic takiego nie ma w księdze. Wpisz krótsze słowo, na przykład „nóż”, „ogień” albo „szycie”."));
  };
  const fillCraft = (s: GameState) => {
    shelf.replaceChildren();
    const found = search(seek.text(), (id) => knows(s, id));
    if (found) return drawFound(s, found);
    // Receptur jest dużo, więc widać jedną grupę naraz.
    shelf.append(make("div", "groups", ...[...groups, ...(TECH_TREE.on ? [["steps", `🏁 Kroki ${s.milestones.length}/${milestoneIds.length}`] as const] : [])].map(([category, title]) => {
      const pick = button(`group-${category}`, title, () => { group = category; body.scrollTop = 0; draw(); });
      pick.setAttribute("aria-pressed", String(category === group));
      return pick;
    })));
    if (group === "steps") return drawSteps(s);
    const bench = button("grid", "🔨 Siatka craftingu", () => { grid.lay(null); show("grid"); });
    shelf.append(make("div", "ends halves", bench, button("rescue", "📻 Ratunek przez radio", () => show("radio"))));
    const category = group;
    if (category === "building") { drawHouse(s); drawCanoe(s); }
    if (category === "defence") shelf.append(row("🪵", "Zaznacz palisadę na ziemi", "Narysuj palcem, którędy ma biec mur. Zostanie znacznik ze sznura i palików, a pale wkopiesz, gdy do niego podejdziesz. Nic nie kosztuje.", [], [button("draw-fence", s.fencePlan?.length ? "Zmień" : "Rysuj", actions.drawFence)]));
    for (const id of Object.keys(recipes) as RecipeId[]) if (recipes[id].category === category && knows(s, id)) drawRecipe(s, id);
    // Czego jeszcze nie ma w tej grupie i jaki krok to odkryje.
    const hidden = (Object.keys(recipes) as RecipeId[]).filter((id) => recipes[id].category === category && !knows(s, id));
    const steps = milestoneIds.map((step) => [step, hidden.filter((id) => taughtBy(id) === step).length] as const).filter(([, count]) => count > 0);
    if (hidden.length) shelf.append(row("🔒", `Nieodkryte: ${hidden.length}`, steps.map(([step]) => milestones[step].goal).join(" "), [], [button("steps", "Kroki", () => { group = "steps"; body.scrollTop = 0; draw(); })]));
  };
  const station = createStation({
    body, button, redraw: () => draw(), problemOf: actions.craftProblem, craft: (id, set, times) => actions.craft(id, times, set), allowed: () => true, here: actions.stationHere, feed: actions.feedAt, light: actions.lightAt,
    detour: (_, part) => { const way = benchFor(part); return way ? () => { grid.lay(way); show("grid"); } : null; },
  });
  const grid = createGrid({ body, button, redraw: () => draw(), problemOf: actions.craftProblem, craft: (id, set) => actions.craft(id, 1, set), book: () => show("craft"), allowed: () => true });
  const chart = createChart(true, actions.outlines);
  chart.mark(actions.wrecks);
  /** Cecha łodzi jako pasek, w porównaniu z najlepszą. */
  const trait = (label: string, value: number, best: number) => {
    const bar = make("i"), fill = make("b");
    fill.style.width = `${Math.round((value / best) * 100)}%`;
    bar.append(fill);
    return make("div", "trait", make("span", "", label), bar);
  };
  /** Miejsce wybrane na mapie i znak, którego podpis jest w polu. */
  let spot: Point | null = null, pin = -1;
  const label = document.createElement("input");
  label.type = "text";
  label.maxLength = PINS.text;
  label.placeholder = "Podpis, np. jagody";
  label.className = "pin-text";
  label.dataset.key = "pin-text";
  label.setAttribute("aria-label", "Podpis znaku");
  label.autocomplete = "off";
  // Litery podpisu to nie sterowanie postacią.
  label.addEventListener("keydown", (e) => { if (e.code === "Escape") return; e.stopPropagation(); if (e.code === "Enter") body.querySelector<HTMLElement>('[data-key="pin-save"]')?.click(); });
  const choosePin = (at: Point | null, index: number) => { spot = index < 0 ? at : null; pin = index; label.value = state?.pins?.[index]?.text ?? ""; label.blur(); draw(); };
  const caveMap = createCaveMap();
  /** Podziemia, których plan jest otwarty. Null to mapa wyspy. */
  let cave: number | null = null;
  const openCave = (site: number | null) => { cave = site; body.scrollTop = 0; draw(); };
  const landMap = createLandMap(actions.outlines, (at, index, finger) => {
    // Dotknięte wejście otwiera plan podziemi.
    const doors = index < 0 && state ? actions.entrances().map((o) => ({ ...o, away: Math.hypot(o.x - at.x, o.z - at.z) })).filter((o) => o.away < finger && state!.caves?.[o.site]).sort((a, b) => a.away - b.away) : [];
    if (doors[0]) openCave(doors[0].site); else choosePin(at, index);
  });
  const drawCave = (s: GameState, site: number) => {
    const here = s.site === site;
    caveMap.update(s, actions.interiorOf(site), actions.whereabouts());
    const zoom = button("cave-zoom", caveMap.close ? "Cały plan" : "Bliżej", () => { caveMap.zoom(!caveMap.close); draw(); });
    zoom.disabled = !here;
    body.append(make("h3", "", siteAt(site).name), caveMap.element, make("div", "ends", button("cave-back", "Mapa wyspy", () => { openCave(null); landMap.center(); }), zoom));
    body.append(make("p", "lead", `Plan rysuje się sam, gdy chodzisz ze światłem. ${here ? "Strzałka to ty, a kropki prowadzą do wyjścia. " : ""}Tam, gdzie ściana jest przerywana, korytarz biegnie dalej w nieznane.`));
  };
  /** Znaki gracza: podpis, postawienie nowego i lista. */
  const drawPins = (s: GameState) => {
    const pins = s.pins ?? [], one = pins[pin], full = pins.length >= PINS.most, { x, z } = actions.whereabouts(), at = spot ?? { x, z }, blank = !isSeen(s, at);
    const save = button("pin-save", one ? "Zapisz podpis" : spot ? "Postaw w wybranym miejscu" : "Postaw tam, gdzie stoję", () => {
      const text = label.value;
      if (one) actions.renamePin(pin, text); else actions.addPin(at, text);
      choosePin(null, -1);
    });
    save.disabled = !one && (full || blank);
    body.append(make("h3", "", `Twoje znaki ${pins.length}/${PINS.most}`), make("p", "lead", one ? "Zmień podpis albo zabierz znak." : full ? "Więcej znaków się nie zmieści. Dotknij któregoś, żeby go zabrać." : blank && spot ? "Tego miejsca jeszcze nie znasz. Wybierz odkryty teren." : "Dotknij mapy, żeby wybrać miejsce na krzyżyk."));
    body.append(make("div", "ends", label, save, ...(one ? [button("pin-remove", "Zabierz znak", () => { actions.removePin(pin); choosePin(null, -1); }), button("pin-back", "Wróć", () => choosePin(null, -1))] : [])));
    if (pins.length) body.append(make("div", "groups", ...pins.map(({ text, ...place }, i) => {
      const made = button(`pin-${i}`, `✕ ${text || "bez podpisu"}`, () => { landMap.look(place); choosePin(null, i); });
      made.setAttribute("aria-pressed", String(i === pin));
      return made;
    })));
  };
  const drawMap = (s: GameState) => {
    if (cave !== null) return drawCave(s, cave);
    const visited = Object.keys(s.caves ?? {}).map(Number);
    landMap.update(s, actions.whereabouts(), actions.landmarks());
    landMap.select(spot, pin);
    const zoom = (key: string, label: string, step: number) => { const made = button(key, label, () => { landMap.zoom(step); draw(); }); made.disabled = !landMap.canZoom(step); return made; };
    body.append(landMap.element, make("div", "ends", zoom("map-in", "Bliżej", -1), zoom("map-out", "Dalej", 1), button("map-me", "Gdzie jestem", () => landMap.center())), make("div", "groups", button("sea-map", "🌊 Mapa morza i łodzie", () => show("boats"))));
    if (visited.length) body.append(make("h3", "", "Podziemia"), make("p", "lead", "Dotknij wejścia na mapie albo nazwy, żeby otworzyć plan."), make("div", "groups", ...visited.map((site) => button(`cave-${site}`, siteAt(site).name, () => openCave(site)))));
    drawPins(s);
    body.append(make("p", "lead", `Strzałka to ty. Mapa rysuje się sama wzdłuż twojej drogi. ${countItem(s, "map") || s.charted ? "🕳️ to jaskinie, 🏛️ ruiny, a 🔩 wraki." : "Zwinięta mapa ze statku zaznaczy też jaskinie, ruiny i wraki."}`), legend(s));
  };
  /** Dłubanka to jedyna łódź prosto z księgi: bez planu i bez stołu. */
  const drawCanoe = (s: GameState) => {
    const problem = actions.raftProblem();
    shelf.append(row("🛶", "Dłubanka z pływakiem", "Najprostsza i szybka łódka: wydłubany pień, drugi pień jako pływak na kijach i wiosło. Zabierasz tylko to, co masz przy sobie. W burzę łatwo z niej wypaść.", [...needsList(raftCost(raftPieces(canoePlan)).needs).map(([id, count]) => need(id, countOwned(s, id), count)), make("span", hasTool(s, "axe") ? "need ok" : "need", `${items.axe.icon} ${items.axe.name}`)], [button("canoe", "Wybierz miejsce", actions.planCanoe, problem)], reason(problem) || "Miejsce musi być przy samej wodzie."));
  };
  /** Stół projektowy: nowy plan domu albo tratwy i przebudowa tych, które stoją w pobliżu. */
  const drawPlans = (s: GameState) => {
    if (!atStation(s, "drafting")) return body.append(make("p", "lead", "Podejdź do stołu projektowego."));
    const blocked = actions.planProblem(), wet = actions.raftProblem();
    body.append(make("p", "lead", "Narysuj plan przy stole, a potem idź tam, gdzie ma stanąć budowla, i wybierz dla niej miejsce."));
    body.append(make("h3", "", "Dom"), row("🏠", "Nowy dom", "Do czterech poziomów. Postawiony obok innego domu połączy się z nim. W zamkniętym domu śpisz bezpiecznie.", [], [button("house", "Narysuj plan", () => actions.planHouse(null), blocked)], reason(blocked)));
    s.houses.forEach((house, index) => {
      const all = piecesOf(house.plan).length;
      if (canDesign(s, house.place)) body.append(row("🏠", `Twój dom ${house.built.length}/${all}`, away(s, house.place), [], [button(`house-${index}`, "Przebuduj", () => actions.planHouse(index), blocked)]));
    });
    body.append(make("h3", "", "Tratwa"), row("🛶", "Nowa tratwa", "Pokład, wiosła, żagle i kajuta. Miejsce musi być przy samej wodzie. Potrzebna siekiera i młotek.", [], [button("raft", "Narysuj plan", () => actions.planRaft(null), wet)], reason(wet)));
    s.boats.forEach((raft, index) => {
      if (!isCanoe(raft) && canDesign(s, raft)) body.append(row("🛶", `Twoja tratwa ${raft.built.length}/${raftPieces(raft.plan).length}`, away(s, raft), [], [button(`raft-${index}`, "Przebuduj", () => actions.planRaft(index), wet)]));
    });
  };
  const away = (s: GameState, at: { x: number; z: number }) => `Stoi ${Math.round(Math.hypot(at.x - s.position!.x, at.z - s.position!.z))} m stąd.`;
  const drawBoats = (s: GameState) => {
    const near = boatNearby(s), problem = actions.raftProblem();
    if (s.boats.length) body.append(make("h3", "", s.boats.length > 1 ? "Twoje łodzie" : "Twoja łódź"));
    s.boats.forEach((raft, index) => {
      const here = near?.index === index, { hull, speed, turning } = towedTraits(raft), left = missingRaftPieces(raft).length, floats = seaworthy(raft), hurt = here && raft.hull < hull;
      const where = s.sailing === index ? "Właśnie nią płyniesz." : here ? "Stoi obok." : `Czeka: ${zoneAt(raft.zone).name}.`;
      const joins = here ? actions.joinProblem() : undefined;
      const canoe = isCanoe(raft), side = here ? [...(floats ? [button("embark", "Wypłyń", actions.embark)] : []), ...(raft.tow ? [button("untie", "Odwiąż", actions.untie)] : []), ...(joins !== undefined ? [button("couple", "Połącz tratwy", actions.joinRafts, joins)] : []), ...(hurt ? [button("repair", "Napraw", actions.repair, actions.repairProblem())] : []), ...(holdsCrowbar(s) ? [button("raze", asked === "raft" ? "Na pewno?" : "Rozbierz", () => { if (asked === "raft") { asked = null; actions.dismantleRaft(); } else { asked = "raft"; draw(); } }, problem)] : [])] : [];
      const made = row("🛶", `${canoe ? "Dłubanka" : "Tratwa"}${left ? ` ${raft.built.length}/${raft.built.length + left}` : ""}`, `${where} ${raft.built.length ? `Kadłub ${Math.ceil(raft.hull)}/${hull}.` : "Czeka na materiały."}${hasEngine(raft) ? ((raft.fuel ?? 0) > 0 ? ` Paliwo ${Math.ceil(((raft.fuel ?? 0) / SEA.tank) * 100)}%.` : " Bak jest pusty: weź kanister na pokład.") : ""}${raft.tow ? ` Ciągnie segmenty masztu: ${raft.tow}.` : ""}${here && left ? " Stań obok i buduj dużym przyciskiem." : ""}${joins !== undefined ? " Obok leży druga tratwa. Połączenie kosztuje 2 liny." : ""}`, [], side, !hurt ? "" : actions.repairProblem() ? "Do naprawy brakuje kłody." : "Naprawa zużywa 1 kłodę.");
      if (floats) made.querySelector(".about")!.append(make("div", "traits", trait("Wytrzymałość", hull, 400), trait("Szybkość", speed, MAX_SPEED), trait("Zwrotność", turning, 2)));
      body.append(made);
    });
    if (!s.boats.length) body.append(make("p", "lead", "Nie masz jeszcze łodzi. Dłubankę zrobisz z księgi receptur, a tratwę zaprojektujesz przy stole projektowym."));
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
  let taken: ItemId | null = null, takenWet: Wet = false, takenApart: number | undefined, shifting = false;
  /** Ile sztuk gracz chce wydzielić do osobnego okienka. */
  let parting: { id: ItemId; count: number } | null = null;
  /** Ile sztuk wybranej rzeczy gracz chce wyrzucić. Null oznacza, że jeszcze o tym nie myśli. */
  let tossing: { id: ItemId; count: number } | null = null;
  const refKey = ({ kind, index }: ContainerRef) => `${kind}${index}`;
  /** Rzeczy jako kafelki, po jednym na każde zajęte miejsce. Dotknięcie przekłada cały stos. */
  /** Po ile sztuk przechodzi za jednym dotknięciem. */
  const portions = [["one", "1", () => 1], ["five", "5", () => 5], ["half", "Połowa", (count: number) => Math.ceil(count / 2)], ["all", "Cały stos", (count: number) => count]] as const;
  let portion: (typeof portions)[number][0] = "all", upper = "bag";
  const share = (count: number) => Math.min(count, portions.find(([key]) => key === portion)![2](count));
  const tiles = (from: "in" | "out", list: readonly InventorySlot[], move: (id: ItemId, quantity: number, wet: Wet, apart?: number) => void, barrel = false) => {
    const seen = new Map<string, number>();
    // W beczce płyn jest sam, a wszędzie indziej woda stoi w naczyniu.
    const all: Pile[] = from === "out" && barrel ? list.map(({ id, quantity }) => ({ id, count: quantity, wet: false, inside: {} })) : piles(list);
    return make("div", "tiles", ...all.flatMap(({ id, count: quantity, wet, inside, apart, slot }) => Array.from({ length: Math.ceil(quantity / pileSize(id)) }, (_, i) => {
      const count = Math.min(pileSize(id), quantity - i * pileSize(id)), key = pileKey({ id, wet, apart }), n = seen.get(key) ?? 0, name = pileName({ id, inside });
      const tile = button(`${from}-${key}-${n}`, "", () => {
        const drink = kindsIn(inside)[0];
        // Do beczki wlewa się woda, a naczynie zostaje w plecaku.
        if (barrel && drink) move(drink, share(inside[drink]!), false);
        else move(id, share(count), wet, apart);
      });
      seen.set(key, n + 1);
      tile.className = "tile";
      tile.append(make("span", "icon", items[id].icon), make("b", "", count > 1 ? String(count) : ""), make("small", "", name));
      if (slot && stateOf(slot)) tile.append(make("em", "", stateOf(slot)));
      tile.setAttribute("aria-label", `${from === "in" ? "Schowaj" : "Wyjmij"}: ${name}, sztuk: ${count}`);
      return tile;
    })));
  };
  /** Powietrze w butlach. Bez podpowiedzi widać tylko, które są puste. */
  const airOf = (list: readonly InventorySlot[]) => (!state || tells(state) ? airText(list) : tanksIn(list).map((one) => (airIn(one) > 0 ? "jest" : "pusta")).join(", "));
  /** Krótki napis na osobnym okienku: stan narzędzia, powietrze w butli albo jedzenie, które zepsuje się o świcie. */
  const stateOf = (slot: InventorySlot): string => (slot.id === "airTank" ? airOf([slot]) : wearsOut(slot.id) && items[slot.id].stack === 1 ? `stan ${Math.max(1, Math.floor(conditionOf(slot)))}` : slot.old && slot.old >= slot.quantity && (!state || tells(state)) ? "do świtu" : "");
  /** Pojemnik obok: jego zawartość i przyciski. */
  const drawBox = (s: GameState, box: ReturnType<typeof containersNearby>[number], into?: ContainerRef) => {
    const { ref } = box, raft = ref.kind === "raft";
    if (box.slots === 0) return body.append(make("h3", "", `${box.icon} ${box.name}`), make("p", "lead", "Śpij obok, pod dachem, a szybciej odzyskasz siły."), holdsCrowbar(s) ? make("div", "ends", careful("store-raze", "Rozbierz", "Na pewno?", () => actions.dismantleStore(ref.index))) : make("p", "note", "Żeby je rozebrać, weź do ręki łom."));
    body.append(make("h3", "", `${box.icon} ${box.name} ${fullness(box).join("/")}`));
    if (tanksIn(box.items).length) body.append(make("p", "lead", `Powietrze w butlach: ${airOf(box.items)}.`));
    body.append(box.items.length ? tiles("out", box.items, (id, quantity, wet, apart) => (into ? actions.moveBetween(ref, into, id, quantity, wet, apart) : actions.takeOut(ref, id, quantity, wet, apart)), Boolean(box.holds)) : make("p", "lead", box.holds ? "Pusto. Dotknij wody albo paliwa wyżej, żeby je tu przelać." : raft ? "Pusto. Gdy tratwa zatonie, ładunek przepadnie." : "Pusto. Rzeczy stąd zużyjesz też przy budowaniu i wytwarzaniu obok."));
    const everything = button("stash", "Schowaj materiały", () => actions.putMaterials(ref));
    everything.disabled = !s.inventory.some(({ id }) => items[id].category === "material");
    const gulp = button("sip", "Napij się", () => actions.sip(ref));
    gulp.disabled = !box.items.some(({ id }) => id === "water");
    const mine = countIn(s.inventory, "water"), fill = button("pour-all", `Wlej całą wodę${mine ? ` (${mine})` : ""}`, () => actions.pourAll(ref));
    fill.disabled = mine === 0 || roomInBox(box, "water") <= 0;
    // Pitna i brudna woda mieszają się w beczce, a wtedy cała robi się brudna. Gracz potwierdza to drugim dotknięciem.
    const foul = countIn(s.inventory, "dirtyWater"), cleanIn = countIn(box.items, "water") > 0, foulIn = countIn(box.items, "dirtyWater") > 0;
    const mud = foul ? [cleanIn ? careful("pour-dirty", `Wlej brudną wodę (${foul})`, "Zepsuje pitną! Wlać?", () => actions.pourAll(ref, "dirtyWater")) : button("pour-dirty", `Wlej brudną wodę (${foul})`, () => actions.pourAll(ref, "dirtyWater"))] : [];
    for (const one of mud) one.disabled = roomInBox(box, "dirtyWater") <= 0;
    const pourClean = foulIn && mine ? careful("pour-all", `Wlej całą wodę (${mine})`, "Zrobi się brudna! Wlać?", () => actions.pourAll(ref)) : fill;
    if (foulIn) pourClean.disabled = fill.disabled;
    const end = make("div", "ends", ...(box.holds ? [pourClean, ...mud, gulp] : [everything]));
    if (!raft && ["granary", "woodshed"].includes(s.stores[ref.index]!.kind)) end.append(button("crew", "👥 Ludzie", () => show("crew")));
    if (!raft && box.items.length === 0 && !isPack(s.stores[ref.index]!.kind) && (holdsCrowbar(s) || s.stores[ref.index]!.kind === "bundle")) end.append(careful("store-raze", "Rozbierz", "Na pewno?", () => actions.dismantleStore(ref.index)));
    if (!raft && isPack(s.stores[ref.index]!.kind)) end.append(button("pack-on", wornPack(s) ? "🎒 Zamień z tym na plecach" : "🎒 Załóż na plecy", () => actions.packOn(ref.index)));
    body.append(end);
  };
  const tileOf = (key: string, id: ItemId, count: number, label: string, onClick: () => void, name = items[id].name) => {
    const tile = button(key, "", onClick);
    tile.className = "tile";
    tile.append(make("span", "icon", items[id].icon), make("b", "", count > 1 ? String(count) : ""), make("small", "", name));
    tile.setAttribute("aria-label", label);
    return tile;
  };
  /** Wybór, ile sztuk wyrzucić. */
  const tossRow = (id: ItemId, count: number, owned: number) => {
    const set = (key: string, label: string, to: number) => { const next = Math.min(owned, Math.max(1, to)), made = button(key, label, () => { tossing = { id, count: next }; draw(); }); made.classList.add("plain"); made.disabled = next === count; return made; };
    const step = owned > 10, go = button("toss-go", `Wyrzuć ${count}`, () => { tossing = null; actions.drop(id, count, takenWet, { apart: takenApart }); draw(); }), back = button("toss-back", "Anuluj", () => { tossing = null; draw(); });
    back.classList.add("plain");
    return make("div", "toss",
      make("div", "count", ...(step ? [set("toss-less5", "−5", count - 5)] : []), set("toss-less", "−1", count - 1), make("b", "", `${count} z ${owned}`), set("toss-more", "+1", count + 1), ...(step ? [set("toss-more5", "+5", count + 5)] : [])),
      make("div", "ends", set("toss-half", "Połowa", Math.ceil(owned / 2)), set("toss-all", "Wszystko", owned)), make("div", "ends", go, back));
  };
  /** Wybór, ile sztuk wydzielić ze wspólnego stosu do osobnego okienka. */
  const partRow = (id: ItemId, count: number, most: number) => {
    const set = (key: string, label: string, to: number) => { const next = Math.min(most, Math.max(1, to)), made = button(key, label, () => { parting = { id, count: next }; draw(); }); made.classList.add("plain"); made.disabled = next === count; return made; };
    const back = button("part-back", "Anuluj", () => { parting = null; draw(); });
    back.classList.add("plain");
    return make("div", "toss",
      make("div", "count", set("part-less", "−1", count - 1), make("b", "", `${count} z ${most + 1}`), set("part-more", "+1", count + 1)),
      make("div", "ends", button("part-go", `Wydziel ${count}`, () => { parting = null; taken = null; actions.split(id, count); }), button("part-each", "Każda osobno", () => { parting = null; taken = null; actions.split(id, 1, { each: true }); }), back));
  };
  /** Wybrana rzecz: opis i wszystko, co da się z nią zrobić. Karta trzyma się dołu okna, więc nie trzeba jej szukać pod listą. */
  const drawPicked = (s: GameState) => {
    const id = taken, lit = id === "torch" && s.light > 0;
    if (!id || !(s.inventory.some((one) => one.id === id) || lit)) return;
    const card = make("div", "picked"), { name, icon, restores, stack, purpose, spoils, guard, hold, block } = items[id];
    const gains = !tells(s) ? "" : restores ? [restores.hunger && `sytość +${restores.hunger}`, restores.thirst && `napojenie +${restores.thirst}`, restores.health && `zdrowie +${restores.health}`].filter(Boolean).join(", ") + (spoils ? `. ${spoilText(s.inventory.find((one) => one.id === id))}` : "") + (purpose ? `. ${purpose}` : "") : guard ? `Rany mniejsze o ${guard.blocks}%.` : purpose ?? "";
    const held = isHeld(s, id), weapon = !tells(s) ? "" : held && typeof hold === "number" && hold < 1 ? `Zwierzęta ranią cię słabiej o ${Math.round((1 - hold) * 100)}%.` : held && hold === "light" ? "Świeci w ciemności i odstrasza zwierzęta." : held && block ? `Zatrzymuje ${Math.round((1 - block) * 100)}% każdego ciosu.` : "";
    const own = apartIn(s.inventory, id, takenApart), grip = canHold(s, id) ? (own ? (["left", "right"] as const).filter((side) => holdable(id) && fitsHand(id, side) && !(own.held && inHand(s, side) === id)) : freeSides(s, id)).map((side) => button(side === sideOf(id) ? `grip-${id}` : `grip-left-${id}`, gripLabel(side), () => actions.hold(id, side, takenApart))) : [];
    if (!own) takenApart = undefined;
    const vessel = vessels[id] && !wearsOut(id) ? piles(s.inventory).filter((one) => one.id === id) : [], pile = vessel.find(({ wet }) => wet === takenWet) ?? vessel[0];
    if (pile) {
      // Naczynie i woda w nim to dla gracza jedna rzecz: pije się z niego, wylewa i wyrzuca je razem z wodą.
      const { count, wet, inside } = pile, kinds = kindsIn(inside), many = stack > 1 && count > 1, ends = grip.splice(0);
      takenWet = wet;
      for (const kind of kinds) if (items[kind].restores) ends.unshift(button(`eat-${kind}`, kinds.length > 1 ? `Pij: ${items[kind].name.toLowerCase()}` : useVerb(kind), () => actions.eat(kind)));
      for (const kind of kinds) ends.push(careful(`pour-${kind}`, "Wylej", "Na pewno?", () => actions.drop(kind, inside[kind])));
      if (tossing && (tossing.id !== id || !many)) tossing = null;
      if (!many) ends.push(careful(`drop-${id}`, "Wyrzuć", "Na pewno?", () => actions.drop(id, 1, wet)));
      else if (!tossing) { const start = button(`drop-${id}`, "Wyrzuć", () => { tossing = { id, count: 1 }; draw(); }); start.classList.add("plain"); ends.push(start); }
      const one = row(icon, `${pileName(pile)}${count > 1 ? ` × ${count}` : ""}`, wet ? `W środku: ${level(pile)}. ${kinds.includes("dirtyWater") ? items.dirtyWater.purpose : tells(s) ? `${kinds.map((kind) => `Porcja: napojenie +${items[kind].restores!.thirst}`).join(", ")}.` : ""}` : `Puste. Mieści porcji wody: ${vessels[id]}.`, [], []);
      one.querySelector(".side")!.replaceWith(button("unpick", "✕", () => { taken = null; draw(); }));
      card.append(one, make("div", "ends", ...ends));
      if (tossing) card.append(tossRow(id, Math.min(tossing.count, count), count));
      return void body.append(card);
    }
    // Wspólny stos i osobne okienka mają osobne karty. Gdy wspólnego już nie ma, widać wszystkie sztuki.
    const common = countCommon(s.inventory, id), shown = (slot: InventorySlot) => slot.id === id && (own ? slot === own : common === 0 || slot.apart === undefined);
    s.inventory.forEach((slot, index) => {
      // Wszystkie butle są w jednym wierszu, bo różnią się tylko powietrzem.
      if (!shown(slot) || (id === "airTank" && card.childElementCount)) return;
      const { quantity, wear = 0 } = slot, mending = wearsOut(id) && worthMending(slot) ? mendNeeds(slot) : null, side = grip.splice(0);
      if (restores) side.push(button(`eat-${id}`, useVerb(id), () => actions.eat(id, takenApart)));
      if (slot.back) side.push(button("sling-off", "Do plecaka", () => { taken = null; actions.sling(null); }));
      else if (slings(id)) side.push(button(`sling-${index}`, "🎒 Na plecy", () => { taken = null; actions.sling(index); }));
      if (placeOn(id)) side.push(button(`on-${index}`, "Załóż", () => actions.putOn(index)));
      if (honeProblem(s, index) === null) side.push(button(`hone-${index}`, "Naostrz", () => actions.hone(index)));
      if (mending) {
        const go = button(`mend-${index}`, "Napraw", () => actions.mend(index));
        go.disabled = mendProblem(s, index) !== null;
        side.push(go);
      }
      // Kurtka i worek w ręce to osobne schowki.
      if (canStash(id) && !slot.held && !slot.back) for (const bin of bins) {
        const pouch = pouchItem(s, bin);
        if (pouch && slot.bin !== bin) side.push(button(`stash-${bin}-${index}`, bin === "body" ? "Do kurtki" : "Do worka", () => { taken = null; actions.stash(id, bin, own ? { apart: own.apart } : { index }); }));
        else if (pouch) side.push(button(`unstash-${index}`, "Do plecaka", () => { taken = null; actions.stash(id, null, own ? { apart: own.apart } : { index }); }));
      }
      const owned = own ? own.quantity : common || countItem(s, id), many = stack > 1 && owned > 1;
      if (tossing && (tossing.id !== id || !many)) tossing = null;
      // Z kilku sztuk gracz wybiera, ile wyrzuca. Jedną potwierdza drugim dotknięciem.
      if (!many) side.push(careful(`drop-${id}-${index}`, "Wyrzuć", "Na pewno?", () => isPack(id) && !packProblem(s) ? actions.packOff(id, false) : actions.drop(id, undefined, undefined, id === "airTank" ? { apart: takenApart } : { index })));
      if (own) side.push(button("part-join", "Na wspólny stos", () => { takenApart = undefined; actions.join(id, own.apart!); }));
      else if (stack === 1 && id !== "airTank" && common > 1) side.push(button(`part-one-${index}`, "Osobno", () => actions.split(id, 1, { index })));
      if (many && !tossing) { const start = button(`drop-${id}-${index}`, "Wyrzuć", () => { tossing = { id, count: 1 }; draw(); }); start.classList.add("plain"); side.push(start); }
      if (parting && (parting.id !== id || common < 2 || own)) parting = null;
      if (!own && !parting && splittable(id) && common > 1 && (stack > 1 || id === "airTank")) side.push(button("part", "Rozdziel", () => { parting = { id, count: 1 }; tossing = null; draw(); }));
      const one = row(icon, id === "airTank" ? `${name}${owned > 1 ? ` × ${owned}` : ""}` : stack === 1 ? `${name}${wearsOut(id) ? ` · stan ${Math.max(1, Math.floor(conditionOf(slot)))}${wear < 0 ? ", mocne ostrze" : "/100"}` : ""}` : `${name} × ${quantity}`, [id === "airTank" && `Powietrze: ${airOf(s.inventory.filter(shown))}.`, gains, weapon].filter(Boolean).join(" "),
        mending ? needsList(mending).map(([one, count]) => need(one, countOwned(s, one), count)) : [], [], mending && mendProblem(s, index) === "needsWorkshop" ? "Naprawisz w warsztacie." : "");
      one.querySelector(".side")!.replaceWith(button("unpick", "✕", () => { taken = null; draw(); }));
      card.append(one, make("div", "ends", ...side));
      if (tossing && card.querySelector(".toss") === null) card.append(tossRow(id, Math.min(tossing.count, owned), owned));
      if (parting && card.querySelector(".toss") === null) card.append(partRow(id, Math.min(parting.count, common - 1), common - 1));
    });
    if (!own && stack === 1 && id !== "airTank" && splittable(id) && common > 1) card.append(make("div", "ends", button("part-each", "Rozdziel: każda osobno", () => { taken = null; actions.split(id, 1, { each: true }); })));
    if (!card.childElementCount) card.append(row(icon, name, `Pali się w ręce. ${weapon}`, [], []), make("div", "ends", ...grip));
    body.append(card);
  };
  const drawClothes = (s: GameState) => {
    const pack = wornPack(s), free = !packProblem(s) && !actions.inArms(), boxes = containersNearby(s);
    const near = free ? [
      ...deckPacks(s).map(({ boat, index, kind, items: inside }) => row(stores[kind].icon, stores[kind].name, `Leży na pokładzie. Rzeczy w środku: ${inside.length}.`, [], [button(`deck-on-${index}`, "Załóż", () => actions.deckOn(boat, index))])),
      ...boxes.flatMap(({ ref, name, icon, items: inside }) => (ref.kind === "store" && isPack(s.stores[ref.index]!.kind) ? [row(icon, name, `Leży obok. Rzeczy w środku: ${inside.length}.`, [], [button(`ground-on-${ref.index}`, pack ? "Zamień" : "Załóż", () => actions.packOn(ref.index))])] : [])),
    ] : [];
    body.append(...drawWardrobe(s, {
      button, row: (icon, title, text, side) => row(icon, title, text, [], side), stateOf, putOn: actions.putOn, takeOff: actions.takeOff, redraw: draw,
      hold: (id) => actions.hold(id ?? s.offhand!, "left"),
      packs: { own: pack && free ? [button("pack-off", "Zdejmij", () => actions.packOff(pack, false)), ...(s.sailing === null ? [button("pack-arms", "W ręce", () => actions.packOff(pack, true))] : [])] : [], near },
    }));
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
    const fire = make("div", ""), pan = make("div", "");
    if (near) {
      fire.dataset.drop = "fire";
      body.append(fire);
      fire.append(make("h3", "", `🔥 ${buildings[near.id].name}`), make("p", "lead", !tells(s) ? (near.cold ? "Ogień się nie pali." : "Ogień się pali.") : near.cold ? `Ogień się nie pali. Drewna jest na ${hoursOf(burnsFor(near))}.` : `Ogień będzie się palił jeszcze ${hoursOf(burnsFor(near))}.`));
      body.append(make("div", "groups", ...logs.map((log) => { const one = button(`log-${log}`, `${items[log].icon} Dołóż: ${items[log].name} (${countOwned(s, log)})`, () => actions.feed(log)); one.disabled = !fits(near, log) || countOwned(s, log) < 1; return one; })));
    }
    const roasts = toRoast(s);
    if (roasts.length) {
      const no = cookProblem(s, [roasts[0]!]), over = roastFire(s);
      body.append(make("h3", "", "🔥 Upiecz na patyku"), make("p", "lead", no === "missingTools" ? "Weź patyk i coś ostrego, żeby go zaostrzyć: nóż albo ostrze z muszli." : over ? `Kucasz przy ogniu${tells(s) ? ` na około ${roastSeconds(over.id)} sekund` : ""}. Zdejmij jedzenie w porę, bo się spali.` : "Podejdź tuż do ognia."));
      body.append(make("div", "groups", ...roasts.map((id) => { const one = button(`roast-${id}`, `${items[id].icon} Upiecz: ${items[id].name} (${countOwned(s, id)})`, () => actions.cook([id])); one.disabled = no !== null || !over; return one; })));
    }
    const dish = dishOf(pot), known = dish && knows(s, dish.id), problem = cookProblem(s, pot);
    pan.dataset.drop = "pot";
    body.append(pan);
    pan.append(make("h3", "", `🍲 Na ogniu ${pot.length}/${COOKING.pot}`), pot.length ? make("div", "tiles pot", ...pot.map((id, i) => tile(`pot-${i}`, id, 1, "Wyjmij z garnka", () => pot.splice(i, 1)))) : make("p", "lead", "Przeciągnij składniki z plecaka na ogień albo ich dotknij. Jedna rzecz się upiecze, a z kilku wyjdzie danie."));
    if (pot.length) {
      const name = dish ? (known ? `${madeBy(dish.id).icon} Wyjdzie: ${recipeName(dish.id)}` : "🤔 Wygląda na przepis, którego jeszcze nie znasz.") : pot.length > 1 ? "🫕 Z tego wyjdzie tylko breja." : "Dołóż coś jeszcze.", go = button("cook-go", "Na ogień", () => { const chosen = pot; pot = []; actions.cook(chosen); }, problem);
      go.classList.add("wide");
      const extra = dish ? needsList(dish.needs).filter(([id]) => !pot.includes(id)).map(([id, count]) => need(id, countOwned(s, id), count)) : [];
      body.append(make("p", "lead", name), ...extra, go);
      if (reason(problem)) body.append(make("p", "note", reason(problem)));
      else if (problem === "missingTools") body.append(make("p", "note", roastOf(pot[0]) && pot.length === 1 ? "Weź patyk i coś ostrego, żeby go zaostrzyć." : "Brakuje garnka albo noża."));
    }
    const free = [...owned.keys()].filter((id) => left(id) > 0);
    body.append(make("p", "lead", "Zdejmij danie, gdy znacznik jest na zielonym polu. Na żółtym wyjdzie dodatkowa porcja, a na czerwonym się spali i nic nie zostanie do jedzenia."));
    const wood = near ? logs.filter((log) => countOwned(s, log) > 0 && !free.includes(log)) : [];
    body.append(createStrip({ button, key: "add", verb: "Do garnka", things: [...free.map((id) => ({ id, count: left(id), useful: true })), ...wood.map((id) => ({ id, count: countOwned(s, id), useful: true }))], put(id, spot) {
      const log = logs.find((one) => one === id);
      if (log && spot !== "pot") { if (near && fits(near, log)) actions.feed(log); return; }
      if (!free.includes(id) || spot === "fire" || pot.length >= COOKING.pot) return;
      pot.push(id);
      draw();
    } }));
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
      const list = other ? other.items : box.holds ? s.inventory : stowed(s);
      body.append(list.length ? tiles("in", list, (id, quantity, wet, apart) => (other ? actions.moveBetween(other.ref, box.ref, id, quantity, wet, apart) : actions.putAway(box.ref, id, quantity, wet, apart)), Boolean((other ?? box).holds)) : make("p", "lead", other ? "Pusto." : "Nic nie masz przy sobie."));
      body.append(make("p", "swap", "⇅ Dotknij rzeczy, żeby ją przenieść"));
      if (boxes.length > 1) body.append(boxChips(boxes, box));
      if (box.ref.kind === "store") actions.peek(box.ref.index);
      return void drawBox(s, box, other?.ref);
    }
    // Ręce mają osobne okienko: co teraz trzymają i co można do nich wziąć.
    const arms = actions.inArms(), both = arms ? stores[arms.kind] : s.carrying ? items[s.carrying] : null, beside = both ? null : actions.boxNear(), grip = make("div", "grip");
    grip.append(make("h3", "", "✋ W rękach"));
    if (both) grip.append(row(both.icon, both.name, arms ? "Obie ręce są zajęte. Do środka możesz sięgać jak zwykle." : "Obie ręce są zajęte.", [], [button("set-down", "Połóż", () => actions.setDown()), ...(arms && isPack(arms.kind) ? [button("pack-on", wornPack(s) ? "Zamień z noszonym" : "Załóż", () => actions.packOn(actions.armsIndex()))] : [])]));
    else grip.append(drawPalms(s, { button, picked: taken, hold: (id, side) => { taken = null; actions.hold(id, side, id ? takenApart : undefined); draw(); }, sling: () => { const id = taken, at = s.inventory.findIndex((one) => one.id === id && one.apart === takenApart), any = at >= 0 ? at : s.inventory.findIndex((one) => one.id === id); taken = null; actions.sling(any); draw(); }, unsling: () => { taken = null; actions.unsling(); draw(); }, pick: (id) => { taken = taken === id ? null : id; takenWet = true; takenApart = s.inventory.find((one) => one.id === id && one.held)?.apart; draw(); } }));
    if (beside) { const go = button("lift", `${stores[beside.kind].icon} Weź w ręce: ${stores[beside.kind].name.toLowerCase()}`, () => actions.lift()); go.classList.add("wide"); grip.append(go); }
    body.append(grip);
    const pack = wornPack(s), { lists, slots } = pouches(s), order = ["food", "tool", "material"], rank = (id: ItemId) => (canHold(s, id) && (items[id].category === "tool" || (items[id].strike ?? 0) > 9) ? -1 : order.indexOf(items[id].category));
    // Plecak, kieszenie kurtki i worek w ręce to osobne schowki, każdy ze swoim licznikiem.
    const heading = (pouch: Pouch) => { const one = pouch === "pack" ? pack : pouchItem(s, pouch); return `${one ? items[one].icon : "🎒"} ${pouch === "pack" ? (tanksOn(s).length ? "Przy pasie" : "Plecak") : pouch === "hand" ? `W lewej ręce: ${items[one!].name.toLowerCase()}` : items[one!].name} ${slotsUsed(lists[pouch])}/${slots[pouch]}`; };
    for (const pouch of ["pack", ...bins] as const) {
      if (!slots[pouch]) continue;
      body.append(make("h3", "", heading(pouch)));
      if (pouch === "pack" && pack) body.append(row(items[pack].icon, items[pack].name, `Na plecach, dodaje miejsc: ${items[pack].carry}. Zdejmiesz go razem z rzeczami.`, [], packProblem(s) || both ? [] : [button("pack-off", "Zdejmij", () => actions.packOff(pack, false)), ...(s.sailing === null ? [button("pack-arms", "W ręce", () => actions.packOff(pack, true))] : [])]));
      // Zapalonej, a schowanej pochodni nie ma już na liście rzeczy.
      const rest: Pile[] = [...piles(lists[pouch]), ...(pouch === "pack" && s.light > 0 && s.offhand !== "torch" && !packed(s).some(({ id }) => id === "torch") ? [{ id: "torch" as const, count: 0, wet: false, inside: {} }] : [])].sort((a, b) => rank(a.id) - rank(b.id));
      if (rest.length) body.append(...(pouch === "pack" ? [make("p", "lead", "Dotknij rzeczy, a potem ręki, do której ma trafić.")] : []), make("div", "tiles picks", ...rest.map((pile) => {
        const { id, count, wet } = pile, key = pileKey(pile), name = pileName(pile), on = taken === id && takenApart === pile.apart && (!vessels[id] || takenWet === wet);
        const tile = tileOf(`pick-${pouch === "pack" ? "" : `${pouch}-`}${key}`, id, count, `${name}, sztuk: ${count}`, () => { taken = on ? null : id; takenWet = wet; takenApart = pile.apart; draw(); }, name);
        if (pile.slot && stateOf(pile.slot)) tile.append(make("em", "", stateOf(pile.slot)));
        tile.setAttribute("aria-pressed", String(on));
        const mark = handMark(id);
        if (mark) tile.append(make("i", "side", mark));
        return tile;
      })));
      else body.append(make("p", "lead", pouch === "pack" ? "Plecak jest pusty." : "Pusto."));
    }
    const seeds = emptyBed(s) >= 0 ? s.inventory.flatMap(({ id }) => (isSown(id) ? [button(`plant-${id}`, `🌱 Posadź: ${items[id].name.toLowerCase()}`, () => actions.plant(id))] : [])) : [];
    if (seeds.length) body.append(make("div", "ends", ...seeds));
    drawPicked(s);
    body.append(row("📜", "Dziennik", `${nextGoal(s) ? `Następny cel: ${nextGoal(s)!.text} ` : ""}Znalezione strony: ${s.journal.length} z ${pageIds.length}.${s.heart === "carried" ? " Masz przy sobie Serce Góry." : ""}`, [], [button("journal", "Otwórz", () => show("journal"))]));
    if (box && box.slots === 0) drawBox(s, box);
    body.append(make("h3", "", "Gra"), make("p", "lead", "Gra zapisuje się sama w tej przeglądarce. Możesz zamknąć stronę i wrócić później."));
    const guide = make("a", "do wide", "📘 Poradnik: receptury, mapa i fabuła");
    guide.href = "poradnik/";
    guide.target = "_blank";
    guide.rel = "noopener";
    body.append(guide);
    const menu = button("menu", "🪵 Menu: zapisz, wczytaj, nowa gra", actions.menu);
    menu.classList.add("wide");
    body.append(menu);
  };

  const ofBag = () => tab === "cook" || tab === "journal" || tab === "tribe" || tab === "crew" || tab === "map" || tab === "boats";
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
    const all = tells(s) ? goalsOf(s) : [], left = all.filter(({ done }) => !done), past = all.filter(({ done }) => done);
    if (all.length) body.append(make("h3", "", `🎯 Cele ${past.length}/${all.length}`), ...left.map(({ icon, text, how }, i) => row(icon, i === 0 ? `Teraz: ${text.toLowerCase()}` : text, how, [], [])));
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
    // Póki gracz pisze, zmieniają się tylko wyniki, żeby klawiatura nie znikała.
    if (tab === "craft" && seek.typing()) return fillCraft(state);
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.key : undefined, top = body.scrollTop;
    for (const name of ["bag", "clothes", "craft"] as const) find(`tab-${name}`).setAttribute("aria-selected", String(name === (ofBag() ? "bag" : tab === "grid" || tab === "radio" || tab === "plans" || tab === "station" ? "craft" : tab)));
    body.setAttribute("aria-labelledby", `tab-${ofBag() ? "bag" : tab === "grid" || tab === "radio" || tab === "plans" || tab === "station" ? "craft" : tab}`);
    body.replaceChildren();
    ({ craft: drawCraft, grid: grid.draw, boats: drawBoats, plans: drawPlans, bag: drawBag, radio: drawRadio, cook: drawCook, journal: drawJournal, tribe: drawTribe, crew: drawCrew, map: drawMap, clothes: drawClothes, station: station.draw })[tab](state);
    body.scrollTop = top;
    if (focused) body.querySelector<HTMLElement>(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  }
  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    asked = null;
    find("bag-open").focus({ preventScroll: true });
  };
  for (const name of ["bag", "clothes", "craft"] as const) find(`tab-${name}`).addEventListener("click", () => show(name));
  find("panel-close").addEventListener("click", close);
  root.addEventListener("click", (e) => { if (e.target === root) close(); });
  window.addEventListener("keydown", (e) => { if (e.code === "Escape") close(); });
  return {
    isOpen: () => !root.hidden,
    speak(next) { words = next; },
    open(next, category, move = false, into) {
      if (into) { chosen = refKey(into); upper = "bag"; }
      if (next === "bag") { shifting = move; taken = null; body.scrollTop = 0; }
      if (category) group = category;
      if (next && next !== tab) { tab = next; body.scrollTop = 0; }
      root.hidden = false;
      if (next === "map") cave = state?.site ?? null;
      draw();
      if (tab === "map") { choosePin(null, -1); landMap.center(); }
      find("panel-close").focus({ preventScroll: true });
    },
    atWork() { station.open(); this.open("station"); },
    close,
    update(next) {
      state = next;
      // Póki gracz pisze podpis, okna nie układamy od nowa, żeby klawiatura nie znikała.
      if (tab === "map" && document.activeElement === label) return landMap.update(next, actions.whereabouts(), actions.landmarks());
      if (!root.hidden) draw();
    },
  };
}
