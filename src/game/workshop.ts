import { WELLS } from "./data/crops";
import { items, type ItemId } from "./data/items";
import { isFence } from "./data/raid";
import { stores } from "./data/stores";
import { isTrap, traps } from "./data/traps";
import { kitOf, type Ware } from "./data/workshop";
import { piecesOf, templates } from "./plan";
import { finished, raftTemplates } from "./raftPlan";
import type { GameState, Place, Position } from "./state";

// Wersja deweloperska: od razu gotowe rzeczy, bez kosztów i bez pracy.

/** Ile miejsca potrzebuje rzecz stawiana przed graczem: promień w metrach. */
export function roomFor(ware: Ware): number {
  switch (ware.type) {
    case "house": return 7;
    case "raft": return ware.id === "small" ? 2.6 : 5;
    case "store": return stores[ware.id].size + 0.6;
    case "building": return isFence(ware.id) || ware.id === "tower" || ware.id === "pit" ? 2.2 : 1.9;
    case "kit": return 3.4;
    case "trove": return 1.4;
    case "item": return items[ware.id].heavy ? 1.9 : 0.8;
    case "creature": return 1.5;
    default: return 1.1;
  }
}

/** Ile sztuk naraz: narzędzie jedno, a materiałów i jedzenia cały stos. */
const portion = (id: ItemId) => (items[id].category === "tool" && items[id].hold ? 1 : Math.min(items[id].stack, 20));
const lay = (state: GameState, itemId: ItemId, quantity: number, p: Position & { y: number }, turn: number): GameState =>
  ({ ...state, dropped: [...state.dropped, { itemId, quantity, site: null, x: p.x, y: p.y, z: p.z, ...(items[itemId].heavy && { turn }) }] });

/** Stawia budowlę, pojemnik, dom, tratwę, przedmiot albo zestaw. Rośliny i stworzenia należą do świata, więc zostawia je bez zmian. */
export function putReady(state: GameState, ware: Ware, at: Place & { y: number }): GameState {
  const { y, ...place } = at;
  switch (ware.type) {
    case "building": {
      const { id } = ware;
      return { ...state, buildings: [...state.buildings, { id, ...place, ...((id === "waterHole" || id === "dugWell") && { water: WELLS[id].holds }), ...((id === "kitchen" || id === "tripod") && { pot: { inside: [] } }), ...(id === "solar" && { power: 100 }), ...(isTrap(id) && { trap: { left: traps[id].uses } }) }] };
    }
    case "store": return { ...state, stores: [...state.stores, { kind: ware.id, items: [], ...place }] };
    case "house": { const { plan } = templates[ware.index]!; return { ...state, houses: [...state.houses, { place, plan, built: piecesOf(plan).map(({ id }) => id) }] }; }
    case "raft": return { ...state, boats: [...state.boats, { ...finished(raftTemplates[ware.id].plan), ...place }] };
    case "item": return lay(state, ware.id, portion(ware.id), at, place.turn);
    case "trove": return { ...state, stores: [...state.stores, { kind: "strongChest", items: ware.ids.map((id) => ({ id, quantity: portion(id) })), ...place }] };
    case "kit": {
      const { slots, heavy, station, girders } = kitOf(ware.id);
      // W stronę gracza stoi skrzynia, za nią stanowisko, a po bokach to, czego nie da się do niej włożyć.
      const aside = (across: number, away: number) => ({ ...place, x: place.x + Math.cos(place.turn) * across + Math.sin(place.turn) * away, z: place.z - Math.sin(place.turn) * across + Math.cos(place.turn) * away });
      let next = state;
      for (let i = 0; i * stores.strongChest.slots < Math.max(1, slots.length); i++) next = { ...next, stores: [...next.stores, { kind: "strongChest", items: slots.slice(i * stores.strongChest.slots, (i + 1) * stores.strongChest.slots), ...aside(i * 1.6, 1.4) }] };
      if (station) next = putReady(next, { type: "building", id: station }, { ...aside(0, -1.2), y });
      heavy.forEach((id, i) => { next = lay(next, id, 1, { ...aside(-1.8 - (i % 2) * 0.4, 1.6 - Math.floor(i / 2) * 0.35), y }, place.turn); });
      for (let i = 0; i < girders; i++) next = { ...next, stores: [...next.stores, { kind: "girder", items: [], ...aside(2.2, 1.4 - i * 1.3) }] };
      return next;
    }
    default: return state;
  }
}
