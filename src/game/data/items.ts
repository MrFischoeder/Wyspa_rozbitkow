import type { NodeKind } from "./nodes";

export type ItemId =
  | "coconut" | "fish" | "berries" | "water" | "cookedFish" | "cannedFood" | "medkit"
  | "wood" | "stone" | "rope" | "leaf" | "shell" | "tar" | "obsidian" | "hardwood" | "sailcloth" | "gold" | "engine"
  | "axe" | "fishingRod" | "knife" | "torch" | "spear" | "flashlight" | "compass"
  | "snorkel" | "airTank" | "fins" | "backpack" | "battery";

export interface Item {
  name: string;
  icon: string;
  category: "food" | "material" | "tool";
  /** Ile sztuk mieści się w jednym miejscu ekwipunku albo skrzyni. */
  stack: number;
  /** Ile przywraca po zjedzeniu lub wypiciu. */
  restores?: { hunger?: number; thirst?: number; health?: number; energy?: number };
  /** Do czego służy, jeśli nie widać tego gdzie indziej. */
  purpose?: string;
  /** Świeże jedzenie psuje się w nocy. */
  spoils?: boolean;
  /** Co daje w ręce: światło albo broń. Broń zmniejsza rany od zwierząt, podana liczba to ich mnożnik. */
  hold?: "light" | number;
  /** Premia do zbierania, gdy narzędzie jest w ekwipunku. */
  gatherBonus?: {
    /** Dodatkowe sztuki z danej rzeczy na mapie. */
    quantity?: Partial<Record<NodeKind, number>>;
    /** Punkty procentowe dodane do szansy na dany przedmiot. */
    chance?: Partial<Record<ItemId, number>>;
  };
}

export const items: Record<ItemId, Item> = {
  coconut: { name: "Kokos", icon: "🥥", category: "food", stack: 8, restores: { hunger: 25, thirst: 10, energy: 5 } },
  fish: { name: "Ryba", icon: "🐟", category: "food", stack: 6, restores: { hunger: 35, energy: 8 }, spoils: true },
  berries: { name: "Jagody", icon: "🫐", category: "food", stack: 12, restores: { hunger: 15, energy: 3 }, spoils: true },
  water: { name: "Woda pitna", icon: "💧", category: "food", stack: 5, restores: { thirst: 50 } },
  cookedFish: { name: "Gotowana ryba", icon: "🍖", category: "food", stack: 8, restores: { hunger: 60, health: 5, energy: 15 } },
  cannedFood: { name: "Konserwa", icon: "🥫", category: "food", stack: 8, restores: { hunger: 50, energy: 12 } },
  medkit: { name: "Apteczka", icon: "🩹", category: "food", stack: 5, restores: { health: 40 } },
  wood: { name: "Drewno", icon: "🪵", category: "material", stack: 10 },
  stone: { name: "Kamień", icon: "🪨", category: "material", stack: 10 },
  rope: { name: "Lina", icon: "🪢", category: "material", stack: 10 },
  leaf: { name: "Liść palmowy", icon: "🌿", category: "material", stack: 20 },
  shell: { name: "Muszla", icon: "🐚", category: "material", stack: 20 },
  tar: { name: "Smoła", icon: "🛢️", category: "material", stack: 6, purpose: "Uszczelnia wzmocniony pokład tratwy." },
  obsidian: { name: "Obsydian", icon: "🔺", category: "material", stack: 10, purpose: "Ostrze włóczni." },
  hardwood: { name: "Twarde drewno", icon: "🟫", category: "material", stack: 8, purpose: "Wzmacnia pokład tratwy." },
  sailcloth: { name: "Płótno żaglowe", icon: "🏳️", category: "material", stack: 4, purpose: "Na żagle tratwy." },
  gold: { name: "Złote monety", icon: "🪙", category: "material", stack: 50, purpose: "Skarb z zatopionych statków. Zabierz go do domu." },
  engine: { name: "Silnik", icon: "⚙️", category: "material", stack: 1, purpose: "Napędza tratwę, nawet bez wiatru." },
  axe: { name: "Topór", icon: "🪓", category: "tool", stack: 1, hold: 0.85, purpose: "Więcej drewna z każdego drzewa. Wystarczy mieć go przy sobie.", gatherBonus: { quantity: { palm: 1, tree: 1, mahogany: 1 } } },
  fishingRod: { name: "Wędka", icon: "🎣", category: "tool", stack: 1, gatherBonus: { chance: { fish: 25 } } },
  knife: { name: "Nóż", icon: "🔪", category: "tool", stack: 1, hold: 0.9, purpose: "Więcej lian i liści. Wystarczy mieć go przy sobie.", gatherBonus: { quantity: { leafPlant: 1, vine: 1 } } },
  torch: { name: "Pochodnia", icon: "🔥", category: "tool", stack: 6, hold: "light", purpose: "Trzymana w ręce świeci w ciemności: nocą, w jaskiniach i ruinach. Woda ją gasi." },
  spear: { name: "Włócznia", icon: "🔱", category: "tool", stack: 1, hold: 0.5, purpose: "Trzymana w ręce o połowę zmniejsza rany od zwierząt." },
  flashlight: { name: "Latarka", icon: "🔦", category: "tool", stack: 1, hold: "light", purpose: "Trzymana w ręce świeci w ciemności, także pod wodą. Potrzebuje baterii." },
  compass: { name: "Kompas", icon: "🧭", category: "tool", stack: 1, purpose: "Znasz kurs, więc na drogę wystarczy mniej jedzenia." },
  snorkel: { name: "Rurka do nurkowania", icon: "🤿", category: "tool", stack: 1, purpose: "Oddychasz przez nią do 3 metrów pod wodą." },
  airTank: { name: "Butla tlenowa", icon: "🧯", category: "tool", stack: 3, purpose: "Daje 75 sekund powietrza. Otwiera się sama, gdy pod wodą skończy się wdech." },
  fins: { name: "Płetwy", icon: "🐸", category: "tool", stack: 1, purpose: "Pływasz szybciej o prawie połowę." },
  backpack: { name: "Plecak", icon: "🎒", category: "tool", stack: 1, purpose: "8 dodatkowych miejsc na rzeczy. Sam nie zajmuje miejsca." },
  battery: { name: "Bateria", icon: "🔋", category: "material", stack: 6, purpose: "Do latarki. Wymienia się sama, gdy poprzednia się wyczerpie." },
};
