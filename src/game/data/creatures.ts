import type { ItemId } from "./items";
import type { SiteKind } from "./sites";
import type { BiomeId } from "./zones";

/** Stworzenia, które widać na mapie i które same się ruszają. Nocne ataki z `animals.ts` to osobna rzecz. */
export type CreatureId =
  // Groźne na lądzie.
  | "wildBoar" | "jaguar" | "crocodile" | "monitor"
  // Niegroźne.
  | "crab" | "turtle" | "parrot" | "capybara" | "monkey"
  // Potwory z podziemi.
  | "skeleton" | "zombie" | "mummy" | "bat" | "giantSpider"
  // Morze: rekin poluje na pływających wpław, reszta jest niegroźna.
  | "reefShark" | "dolphin" | "manta" | "seaTurtle";

/** To, co mają tylko stworzenia, które atakują gracza. */
export interface Threat {
  health: number;
  minDamage: number;
  maxDamage: number;
  /** Z tylu metrów zauważa gracza. */
  sight: number;
  /** Tak szybko goni, w metrach na sekundę. Postać chodzi 4 m/s. */
  chase: number;
  /** Po tylu sekundach pogoni opada z sił i odpuszcza. */
  stamina: number;
  /** Z tylu metrów dosięga gracza. */
  reach: number;
  /** Komunikat o ranie. */
  message: string;
  /** Co i z jaką szansą w procentach zostaje po pokonanym. */
  loot: readonly { id: ItemId; chance: number }[];
  /** Po tylu dniach w to samo miejsce przychodzi następne. */
  returnDays: number;
}

export interface Creature {
  name: string;
  icon: string;
  /** Spokojny krok w metrach na sekundę. */
  pace: number;
  /** Ucieka, gdy gracz podejdzie na tyle metrów. Brak oznacza, że się nie boi. */
  shy?: number;
  /** Lata albo zrywa się do lotu. */
  flies?: true;
  swims?: true;
  /** Brak oznacza stworzenie bezpieczne dla gracza. */
  threat?: Threat;
}

export const creatures: Record<CreatureId, Creature> = {
  wildBoar: { name: "Dzik", icon: "🐗", pace: 0.9, threat: { health: 60, minDamage: 7, maxDamage: 13, sight: 9, chase: 5, stamina: 5, reach: 2.2, message: "Dzik uderzył cię szablami!", loot: [{ id: "meat", chance: 100 }], returnDays: 25 } },
  jaguar: { name: "Jaguar", icon: "🐆", pace: 1.1, threat: { health: 85, minDamage: 12, maxDamage: 20, sight: 13, chase: 5.4, stamina: 6, reach: 2.5, message: "Jaguar rzucił się na ciebie!", loot: [{ id: "meat", chance: 100 }], returnDays: 25 } },
  crocodile: { name: "Krokodyl", icon: "🐊", pace: 0.5, threat: { health: 110, minDamage: 14, maxDamage: 24, sight: 8, chase: 3.7, stamina: 5, reach: 3, message: "Krokodyl kłapnął paszczą!", loot: [{ id: "meat", chance: 100 }], returnDays: 25 } },
  monitor: { name: "Waran", icon: "🦎", pace: 0.8, threat: { health: 40, minDamage: 5, maxDamage: 9, sight: 7, chase: 4.3, stamina: 4, reach: 2.1, message: "Ugryzł cię waran!", loot: [{ id: "meat", chance: 50 }], returnDays: 25 } },
  crab: { name: "Krab", icon: "🦀", pace: 0.7, shy: 3 },
  turtle: { name: "Żółw", icon: "🐢", pace: 0.25 },
  parrot: { name: "Papuga", icon: "🦜", pace: 0.4, shy: 6, flies: true },
  capybara: { name: "Kapibara", icon: "🦫", pace: 0.6, shy: 2.2 },
  monkey: { name: "Małpa", icon: "🐒", pace: 1.4, shy: 4.5 },
  skeleton: { name: "Szkielet", icon: "💀", pace: 0.7, threat: { health: 45, minDamage: 7, maxDamage: 12, sight: 11, chase: 3.3, stamina: 14, reach: 1.8, message: "Szkielet ciął cię zardzewiałym ostrzem!", loot: [{ id: "scrap", chance: 35 }], returnDays: 8 } },
  zombie: { name: "Zombi", icon: "🧟", pace: 0.4, threat: { health: 80, minDamage: 9, maxDamage: 15, sight: 9, chase: 2.3, stamina: 30, reach: 1.7, message: "Zombi cię podrapał!", loot: [{ id: "canvas", chance: 40 }, { id: "battery", chance: 15 }], returnDays: 8 } },
  mummy: { name: "Mumia", icon: "🧻", pace: 0.4, threat: { health: 95, minDamage: 10, maxDamage: 17, sight: 9, chase: 2.6, stamina: 24, reach: 1.8, message: "Mumia zacisnęła na tobie bandaże!", loot: [{ id: "canvas", chance: 70 }], returnDays: 8 } },
  bat: { name: "Wielki nietoperz", icon: "🦇", pace: 1.6, flies: true, threat: { health: 14, minDamage: 3, maxDamage: 6, sight: 9, chase: 4.6, stamina: 6, reach: 1.4, message: "Ugryzł cię nietoperz!", loot: [], returnDays: 5 } },
  giantSpider: { name: "Pająk olbrzym", icon: "🕷️", pace: 0.8, threat: { health: 55, minDamage: 8, maxDamage: 14, sight: 8, chase: 3.8, stamina: 7, reach: 2.2, message: "Pająk olbrzym wbił w ciebie kły!", loot: [{ id: "twine", chance: 60 }], returnDays: 8 } },
  reefShark: { name: "Rekin", icon: "🦈", pace: 2.2, swims: true, threat: { health: 90, minDamage: 13, maxDamage: 21, sight: 30, chase: 5.2, stamina: 8, reach: 2.2, message: "Ugryzł cię rekin!", loot: [], returnDays: 25 } },
  dolphin: { name: "Delfin", icon: "🐬", pace: 4, swims: true },
  manta: { name: "Manta", icon: "🌊", pace: 1.2, swims: true },
  seaTurtle: { name: "Żółw morski", icon: "🐢", pace: 0.8, swims: true },
};

