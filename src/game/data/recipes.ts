import type { ItemId } from "./items";

export type BuildingId = "shelter" | "campfire";
export type RecipeId = "axe" | "fishingRod" | "knife" | "rope" | "cookedFish" | BuildingId;

export interface Recipe {
  category: "tools" | "building" | "food";
  requirements: Partial<Record<ItemId, number>>;
  needsCampfire?: boolean;
  result: { kind: "item"; id: ItemId } | { kind: "building"; id: BuildingId };
}

export const buildings: Record<BuildingId, { name: string; icon: string }> = {
  shelter: { name: "Schronienie", icon: "⛺" },
  campfire: { name: "Ognisko", icon: "🔥" },
};

export const recipes: Record<RecipeId, Recipe> = {
  axe: { category: "tools", requirements: { wood: 3, stone: 2 }, result: { kind: "item", id: "axe" } },
  fishingRod: { category: "tools", requirements: { wood: 2, rope: 1 }, result: { kind: "item", id: "fishingRod" } },
  knife: { category: "tools", requirements: { wood: 1, stone: 2 }, result: { kind: "item", id: "knife" } },
  rope: { category: "tools", requirements: { leaf: 5 }, result: { kind: "item", id: "rope" } },
  shelter: { category: "building", requirements: { wood: 8, leaf: 10, rope: 2 }, result: { kind: "building", id: "shelter" } },
  campfire: { category: "building", requirements: { wood: 5, stone: 3 }, result: { kind: "building", id: "campfire" } },
  cookedFish: { category: "food", requirements: { fish: 1 }, needsCampfire: true, result: { kind: "item", id: "cookedFish" } },
};
