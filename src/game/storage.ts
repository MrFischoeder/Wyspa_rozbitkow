import { WORK } from "./data/balance";
import { items, type ItemId } from "./data/items";
import { recipes } from "./data/recipes";
import { bagRoom, containersNearby, countIn, keepsBackpack, roomIn, stow, takeTurn, transfer, type ContainerRef, type TurnResult } from "./turn";
import type { GameState } from "./state";

// Przekładanie rzeczy między plecakiem a pojemnikami. Pojemnik działa, gdy gracz stoi w pobliżu albo płynie tratwą, na której on jest.

const sameRef = (a: ContainerRef, b: ContainerRef) => a.kind === b.kind && a.index === b.index;
/** Pojemnik w zasięgu gracza albo null. */
export const containerAt = (state: GameState, ref: ContainerRef) => containersNearby(state).find((one) => sameRef(one.ref, ref)) ?? null;

/** Chowa rzeczy do pojemnika. Gdy zmieści się tylko część, reszta zostaje przy graczu. */
export function putAway(state: GameState, ref: ContainerRef, id: ItemId, quantity: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const box = containerAt(turn.state, ref), had = countIn(turn.state.inventory, id);
    if (!box) return "farFromStore";
    if (had === 0) return "missingItem";
    const moved = Math.min(quantity, had, roomIn(box.items, box.slots, id));
    if (moved <= 0) return "storeFull";
    if (!keepsBackpack(turn.state, id)) return "backpackInUse";
    transfer(turn.state.inventory, box.items, id, moved);
    turn.events.push({ type: "itemsMoved", into: "store", moved: [{ id, quantity: moved }] });
  });
}

/** Wyjmuje rzeczy z pojemnika, na ile starczy miejsca. */
export function takeOut(state: GameState, ref: ContainerRef, id: ItemId, quantity: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const box = containerAt(turn.state, ref), had = box ? countIn(box.items, id) : 0;
    if (!box) return "farFromStore";
    if (had === 0) return "missingItem";
    const moved = Math.min(quantity, had, bagRoom(turn.state, id));
    if (moved <= 0) return "inventoryFull";
    transfer(box.items, turn.state.inventory, id, moved);
    turn.events.push({ type: "itemsMoved", into: "bag", moved: [{ id, quantity: moved }] });
  });
}

/** Chowa wszystkie materiały naraz, na ile starczy miejsca. Jedzenie i narzędzia zostają. */
export function putMaterials(state: GameState, ref: ContainerRef): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const box = containerAt(turn.state, ref), moved: { id: ItemId; quantity: number }[] = [];
    if (!box) return "farFromStore";
    const all = turn.state.inventory.filter(({ id }) => items[id].category === "material").map((slot) => ({ ...slot }));
    if (all.length === 0) return "missingItem";
    for (const { id, quantity } of all) {
      const part = Math.min(quantity, roomIn(box.items, box.slots, id));
      if (part <= 0) continue;
      transfer(turn.state.inventory, box.items, id, part);
      moved.push({ id, quantity: part });
    }
    if (moved.length === 0) return "storeFull";
    turn.events.push({ type: "itemsMoved", into: "store", moved });
  });
}

/** Rozbiera pusty pojemnik obok gracza. Wraca połowa materiałów. */
export function dismantleStore(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: WORK.takeApart }, (turn) => {
    const box = containerAt(turn.state, { kind: "store", index });
    if (!box) return "farFromStore";
    if (box.items.length > 0) return "storeNotEmpty";
    const { kind } = turn.state.stores[index]!, returned: { id: ItemId; quantity: number }[] = [];
    if (kind === "girder") return "farFromStore";
    turn.state.stores.splice(index, 1);
    if (kind === "bundle") return void turn.events.push({ type: "storeTaken", kind, returned });
    for (const [id, count] of Object.entries(recipes[kind].requirements) as [ItemId, number][]) {
      const quantity = stow(turn, id, Math.floor(count / 2));
      if (quantity > 0) returned.push({ id, quantity });
    }
    turn.events.push({ type: "storeTaken", kind, returned });
  });
}
