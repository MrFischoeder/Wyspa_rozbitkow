import { carcasses, HIDES, isCarcass } from "./data/carcasses";
import { isDry } from "./rot";
import { layDown } from "./shooting";
import type { GameState } from "./state";
import { bagRoom, countOwned, hasTool, isNear, put, spend, stow, takeTurn, useTool, type TurnResult } from "./turn";

// Oprawianie upolowanych zwierząt i suszenie skór na stojaku.

/** Oprawia tuszę leżącą na ziemi. Co się nie zmieści w plecaku, zostaje obok niej. */
export function dress(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: HIDES.dress }, (turn) => {
    const one = state.dropped[index];
    if (!one || !isCarcass(one.itemId) || one.site !== state.site) return "missingItem";
    if (state.carrying) return "handsFull";
    if (!hasTool(state, "knife")) return "needsKnife";
    turn.state.dropped = turn.state.dropped.filter((_, i) => i !== index);
    carcasses[one.itemId].gives.forEach(({ id, count }, i) => {
      const packed = Math.min(count, bagRoom(turn.state, id));
      if (packed > 0) { put(turn.state.inventory, id, packed); turn.events.push({ type: "itemFound", itemId: id, quantity: packed }); }
      if (packed < count) layDown(turn, { itemId: id, site: one.site, x: one.x + Math.sin(i * 1.6) * 0.5, y: one.y, z: one.z + Math.cos(i * 1.6) * 0.5, quantity: count - packed });
    });
    useTool(turn, "knife", HIDES.wear);
  });
}

const rackAt = (state: GameState, index: number) => { const one = state.buildings[index]; return one?.id === "rack" && state.sailing === null && state.site === null && isNear(state, one) ? one : null; };
/** Ile oczyszczonych skór można teraz powiesić na tym stojaku. */
export const hangable = (state: GameState, index: number): number => { const rack = rackAt(state, index); return rack && !isDry(rack) ? Math.min(HIDES.rack - (rack.hides?.count ?? 0), countOwned(state, "scrapedHide")) : 0; };

/** Wiesza skóry. Dołożona świeża wydłuża suszenie wszystkich, bo schodzą ze stojaka razem. */
export function hangHides(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: HIDES.work }, (turn) => {
    const rack = rackAt(turn.state, index), count = hangable(state, index);
    if (!rack) return "notHere";
    if (count < 1) return "missingItem";
    spend(turn, "scrapedHide", count);
    rack.hides = { count: (rack.hides?.count ?? 0) + count, dried: 0 };
    turn.events.push({ type: "hidesHung", count });
  });
}
export function takeHides(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: HIDES.work }, (turn) => {
    const rack = rackAt(turn.state, index);
    if (!rack?.hides || !isDry(rack)) return "notHere";
    const quantity = stow(turn, "hide", rack.hides.count);
    if (quantity < 1) return "inventoryFull";
    if (quantity < rack.hides.count) rack.hides.count -= quantity;
    else delete rack.hides;
    turn.events.push({ type: "itemFound", itemId: "hide", quantity });
  });
}
