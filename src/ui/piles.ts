import { items, type ItemId } from "../game/data/items";
import { vessels } from "../game/data/liquids";
import { countCommon, fillings, looseWater, portions, waterIn, waterRoom, type Filling, type Water } from "../game/effects";
import type { GameState, InventorySlot } from "../game/state";

// Rzeczy tak, jak widzi je gracz: woda nie leży osobno, tylko stoi w butelce, kubku albo wiadrze.

export interface Pile { id: ItemId; count: number; /** Naczynia z wodą. Puste są osobnym stosem. */ wet: boolean; inside: Filling; /** Osobne okienko wydzielone przez gracza. */ apart?: number; slot?: InventorySlot }
export function piles(list: readonly InventorySlot[]): Pile[] {
  const full = fillings(list), loose = looseWater(list);
  return [...new Set(list.map(({ id }) => id))].flatMap((id): Pile[] => {
    const vessel = full.find((one) => one.id === id);
    if (vessel) return [...(vessel.wet ? [{ id, count: vessel.wet, wet: true, inside: vessel.inside }] : []), ...(vessel.empty ? [{ id, count: vessel.empty, wet: false, inside: {} }] : [])];
    const count = id === "water" || id === "rawWater" ? loose[id] ?? 0 : countCommon(list, id);
    return [...(count > 0 ? [{ id, count, wet: false, inside: {} }] : []), ...list.flatMap((slot) => (slot.id === id && slot.apart !== undefined ? [{ id, count: slot.quantity, wet: false, inside: {}, apart: slot.apart, slot }] : []))];
  });
}
export const pileKey = ({ id, wet, apart }: Pick<Pile, "id" | "wet" | "apart">) => (wet ? `${id}-wet` : apart !== undefined ? `${id}-own${apart}` : id);
const short: Record<Water, string> = { water: "woda", rawWater: "woda surowa" };
/** Pełny kokos nie może nazywać się pusty. */
const filled: Partial<Record<ItemId, string>> = { coconutCup: "Kokos", gourdFlask: "Tykwa", waterskin: "Worek", sealedSkin: "Uszczelniony worek" };
export const kindsIn = (inside: Filling) => (["water", "rawWater"] as const).filter((kind) => (inside[kind] ?? 0) > 0);
/** „Butelka: woda”. */
export const pileName = ({ id, inside }: Pick<Pile, "id" | "inside">) => (portions(inside) ? `${filled[id] ?? items[id].name}: ${kindsIn(inside).map((kind) => short[kind]).join(" i ")}` : items[id].name);
/** „woda 1 z 2”: ile jest w środku, a ile się mieści. */
export const level = ({ id, count, inside }: Pile) => `${kindsIn(inside).map((kind) => `${short[kind]} ${inside[kind]}`).join(", ")} z ${count * vessels[id]!}`;
/** Napis na przycisku przy źródle: z wolnym naczyniem woda się do niego nabiera. */
export const atSpring = (state: GameState) => { const room = waterRoom(state); return room ? { verb: "Nabierz", detail: `Słodka woda do naczyń: ${room}` } : { verb: "Pij", detail: "Słodka woda" }; };
/** Woda w naczyniu, które gracz trzyma w ręce. */
export const heldWater = (state: GameState, id: ItemId): Filling => (vessels[id] ? waterIn(state.inventory, id, 1) : {});
