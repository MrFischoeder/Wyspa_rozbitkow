import { airIn, airText, tanksIn, tanksOn } from "../game/air";
import { placeOn } from "../game/armour";
import { bins, canStash, pouches, pouchItem, type Pouch } from "../game/bins";
import { ownedNow as countOwned } from "../game/crafting";
import { items, type ItemId } from "../game/data/items";
import { vessels } from "../game/data/liquids";
import { isPack } from "../game/data/stores";
import { accepts, apartIn, countCommon, holdable, packed, pieceOf, slotsUsed, wornPack, type Wet } from "../game/effects";
import { fits as fitsHand, inHand, isHeld, sideOf, slings, type Side } from "../game/hands";
import { tells } from "../game/mode";
import { packProblem } from "../game/packs";
import { needsList } from "../game/parts";
import type { Bin, GameState, InventorySlot } from "../game/state";
import { splittable } from "../game/storage";
import { canHold, countItem } from "../game/turn";
import { conditionOf, honeProblem, mendNeeds, mendProblem, wearsOut, worthMending } from "../game/upkeep";
import { make, need } from "./grid";
import { useVerb } from "./hud";
import { drawPalms, freeSides, gripLabel, handMark } from "./palms";
import { kindsIn, level, lookOf, pileKey, pileName, piles, type Pile } from "./piles";

// Plecak: kafelki z rzeczami, ręce i karta wybranej rzeczy. To samo okno widać w zwykłej grze i na wspólnej wyspie, więc każda zmiana działa w obu.

/** Co gracz robi z rzeczami. Zwykła gra robi to od razu, a wspólna wyspa wysyła życzenie. */
export interface PackActions {
  eat(id: ItemId, apart?: number): void;
  hold(id: ItemId | null, side?: Side, apart?: number, index?: number): void;
  sling(index: number | null): void;
  unsling(): void;
  drop(id: ItemId, amount?: number, wet?: Wet, which?: { apart?: number | undefined; index?: number }): void;
  split(id: ItemId, quantity: number, how?: { index?: number; each?: boolean }): void;
  join(id: ItemId, apart: number): void;
  stash(id: ItemId, bin: Bin | null, which: { apart?: number | undefined; index?: number }): void;
  putOn(index: number): void;
  hone(index: number): void;
  mend(index: number): void;
  /** Zdejmuje plecak z rzeczami. Bez tego plecak zostaje na plecach. */
  packOff?(id: ItemId, carry: boolean): void;
}
interface Tools {
  button(key: string, label: string, run: () => void): HTMLButtonElement;
  careful(key: string, label: string, question: string, run: () => void): HTMLButtonElement;
  row(icon: string, title: string, text: string, needs: Node[], side: Node[], note?: string): HTMLElement;
  redraw(): void;
  actions: PackActions;
}
const spoilText = ({ quantity, old = 0 }: { quantity: number; old?: number } = { quantity: 0 }) => (old === 0 ? "Wytrzyma jeszcze jedną noc, po drugiej się zepsuje." : old >= quantity ? "Zepsuje się tej nocy." : `Tej nocy zepsuje się ${old} szt., a reszta po następnej.`);
/** Powietrze w butlach. Bez podpowiedzi widać tylko, które są puste. */
export const airOf = (state: GameState | null, list: readonly InventorySlot[]) => (!state || tells(state) ? airText(list) : tanksIn(list).map((one) => (airIn(one) > 0 ? "jest" : "pusta")).join(", "));
/** Krótki napis na osobnym okienku: stan narzędzia, powietrze w butli albo jedzenie, które zepsuje się o świcie. */
export const stateText = (state: GameState | null, slot: InventorySlot): string => (slot.id === "airTank" ? airOf(state, [slot]) : wearsOut(slot.id) && items[slot.id].stack === 1 ? `stan ${Math.max(1, Math.floor(conditionOf(slot)))}` : slot.old && slot.old >= slot.quantity && (!state || tells(state)) ? "do świtu" : "");

