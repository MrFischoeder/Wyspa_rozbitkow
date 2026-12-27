import type { ItemId } from "./items";
import type { BuildingId, RecipeId } from "./recipes";

export type MilestoneId = "knife" | "fire" | "axe" | "hammer" | "camp" | "workshop" | "loom" | "tailor" | "needle" | "kiln" | "tripod" | "oven" | "kitchen" | "garden" | "forge" | "electrics" | "refinery";

export interface Milestone {
  icon: string;
  /** Co zrobić, jednym zdaniem dla gracza. */
  goal: string;
  /** Trzeba samemu zrobić jedną z tych rzeczy. Znaleziona się nie liczy. */
  made?: readonly ItemId[];
  /** Wystarczy, że stoi jedna z tych budowli. */
  built?: readonly BuildingId[];
  /** Liczy się też zaczęty dom. */
  house?: true;
  /** Receptury, które wtedy trafiają do księgi. */
  unlocks: readonly RecipeId[];
}

/**
 * Kroki milowe w kolejności, w której zwykle się je robi. Czego tu nie ma, to gracz umie od początku.
 * Krok to zawsze zrobione narzędzie albo postawiona budowla, nigdy samo znalezisko (decyzja właściciela).
 */
export const milestones: Record<MilestoneId, Milestone> = {
  knife: { icon: "🔪", goal: "Zrób nóż.", made: ["knife"], unlocks: ["carveStick", "axe", "hammer", "weave", "basket", "snare", "fishingRod", "needle", "shovel", "agaveFiber", "bandage", "herbBandage", "poultice", "thread", "scrapedHide", "rack", "palmBasket", "sandals", "sack", "headlamp"] },
  fire: { icon: "🔥", goal: "Rozpal ognisko.", built: ["campfire", "fireRing", "spit", "tripod", "kitchen"], unlocks: ["fireRing", "spit", "skewers", "rawSkewer", "antidote", "mintTea", "cookedFish", "fishOnStick", "lobsterOnStick", "meatOnStick", "potatoOnStick", "cornOnStick", "cookedLobster", "roastMeat", "bakedPotato", "roastedCorn", "charcoal", "rawRubber", "rubber", "resinTorch", "fireSteel", "tinder"] },
  axe: { icon: "🪓", goal: "Zrób siekierę.", made: ["axe"], unlocks: ["plank", "chopSticks", "shelter", "chest", "backpack", "bow", "arrow"] },
  hammer: { icon: "🔨", goal: "Zrób młotek.", made: ["hammer"], unlocks: ["splitLog", "drafting", "spear", "woodShield", "obsidianBlade", "obsidianKnife", "obsidianAxe", "obsidianClub", "obsidianArrow"] },
  camp: { icon: "⛺", goal: "Postaw schronienie albo zacznij budować dom.", built: ["shelter"], house: true, unlocks: ["workshop", "cage", "loom", "collector", "dryer", "driedFruit", "barkArmor"] },
  workshop: { icon: "🛠️", goal: "Zbuduj warsztat.", built: ["workshop"], unlocks: ["trunkPlank", "pier", "granary", "cot", "decorticator", "crankedFiber", "woodshed", "palisade", "gate", "spikes", "watchtower", "pit", "bucket", "woodBarrel", "pickaxe", "harpoon", "snorkel", "fins", "kiln", "bed", "oven", "sealant", "medkit"] },
  loom: { icon: "🧶", goal: "Zbuduj krosno.", built: ["loom"], unlocks: ["canvas", "net", "castNet", "tailor", "map"] },
  needle: { icon: "🪡", goal: "Zrób igłę.", made: ["needle"], unlocks: ["bigSack", "hidePack", "hideBoots", "hideFins", "waterskin", "sealedSkin", "hideGloves", "hidePants", "diveBag", "belt", "sheath", "beltPouch", "knifeBelt", "pouchBelt", "pouchKnifeBelt", "bigBelt", "bigKnifeBelt"] },
  tailor: { icon: "✂️", goal: "Zbuduj stół krawiecki.", built: ["tailor"], unlocks: ["sailcloth", "coat", "hideCap", "hideArmor", "hideJacket", "pocketVest", "pocketJacket"] },
  kiln: { icon: "🧱", goal: "Zbuduj piec.", built: ["kiln"], unlocks: ["brick", "pot", "tripod", "well", "jar", "salt", "saltedFish", "saltedMeat", "cellar", "metal", "forge"] },
  tripod: { icon: "🫕", goal: "Postaw trójnóg nad ogniem.", built: ["tripod", "kitchen"], unlocks: ["salve", "toadDrops", "strongBrew", "nightSalve", "elixir", "strongAntidote", "moonElixir", "stew", "compote", "soup", "fishSoup", "hunterStew", "kitchen"] },
  oven: { icon: "💨", goal: "Zbuduj kamienny piec.", built: ["oven"], unlocks: ["smokedFish", "smokedMeat", "cornBread", "roast"] },
  kitchen: { icon: "🍲", goal: "Zbuduj kuchnię.", built: ["kitchen"], unlocks: ["fruitSalad", "jam", "pickles", "pottedMeal"] },
  garden: { icon: "🌱", goal: "Załóż grządkę.", built: ["bed"], unlocks: ["composter", "compost"] },
  forge: { icon: "⚒️", goal: "Zbuduj kuźnię.", built: ["forge"], unlocks: ["pliers", "wrench", "crowbar", "compass", "canister", "metalBarrel", "bell", "nails", "wire", "sheet", "saw", "sawnPlank", "sledge", "girderSteel", "metalKnife", "metalAxe", "metalPickaxe", "metalShovel", "metalSpear", "helmet", "plateArmor", "crossbow", "bolt", "speargun", "strongChest", "bunk", "engine", "electrics", "refinery"] },
  electrics: { icon: "🔌", goal: "Zbuduj stół elektryka.", built: ["electrics"], unlocks: ["cable", "solar", "lamp", "pump", "compressor", "tower", "radio"] },
  refinery: { icon: "🛢️", goal: "Zbuduj rafinerię.", built: ["refinery"], unlocks: ["fuel"] },
};
/**
 * Drzewko receptur. Wyłączone na życzenie właściciela: każdą recepturę zna się od początku, a kroki milowe liczą się dalej, ale już niczego nie odkrywają.
 * Żeby drzewko wróciło, wystarczy zmienić `on` na `true`.
 */
export const TECH_TREE: { on: boolean } = { on: false };
export const milestoneIds = Object.keys(milestones) as MilestoneId[];
