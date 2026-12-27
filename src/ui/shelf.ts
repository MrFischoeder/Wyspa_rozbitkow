import { items, type ItemId } from "../game/data/items";
import { waters } from "../game/data/liquids";
import { isPack } from "../game/data/stores";
import { barrelWork, heldVessel } from "../game/storage";
import type { GameState, InventorySlot } from "../game/state";
import { bagSlots, bagUsed, containersNearby, fullness, type ContainerRef } from "../game/turn";
import { countIn, holdsCrowbar, pileSize, wornPack, type Wet } from "../game/effects";
import { stowed } from "../game/bins";
import { tanksIn } from "../game/air";
import { airOf, stateText } from "./pack";
import { heldWater, kindsIn, lookOf, pileKey, pileName, piles, type Pile } from "./piles";

// Zaglądanie do skrzyń, koszy i beczek: to samo okno w zwykłej grze i na wspólnej wyspie.

export interface ShelfActions {
  hold(id: ItemId): void;
  putAway(ref: ContainerRef, id: ItemId, quantity: number, wet?: Wet, apart?: number): void;
  takeOut(ref: ContainerRef, id: ItemId, quantity: number, wet?: Wet, apart?: number): void;
  moveBetween(from: ContainerRef, to: ContainerRef, id: ItemId, quantity: number, wet?: Wet, apart?: number): void;
  putMaterials(ref: ContainerRef): void;
  pourHeld(ref: ContainerRef): void;
  fillHeld(ref: ContainerRef): void;
  sip(ref: ContainerRef): void;
  dismantleStore(index: number): void;
  packOn(index: number): void;
  /** Uchyla wieko skrzyni, do której gracz zagląda. */
  peek(index: number): void;
  /** Podział pracy przy spichlerzu. Na wspólnej wyspie jeszcze go nie ma. */
  crew?(): void;
  /** Pojemnik, do którego gracz zaglądał, zniknął: ktoś go zabrał. */
  gone?(): void;
}
interface Kit {
  button(key: string, label: string, run: () => void): HTMLButtonElement;
  /** Przycisk, który czeka na drugie dotknięcie. */
  careful(key: string, label: string, question: string, run: () => void): HTMLButtonElement;
  redraw(): void;
  actions: ShelfActions;
}
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...content: (string | Node)[]) => { const one = document.createElement(tag); one.className = className; one.append(...content); return one; };

