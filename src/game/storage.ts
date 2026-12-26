import { sortTanks } from "./air";
import { boxParts, isFound, isPack } from "./data/stores";
import { WORK } from "./data/balance";
import { items, type ItemId } from "./data/items";
import { recipes } from "./data/recipes";
import { vessels, waters } from "./data/liquids";
import { fillings, waterIn, type Filling, apartIn, bagSlots, bagUsed, countCommon, nextApart, slotsUsed, pourAlong, waterAlong, taint, type Water, type Wet, addItem, bagRoom, changeStat, containersNearby, countIn, keepsBackpack, roomInBox, stow, takeFrom, takeTurn, transfer, waterRoom, put, type Container, type ContainerRef, type TurnResult } from "./turn";
import type { GameState } from "./state";

// Przekładanie rzeczy między plecakiem a pojemnikami. Pojemnik działa, gdy gracz stoi w pobliżu albo płynie tratwą, na której on jest.

const sameRef = (a: ContainerRef, b: ContainerRef) => a.kind === b.kind && a.index === b.index;
/** Pojemnik w zasięgu gracza albo null. */
export const containerAt = (state: GameState, ref: ContainerRef) => containersNearby(state).find((one) => sameRef(one.ref, ref)) ?? null;

/** Czy z tej rzeczy da się zrobić kilka okienek. Naczynia dzielą się same na pełne i puste, a plecaki i ciężary leżą pojedynczo. */
export const splittable = (id: ItemId) => !vessels[id] && !waters.includes(id) && !items[id].heavy && items[id].carry === undefined;
/**
 * Wydziela ze wspólnego stosu osobne okienko z podaną liczbą sztuk. Narzędzie wskazuje `index` w ekwipunku, bo każde ma swój stan.
 * `each` dzieli cały stos na pojedyncze sztuki, na ile starczy miejsca.
 */
export function splitPile(state: GameState, id: ItemId, quantity: number, { index, each = false }: { index?: number; each?: boolean } = {}): TurnResult {
  return takeTurn(state, { underwater: true }, (turn) => {
    const list = turn.state.inventory, before = bagUsed(turn.state), slots = bagSlots(turn.state);
    if (!splittable(id) || countCommon(list, id) === 0) return "missingItem";
    let made = 0;
    for (let n = each ? countCommon(list, id) : 1; n > 0; n--) {
      const pointed = index !== undefined && list[index]?.id === id && list[index]!.apart === undefined ? list[index] : undefined, slot = pointed ?? list.find((one) => one.id === id && one.apart === undefined && !one.held);
      if (!slot) break;
      const kept = list.map((one) => ({ ...one })), part = Math.min(each ? 1 : Math.max(1, Math.floor(quantity)), slot.quantity);
      if (part === slot.quantity) slot.apart = nextApart(list);
      else {
        const old = Math.min(part, slot.old ?? 0), apart = nextApart(list);
        takeFrom(list, id, part, slot);
        list.push({ id, quantity: part, apart, ...(old > 0 && { old }) });
      }
      // Nowe okienko zajmuje miejsce.
      if (bagUsed(turn.state) > Math.max(slots, before)) { list.splice(0, list.length, ...kept); break; }
      made++;
    }
    if (made === 0) return "inventoryFull";
  });
}
/** Odkłada osobne okienko z powrotem na wspólny stos. */
export function joinPile(state: GameState, id: ItemId, apart: number): TurnResult {
  return takeTurn(state, { underwater: true }, (turn) => {
    const list = turn.state.inventory, slot = apartIn(list, id, apart);
    if (!slot) return "missingItem";
    if (items[id].stack === 1) return void delete slot.apart;
    transfer(list, list, id, slot.quantity, slot);
  });
}

/** Wlewa do pojemnika wodę, która przyszła razem z naczyniem. */
const intoBox = (box: Container) => (id: ItemId, quantity: number): boolean => { if (roomInBox(box, id) < quantity) return false; put(box.items, id, quantity); return true; };
/** Chowa rzeczy do pojemnika. `wet` to naczynia razem z wodą, która w nich stoi. Gdy zmieści się tylko część, reszta zostaje przy graczu. */
export function putAway(state: GameState, ref: ContainerRef, id: ItemId, quantity: number, wet: Wet = false, apart?: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const box = containerAt(turn.state, ref), only = apartIn(turn.state.inventory, id, apart), had = only?.quantity ?? countIn(turn.state.inventory, id);
    if (!box) return "farFromStore";
    if (had === 0) return "missingItem";
    const wetHand = box.holds !== undefined && waters.includes(id);
    if (wetHand && !heldVessel(state)) return "holdVessel";
    const moved = Math.min(quantity, had, roomInBox(box, id), wetHand ? inHeld(state).inside[id as Water] ?? 0 : Infinity);
    if (wetHand && roomInBox(box, id) > 0 && moved <= 0) return "emptyVessel";
    if (box.holds && moved <= 0) return !(id in box.holds) || box.items.some((one) => one.id !== id && !(waters.includes(one.id) && waters.includes(id))) ? "wrongLiquid" : "storeFull";
    if (moved <= 0) return waters.includes(id) && roomInBox(box, "bottle") > 0 ? "needsVesselInBox" : "storeFull";
    if (!keepsBackpack(turn.state, id)) return "backpackInUse";
    const along = waterAlong(turn.state.inventory, id, moved, wet);
    if (id === "airTank" && !only) sortTanks(turn.state.inventory, "empty");
    transfer(turn.state.inventory, box.items, id, moved, only, !box.holds && slotsUsed(box.items) < box.slots);
    if (!pourAlong(turn.state.inventory, along, intoBox(box))) return "storeFull";
    taint(box);
    if (wetHand) shift(turn.state, false);
    // Paliwo wlewa się do beczki, a kanistry wracają puste.
    if (box.holds && id === "fuel" && !addItem(turn, "canister", moved)) return "inventoryFull";
    turn.events.push({ type: "itemsMoved", into: "store", moved: [{ id, quantity: moved }] });
  });
}