/** Gołe pięści. Siłę broni podaje `strike` w `items.ts`. */
export const FIST = 7;
export const FIGHT = {
  /** Wysiłek jednego ciosu. */
  work: 2,
  /** Tyle staminy zabiera cios, więc kto bije bez opamiętania, ten musi złapać oddech. */
  stamina: 9,
  /** Tyle sekund mija między ciosami. */
  pause: 0.65,
  /** Zasięg ciosu ponad odległość, z której gryzie samo stworzenie. */
  reach: 0.9,
};

/** Skąd biorą się stworzenia na heksie: ile grup, ile sztuk w grupie i jak daleko od morza. */
export interface Habitat {
  kind: CreatureId;
  groups: number;
  size: readonly [number, number];
  /** Najmniejsza i największa odległość od brzegu w metrach. */
  shore: readonly [number, number];
}
export const habitats: Record<BiomeId, readonly Habitat[]> = {
  beach: [
    { kind: "crab", groups: 9, size: [2, 4], shore: [3, 22] },
    { kind: "turtle", groups: 5, size: [1, 2], shore: [4, 26] },
    { kind: "parrot", groups: 5, size: [2, 3], shore: [25, 200] },
    { kind: "monitor", groups: 4, size: [1, 1], shore: [18, 120] },
  ],
  jungle: [
    { kind: "parrot", groups: 8, size: [2, 4], shore: [15, 1000] },
    { kind: "capybara", groups: 6, size: [2, 4], shore: [15, 1000] },
    { kind: "monkey", groups: 6, size: [2, 3], shore: [15, 1000] },
    { kind: "wildBoar", groups: 4, size: [1, 1], shore: [15, 1000] },
  ],
  // Na bagnach krokodyle leżą wszędzie, nie tylko nad jeziorkiem.
  swamp: [
    { kind: "crocodile", groups: 6, size: [1, 1], shore: [45, 1000] },
    { kind: "monitor", groups: 5, size: [1, 1], shore: [15, 1000] },
    { kind: "parrot", groups: 5, size: [2, 3], shore: [15, 1000] },
    { kind: "capybara", groups: 7, size: [2, 4], shore: [15, 1000] },
  ],
  savanna: [
    { kind: "capybara", groups: 5, size: [4, 7], shore: [30, 1000] },
    { kind: "wildBoar", groups: 3, size: [1, 2], shore: [35, 1000] },
    { kind: "monitor", groups: 3, size: [1, 1], shore: [18, 1000] },
    { kind: "parrot", groups: 4, size: [2, 4], shore: [25, 1000] },
    { kind: "crab", groups: 5, size: [2, 4], shore: [3, 22] },
  ],
  hills: [
    { kind: "capybara", groups: 5, size: [2, 4], shore: [15, 1000] },
    { kind: "parrot", groups: 7, size: [2, 4], shore: [15, 1000] },
    { kind: "wildBoar", groups: 3, size: [1, 2], shore: [25, 1000] },
    { kind: "turtle", groups: 3, size: [1, 2], shore: [4, 26] },
  ],
  mountains: [
    { kind: "jaguar", groups: 4, size: [1, 1], shore: [40, 1000] },
    { kind: "monitor", groups: 5, size: [1, 1], shore: [20, 1000] },
    { kind: "parrot", groups: 9, size: [2, 4], shore: [15, 1000] },
  ],
  volcano: [
    { kind: "monitor", groups: 9, size: [1, 2], shore: [20, 1000] },
    { kind: "crab", groups: 9, size: [2, 4], shore: [3, 22] },
  ],
  glowwood: [
    { kind: "giantSpider", groups: 5, size: [1, 1], shore: [35, 1000] },
    { kind: "bat", groups: 5, size: [1, 2], shore: [30, 1000] },
    { kind: "monkey", groups: 6, size: [2, 3], shore: [15, 1000] },
    { kind: "turtle", groups: 4, size: [1, 2], shore: [4, 40] },
  ],
};
/** Jaguary mieszkają tylko na dalszych wyspach, krokodyle nad jeziorkami, a plaża startowa jest bezpieczna. */
export const JAGUARS = 2;
export const CROCODILES = 2;

/** Kto straszy w podziemiach. */
export const dwellers: Record<SiteKind, readonly { kind: CreatureId; count: number }[]> = {
  cave: [{ kind: "skeleton", count: 3 }, { kind: "bat", count: 5 }, { kind: "giantSpider", count: 2 }],
  temple: [{ kind: "mummy", count: 5 }, { kind: "bat", count: 3 }, { kind: "giantSpider", count: 1 }],
  fort: [{ kind: "skeleton", count: 7 }, { kind: "bat", count: 2 }],
  bunker: [{ kind: "zombie", count: 6 }],
};
