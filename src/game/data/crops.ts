import type { ItemId } from "./items";

export type CropId = "sweetPotato" | "corn" | "pineapple" | "agave";

export interface Crop {
  name: string;
  /** Po tylu dobrych dniach można zbierać. */
  days: number;
  /** Ile sztuk daje jedna grządka. Jedna idzie na następne sadzenie. */
  yields: number;
  /** Rośnie tylko dziko. */
  wild?: true;
}

/** Uprawy: numer rzeczy, którą się sadzi, jest też numerem plonu. */
export const crops: Record<CropId, Crop> = {
  sweetPotato: { name: "Bataty", days: 5, yields: 4 },
  corn: { name: "Kukurydza", days: 4, yields: 4 },
  pineapple: { name: "Ananasy", days: 7, yields: 4 },
  // Od v0.133 nie da się jej posadzić. Zostaje tu dla grządek z dawnych zapisów.
  agave: { name: "Agawa", days: 6, yields: 5, wild: true },
};
export const isCrop = (id: ItemId | string): id is CropId => Object.hasOwn(crops, id);

/** Wzrost na dobę: na podlanej ziemi, na suchej i premia za kompost. */
export const GROWTH = { wet: 1, dry: 0.4, compost: 0.5 };
/** Studnie: zasady wspólne dla wszystkich trzech. */
export const WELL = { /** W deszcz woda podchodzi tyle razy szybciej. */ rain: 2, /** Wysiłek: czerpanie z dołka i spuszczenie wiadra na dno. */ scoop: 5, bucket: 27, /** Tyle metrów od morza woda nie jest słona. */ inland: 35 };
/** Ile porcji mieści dołek i studzienka, ile mają od razu i w ile minut zegara napełniają się od zera. */
export const WELLS = { waterHole: { holds: 2, start: 1, fills: 8 * 60 }, dugWell: { holds: 5, start: 2, fills: 12 * 60 } } as const;
export type WellKind = "waterHole" | "dugWell" | "well";
/** Rośliny, które da się posadzić w grządce. */
export const sown = (Object.keys(crops) as CropId[]).filter((id) => !crops[id].wild);
export const isSown = (id: ItemId | string): id is CropId => isCrop(id) && !crops[id].wild;
