export type ItemId =
  | "coconut" | "fish" | "berries" | "water" | "cookedFish"
  | "wood" | "stone" | "rope" | "leaf" | "shell"
  | "axe" | "fishingRod" | "knife";

export interface Item {
  name: string;
  icon: string;
  category: "food" | "material" | "tool";
  /** Czy sztuki leżą razem w jednym miejscu ekwipunku. */
  stackable: boolean;
  /** Ile przywraca po zjedzeniu lub wypiciu. */
  restores?: { hunger?: number; thirst?: number; health?: number };
  /** Premia do szukania, gdy narzędzie jest w ekwipunku. */
  searchBonus?: {
    /** Dodatkowe sztuki, gdy zasób został znaleziony. */
    quantity?: Partial<Record<ItemId, number>>;
    /** Punkty procentowe dodane do szansy, o ile zasób w ogóle występuje w strefie. */
    chance?: Partial<Record<ItemId, number>>;
  };
}

export const items: Record<ItemId, Item> = {
  coconut: { name: "Kokos", icon: "🥥", category: "food", stackable: true, restores: { hunger: 25, thirst: 10 } },
  fish: { name: "Ryba", icon: "🐟", category: "food", stackable: true, restores: { hunger: 40 } },
  berries: { name: "Jagody", icon: "🫐", category: "food", stackable: true, restores: { hunger: 15 } },
  water: { name: "Woda pitna", icon: "💧", category: "food", stackable: true, restores: { thirst: 50 } },
  cookedFish: { name: "Gotowana ryba", icon: "🍖", category: "food", stackable: true, restores: { hunger: 60, health: 5 } },
  wood: { name: "Drewno", icon: "🪵", category: "material", stackable: true },
  stone: { name: "Kamień", icon: "🪨", category: "material", stackable: true },
  rope: { name: "Lina", icon: "🪢", category: "material", stackable: true },
  leaf: { name: "Liść palmowy", icon: "🌿", category: "material", stackable: true },
  shell: { name: "Muszla", icon: "🐚", category: "material", stackable: true },
  axe: { name: "Topór", icon: "🪓", category: "tool", stackable: false, searchBonus: { quantity: { wood: 1 } } },
  fishingRod: { name: "Wędka", icon: "🎣", category: "tool", stackable: false, searchBonus: { chance: { fish: 25 } } },
  knife: { name: "Nóż", icon: "🔪", category: "tool", stackable: false, searchBonus: { quantity: { leaf: 1, rope: 1 } } },
};
