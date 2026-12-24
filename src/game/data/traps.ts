import type { ItemId } from "./items";
import type { BiomeId } from "./zones";

// Pułapki: gdzie się je stawia, jak często coś łapią i co w nich siedzi. Szanse są w procentach, a losuje się o świcie i o zmroku.

export type TrapId = "snare" | "pit" | "cage" | "net";
export type PreyId = "capybara" | "monitor" | "monkey" | "wildBoar" | "crocodile" | "jaguar" | "lobster" | "shoal";

export const preys: Record<PreyId, { name: string; icon: string; gives: readonly { id: ItemId; min: number; max: number }[] }> = {
  capybara: { name: "Kapibara", icon: "🐹", gives: [{ id: "meat", min: 1, max: 2 }] },
  monitor: { name: "Waran", icon: "🦎", gives: [{ id: "meat", min: 1, max: 1 }, { id: "rawHide", min: 1, max: 1 }, { id: "bone", min: 1, max: 2 }, { id: "sinew", min: 1, max: 1 }] },
  monkey: { name: "Małpa", icon: "🐒", gives: [{ id: "meat", min: 1, max: 1 }] },
  wildBoar: { name: "Dzik", icon: "🐗", gives: [{ id: "meat", min: 2, max: 4 }, { id: "rawHide", min: 1, max: 2 }, { id: "bone", min: 1, max: 2 }, { id: "sinew", min: 1, max: 1 }] },
  crocodile: { name: "Krokodyl", icon: "🐊", gives: [{ id: "meat", min: 2, max: 3 }, { id: "rawHide", min: 2, max: 3 }, { id: "bone", min: 1, max: 2 }, { id: "sinew", min: 1, max: 2 }] },
  jaguar: { name: "Jaguar", icon: "🐆", gives: [{ id: "meat", min: 2, max: 3 }, { id: "rawHide", min: 2, max: 2 }, { id: "bone", min: 1, max: 2 }, { id: "sinew", min: 1, max: 2 }] },
  lobster: { name: "Homary", icon: "🦞", gives: [{ id: "lobster", min: 1, max: 2 }] },
  shoal: { name: "Ryby", icon: "🐟", gives: [{ id: "fish", min: 1, max: 3 }] },
};

export interface Trap {
  sea?: true;
  /** Tyle zdobyczy wytrzyma, zanim trzeba ją naprawić. */
  uses: number;
  /** Szansa bez przynęty i z przynętą. */
  chance: number;
  baited: number;
  /** Co nadaje się na przynętę, od tego, czego najmniej szkoda. */
  baits: readonly ItemId[];
  mend: Partial<Record<ItemId, number>>;
  preys: Partial<Record<BiomeId, readonly PreyId[]>>;
}

const everywhere = (list: readonly PreyId[]): Record<BiomeId, readonly PreyId[]> => ({ beach: list, jungle: list, swamp: list, savanna: list, hills: list, mountains: list, volcano: list, glowwood: list });
const fruit = ["berries", "banana", "mango", "pineapple", "sweetPotato", "corn"] as const;

export const traps: Record<TrapId, Trap> = {
  snare: { uses: 3, chance: 25, baited: 50, baits: fruit, mend: { twine: 1, stick: 1 }, preys: { beach: ["monitor"], jungle: ["capybara", "monkey"], swamp: ["capybara", "monitor"], savanna: ["capybara", "monitor"], hills: ["capybara"], mountains: ["monitor"], volcano: ["monitor"], glowwood: ["monkey"] } },
  pit: { uses: 4, chance: 15, baited: 35, baits: ["meat", "fish", ...fruit], mend: { stick: 4, leaf: 4 }, preys: { beach: ["monitor"], jungle: ["wildBoar", "wildBoar", "capybara"], swamp: ["crocodile", "capybara"], savanna: ["wildBoar", "capybara"], hills: ["wildBoar", "capybara"], mountains: ["jaguar", "monitor"], volcano: ["monitor"], glowwood: ["monkey"] } },
  cage: { sea: true, uses: 6, chance: 20, baited: 55, baits: ["fish", "meat"], mend: { bamboo: 1, twine: 1 }, preys: everywhere(["lobster"]) },
  net: { sea: true, uses: 6, chance: 35, baited: 35, baits: [], mend: { twine: 2 }, preys: everywhere(["shoal"]) },
};
export const trapIds = Object.keys(traps) as TrapId[];
export const isTrap = (id: string): id is TrapId => Object.hasOwn(traps, id);

export const TRAPPING = {
  /** Po tylu dniach zdobycz przepada: zjada ją drapieżnik albo ucieka. */
  keeps: 2,
  /** Każda następna taka sama pułapka na heksie łapie o tyle słabiej. */
  crowd: 0.35,
  /** Pułapka morska stoi w wodzie o głębokości z tego przedziału, w metrach. */
  depth: [0.4, 1.3],
  work: 12,
} as const;
