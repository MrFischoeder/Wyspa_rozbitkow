import type { ItemId } from "./items";

/** Handel w osadzie. Ceny są w złotych monetach. */
export const MARKET = {
  /** Od takiego zaufania osada handluje. */
  from: 20,
  /** Tyle monet warta jest perła. */
  pearl: 5,
  /** Przyjaciele płacą tyle procent ceny. */
  friend: 80,
  /** Tyle monet dziennie osada wyda na towary gracza. */
  purse: 12,
};
/** Co można kupić: ile sztuk w porcji, cena porcji i ile porcji dziennie. */
export const wares: readonly { id: ItemId; count: number; price: number; daily: number }[] = [
  { id: "smokedFish", count: 2, price: 4, daily: 3 },
  { id: "bakedPotato", count: 3, price: 3, daily: 3 },
  { id: "sweetPotato", count: 2, price: 3, daily: 2 },
  { id: "corn", count: 2, price: 3, daily: 2 },
  { id: "poultice", count: 2, price: 4, daily: 2 },
  { id: "antidote", count: 1, price: 4, daily: 2 },
  { id: "balm", count: 1, price: 14, daily: 1 },
  { id: "medkit", count: 1, price: 8, daily: 1 },
  { id: "rope", count: 2, price: 4, daily: 3 },
  { id: "canvas", count: 2, price: 6, daily: 2 },
  { id: "hide", count: 2, price: 6, daily: 2 },
  { id: "salt", count: 4, price: 3, daily: 2 },
  { id: "resin", count: 2, price: 4, daily: 2 },
  { id: "hardwood", count: 2, price: 6, daily: 2 },
  { id: "obsidian", count: 3, price: 5, daily: 2 },
  { id: "metal", count: 2, price: 9, daily: 1 },
];
/** Co osada kupuje od gracza i ile monet daje za sztukę. */
export const wanted: Partial<Record<ItemId, number>> = { cookedLobster: 2, smokedMeat: 2, roast: 2, jam: 2, compote: 2, hide: 2, canvas: 2, nails: 1, metal: 3, medkit: 4, flashlight: 6 };
