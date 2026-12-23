import type { ItemId } from "./items";
import type { StoreKind } from "./stores";

export type BuildingId = "shelter" | "campfire";
export type MaterialRecipe = "stick" | "fiber" | "twine" | "rope" | "blade" | "weave" | "plank";
export type RecipeId = MaterialRecipe | "axe" | "hammer" | "fishingRod" | "knife" | "torch" | "resinTorch" | "spear" | "snorkel" | "backpack" | "cookedFish" | BuildingId | StoreKind;

export interface Recipe {
  category: "materials" | "tools" | "building" | "storage" | "food";
  requirements: Partial<Record<ItemId, number>>;
  /** Zamienniki: każdy to osobny, pełny zestaw składników. */
  or?: readonly Partial<Record<ItemId, number>>[];
  /** Narzędzia, które trzeba mieć przy sobie albo w pojemniku obok. Trochę się przy tym zużywają. */
  tools?: readonly ItemId[];
  /** Ile sztuk powstaje naraz. */
  count?: number;
  work: number;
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
  // Materiały. Kolejność i koszty: `KATALOG_CRAFTINGU.md`.
  stick: { category: "materials", purpose: "Patyki leżą też na ziemi.", work: 14, requirements: { branch: 1 }, tools: ["knife"], count: 3, result: { kind: "item", id: "stick" } },
  fiber: { category: "materials", purpose: "Włókna daje też włóknista trawa.", work: 14, requirements: { vine: 1 }, or: [{ bark: 1 }], tools: ["knife"], count: 3, result: { kind: "item", id: "fiber" } },
  twine: { category: "materials", purpose: "Wiąże narzędzia i kosze.", work: 18, requirements: { fiber: 3 }, result: { kind: "item", id: "twine" } },
  rope: { category: "materials", purpose: "Potrzebna do schronienia, skrzyni i tratwy.", work: 27, requirements: { twine: 3 }, or: [{ vine: 3 }], result: { kind: "item", id: "rope" } },
  blade: { category: "materials", purpose: "Na nóż i siekierę.", work: 18, requirements: { stone: 2 }, result: { kind: "item", id: "blade" } },
  weave: { category: "materials", purpose: "Na kosz, plecak i żagiel.", work: 22, requirements: { leaf: 4 }, or: [{ reed: 4 }], result: { kind: "item", id: "weave" } },
  plank: { category: "materials", purpose: "Na dom, tratwę i skrzynie.", work: 22, requirements: { wood: 1 }, tools: ["axe"], count: 2, result: { kind: "item", id: "plank" } },
  knife: { category: "tools", purpose: "Pierwsze narzędzie. Więcej liści, włókien i lian.", work: 31, requirements: { blade: 1, stick: 1, twine: 1 }, result: { kind: "item", id: "knife" } },
  axe: { category: "tools", purpose: "Bez niej nie zetniesz drzewa i nie zrobisz desek.", work: 40, requirements: { blade: 1, stick: 2, rope: 1 }, tools: ["knife"], result: { kind: "item", id: "axe" } },
  hammer: { category: "tools", purpose: "Potrzebny do budowania domu, tratwy, schronienia i skrzyń.", work: 36, requirements: { stone: 2, stick: 1, rope: 1 }, tools: ["knife"], result: { kind: "item", id: "hammer" } },
  fishingRod: { category: "tools", purpose: "Ryby biorą częściej.", work: 40, requirements: { stick: 2, twine: 2, shell: 1 }, or: [{ bamboo: 2, twine: 2, shell: 1 }], tools: ["knife"], result: { kind: "item", id: "fishingRod" } },
  torch: { category: "tools", purpose: "Światło na 2,5 godziny w jaskiniach, ruinach i nocą. Weź kilka.", work: 10, requirements: { stick: 1, leaf: 1 }, or: [{ stick: 1, fiber: 1 }], result: { kind: "item", id: "torch" } },
  resinTorch: { category: "tools", purpose: "Jedna porcja żywicy starcza na trzy pochodnie.", work: 18, requirements: { stick: 3, fiber: 2, resin: 1 }, count: 3, result: { kind: "item", id: "torch" } },
  spear: { category: "tools", purpose: "Nocne zwierzęta ranią o połowę słabiej. Obsydian leży w świątyniach.", work: 36, requirements: { stick: 2, twine: 1, obsidian: 1 }, tools: ["knife"], result: { kind: "item", id: "spear" } },
  snorkel: { category: "tools", purpose: "Pod wodą oddychasz przez nią do 3 metrów głębokości. Dobra na początek nurkowania.", work: 30, requirements: { stick: 1, shell: 2, tar: 1 }, or: [{ bamboo: 1, shell: 2, resin: 1 }], tools: ["knife"], result: { kind: "item", id: "snorkel" } },
  shelter: { category: "building", purpose: "Lepszy sen i ochrona przed burzą. Zwierzęta atakują rzadziej i słabiej.", work: 58, requirements: { stick: 6, leaf: 8, rope: 2 }, or: [{ bamboo: 5, leaf: 8, rope: 2 }], tools: ["knife", "hammer"], result: { kind: "building", id: "shelter" } },
  campfire: { category: "building", purpose: "Odstrasza nocne zwierzęta i pozwala gotować ryby. Razem ze schronieniem daje pełne bezpieczeństwo.", work: 36, requirements: { stick: 4, stone: 6, leaf: 2 }, or: [{ stick: 4, stone: 6, fiber: 2 }, { stick: 4, stone: 6, bark: 1 }], result: { kind: "building", id: "campfire" } },
  backpack: { category: "storage", purpose: "8 dodatkowych miejsc na rzeczy, które nosisz.", work: 63, requirements: { weave: 4, rope: 2 }, tools: ["knife"], result: { kind: "item", id: "backpack" } },
  basket: { category: "storage", purpose: "6 miejsc na rzeczy. Tani, wystarczą liście i sznurek.", work: 63, requirements: { weave: 4, twine: 2 }, tools: ["knife"], result: { kind: "store", id: "basket" } },
  chest: { category: "storage", purpose: "16 miejsc na rzeczy. Stanie na ziemi albo na podłodze domu.", work: 58, requirements: { plank: 4, rope: 2 }, tools: ["axe", "hammer"], result: { kind: "store", id: "chest" } },
  cookedFish: { category: "food", purpose: "Syci bardziej niż surowa, leczy i się nie psuje. Nadaje się na zapas.", work: 20, requirements: { fish: 1 }, needsCampfire: true, result: { kind: "item", id: "cookedFish" } },
};
