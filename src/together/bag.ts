import { createCaveMap } from "../ui/caveMap";
import { siteAt } from "../game/data/sites";
import type { Point } from "../world/hex";
import type { Interior } from "../world/interior";
import { craft } from "../game/actions";
import { isMastered, layoutOf } from "../game/bench";
import { items, type ItemId } from "../game/data/items";
import { buildings, recipes, type RecipeId } from "../game/data/recipes";
import { atWindow, benchFor, ownedNow, planCraft } from "../game/crafting";
import { knows } from "../game/milestones";
import { needsList } from "../game/parts";
import type { GameState, Store } from "../game/state";
import { atStation, hasTool, standIn, standsIn } from "../game/effects";
import { inPot } from "../game/kettle";
import { toRoast } from "../game/cooking";
import { createGrid, make, partChip, sketch } from "../ui/grid";
import { createSearch, MOST_USES, search } from "../ui/search";
import { madeBy, recipeName } from "../ui/hud";
import { SIZE } from "../game/data/sizes";
import { isSown } from "../game/data/crops";
import { emptyBed } from "../game/garden";
import { isTribal } from "../game/data/tribe";
import { isTogether } from "./isle";
import { createStation, isStation } from "../ui/station";
import { conditionOf, wearsOut } from "../game/upkeep";
import { inHand } from "../game/hands";
import { createPack } from "../ui/pack";
import { createShelf } from "../ui/shelf";
import { wornPack, containersNearby, type ContainerRef } from "../game/effects";
import { packProblem } from "../game/packs";
import { isPack, stores } from "../game/data/stores";
import { drawWardrobe } from "../ui/wardrobe";
import { airText } from "../game/air";
import { createHouseRows } from "../ui/homes";
import { createRaftRows } from "../ui/rafts";
import { createMapPage, type MapTools } from "../ui/mapPage";
import type { BoxRef, BoxTask, Wish } from "./protocol";

// Plecak wspólnej wyspy: co gracz niesie, co może zrobić (na tej samej siatce co w zwykłej grze) i zaproszenie dla drugiej osoby. Przyciski tylko wysyłają życzenia.

export interface Bag { open(): void; /** Otwiera okno od razu przy pojemniku o tym numerze. */ openBox(index: number): void; /** Otwiera zakładkę „Wyspa”. */ showIsle(): void; /** Otwiera mapę odkrytego terenu. */ showMap(): void; /** Otwiera okno stanowiska obok. */ atWork(): void; /** Otwiera okno stołu projektowego. */ design(): void; close(): void; isOpen(): boolean; update(state: GameState): void }

/** Stanowisko, przy którym stoi gracz: numer budowli albo -1. */
export const stationNear = ({ buildings: all, position }: GameState): number => (position ? all.map((one, index) => ({ index, away: Math.hypot(one.x - position.x, one.z - position.z) - SIZE[one.id], ok: isStation(one.id) })).filter(({ ok, away }) => ok && away <= 1.6).sort((a, b) => a.away - b.away)[0]?.index ?? -1 : -1);