/** Wyjmuje rzeczy z pojemnika, na ile starczy miejsca. */
export function takeOut(state: GameState, ref: ContainerRef, id: ItemId, quantity: number, wet: Wet = false, apart?: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const box = containerAt(turn.state, ref), only = box ? apartIn(box.items, id, apart) : undefined, had = only?.quantity ?? (box ? countIn(box.items, id) : 0);
    if (!box) return "farFromStore";
    if (had === 0) return "missingItem";
    // Z beczki nalewa się do naczyń, a paliwo do pustych kanistrów.
    if (box.holds && waters.includes(id) && !heldVessel(state)) return "holdVessel";
    const limit = waters.includes(id) ? (box.holds ? inHeld(state, id as Water).room : waterRoom(turn.state, id as Water)) : box.holds && id === "fuel" ? countIn(turn.state.inventory, "canister") : Infinity;
    if (limit === 0) return id === "fuel" ? "needsCanister" : "needsVessel";
    const moved = Math.min(quantity, had, limit, bagRoom(turn.state, id));
    if (moved <= 0) return "inventoryFull";
    if (box.holds && id === "fuel") takeFrom(turn.state.inventory, "canister", moved);
    const along = waterAlong(box.items, id, moved, wet);
    // Z półki bierze się pełniejsze butle, a odkłada puste.
    if (id === "airTank" && !only) sortTanks(box.items, "full");
    transfer(box.items, turn.state.inventory, id, moved, only, bagUsed(turn.state) < bagSlots(turn.state));
    if (!box.holds && !pourAlong(box.items, along, (water, part) => bagRoom(turn.state, water) >= part && addItem(turn, water, part))) return "inventoryFull";
    if (box.holds && waters.includes(id)) shift(turn.state, true);
    turn.events.push({ type: "itemsMoved", into: "bag", moved: [{ id, quantity: moved }] });
  });
}

/** Przekłada rzeczy prosto z jednego pojemnika do drugiego. Płyny z beczek i do beczek idą tylko przez ręce gracza. */
export function moveBetween(state: GameState, from: ContainerRef, to: ContainerRef, id: ItemId, quantity: number, wet: Wet = false, apart?: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const source = containerAt(turn.state, from), target = containerAt(turn.state, to);
    if (!source || !target || sameRef(from, to)) return "farFromStore";
    if (source.holds || target.holds) return "wrongLiquid";
    const only = apartIn(source.items, id, apart), moved = Math.min(quantity, only?.quantity ?? countIn(source.items, id), roomInBox(target, id));
    if (countIn(source.items, id) === 0) return "missingItem";
    if (moved <= 0) return waters.includes(id) && roomInBox(target, "bottle") > 0 ? "needsVesselInBox" : "storeFull";
    const along = waterAlong(source.items, id, moved, wet);
    if (id === "airTank" && !only) sortTanks(source.items, "full");
    transfer(source.items, target.items, id, moved, only, slotsUsed(target.items) < target.slots);
    if (!pourAlong(source.items, along, intoBox(target))) return "storeFull";
    turn.events.push({ type: "itemsMoved", into: "store", moved: [{ id, quantity: moved }] });
  });
}

