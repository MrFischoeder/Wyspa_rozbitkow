import type { ItemId } from "./items";
import type { BuildingId, RecipeId } from "./recipes";

export type MilestoneId = "knife" | "fire" | "axe" | "camp" | "explorer" | "workshop" | "loom" | "hunt" | "kiln" | "kitchen" | "garden" | "scrap" | "forge" | "power" | "oil";

export interface Milestone {
  icon: string;
  /** Co zrobić, jednym zdaniem dla gracza. */
  goal: string;
  /** Wystarczy mieć jedną z tych rzeczy, przy sobie albo w pojemniku obok. */
  own?: readonly ItemId[];
  /** Wystarczy, że stoi jedna z tych budowli. */
  built?: readonly BuildingId[];
  /** Liczy się też zaczęty dom. */
  house?: true;
  /** Trzeba wejść do jaskini albo ruin. */
  inside?: true;
  /** Receptury, które wtedy trafiają do księgi. */
  unlocks: readonly RecipeId[];
}

/** Kroki milowe w kolejności, w której zwykle się je robi. Czego tu nie ma, to gracz umie od początku. */
export const milestones: Record<MilestoneId, Milestone> = {
  knife: { icon: "🔪", goal: "Zrób nóż.", own: ["knife"], unlocks: ["axe", "hammer", "weave", "basket", "fishingRod", "needle"] },
  fire: { icon: "🔥", goal: "Rozpal ognisko.", built: ["campfire", "kitchen"], unlocks: ["cookedFish", "roastMeat", "bakedPotato", "roastedCorn", "charcoal", "resinTorch"] },
  axe: { icon: "🪓", goal: "Zrób siekierę.", own: ["axe"], unlocks: ["plank", "shelter", "chest", "backpack", "bow", "arrow"] },
  camp: { icon: "⛺", goal: "Postaw schronienie albo zacznij budować dom.", built: ["shelter"], house: true, unlocks: ["workshop", "loom", "collector", "dryer", "driedFruit", "barkArmor"] },
  explorer: { icon: "🕳️", goal: "Wejdź do jaskini albo ruin.", inside: true, unlocks: ["spear", "harpoon", "snorkel", "map"] },
  workshop: { icon: "🛠️", goal: "Zbuduj warsztat.", built: ["workshop"], unlocks: ["shovel", "pickaxe", "kiln", "bed", "smokehouse", "smokedFish", "sealant", "medkit"] },
  loom: { icon: "🧶", goal: "Zbuduj krosno.", built: ["loom"], unlocks: ["canvas", "tailor", "sailcloth", "coat", "waterFilter"] },
  hunt: { icon: "🟫", goal: "Upoluj zwierzę i zdobądź skórę.", own: ["hide"], unlocks: ["hideCap", "hideArmor"] },
  kiln: { icon: "🧱", goal: "Zbuduj piec.", built: ["kiln"], unlocks: ["brick", "pot", "boiledWater", "kitchen", "well", "jar", "salt", "saltedFish", "saltedMeat", "cellar"] },
  kitchen: { icon: "🍲", goal: "Zbuduj kuchnię.", built: ["kitchen"], unlocks: ["stew", "fruitSalad", "compote", "soup", "fishSoup", "hunterStew", "jam", "pickles", "pottedMeal"] },
  garden: { icon: "🌱", goal: "Załóż grządkę.", built: ["bed"], unlocks: ["composter", "compost"] },
  scrap: { icon: "🔩", goal: "Znajdź złom albo narzędzia przy wraku.", own: ["scrap", "metal", "pliers", "wrench"], unlocks: ["metal", "nails", "wire", "pliers", "wrench", "forge"] },
  forge: { icon: "⚒️", goal: "Zbuduj kuźnię.", built: ["forge"], unlocks: ["speargun", "sheet", "metalAxe", "metalPickaxe", "metalShovel", "metalSpear", "saw", "sawnPlank", "strongChest", "bunk", "engine", "crossbow", "bolt", "helmet", "plateArmor"] },
  power: { icon: "⚡", goal: "Znajdź elektronikę, uszkodzony panel albo radio.", own: ["electronics", "brokenPanel", "brokenRadio"], unlocks: ["solar", "lamp", "pump", "cable", "tower", "radio"] },
  oil: { icon: "🛢️", goal: "Nabierz ropy ze złoża do glinianego naczynia.", own: ["crude"], unlocks: ["refinery", "fuel"] },
};
export const milestoneIds = Object.keys(milestones) as MilestoneId[];
