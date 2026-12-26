import { items, type ItemId } from "../game/data/items";
import { vessels } from "../game/data/liquids";
import { countCommon, fillings, looseWater, portions, waterIn, waterRoom, type Filling, type Water, type Wet } from "../game/effects";
import { makes, type Make } from "../game/data/upkeep";
import { isMurky } from "../game/data/zones";
import type { GameState, InventorySlot } from "../game/state";

// Rzeczy tak, jak widzi je gracz: woda nie leży osobno, tylko stoi w butelce, kubku albo wiadrze.

/** Nazwa i ikona rzeczy: lepsze narzędzie wygląda inaczej niż zwykłe. */
export const lookOf = (id: ItemId, make?: Make): { name: string; icon: string } => (make && makes[id]?.[make]) || items[id];

export interface Pile { id: ItemId; count: number; /** Naczynia z wodą pitną (`true`) albo brudną. Puste są osobnym stosem. */ wet: Wet; inside: Filling; /** Osobne okienko wydzielone przez gracza. */ apart?: number; slot?: InventorySlot }
export function piles(list: readonly InventorySlot[]): Pile[] {
  const full = fillings(list), loose = looseWater(list);
  return [...new Set(list.map(({ id }) => id))].flatMap((id): Pile[] => {
    const vessel = full.find((one) => one.id === id);
    if (vessel) return [...(vessel.wet ? [{ id, count: vessel.wet, wet: true as const, inside: { water: vessel.inside.water } }] : []), ...(vessel.foul ? [{ id, count: vessel.foul, wet: "dirty" as const, inside: { dirtyWater: vessel.inside.dirtyWater } }] : []), ...(vessel.empty ? [{ id, count: vessel.empty, wet: false, inside: {} }] : [])];
    const count = id === "water" || id === "dirtyWater" ? loose[id] ?? 0 : countCommon(list, id);
    return [...(count > 0 ? [{ id, count, wet: false, inside: {} }] : []), ...list.flatMap((slot) => (slot.id === id && slot.apart !== undefined ? [{ id, count: slot.quantity, wet: false, inside: {}, apart: slot.apart, slot }] : []))];
  });
}
export const pileKey = ({ id, wet, apart }: Pick<Pile, "id" | "wet" | "apart">) => (wet ? `${id}-${wet === "dirty" ? "dirty" : "wet"}` : apart !== undefined ? `${id}-own${apart}` : id);
const short: Record<Water, string> = { water: "woda", dirtyWater: "brudna woda" };
/** Pełny kokos nie może nazywać się pusty. */
const filled: Partial<Record<ItemId, string>> = { coconutCup: "Kokos", gourdFlask: "Tykwa", waterskin: "Worek", sealedSkin: "Uszczelniony worek" };
export const kindsIn = (inside: Filling) => (["water", "dirtyWater"] as const).filter((kind) => (inside[kind] ?? 0) > 0);
/** „Butelka: woda”. */
export const pileName = ({ id, inside, slot }: Pick<Pile, "id" | "inside" | "slot">) => (portions(inside) ? `${filled[id] ?? items[id].name}: ${kindsIn(inside).map((kind) => short[kind]).join(" i ")}` : lookOf(id, slot?.make).name);
/** „woda 1 z 2”: ile jest w środku, a ile się mieści. */
export const level = ({ id, count, inside }: Pile) => `${kindsIn(inside).map((kind) => `${short[kind]} ${inside[kind]}`).join(", ")} z ${count * vessels[id]!}`;
/** Napis przy bagnie. Brudnej wody nie da się pić, więc bez pustego naczynia nie ma tu nic do zrobienia. */
export const atBog = (state: GameState) => { const room = waterRoom(state, "dirtyWater"); return { verb: "Nabierz", detail: room ? `Brudna woda do pustych naczyń: ${room}` : "Brudna woda · potrzebne puste naczynie" }; };
/** Napis na przycisku przy źródle: z wolnym naczyniem woda się do niego nabiera. */
export const atSpring = (state: GameState) => {
  if (isMurky(state.zone)) return atBog(state);
  const room = waterRoom(state); return room ? { verb: "Nabierz", detail: `Słodka woda do naczyń: ${room}` } : { verb: "Pij", detail: "Słodka woda" }; };
/** Woda w naczyniu, które gracz trzyma w ręce. */
export const heldWater = (state: GameState, id: ItemId): Filling => (vessels[id] ? waterIn(state.inventory, id, 1) : {});
