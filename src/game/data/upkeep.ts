import type { Needs } from "../parts";
import type { ItemId } from "./items";

// Jak dbać o narzędzia i broń. Ostrzy się kamieniem wszędzie, a naprawia w warsztacie.

export const UPKEEP = {
  /** Od tylu punktów stanu w dół broń bije, a pancerz chroni słabiej. Tuż przed końcem zostaje im taka część siły. */
  dull: 40, weakest: 0.6,
  /** Jeden kamień dodaje tyle punktów, ale nie zaostrzy powyżej tego stanu. */
  stone: 1, hone: 25, honeTo: 60, honeWork: 9,
  /** Naprawa w warsztacie dodaje tyle punktów, aż do pełnego stanu. */
  mend: 60, mendWork: 27,
  /** Najlepszy stan zwykłego narzędzia. */
  full: 100,
  /** Metalowa i obsydianowa broń bije tyle razy mocniej, dopóki ma ponad `full` punktów stanu. */
  keen: 1.25,
} as const;

/** Ma ostrze, które da się poprawić kamieniem. */
export const edged: ReadonlySet<ItemId> = new Set(["axe", "knife", "spear", "stickSpear", "bambooSpear", "harpoon", "shovel", "pickaxe"]);

/** Materiały na jedną naprawę. Zwykle około połowy tego, co na nową rzecz. */
export const mends: Partial<Record<ItemId, Needs>> = {
  axe: { stick: 1, twine: 1 }, hammer: { stick: 1, twine: 1 }, knife: { blade: 1 }, fishingRod: { twine: 1 }, castNet: { twine: 2 }, shovel: { stick: 1, twine: 1 }, sledge: { metal: 1 }, pickaxe: { stick: 1, blade: 1 },
  stickSpear: { stick: 1 }, bambooSpear: { bamboo: 1 }, spear: { stick: 1, twine: 1 }, harpoon: { stick: 1, rope: 1 }, bow: { twine: 1 }, crossbow: { twine: 1, stick: 1 }, speargun: { rope: 1, rubber: 1 },
  barkArmor: { bark: 2 }, hideArmor: { hide: 1 }, hideJacket: { hide: 1 }, pocketJacket: { hide: 1 }, hideGloves: { thread: 1 }, hidePants: { hide: 1 }, pocketVest: { hide: 1 }, sandals: { twine: 1 }, hideBoots: { thread: 1 }, kevlar: { canvas: 2, thread: 2 }, cuirass: { sheet: 1 }, morion: { sheet: 1 }, hideCap: { thread: 1 }, plateArmor: { sheet: 1 }, helmet: { sheet: 1 },
  woodShield: { plank: 1 }, obsidianClub: { obsidianBlade: 1, resin: 1 },
  lighter: { fuel: 1 }, fireSteel: { stone: 1 },
  saw: { metal: 1 }, pliers: { metal: 1 }, wrench: { metal: 1 }, crowbar: { metal: 1 },
};
/** Z czego jest lepsze narzędzie. Kamienne i drewniane nie mają tego znacznika. */
export type Make = "obsidian" | "metal";
/** Jak wygląda i nazywa się lepsza wersja narzędzia. Każda jest osobną rzeczą i ma własne okienko. */
export const makes: Partial<Record<ItemId, Partial<Record<Make, { name: string; icon: string }>>>> = {
  knife: { obsidian: { name: "Obsydianowy nóż", icon: "🗡️" }, metal: { name: "Metalowy nóż", icon: "⛸️" } },
  axe: { obsidian: { name: "Obsydianowa siekiera", icon: "🏑" }, metal: { name: "Metalowa siekiera", icon: "🏒" } },
  pickaxe: { metal: { name: "Metalowy kilof", icon: "🎿" } },
  shovel: { metal: { name: "Metalowa łopata", icon: "🥍" } },
  spear: { metal: { name: "Metalowa włócznia", icon: "🏸" } },
};
/** Najlepszy stan i materiał na naprawę lepszego narzędzia. */
export const finest: Record<Make, { full: number; mend: Needs }> = { obsidian: { full: 200, mend: { obsidianBlade: 1 } }, metal: { full: 300, mend: { metal: 1 } } };
/** Nowe narzędzie poznaje się po zapasie stanu, z którym powstało. */
export const makeOf = (id: ItemId, wear = 0): Make | undefined => (wear >= 0 || !makes[id] ? undefined : makes[id].obsidian && wear >= -100 ? "obsidian" : "metal");
