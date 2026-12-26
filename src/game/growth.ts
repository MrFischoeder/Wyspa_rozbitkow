import { crops, GROWTH, isCrop } from "./data/crops";
import type { Building, Crop, GameState } from "./state";

// Wzrost roślin, bez akcji gracza: korzystają z tego świt, zapis i grafika.

export const isRipe = (crop: Crop): boolean => crop.grown >= crops[crop.kind].days;
/** Wygląd rośliny: 0 to sadzonka, 1 podrośnięta, 2 dojrzała. */
export const stageOf = (crop: Crop): number => (isRipe(crop) ? 2 : crop.grown >= crops[crop.kind].days / 2 ? 1 : 0);
/** Ile dni do zbiorów, jeśli gracz będzie podlewał. */
export const daysLeft = ({ kind, grown, compost }: Crop): number => Math.max(0, Math.ceil((crops[kind].days - grown) / (GROWTH.wet + (compost ? GROWTH.compost : 0)) - 1e-9));

/** W deszcz i w burzę grządki podlewa niebo. */
export const isRainy = ({ weather }: Pick<GameState, "weather">): boolean => weather === "rain" || weather === "storm";

/** Świt w ogrodzie: rośliny rosną, a deszcz sam podlewa. */
export function growGarden(buildings: Building[], rainy: boolean): void {
  for (const one of buildings) {
    if (!one.crop) continue;
    const { crop } = one;
    crop.grown = Math.min(crops[crop.kind].days, crop.grown + (crop.watered ? GROWTH.wet : GROWTH.dry) + (crop.compost ? GROWTH.compost : 0));
    crop.watered = rainy;
  }
}

/** Zapis: czy roślina ma sens. */
export const isGoodCrop = (value: unknown): boolean => {
  if (typeof value !== "object" || value === null) return false;
  const { kind, grown, watered, compost } = value as Record<string, unknown>;
  return typeof kind === "string" && isCrop(kind) && typeof grown === "number" && Number.isFinite(grown) && grown >= 0 && grown <= crops[kind].days && typeof watered === "boolean" && (compost === undefined || compost === true);
};