export function createPack({ button, careful, row, redraw: draw, actions }: Tools) {
  /** Rzecz wybrana w plecaku. */
  let taken: ItemId | null = null, takenWet: Wet = false, takenApart: number | undefined;
  /** Ile sztuk gracz chce wydzielić do osobnego okienka. */
  let parting: { id: ItemId; count: number } | null = null;
  /** Ile sztuk wybranej rzeczy gracz chce wyrzucić. Null oznacza, że jeszcze o tym nie myśli. */
  let tossing: { id: ItemId; count: number } | null = null;
  const tileOf = (key: string, id: ItemId, count: number, label: string, onClick: () => void, name = items[id].name, icon = items[id].icon) => {
    const tile = button(key, "", onClick);
    tile.className = "tile";
    tile.append(make("span", "icon", icon), make("b", "", count > 1 ? String(count) : ""), make("small", "", name));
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
  const card = (s: GameState): HTMLElement | null => {
    const id = taken, lit = id === "torch" && s.light > 0;
    if (!id || !(s.inventory.some((one) => one.id === id) || lit)) return null;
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
      return card;
    }
    // Wspólny stos i osobne okienka mają osobne karty. Gdy wspólnego już nie ma, widać wszystkie sztuki.
    const common = countCommon(s.inventory, id), shown = (slot: InventorySlot) => slot.id === id && (own ? slot === own : common === 0 || slot.apart === undefined);
    s.inventory.forEach((slot, index) => {
      // Wszystkie butle są w jednym wierszu, bo różnią się tylko powietrzem.
      if (!shown(slot) || (id === "airTank" && card.childElementCount)) return;
      const { quantity, wear = 0 } = slot, mending = wearsOut(id) && worthMending(slot) ? mendNeeds(slot) : null, first = card.childElementCount === 0, held = pieceOf(s.inventory, id, true) === slot;
      // Każda sztuka ze stosu ma własny przycisk, żeby dało się wziąć tę w lepszym stanie bez rozdzielania.
      const side = own || stack > 1 || id === "airTank" ? grip.splice(0) : !canHold(s, id) || !holdable(id) || slot.back ? [] : (["left", "right"] as const).filter((hand) => fitsHand(id, hand) && !(held && inHand(s, hand) === id)).map((hand) => button(`${hand === sideOf(id) ? "grip" : "grip-left"}-${id}${first ? "" : `-${index}`}`, gripLabel(hand), () => actions.hold(id, hand, undefined, index)));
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
        if (pouch && slot.bin !== bin && accepts(bin, id)) side.push(button(`stash-${bin}-${index}`, { body: "Do kurtki", hand: "Do worka", belt: "Do pasa", sheath: "Do pochwy" }[bin], () => { taken = null; actions.stash(id, bin, own ? { apart: own.apart } : { index }); }));
        else if (pouch && slot.bin === bin) side.push(button(`unstash-${index}`, "Do plecaka", () => { taken = null; actions.stash(id, null, own ? { apart: own.apart } : { index }); }));
      }
      const owned = own ? own.quantity : common || countItem(s, id), many = stack > 1 && owned > 1;
      if (tossing && (tossing.id !== id || !many)) tossing = null;
      // Z kilku sztuk gracz wybiera, ile wyrzuca. Jedną potwierdza drugim dotknięciem.
      if (!many) side.push(careful(`drop-${id}-${index}`, "Wyrzuć", "Na pewno?", () => isPack(id) && actions.packOff && !packProblem(s) ? actions.packOff(id, false) : actions.drop(id, undefined, undefined, id === "airTank" ? { apart: takenApart } : { index })));
      if (own && !slot.make) side.push(button("part-join", "Na wspólny stos", () => { takenApart = undefined; actions.join(id, own.apart!); }));
      else if (stack === 1 && id !== "airTank" && common > 1) side.push(button(`part-one-${index}`, "Osobno", () => actions.split(id, 1, { index })));
      if (many && !tossing) { const start = button(`drop-${id}-${index}`, "Wyrzuć", () => { tossing = { id, count: 1 }; draw(); }); start.classList.add("plain"); side.push(start); }
      if (parting && (parting.id !== id || common < 2 || own)) parting = null;
      if (!own && !parting && splittable(id) && common > 1 && (stack > 1 || id === "airTank")) side.push(button("part", "Rozdziel", () => { parting = { id, count: 1 }; tossing = null; draw(); }));
      const look = lookOf(id, slot.make), one = row(look.icon, id === "airTank" ? `${name}${owned > 1 ? ` × ${owned}` : ""}` : stack === 1 ? `${look.name}${wearsOut(id) ? ` · stan ${Math.max(1, Math.floor(conditionOf(slot)))}${wear < 0 ? ", mocne ostrze" : "/100"}` : ""}${held && isHeld(s, id) ? ", w ręce" : ""}` : `${name} × ${quantity}`, [id === "airTank" && `Powietrze: ${airOf(s, s.inventory.filter(shown))}.`, gains, weapon].filter(Boolean).join(" "),
        mending ? needsList(mending).map(([one, count]) => need(one, countOwned(s, one), count)) : [], [], mending && mendProblem(s, index) === "needsWorkshop" ? "Naprawisz w warsztacie." : "");
      one.querySelector(".side")!.replaceWith(button("unpick", "✕", () => { taken = null; draw(); }));
      card.append(one, make("div", "ends", ...side));
      if (tossing && card.querySelector(".toss") === null) card.append(tossRow(id, Math.min(tossing.count, owned), owned));
      if (parting && card.querySelector(".toss") === null) card.append(partRow(id, Math.min(parting.count, common - 1), common - 1));
    });
    if (!own && stack === 1 && id !== "airTank" && splittable(id) && common > 1) card.append(make("div", "ends", button("part-each", "Rozdziel: każda osobno", () => { taken = null; actions.split(id, 1, { each: true }); })));
    if (!card.childElementCount) card.append(row(icon, name, `Pali się w ręce. ${weapon}`, [], []), make("div", "ends", ...grip));
    return card;
  };
  /** Dwie ręce i plecy. */
  const hands = (s: GameState) => drawPalms(s, { button, picked: taken, hold: (id, side) => { taken = null; actions.hold(id, side, id ? takenApart : undefined); draw(); }, sling: () => { const id = taken, at = s.inventory.findIndex((one) => one.id === id && one.apart === takenApart), any = at >= 0 ? at : s.inventory.findIndex((one) => one.id === id); taken = null; actions.sling(any); draw(); }, unsling: () => { taken = null; actions.unsling(); draw(); }, pick: (id) => { taken = taken === id ? null : id; takenWet = true; takenApart = s.inventory.find((one) => one.id === id && one.held)?.apart; draw(); } });
  /** Wszystkie schowki, każdy z kafelkami. `busy` znaczy, że ręce są zajęte ciężarem. */
  const shelves = (s: GameState, busy = false): HTMLElement[] => {
    const found: HTMLElement[] = [];
    const pack = wornPack(s), { lists, slots } = pouches(s), order = ["food", "tool", "material"], rank = (id: ItemId) => (canHold(s, id) && (items[id].category === "tool" || (items[id].strike ?? 0) > 9) ? -1 : order.indexOf(items[id].category));
    // Plecak, kieszenie kurtki i worek w ręce to osobne schowki, każdy ze swoim licznikiem.
    const heading = (pouch: Pouch) => { const one = pouch === "pack" ? pack : pouch === "sheath" ? "sheath" as const : pouchItem(s, pouch); return `${one ? items[one].icon : "🎒"} ${pouch === "pack" ? (tanksOn(s).length ? "Przy pasie" : "Plecak") : pouch === "hand" ? `W lewej ręce: ${items[one!].name.toLowerCase()}` : items[one!].name} ${slotsUsed(lists[pouch])}/${slots[pouch]}`; };
    for (const pouch of ["pack", ...bins] as const) {
      if (!slots[pouch]) continue;
      found.push(make("h3", "", heading(pouch)));
      if (pouch === "pack" && pack) found.push(row(items[pack].icon, items[pack].name, actions.packOff ? `Na plecach, dodaje miejsc: ${items[pack].carry}. Zdejmiesz go razem z rzeczami.` : `Na plecach, dodaje miejsc: ${items[pack].carry}.`, [], !actions.packOff || packProblem(s) || busy ? [] : [button("pack-off", "Zdejmij", () => actions.packOff!(pack, false)), ...(s.sailing === null ? [button("pack-arms", "W ręce", () => actions.packOff!(pack, true))] : [])]));
      // Zapalonej, a schowanej pochodni nie ma już na liście rzeczy.
      const rest: Pile[] = [...piles(lists[pouch]), ...(pouch === "pack" && s.light > 0 && s.offhand !== "torch" && !packed(s).some(({ id }) => id === "torch") ? [{ id: "torch" as const, count: 0, wet: false, inside: {} }] : [])].sort((a, b) => rank(a.id) - rank(b.id));
      if (rest.length) found.push(...(pouch === "pack" ? [make("p", "lead", "Dotknij rzeczy, a potem ręki, do której ma trafić.")] : []), make("div", "tiles picks", ...rest.map((pile) => {
        const { id, count, wet } = pile, key = pileKey(pile), name = pileName(pile), on = taken === id && takenApart === pile.apart && (!vessels[id] || takenWet === wet);
        const tile = tileOf(`pick-${pouch === "pack" ? "" : `${pouch}-`}${key}`, id, count, `${name}, sztuk: ${count}`, () => { taken = on ? null : id; takenWet = wet; takenApart = pile.apart; draw(); }, name, lookOf(id, pile.slot?.make).icon);
        if (pile.slot && stateText(s, pile.slot)) tile.append(make("em", "", stateText(s, pile.slot)));
        tile.setAttribute("aria-pressed", String(on));
        const mark = handMark(id);
        if (mark) tile.append(make("i", "side", mark));
        return tile;
      })));
      else found.push(make("p", "lead", pouch === "pack" ? "Plecak jest pusty." : "Pusto."));
    }
    return found;
  };
  return { hands, shelves, card, clear() { taken = null; } };
}