export function createShelf({ button, careful, redraw, actions }: Kit) {
  let state: GameState | null = null, body: HTMLElement[] = [];
  const stateOf = (slot: InventorySlot) => stateText(state, slot);
  /** Pojemnik, do którego gracz teraz zagląda, gdy obok jest ich kilka. */
  let chosen: string | null = null;
  /** Czy dotknięcie przekłada rzeczy do pojemnika obok. */
  let shifting = false;
  /** Pojemnik, który gracz właśnie otworzył. */
  let into: ContainerRef | null = null;
  /** Numer pojemnika na przyciski. */
  const refKey = ({ kind, index }: ContainerRef) => `${kind}${index}`;
  /** Wybrany pojemnik pamięta się po miejscu, bo numery przesuwają się, gdy ktoś inny coś zabierze. */
  const placeKey = ({ kind, index }: ContainerRef) => { const store = kind === "store" ? state?.stores[index] : undefined; return store ? `${store.kind}|${store.x}|${store.z}|${store.level ?? 0}` : refKey({ kind, index }); };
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
      const count = Math.min(pileSize(id), quantity - i * pileSize(id)), key = pileKey({ id, wet, apart }), n = seen.get(key) ?? 0, name = pileName({ id, inside, slot });
      const tile = button(`${from}-${key}-${n}`, "", () => {
        const drink = kindsIn(inside)[0];
        // Do beczki wlewa się woda, a naczynie zostaje w plecaku.
        if (barrel && drink) { if (heldVessel(state!) === id) move(drink, share(inside[drink]!), false); else actions.hold(id); }
        else move(id, share(count), wet, apart);
      });
      seen.set(key, n + 1);
      tile.className = "tile";
      tile.append(make("span", "icon", lookOf(id, slot?.make).icon), make("b", "", count > 1 ? String(count) : ""), make("small", "", name));
      if (slot && stateOf(slot)) tile.append(make("em", "", stateOf(slot)));
      tile.setAttribute("aria-label", `${from === "in" ? "Schowaj" : "Wyjmij"}: ${name}, sztuk: ${count}`);
      return tile;
    })));
  };
  /** Pojemnik obok: jego zawartość i przyciski. */
  const drawBox = (s: GameState, box: ReturnType<typeof containersNearby>[number], into?: ContainerRef) => {
    const { ref } = box, raft = ref.kind === "raft";
    if (box.slots === 0) return void body.push(make("h3", "", `${box.icon} ${box.name}`), make("p", "lead", "Śpij obok, pod dachem, a szybciej odzyskasz siły."), holdsCrowbar(s) ? make("div", "ends", careful("store-raze", "Rozbierz", "Na pewno?", () => actions.dismantleStore(ref.index))) : make("p", "note", "Żeby je rozebrać, weź do ręki łom."));
    body.push(make("h3", "", `${box.icon} ${box.name} ${fullness(box).join("/")}`));
    if (tanksIn(box.items).length) body.push(make("p", "lead", `Powietrze w butlach: ${airOf(state, box.items)}.`));
    body.push(box.items.length ? tiles("out", box.items, (id, quantity, wet, apart) => (into ? actions.moveBetween(ref, into, id, quantity, wet, apart) : actions.takeOut(ref, id, quantity, wet, apart)), Boolean(box.holds)) : make("p", "lead", box.holds ? "Pusto. Wodę wlejesz naczyniem trzymanym w ręce, a paliwo dotknięciem wyżej." : raft ? "Pusto. Gdy tratwa zatonie, ładunek przepadnie." : "Pusto. Rzeczy stąd zużyjesz też przy budowaniu i wytwarzaniu obok."));
    const everything = button("stash", "Schowaj materiały", () => actions.putMaterials(ref));
    everything.disabled = !s.inventory.some(({ id }) => items[id].category === "material");
    const gulp = button("sip", "Napij się", () => actions.sip(ref));
    gulp.disabled = !box.items.some(({ id }) => id === "water");
    // Wodę przelewa się tylko naczyniem trzymanym w ręce. Brudna psuje pitną i odwrotnie, więc wtedy gracz potwierdza drugim dotknięciem.
    const vessel = box.holds ? heldVessel(s) : null, { pour, fill } = barrelWork(s, ref), spoils = pour !== null && countIn(box.items, pour.kind === "water" ? "dirtyWater" : "water") > 0;
    const pours = !vessel ? [] : [
      ...(pour ? [spoils ? careful("pour-held", `Wlej (${pour.count})`, pour.kind === "water" ? "Zrobi się brudna! Wlać?" : "Zepsuje pitną! Wlać?", () => actions.pourHeld(ref)) : button("pour-held", `Wlej (${pour.count})`, () => actions.pourHeld(ref))] : []),
      ...(fill ? [button("fill-held", `Napełnij (${fill.count})`, () => actions.fillHeld(ref))] : [])];
    if (box.holds?.water && !vessel && !box.items.some(({ id }) => !waters.includes(id))) body.push(make("p", "note", "Weź do ręki naczynie na wodę: pełne wlejesz do beczki, a puste z niej napełnisz."));
    else if (vessel) body.push(make("p", "lead", `✋ ${pileName({ id: vessel, inside: heldWater(s, vessel) })}`));
    const end = make("div", "ends", ...(box.holds ? [...pours, gulp] : [everything]));
    if (!raft && actions.crew && ["granary", "woodshed"].includes(s.stores[ref.index]!.kind)) end.append(button("crew", "👥 Ludzie", actions.crew));
    if (!raft && box.items.length === 0 && !isPack(s.stores[ref.index]!.kind) && (holdsCrowbar(s) || s.stores[ref.index]!.kind === "bundle")) end.append(careful("store-raze", "Rozbierz", "Na pewno?", () => actions.dismantleStore(ref.index)));
    if (!raft && isPack(s.stores[ref.index]!.kind)) end.append(button("pack-on", wornPack(s) ? "🎒 Zamień z tym na plecach" : "🎒 Załóż na plecy", () => actions.packOn(ref.index)));
    body.push(end);
  };
  type Box = ReturnType<typeof containersNearby>[number];
  const boxChips = (boxes: readonly Box[], box: Box) => make("div", "boxes", ...boxes.map((one) => {
    const pick = button(`box-${refKey(one.ref)}`, one.slots ? `${one.icon} ${fullness(one).join("/")}` : one.icon, () => { chosen = placeKey(one.ref); if (upper === chosen) upper = "bag"; redraw(); });
    pick.setAttribute("aria-pressed", String(one === box));
    pick.setAttribute("aria-label", `${one.name}, zajęte ${fullness(one).join(" z ")}`);
    return pick;
  }));
  const look = (s: GameState) => {
    state = s;
    body = [];
    if (into) { chosen = placeKey(into); upper = "bag"; into = null; }
    const boxes = containersNearby(s), picked = boxes.find(({ ref }) => placeKey(ref) === chosen), box = picked ?? boxes[0];
    // Bez tego rzeczy poszłyby po cichu do innej skrzyni, tej, która stoi najbliżej.
    if (shifting && chosen !== null && !picked) { shifting = false; actions.gone?.(); }
    if (!picked) chosen = null;
    if (shifting && box && chosen === null) chosen = placeKey(box.ref);
    return { boxes, box, moving: shifting && box !== undefined && box.slots > 0 };
  };
  return {
    /** Przełącznik „Używaj” i „Przekładaj” oraz, gdy trwa przekładanie, całe okno. `busy` mówi, że nic więcej już się nie zmieści. */
    draw(s: GameState): { nodes: HTMLElement[]; busy: boolean } {
      const { boxes, box, moving } = look(s);
      if (!box) return { nodes: body, busy: false };
      const mode = (key: string, label: string, on: boolean) => { const made = button(key, label, () => { shifting = on; redraw(); }); made.setAttribute("aria-pressed", String(on === moving)); return made; };
      if (boxes.some(({ slots }) => slots > 0)) body.push(make("div", "boxes", mode("mode-use", "Używaj", false), mode("mode-move", "Przekładaj", true),
        ...(!moving && actions.crew && boxes.some(({ ref }) => ref.kind === "store" && ["granary", "woodshed"].includes(s.stores[ref.index]!.kind)) ? [button("crew", "👥 Ludzie", actions.crew)] : [])));
      if (boxes.length > 1 && !moving && box.slots === 0) body.push(boxChips(boxes, box));
      if (!moving) return { nodes: body, busy: false };
      // U góry plecak albo inny pojemnik, na dole wybrany pojemnik. Dotknięta rzecz przechodzi na drugą stronę.
      const others = box.holds ? [] : boxes.filter((one) => one !== box && one.slots > 0 && !one.holds), other = others.find(({ ref }) => placeKey(ref) === upper) ?? null;
      const pick = (key: string, label: string, name: string, on: boolean, run: () => void) => { const made = button(key, label, () => { run(); redraw(); }); made.setAttribute("aria-pressed", String(on)); made.setAttribute("aria-label", name); return made; };
      body.push(make("p", "lead", "Ile przenieść jednym dotknięciem:"), make("div", "boxes portions", ...portions.map(([key, label]) => pick(`portion-${key}`, label, `Przenoś: ${label}`, portion === key, () => { portion = key; }))));
      body.push(make("h3", "", other ? `${other.icon} ${other.name} ${fullness(other).join("/")}` : `🎒 Plecak ${bagUsed(s)}/${bagSlots(s)}`));
      if (others.length) body.push(make("div", "boxes", pick("upper-bag", "🎒 Plecak", "Z plecaka", !other, () => { upper = "bag"; }), ...others.map((one) => pick(`upper-${refKey(one.ref)}`, `${one.icon} ${fullness(one).join("/")}`, `Z pojemnika: ${one.name}`, one === other, () => { upper = placeKey(one.ref); }))));
      const list = other ? other.items : box.holds ? s.inventory : stowed(s);
      body.push(list.length ? tiles("in", list, (id, quantity, wet, apart) => (other ? actions.moveBetween(other.ref, box.ref, id, quantity, wet, apart) : actions.putAway(box.ref, id, quantity, wet, apart)), Boolean((other ?? box).holds)) : make("p", "lead", other ? "Pusto." : "Nic nie masz przy sobie."));
      body.push(make("p", "swap", "⇅ Dotknij rzeczy, żeby ją przenieść"));
      if (boxes.length > 1) body.push(boxChips(boxes, box));
      if (box.ref.kind === "store") actions.peek(box.ref.index);
      drawBox(s, box, other?.ref);
      return { nodes: body, busy: true };
    },
    /** Mebel bez miejsc na rzeczy, który stoi obok. */
    furniture(s: GameState): HTMLElement[] {
      const { box } = look(s);
      if (box && box.slots === 0) drawBox(s, box);
      return body;
    },
    /** `into` wskazuje pojemnik, do którego gracz zagląda. */
    open(move: boolean, next?: ContainerRef): void { shifting = move; into = next ?? null; if (!move) chosen = null; },
  };
}
