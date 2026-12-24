import type { ItemId } from "./items";

export type CropId = "sweetPotato" | "corn" | "pineapple" | "agave";

export interface Crop {
  name: string;
  /** Po tylu dobrych dniach można zbierać. */
  days: number;
  /** Ile sztuk daje jedna grządka. Jedna idzie na następne sadzenie. */
  yields: number;
}

/** Uprawy: numer rzeczy, którą się sadzi, jest też numerem plonu. */
export const crops: Record<CropId, Crop> = {
  sweetPotato: { name: "Bataty", days: 5, yields: 4 },
  corn: { name: "Kukurydza", days: 4, yields: 4 },
  pineapple: { name: "Ananasy", days: 7, yields: 4 },
  agave: { name: "Agawa", days: 6, yields: 5 },
};
export const isCrop = (id: ItemId | string): id is CropId => Object.hasOwn(crops, id);

/** Wzrost na dobę: na podlanej ziemi, na suchej i premia za kompost. */
export const GROWTH = { wet: 1, dry: 0.4, compost: 0.5 };
/** Studnia: ile porcji mieści, ile ma na początku i ile przybywa o świcie w suchy i deszczowy dzień. */
export const WELL = { holds: 12, start: 4, dry: 3, rain: 6, /** Tyle metrów od morza woda nie jest słona. */ inland: 35 };
