import type { ItemId } from "./items";
import type { StoreKind } from "./stores";

export type BuildingId = "shelter" | "campfire";
export type RecipeId = "axe" | "fishingRod" | "knife" | "rope" | "torch" | "spear" | "snorkel" | "backpack" | "cookedFish" | BuildingId | StoreKind;

export interface Recipe {
  category: "tools" | "building" | "storage" | "food";
  requirements: Partial<Record<ItemId, number>>;
  minutes: number;
  /** Po co to robić, jednym zdaniem dla gracza. */
  purpose: string;
  needsCampfire?: boolean;
  result: { kind: "item"; id: ItemId } | { kind: "building"; id: BuildingId } | { kind: "store"; id: StoreKind };
}

export const buildings: Record<BuildingId, { name: string; icon: string }> = {
  shelter: { name: "Schronienie", icon: "⛺" },
  campfire: { name: "Ognisko", icon: "🔥" },
};

export const recipes: Record<RecipeId, Recipe> = {
  axe: { category: "tools", purpose: "O 1 drewno więcej z każdego drzewa i palmy.", minutes: 40, requirements: { wood: 3, stone: 2 }, result: { kind: "item", id: "axe" } },
  fishingRod: { category: "tools", purpose: "Ryby biorą częściej.", minutes: 30, requirements: { wood: 2, rope: 1 }, result: { kind: "item", id: "fishingRod" } },
  knife: { category: "tools", purpose: "O 1 więcej liści i lian.", minutes: 25, requirements: { wood: 1, stone: 2 }, result: { kind: "item", id: "knife" } },
  rope: { category: "tools", purpose: "Potrzebna do schronienia, wędki i tratwy.", minutes: 20, requirements: { leaf: 5 }, result: { kind: "item", id: "rope" } },
  torch: { category: "tools", purpose: "Światło na 2,5 godziny w jaskiniach, ruinach i nocą. Weź kilka.", minutes: 10, requirements: { wood: 1, leaf: 1 }, result: { kind: "item", id: "torch" } },
  spear: { category: "tools", purpose: "Nocne zwierzęta ranią o połowę słabiej. Obsydian leży w świątyniach.", minutes: 30, requirements: { wood: 2, rope: 1, obsidian: 1 }, result: { kind: "item", id: "spear" } },
  snorkel: { category: "tools", purpose: "Pod wodą oddychasz przez nią do 3 metrów głębokości. Dobra na początek nurkowania.", minutes: 30, requirements: { wood: 1, shell: 2, tar: 1 }, result: { kind: "item", id: "snorkel" } },
  shelter: { category: "building", purpose: "Lepszy sen i ochrona przed burzą. Zwierzęta atakują rzadziej i słabiej.", minutes: 180, requirements: { wood: 8, leaf: 10, rope: 2 }, result: { kind: "building", id: "shelter" } },
  campfire: { category: "building", purpose: "Odstrasza nocne zwierzęta i pozwala gotować ryby. Razem ze schronieniem daje pełne bezpieczeństwo.", minutes: 40, requirements: { wood: 5, stone: 3 }, result: { kind: "building", id: "campfire" } },
  backpack: { category: "storage", purpose: "8 dodatkowych miejsc na rzeczy, które nosisz.", minutes: 40, requirements: { leaf: 8, rope: 1 }, result: { kind: "item", id: "backpack" } },
  basket: { category: "storage", purpose: "6 miejsc na rzeczy. Tani, wystarczą liście.", minutes: 30, requirements: { leaf: 8, rope: 1 }, result: { kind: "store", id: "basket" } },
  chest: { category: "storage", purpose: "16 miejsc na rzeczy. Stanie na ziemi albo na podłodze domu.", minutes: 60, requirements: { wood: 8, rope: 1 }, result: { kind: "store", id: "chest" } },
  cookedFish: { category: "food", purpose: "Syci bardziej niż surowa, leczy i się nie psuje. Nadaje się na zapas.", minutes: 20, requirements: { fish: 1 }, needsCampfire: true, result: { kind: "item", id: "cookedFish" } },
};
