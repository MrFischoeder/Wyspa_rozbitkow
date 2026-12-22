import type { ItemId } from "./items";

export type BoatId = "raft" | "canoe" | "proa" | "cutter";

export interface BoatType {
  name: string;
  icon: string;
  /** Po co ją budować, jednym zdaniem dla gracza. */
  purpose: string;
  materials: Partial<Record<ItemId, number>>;
  /** Narzędzia, które trzeba mieć przy sobie, żeby zacząć budowę. */
  tools: readonly ItemId[];
  /** Ile uszkodzeń wytrzyma kadłub. */
  hull: number;
  /** Metry na sekundę pod pełnym żaglem albo wiosłem. */
  speed: number;
  /** Radiany na sekundę. */
  turning: number;
  /** Czy da się nią wrócić do domu przez ocean. */
  home?: boolean;
}

/** Każda łódź jest najlepsza w czymś innym: tania, zwrotna, szybka albo wytrzymała. */
export const boatTypes: Record<BoatId, BoatType> = {
  raft: { name: "Tratwa", icon: "🪵", purpose: "Najprostsza. Powolna, ale wystarczy, żeby dotrzeć na pobliskie wyspy.", materials: { wood: 14, rope: 3 }, tools: ["axe"], hull: 60, speed: 5, turning: 0.8 },
  canoe: { name: "Kanu", icon: "🛶", purpose: "Najbardziej zwrotne. Dobre między rafami, ale kruche.", materials: { wood: 12, rope: 2, tar: 3 }, tools: ["axe", "knife"], hull: 45, speed: 8, turning: 2.1 },
  proa: { name: "Proa", icon: "⛵", purpose: "Najszybsza. Skraca dalekie wyprawy, ale trudniej nią skręcać.", materials: { wood: 8, hardwood: 6, rope: 5, tar: 3, sailcloth: 1 }, tools: ["axe", "knife"], hull: 70, speed: 13, turning: 1 },
  cutter: { name: "Kuter", icon: "🚢", purpose: "Najbardziej wytrzymały. Tylko nim wrócisz do domu przez ocean.", materials: { hardwood: 14, rope: 8, tar: 6, sailcloth: 2 }, tools: ["axe", "knife"], hull: 160, speed: 9, turning: 0.9, home: true },
};
