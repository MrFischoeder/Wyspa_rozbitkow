import type { CreatureId } from "./creatures";
import type { ItemId } from "./items";

/** Budowle, które chronią bazę. */
export type DefenceId = "palisade" | "gate" | "spikes" | "watchtower" | "bell";
/** Te stawia się odcinkami w jednej linii. */
export const fences: readonly DefenceId[] = ["palisade", "gate", "spikes"];
/** Tyle uderzeń wytrzyma odcinek i co jest potrzebne, żeby go naprawić. */
export const toughness: Partial<Record<DefenceId, { hits: number; mend: Partial<Record<ItemId, number>> }>> = {
  palisade: { hits: 10, mend: { wood: 1 } },
  gate: { hits: 8, mend: { wood: 1, twine: 1 } },
};
/** Wysiłek naprawy odcinka. */
export const MEND = 14;
export const isFence = (id: string): id is "palisade" | "gate" | "spikes" => fences.includes(id as DefenceId);

/** Najazdy kanibali. Czas w minutach gry, odległości w metrach. */
export const RAID = {
  /** Tyle odcinków muru można zaznaczyć na ziemi naraz. */
  plan: 80,
  /** Najwcześniejszy dzień i tyle musi być warta baza, żeby ktoś się nią zainteresował. */
  from: 12, worth: 8,
  /** Przerwa między najazdami w dniach. */
  pause: [6, 10],
  /** Przypływają tylko o tych godzinach. */
  hours: [8, 21],
  /** Tyle wcześniej widać łodzie, a tyle dłużej z wieży strażniczej. */
  warning: 45, lookout: 45,
  /** Tyle najwyżej są na brzegu. */
  stays: 220,
  /** Ilu ich jest i co tyle punktów bazy przybywa jeden. */
  size: [3, 7], grows: 10,
  /** Szansa w procentach, że zamiast napadać, kogoś gonią, i ilu ich wtedy jest. */
  chase: 40, chasers: 3,
  /** Gdy ubędzie taka część, reszta ucieka. */
  rout: 0.5,
  /** Tak blisko bazy gracz broni jej sam. */
  near: 75,
  /** Rana od zaostrzonych pali. */
  spikes: 16,
  /** Trafienie z wieży i co ile sekund. */
  tower: { power: 15, pause: 3.6, reach: 26 },
  /** Ile porcji zabiera jeden napastnik. */
  grabs: 5,
  /** Co zostaje w porzuconych łodziach po wygranej. */
  gold: [6, 14], pearl: 40,
} as const;

/** Kto przypływa: co trzeci ma maczugę i idzie na wprost, a reszta rzuca oszczepami zza osłony. */
export const raiderKind = (nth: number): Extract<CreatureId, "cannibal" | "cannibalBrute"> => (nth % 3 === 1 ? "cannibalBrute" : "cannibal");
/** Tych rzeczy nie da się unieść w biegu. */
export const tooHeavy: readonly ItemId[] = ["wood", "hardwood", "stone", "engine", "brokenEngine", "brokenPanel", "brokenRadio", "brokenCompressor"];