/** Naczynie na wodę, które gracz trzyma w ręce. Tylko nim przelewa się wodę do beczki i z beczki. */
export const heldVessel = ({ hand, offhand }: Pick<GameState, "hand" | "offhand">): ItemId | null => [hand, offhand].find((id) => id !== null && vessels[id]) ?? null;
/** Woda w trzymanym naczyniu i wolne w nim miejsce na wodę z beczki. */
export function inHeld(state: GameState, kind: Water = "water"): { inside: Filling; room: number } {
  const id = heldVessel(state), all = id && fillings(state.inventory).find((one) => one.id === id);
  if (!id || !all) return { inside: {}, room: 0 };
  // Kto ma kilka takich samych naczyń, napełnia je po kolei, nie odkładając pierwszego.
  const size = vessels[id]!, taken = kind === "water" ? all.foul : all.wet;
  return { inside: waterIn(state.inventory, id, 1), room: Math.min(waterRoom(state, kind), size, (all.wet + all.foul + all.empty - taken) * size - all.inside[kind]) };
}
/** Woda rozlewa się po naczyniach od pierwszego na liście, więc opróżnione z ręki idzie na koniec, a napełnione na początek. */
function shift(state: GameState, first: boolean): void {
  const id = heldVessel(state), own = state.inventory.filter((slot) => slot.id === id), rest = state.inventory.filter((slot) => slot.id !== id);
  state.inventory = first ? [...own, ...rest] : [...rest, ...own];
}
/** Co da się zrobić z beczką i naczyniem w ręce: pełne się do niej wlewa, a puste z niej napełnia. */
export function barrelWork(state: GameState, ref: ContainerRef): { pour: { kind: Water; count: number } | null; fill: { kind: Water; count: number } | null } {
  const box = containerAt(state, ref);
  if (!box?.holds || !heldVessel(state)) return { pour: null, fill: null };
  const { inside } = inHeld(state), kind = (["water", "dirtyWater"] as const).find((one) => inside[one]), poured = kind ? Math.min(inside[kind]!, roomInBox(box, kind)) : 0;
  const there = (["water", "dirtyWater"] as const).find((one) => countIn(box.items, one) > 0), drawn = there ? Math.min(countIn(box.items, there), inHeld(state, there).room) : 0;
  return { pour: kind && poured > 0 ? { kind, count: poured } : null, fill: there && drawn > 0 ? { kind: there, count: drawn } : null };
}
/** Wlewa do beczki wodę z trzymanego naczynia. */
export function pourHeld(state: GameState, ref: ContainerRef): TurnResult {
  const { inside } = inHeld(state), kind = inside.dirtyWater ? "dirtyWater" : "water";
  return putAway(state, ref, kind, inside[kind] ?? 1);
}
/** Napełnia trzymane naczynie z beczki. */
export function fillHeld(state: GameState, ref: ContainerRef): TurnResult {
  const box = containerAt(state, ref);
  return takeOut(state, ref, box && countIn(box.items, "dirtyWater") > 0 ? "dirtyWater" : "water", Infinity);
}

/** Napić się prosto z beczki, bez żadnego naczynia. */
export function sip(state: GameState, ref: ContainerRef): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const box = containerAt(turn.state, ref), id = "water";
    if (!box) return "farFromStore";
    if (box.holds && countIn(box.items, "dirtyWater") > 0) return "dirtyWater";
    if (!box.holds || countIn(box.items, id) === 0) return "missingItem";
    takeFrom(box.items, id, 1);
    turn.events.push({ type: "drank", thirst: changeStat(turn, "thirst", items[id].restores!.thirst!) });
  });
}

/** Chowa wszystkie materiały naraz, na ile starczy miejsca. Jedzenie i narzędzia zostają. */
export function putMaterials(state: GameState, ref: ContainerRef): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const box = containerAt(turn.state, ref), moved: { id: ItemId; quantity: number }[] = [];
    if (!box) return "farFromStore";
    if (box.holds) return "wrongLiquid";
    const all = turn.state.inventory.filter(({ id }) => items[id].category === "material" && !waters.includes(id)).map((slot) => ({ ...slot }));
    if (all.length === 0) return "missingItem";
    for (const { id, quantity } of all) {
      const part = Math.min(quantity, roomInBox(box, id));
      if (part <= 0) continue;
      transfer(turn.state.inventory, box.items, id, part);
      moved.push({ id, quantity: part });
    }
    if (moved.length === 0) return "storeFull";
    turn.events.push({ type: "itemsMoved", into: "store", moved });
  });
}

/** Rozbiera pusty pojemnik obok gracza. Wraca połowa materiałów, a ze znalezionej skrzyni to, z czego była zbita. */
export function dismantleStore(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: WORK.takeApart }, (turn) => {
    const box = containerAt(turn.state, { kind: "store", index });
    if (!box) return "farFromStore";
    if (box.items.length > 0) return "storeNotEmpty";
    const { kind } = turn.state.stores[index]!, returned: { id: ItemId; quantity: number }[] = [];
    if (kind === "girder" || isPack(kind)) return "farFromStore";
    turn.state.stores.splice(index, 1);
    if (kind === "bundle") return void turn.events.push({ type: "storeTaken", kind, returned });
    const parts = isFound(kind) ? Object.entries(boxParts[kind]) : Object.entries(recipes[kind].requirements).map(([id, count]) => [id, Math.floor(count / 2)]);
    for (const [id, count] of parts as [ItemId, number][]) {
      const quantity = stow(turn, id, count);
      if (quantity > 0) returned.push({ id, quantity });
    }
    turn.events.push({ type: "storeTaken", kind, returned });
  });
}