export function createBag(find: (id: string) => HTMLElement, ask: (wish: Wish) => void, facing: () => number, isleTab: () => Node[], land: Pick<MapTools, "outlines" | "whereabouts" | "landmarks"> & { entrances(): readonly (Point & { site: number })[]; interiorOf(site: number): Interior }, homes: Pick<Parameters<typeof createHouseRows>[0], "plan" | "refit" | "demolish"> & { /** Rysowanie palisady po ziemi. */ fence(): void }, box: { /** Pojemnik w rękach. */ held(): Store | null; peek(index: number): void; gone(): void; setDown(): void }, boats: Pick<Parameters<typeof createRaftRows>[0], "plan" | "canoe" | "repair" | "dismantle">): Bag {
  const panel = find("panel"), body = find("panel-body"), tabs = { bag: find("tab-bag"), clothes: find("tab-clothes"), craft: find("tab-craft"), isle: find("tab-isle") };
  let tab: keyof typeof tabs | "grid" | "station" | "map" | "plans" = "bag", state: GameState | null = null, drawn = "";
  const button = (key: string, label: string, run: () => void, plain = false) => {
    const one = make("button", plain ? "do plain" : "do", label) as HTMLButtonElement;
    one.type = "button";
    one.dataset.key = key;
    one.addEventListener("click", run);
    return one;
  };
  const row = (icon: string, title: string, inside: Node[], side: Node[]) => make("div", "row", make("span", "icon", icon), make("div", "about", make("h4", "", title), ...inside), make("div", "side", ...side));
  /** Przycisk, który czeka na drugie dotknięcie. */
  let asked: string | null = null;
  const redraw = () => { drawn = ""; draw(); };
  const careful = (key: string, label: string, question: string, run: () => void) => {
    const sure = asked === key, one = button(key, sure ? question : label, () => { asked = sure ? null : key; if (sure) run(); redraw(); }, true);
    one.classList.toggle("sure", sure);
    return one;
  };
  const which = ({ apart, index }: { apart?: number | undefined; index?: number } = {}) => ({ ...(apart !== undefined && { apart }), ...(index !== undefined && { index }) });
  /** To samo okno plecaka co w zwykłej grze. Tutaj każdy przycisk wysyła życzenie. */
  const pack = createPack({
    button: (key, label, run) => button(key, label, () => { asked = null; run(); }), careful, redraw,
    row: (icon, title, text, needs, side, note) => row(icon, title, [...(text ? [make("p", "", text)] : []), ...(needs.length ? [make("div", "needs", ...needs)] : []), ...(note ? [make("p", "note", note)] : [])], side),
    actions: {
      eat: (item, apart) => ask({ t: "eat", item, ...which({ apart }) }), hold: (id, side = "right", apart, index) => ask({ t: "hold", item: id ?? inHand(state!, side)!, side, ...which(id ? { apart, ...(index !== undefined && { index }) } : {}) }),
      sling: (index) => ask({ t: "sling", index }), unsling: () => ask({ t: "sling", index: -1 }),
      drop: (item, amount, wet, one) => ask({ t: "drop", item, ...(amount !== undefined && { amount }), ...(wet && { wet }), ...which(one) }),
      split: (item, amount, how) => ask({ t: "split", item, amount, ...(how?.each && { each: true }), ...which(how) }), join: (item, apart) => ask({ t: "unite", item, apart }),
      stash: (item, bin, one) => ask({ t: "stash", item, bin, ...which(one) }), putOn: (index) => ask({ t: "wear", index }), hone: (index) => ask({ t: "hone", index }), mend: (index) => ask({ t: "mend", index }),
    },
  });
  /** Pojemnik tak, jak rozpozna go serwer, choćby numery już się zmieniły. */
  const at = ({ index, kind: what }: ContainerRef): BoxRef => { if (what === "raft") { const { x, z } = state!.boats[index]!; return { index, kind: "raft", x, z }; } const { kind, x, z } = state!.stores[index]!; return { index, kind, x, z }; };
  const task = (what: BoxTask) => (ref: ContainerRef) => ask({ t: "box", box: at(ref), do: what }), some = (amount: number) => Math.max(1, Math.min(1000, Math.floor(amount)));
  const shelf = createShelf({
    button: (key, label, run) => button(key, label, () => { asked = null; run(); }), careful, redraw,
    actions: {
      hold: (id) => ask({ t: "hold", item: id }), gone: box.gone, peek: box.peek,
      putAway: (ref, item, amount, wet, apart) => ask({ t: "put", box: at(ref), item, amount: some(amount), ...(wet && { wet }), ...which({ apart }) }),
      takeOut: (ref, item, amount, wet, apart) => ask({ t: "take", box: at(ref), item, amount: some(amount), ...(wet && { wet }), ...which({ apart }) }),
      moveBetween: (from, to, item, amount, wet, apart) => ask({ t: "move", box: at(from), into: at(to), item, amount: some(amount), ...(wet && { wet }), ...which({ apart }) }),
      putMaterials: task("materials"), pourHeld: task("pour"), fillHeld: task("fill"), sip: task("sip"),
      dismantleStore: (index) => { task("raze")({ kind: "store", index }); close(); }, packOn: (index) => task("wear")({ kind: "store", index }),
    },
  });
  const drawBag = (s: GameState) => {
    const open = shelf.draw(s), held = box.held();
    body.append(...open.nodes);
    if (open.busy) return;
    const grip = make("div", "grip", make("h3", "", "✋ W rękach"));
    if (held) grip.append(row(stores[held.kind].icon, stores[held.kind].name, [make("p", "", "Obie ręce są zajęte. Póki to niesiesz, nikt nie sięgnie do środka.")], [button("set-down", "Połóż", () => { close(); box.setDown(); })]));
    else if (s.carrying) grip.append(row(items[s.carrying].icon, items[s.carrying].name, [make("p", "", "Obie ręce są zajęte.")], [button("set-down", "Połóż", () => { ask({ t: "setDown", turn: facing() }); close(); })]));
    else grip.append(pack.hands(s));
    body.append(grip, ...pack.shelves(s, s.carrying !== null || held !== null));
    const seeds = emptyBed(s) >= 0 ? s.inventory.flatMap(({ id }) => (isSown(id) ? [button(`plant-${id}`, `🌱 Posadź: ${items[id].name.toLowerCase()}`, () => { ask({ t: "tend", what: "sow", index: emptyBed(s), kind: id }); close(); })] : [])) : [];
    if (seeds.length) body.append(make("div", "ends", ...seeds));
    // Posłania nie da się otworzyć jak skrzyni, więc bierze się je w ręce stąd.
    const cot = held || s.carrying || !s.position ? -1 : s.stores.findIndex(({ kind, x, z }) => kind === "cot" && Math.hypot(x - s.position!.x, z - s.position!.z) < 2);
    if (cot >= 0) { const go = button("lift-cot", `${stores.cot.icon} Weź w ręce: ${stores.cot.name.toLowerCase()}`, () => { task("carry")({ kind: "store", index: cot }); close(); }); go.classList.add("wide"); body.append(go); }
    const card = pack.card(s);
    if (card) body.append(card);
    body.append(make("p", "lead", "Położoną rzecz może podnieść druga osoba."));
  };
  const drawClothes = (s: GameState) => {
    const worn = wornPack(s), free = !packProblem(s) && !box.held(), off = (carry: boolean) => () => ask({ t: "packOff", item: worn!, carry, turn: facing() });
    const packs = {
      own: worn && free ? [button("pack-off", "Zdejmij", off(false)), button("pack-arms", "W ręce", off(true))] : [],
      near: free ? containersNearby(s).flatMap(({ ref, name, icon, items: inside }) => (ref.kind === "store" && isPack(s.stores[ref.index]!.kind) ? [row(icon, name, [make("p", "", `Leży obok. Rzeczy w środku: ${inside.length}.`)], [button(`ground-on-${ref.index}`, worn ? "Zamień" : "Załóż", () => task("wear")(ref))])] : [])) : [],
    };
    body.append(...drawWardrobe(s, {
    button, row: (icon, title, text, side) => row(icon, title, text ? [make("p", "", text)] : [], side),
    stateOf: (slot) => (slot.id === "airTank" ? airText([slot]) : wearsOut(slot.id) ? `stan ${Math.max(1, Math.floor(conditionOf(slot)))}` : ""),
    putOn: (index) => ask({ t: "wear", index }), takeOff: (slot) => ask({ t: "unwear", slot }), hold: (id) => ask({ t: "hold", item: id ?? s.offhand!, side: "left" }),
    packs, redraw,
  }));
  };
  const pinAt = (index: number) => { const { x, z } = state!.pins![index]!; return { x, z }; };
  /** Powstaje przy pierwszym otwarciu, bo liczenie brzegów trwa chwilę. */
  let page: ReturnType<typeof createMapPage> | null = null;
  const mapPage = () => page ??= createMapPage({
    ...land, button, redraw, shared: true,
    tapped(at, finger) {
      // Dotknięte wejście otwiera plan podziemi, tak jak w zwykłej grze.
      const door = land.entrances().map((one) => ({ site: one.site, away: Math.hypot(one.x - at.x, one.z - at.z) })).filter(({ site, away }) => away < finger && state?.caves?.[site]).sort((a, b) => a.away - b.away)[0];
      if (door) openCave(door.site);
      return door !== undefined;
    },
    addPin: ({ x, z }, text) => ask({ t: "pin", do: "add", x, z, text }), renamePin: (index, text) => ask({ t: "pin", do: "name", ...pinAt(index), text }), removePin: (index) => ask({ t: "pin", do: "drop", ...pinAt(index) }),
  });
  const caveMap = createCaveMap();
  /** Podziemia, których plan jest otwarty. Null to mapa wyspy. */
  let cave: number | null = null;
  const openCave = (site: number | null) => { cave = site; body.scrollTop = 0; drawn = ""; draw(); };
  const drawMap = (s: GameState) => {
    if (cave === null) {
      const visited = Object.keys(s.caves ?? {}).map(Number);
      return body.append(...mapPage().draw(s, [], visited.length ? [make("h3", "", "Podziemia"), make("p", "lead", "Dotknij wejścia na mapie albo nazwy, żeby otworzyć plan."), make("div", "groups", ...visited.map((site) => button(`cave-${site}`, siteAt(site).name, () => openCave(site))))] : []));
    }
    const here = s.site === cave, zoom = button("cave-zoom", caveMap.close ? "Cały plan" : "Bliżej", () => { caveMap.zoom(!caveMap.close); drawn = ""; draw(); });
    zoom.disabled = !here;
    caveMap.update(s, land.interiorOf(cave), land.whereabouts());
    body.append(make("h3", "", siteAt(cave).name), caveMap.element, make("div", "ends", button("cave-back", "Mapa wyspy", () => { openCave(null); mapPage().center(); }), zoom));
    body.append(make("p", "lead", `Plan rysuje się sam, gdy chodzisz ze światłem. ${here ? "Strzałka to ty, a kropki prowadzą do wyjścia. " : ""}Tam, gdzie ściana jest przerywana, korytarz biegnie dalej w nieznane.`));
  };
  const show = (next: typeof tab) => { tab = next; drawn = ""; asked = null; pack.clear(); body.scrollTop = 0; draw(); };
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
  const houses = createHouseRows({
    ...homes, careful, rafts: true, toTable: () => show("plans"), problem: (s) => (isTribal(s.zone) ? "tribalLand" : null),
    button(key, label, run, no = null) { const one = button(key, label, run); one.disabled = no !== null; return one; },
    row: (icon, title, text, needs, side, note) => row(icon, title, [...(text ? [make("p", "", text)] : []), ...(needs.length ? [make("div", "needs", ...needs)] : []), ...(note ? [make("p", "note", note)] : [])], side),
  });
  const rafts = createRaftRows({
    ...boats, careful, problem: (s) => (s.sailing !== null ? "atSea" : isTribal(s.zone) ? "tribalLand" : null),
    button(key, label, run, no = null) { const one = button(key, label, run); one.disabled = no !== null; return one; },
    row: (icon, title, text, needs, side, note) => row(icon, title, [...(text ? [make("p", "", text)] : []), ...(needs.length ? [make("div", "needs", ...needs)] : []), ...(note ? [make("p", "note", note)] : [])], side),
  });
  const drawPlans = (s: GameState) => {
    if (!atStation(s, "drafting")) return body.append(make("p", "lead", "Podejdź do stołu projektowego."));
    body.append(make("p", "lead", "Narysuj plan przy stole, a potem idź tam, gdzie ma stanąć budowla, i wybierz dla niej miejsce."), make("h3", "", "Dom"), ...houses.table(s), make("h3", "", "Tratwa"), ...rafts.table(s));
  };
  const drawCraft = (s: GameState) => {
    body.append(seek.bar, results);
    fillCraft(s);
  };
  /** Robi się to w oknie stanowiska albo w garnku na ogniu, a nie z księgi. */
  const windowed = (id: RecipeId) => atWindow(id) || (inPot(id) && recipes[id].category === "food");
  const inPlace = (s: GameState, id: RecipeId) => { const at = s.buildings[stationNear(s)]?.id, { station: wanted } = recipes[id]; return at !== undefined && wanted !== undefined && (at === wanted || (inPot(id) && standsIn([{ id: at }], wanted))); };
  const results = make("div", "found"), seek = createSearch(() => { body.scrollTop = 0; if (state) fillCraft(state); });
  const fillCraft = (s: GameState) => {
    const bench = button("grid", "🔨 Siatka craftingu", () => { grid.lay(null); show("grid"); }), found = search(seek.text(), (id) => isTogether(id) && knows(s, id));
    const wanted = found && [...found.exact, ...found.parts, ...found.uses.slice(0, MOST_USES)];
    results.replaceChildren();
    if (wanted && !wanted.length && !found?.raft) results.append(make("p", "lead", "Nic takiego nie ma w księdze wspólnej wyspy. Wpisz krótsze słowo, na przykład „nóż” albo „ogień”."));
    const fence = () => row("🪵", "Zaznacz palisadę na ziemi", [make("p", "", "Narysuj palcem, którędy ma biec mur. Zostanie znacznik ze sznura i palików, a pale wkopiesz, gdy do niego podejdziesz. Nic nie kosztuje.")], [button("draw-fence", s.fencePlan?.length ? "Zmień" : "Rysuj", homes.fence)]);
    if (wanted?.includes("palisade")) results.append(fence());
    if (!wanted) results.append(make("p", "lead", "Kwadraty pokazują, jak ułożyć rzeczy na siatce. Co raz ułożysz, to oboje robicie potem jednym przyciskiem."), bench, ...rafts.beside(s), ...houses.book(s), rafts.canoe(s), fence());
    if (found?.raft) results.append(...rafts.beside(s), rafts.canoe(s));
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
      results.append(made);
    }
  };
  const draw = () => {
    if (panel.hidden || !state) return;
    // Stan przychodzi co sekundę, a przerysowanie zabrałoby przycisk spod palca.
    const now = JSON.stringify([tab, box.held()?.kind, containersNearby(state).map(({ ref, items: inside }) => [ref.kind, ref.kind === "store" && state!.stores[ref.index]?.x, inside]), state.boats.map((one) => [one.built.length, Math.ceil(one.hull), one.crew, one.plan.deck.length]), tab === "isle" && isleTab().map((one) => one.textContent), state.inventory, state.carrying, state.hand, state.offhand, state.buildings.map((one) => [one.id, one.cold, Math.round((one.fuel ?? 0) / 30), one.pot && [one.pot.inside, one.pot.dish, !one.pot.left]]), state.milestones.length, state.mastered.length, state.fencePlan?.length, state.houses.map((one) => [one.built.length, one.plan]), state.position?.level, tab === "map" && [state.pins, state.discovered.filter(Boolean).length], state.position && state.buildings.map((one) => Math.hypot(one.x - state!.position!.x, one.z - state!.position!.z) < 5)]);
    if (tab === "station" && drawn && station.tick(state)) return;
    if (tab === "map" && cave !== null) { if (drawn) return caveMap.update(state, land.interiorOf(cave), land.whereabouts()); } else if (tab === "map" && drawn) { mapPage().tick(state); if (mapPage().typing()) return; }
    if (now === drawn) return;
    drawn = now;
    // Póki gracz pisze, zmieniają się tylko wyniki, żeby klawiatura nie znikała.
    if (tab === "craft" && seek.typing()) return fillCraft(state);
    const top = body.scrollTop;
    for (const [id, one] of Object.entries(tabs)) one.setAttribute("aria-selected", String(id === (tab === "grid" || tab === "station" || tab === "plans" ? "craft" : tab)));
    body.replaceChildren();
    if (tab === "bag") drawBag(state); else if (tab === "clothes") drawClothes(state); else if (tab === "craft") drawCraft(state); else if (tab === "grid") grid.draw(state); else if (tab === "station") station.draw(state); else if (tab === "plans") drawPlans(state); else if (tab === "map") drawMap(state); else body.append(...isleTab());
    body.scrollTop = top;
  };
  const close = () => { if (!panel.hidden) ask({ t: "shut" }); panel.hidden = true; shelf.open(false); };
  for (const id of ["bag", "clothes", "craft", "isle"] as const) tabs[id].addEventListener("click", () => show(id));
  find("panel-close").addEventListener("click", close);
  panel.addEventListener("click", (e) => { if (e.target === panel) close(); });
  return { openBox(index) { shelf.open(true, { kind: "store", index }); tab = "bag"; this.open(); }, showMap() { tab = "map"; panel.hidden = false; drawn = ""; cave = state?.site ?? null; if (!state) return; if (cave === null) mapPage().open(state); else { caveMap.zoom(true); draw(); } },
  showIsle() { tab = "isle"; this.open(); }, design() { tab = "plans"; this.open(); }, atWork() { station.open(); tab = "station"; this.open(); }, open() { if (tab === "station" && state && stationNear(state) < 0) tab = "bag"; pack.clear(); asked = null; panel.hidden = false; drawn = ""; draw(); }, close, isOpen: () => !panel.hidden, update(next) { state = next; draw(); } };
}
