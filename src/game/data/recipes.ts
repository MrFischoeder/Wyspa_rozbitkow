import type { ItemId } from "./items";

export type BuildingId = "shelter" | "campfire";
export type RecipeId = "axe" | "fishingRod" | "knife" | "rope" | "cookedFish" | BuildingId;

export interface Recipe {
  category: "tools" | "building" | "food";
  requirements: Partial<Record<ItemId, number>>;
  minutes: number;
  needsCampfire?: boolean;
  result: { kind: "item"; id: ItemId } | { kind: "building"; id: BuildingId };
}

export const buildings: Record<BuildingId, { name: string; icon: string }> = {
  shelter: { name: "Schronienie", icon: "⛺" },
  campfire: { name: "Ognisko", icon: "🔥" },
};

export const recipes: Record<RecipeId, Recipe> = {
  axe: { category: "tools", minutes: 40, requirements: { wood: 3, stone: 2 }, result: { kind: "item", id: "axe" } },
  fishingRod: { category: "tools", minutes: 30, requirements: { wood: 2, rope: 1 }, result: { kind: "item", id: "fishingRod" } },
  knife: { category: "tools", minutes: 25, requirements: { wood: 1, stone: 2 }, result: { kind: "item", id: "knife" } },
  rope: { category: "tools", minutes: 20, requirements: { leaf: 5 }, result: { kind: "item", id: "rope" } },
  shelter: { category: "building", minutes: 180, requirements: { wood: 8, leaf: 10, rope: 2 }, result: { kind: "building", id: "shelter" } },
  campfire: { category: "building", minutes: 40, requirements: { wood: 5, stone: 3 }, result: { kind: "building", id: "campfire" } },
  cookedFish: { category: "food", minutes: 20, requirements: { fish: 1 }, needsCampfire: true, result: { kind: "item", id: "cookedFish" } },
};
