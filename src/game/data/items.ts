import type { NodeKind } from "./nodes";

export type ItemId =
  | "coconut" | "fish" | "berries" | "water" | "cookedFish" | "cannedFood" | "medkit"
  | "wood" | "stone" | "rope" | "leaf" | "shell" | "tar" | "obsidian" | "hardwood" | "sailcloth" | "gold" | "engine"
  | "axe" | "fishingRod" | "knife" | "torch" | "spear" | "flashlight" | "compass"
  | "snorkel" | "airTank" | "fins";

export interface Item {
  name: string;
  icon: string;
  category: "food" | "material" | "tool";
  /** Czy sztuki leżą razem w jednym miejscu ekwipunku. */
  stackable: boolean;
  /** Ile przywraca po zjedzeniu lub wypiciu. */
  restores?: { hunger?: number; thirst?: number; health?: number; energy?: number };
  /** Do czego służy, jeśli nie widać tego gdzie indziej. */
  purpose?: string;
  /** Świeże jedzenie psuje się w nocy. */
  spoils?: boolean;
  /** Premia do zbierania, gdy narzędzie jest w ekwipunku. */
  gatherBonus?: {
    /** Dodatkowe sztuki z danej rzeczy na mapie. */
    quantity?: Partial<Record<NodeKind, number>>;
    /** Punkty procentowe dodane do szansy na dany przedmiot. */
    chance?: Partial<Record<ItemId, number>>;
  };
}

export const items: Record<ItemId, Item> = {
  coconut: { name: "Kokos", icon: "🥥", category: "food", stackable: true, restores: { hunger: 25, thirst: 10, energy: 5 } },
  fish: { name: "Ryba", icon: "🐟", category: "food", stackable: true, restores: { hunger: 35, energy: 8 }, spoils: true },
  berries: { name: "Jagody", icon: "🫐", category: "food", stackable: true, restores: { hunger: 15, energy: 3 }, spoils: true },
  water: { name: "Woda pitna", icon: "💧", category: "food", stackable: true, restores: { thirst: 50 } },
  cookedFish: { name: "Gotowana ryba", icon: "🍖", category: "food", stackable: true, restores: { hunger: 60, health: 5, energy: 15 } },
  cannedFood: { name: "Konserwa", icon: "🥫", category: "food", stackable: true, restores: { hunger: 50, energy: 12 } },
  medkit: { name: "Apteczka", icon: "🩹", category: "food", stackable: true, restores: { health: 40 } },
  wood: { name: "Drewno", icon: "🪵", category: "material", stackable: true },
  stone: { name: "Kamień", icon: "🪨", category: "material", stackable: true },
  rope: { name: "Lina", icon: "🪢", category: "material", stackable: true },
  leaf: { name: "Liść palmowy", icon: "🌿", category: "material", stackable: true },
  shell: { name: "Muszla", icon: "🐚", category: "material", stackable: true },
  tar: { name: "Smoła", icon: "🛢️", category: "material", stackable: true, purpose: "Uszczelnia wzmocniony pokład tratwy." },
  obsidian: { name: "Obsydian", icon: "🔺", category: "material", stackable: true, purpose: "Ostrze włóczni." },
  hardwood: { name: "Twarde drewno", icon: "🟫", category: "material", stackable: true, purpose: "Wzmacnia pokład tratwy." },
  sailcloth: { name: "Płótno żaglowe", icon: "🏳️", category: "material", stackable: true, purpose: "Na żagle tratwy." },
  gold: { name: "Złote monety", icon: "🪙", category: "material", stackable: true, purpose: "Skarb z zatopionych statków. Zabierz go do domu." },
  engine: { name: "Silnik", icon: "⚙️", category: "material", stackable: true, purpose: "Napędza tratwę, nawet bez wiatru." },
  axe: { name: "Topór", icon: "🪓", category: "tool", stackable: false, gatherBonus: { quantity: { palm: 1, tree: 1, mahogany: 1 } } },
  fishingRod: { name: "Wędka", icon: "🎣", category: "tool", stackable: false, gatherBonus: { chance: { fish: 25 } } },
  knife: { name: "Nóż", icon: "🔪", category: "tool", stackable: false, gatherBonus: { quantity: { leafPlant: 1, vine: 1 } } },
  torch: { name: "Pochodnia", icon: "🔥", category: "tool", stackable: true, purpose: "Oświetla jaskinie i ruiny, gdzie zapala się sama. Nocą zapal ją dotknięciem." },
  spear: { name: "Włócznia", icon: "🔱", category: "tool", stackable: false, purpose: "Nocne zwierzęta ranią o połowę słabiej." },
  flashlight: { name: "Latarka", icon: "🔦", category: "tool", stackable: false, purpose: "Świeci w ciemności i się nie wypala." },
  compass: { name: "Kompas", icon: "🧭", category: "tool", stackable: false, purpose: "Znasz kurs, więc na drogę wystarczy mniej jedzenia." },
  snorkel: { name: "Rurka do nurkowania", icon: "🤿", category: "tool", stackable: false, purpose: "Oddychasz przez nią do 3 metrów pod wodą." },
  airTank: { name: "Butla tlenowa", icon: "🧯", category: "tool", stackable: true, purpose: "Daje 75 sekund powietrza. Otwiera się sama, gdy pod wodą skończy się wdech." },
  fins: { name: "Płetwy", icon: "🐸", category: "tool", stackable: false, purpose: "Pływasz szybciej o prawie połowę." },
};
