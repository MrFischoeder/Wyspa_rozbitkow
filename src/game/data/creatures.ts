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
  | "reefShark" | "dolphin" | "manta" | "seaTurtle"
  // Tubylcy z osady. Kto nie ma `threat`, ten nie walczy, tylko się chowa.
  | "villager" | "villagerWoman" | "villageChild" | "worker" | "workerWoman" | "warrior" | "chief"
  // Kanibale z długich łodzi. Pojawiają się tylko podczas najazdu (`raid.ts`).
  | "cannibal" | "cannibalBrute"
  // Pełzający wąż. Zwinięte i wiszące na drzewach to zagrożenia z `hazards.ts`.
  | "viper";

/** To, co mają tylko stworzenia, które atakują gracza. */
export interface Threat {
  health: number;
  minDamage: number;
  maxDamage: number;
  /** Z tylu metrów widzi gracza, który stoi przed nim. */
  sight: number;
  /** Połowa kąta widzenia w radianach. */
  view: number;
  /** Z tylu metrów słyszy kroki, także za plecami. Skradanie prawie je wycisza, a kto stoi, tego nie słychać. */
  hearing: number;
  /** Bez światła w ręce gracza widzi tylko z tylu metrów. */
  darkSight?: number;
  /** Podpowiedź, jak go podejść. */
  habit: string;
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
  /** Człowiek z osady, a nie zwierzę. Rozmawia, a nie ucieka (`tribe.ts`). */
  folk?: true;
  /** Dziecko. Nie da się go uderzyć ani w nie wycelować. */
  child?: true;
  /** Brak oznacza stworzenie bezpieczne dla gracza. */
  threat?: Threat;
  /** Zwierzę, które nie atakuje, ale da się na nie zapolować. */
  game?: Pick<Threat, "health" | "loot" | "returnDays">;
}

export const creatures: Record<CreatureId, Creature> = {
  wildBoar: { name: "Dzik", icon: "🐗", pace: 0.9, threat: { health: 60, minDamage: 7, maxDamage: 13, sight: 9, view: 1.1, hearing: 11, habit: "Ma słaby wzrok i dobry słuch.", chase: 5, stamina: 5, reach: 2.2, message: "Dzik uderzył cię szablami!", loot: [], returnDays: 25 } },
  jaguar: { name: "Jaguar", icon: "🐆", pace: 1.1, threat: { health: 85, minDamage: 12, maxDamage: 20, sight: 13, view: 1.5, hearing: 9, habit: "Widzi szeroko i daleko. Podchodź tylko od tyłu.", chase: 5.4, stamina: 6, reach: 2.5, message: "Jaguar rzucił się na ciebie!", loot: [], returnDays: 25 } },
  crocodile: { name: "Krokodyl", icon: "🐊", pace: 0.5, threat: { health: 110, minDamage: 14, maxDamage: 24, sight: 8, view: 3.2, hearing: 4, habit: "Leży i widzi wszystko dookoła. Obejdź go z daleka.", chase: 3.7, stamina: 5, reach: 3, message: "Krokodyl kłapnął paszczą!", loot: [], returnDays: 25 } },
  monitor: { name: "Waran", icon: "🦎", pace: 0.8, threat: { health: 40, minDamage: 5, maxDamage: 9, sight: 7, view: 1.2, hearing: 6, habit: "Czujny, ale tylko z bliska.", chase: 4.3, stamina: 4, reach: 2.1, message: "Ugryzł cię waran!", loot: [], returnDays: 25 } },
  viper: { name: "Żmija", icon: "🐍", pace: 0.55, threat: { health: 14, minDamage: 5, maxDamage: 14, sight: 5, view: 1.4, hearing: 6, habit: "Atakuje tylko z bliska i jest wolna. Wystarczy ją obejść.", chase: 2.3, stamina: 3, reach: 1.7, message: "Ukąsiła cię żmija!", loot: [{ id: "rawHide", chance: 30 }], returnDays: 25 } },
  crab: { name: "Krab", icon: "🦀", pace: 0.7, shy: 3, game: { health: 10, loot: [{ id: "meat", chance: 60 }], returnDays: 14 } },
  turtle: { name: "Żółw", icon: "🐢", pace: 0.25, game: { health: 45, loot: [], returnDays: 14 } },
  parrot: { name: "Papuga", icon: "🦜", pace: 0.4, shy: 6, flies: true, game: { health: 9, loot: [{ id: "meat", chance: 50 }], returnDays: 14 } },
  capybara: { name: "Kapibara", icon: "🦫", pace: 0.6, shy: 2.2, game: { health: 35, loot: [], returnDays: 14 } },
  monkey: { name: "Małpa", icon: "🐒", pace: 1.4, shy: 4.5, game: { health: 22, loot: [], returnDays: 14 } },
  skeleton: { name: "Szkielet", icon: "💀", pace: 0.7, threat: { health: 45, minDamage: 7, maxDamage: 12, sight: 11, view: 0.9, hearing: 6, habit: "Widzi tylko to, co ma przed sobą.", chase: 3.3, stamina: 14, reach: 1.8, message: "Szkielet ciął cię zardzewiałym ostrzem!", loot: [{ id: "scrap", chance: 35 }], returnDays: 8 } },
  zombie: { name: "Zombi", icon: "🧟", pace: 0.4, threat: { health: 80, minDamage: 9, maxDamage: 15, sight: 3, view: 1, hearing: 12, habit: "Prawie nie widzi, ale słyszy każdy krok.", chase: 2.3, stamina: 30, reach: 1.7, message: "Zombi cię podrapał!", loot: [{ id: "canvas", chance: 40 }, { id: "battery", chance: 15 }], returnDays: 8 } },
  mummy: { name: "Mumia", icon: "🧻", pace: 0.4, threat: { health: 95, minDamage: 10, maxDamage: 17, sight: 9, view: 1.2, hearing: 5, darkSight: 3.5, habit: "Idzie do światła. Po ciemku widzi tylko z bliska.", chase: 2.6, stamina: 24, reach: 1.8, message: "Mumia zacisnęła na tobie bandaże!", loot: [{ id: "canvas", chance: 70 }], returnDays: 8 } },
  bat: { name: "Wielki nietoperz", icon: "🦇", pace: 1.6, flies: true, threat: { health: 14, minDamage: 3, maxDamage: 6, sight: 2.5, view: 3.2, hearing: 10, habit: "Ślepy. Słyszy ruch, więc zastygnij.", chase: 4.6, stamina: 6, reach: 1.4, message: "Ugryzł cię nietoperz!", loot: [], returnDays: 5 } },
  giantSpider: { name: "Pająk olbrzym", icon: "🕷️", pace: 0.8, threat: { health: 55, minDamage: 8, maxDamage: 14, sight: 4, view: 3.2, hearing: 9, habit: "Czuje drgania ziemi. Skradaj się powoli.", chase: 3.8, stamina: 7, reach: 2.2, message: "Pająk olbrzym wbił w ciebie kły!", loot: [{ id: "twine", chance: 60 }], returnDays: 8 } },
  reefShark: { name: "Rekin", icon: "🦈", pace: 2.2, swims: true, threat: { health: 70, minDamage: 8, maxDamage: 14, sight: 30, view: 3.2, hearing: 30, habit: "Czuje ruch w wodzie.", chase: 4.6, stamina: 8, reach: 2.2, message: "Ugryzł cię rekin!", loot: [], returnDays: 25 } },
  dolphin: { name: "Delfin", icon: "🐬", pace: 4, swims: true },
  manta: { name: "Manta", icon: "🌊", pace: 1.2, swims: true },
  seaTurtle: { name: "Żółw morski", icon: "🐢", pace: 0.8, swims: true },
  villager: { name: "Mieszkaniec osady", icon: "🧑🏽", pace: 1.1, folk: true },
  villagerWoman: { name: "Mieszkanka osady", icon: "👩🏽", pace: 1.1, folk: true },
  villageChild: { name: "Dziecko z osady", icon: "🧑🏽", pace: 1.4, folk: true, child: true },
  worker: { name: "Pracownik z bazy", icon: "🧑🏽", pace: 1.1, folk: true },
  workerWoman: { name: "Pracowniczka z bazy", icon: "👩🏽", pace: 1.1, folk: true },
  warrior: { name: "Wojownik z osady", icon: "🛡️", pace: 1.2, folk: true, threat: { health: 100, minDamage: 11, maxDamage: 19, sight: 24, view: 3.2, hearing: 14, habit: "Zostawia w spokoju każdego, kto nie krzywdzi osady.", chase: 4.4, stamina: 12, reach: 2.6, message: "Wojownik pchnął cię włócznią!", loot: [], returnDays: 3 } },
  chief: { name: "Wódz osady", icon: "👑", pace: 0.9, folk: true },
  cannibal: { name: "Kanibal z oszczepami", icon: "🏹", pace: 1.6, threat: { health: 50, minDamage: 7, maxDamage: 12, sight: 40, view: 2.6, hearing: 25, habit: "Rzuca zza osłony i co chwilę ją zmienia. Traf go, gdy się wychyli albo przebiega.", chase: 4.3, stamina: 7, reach: 2, message: "Kanibal cię zranił!", loot: [{ id: "gold", chance: 45 }, { id: "rope", chance: 25 }], returnDays: 1 } },
  cannibalBrute: { name: "Kanibal z maczugą", icon: "🏏", pace: 1.5, threat: { health: 85, minDamage: 11, maxDamage: 18, sight: 40, view: 2.6, hearing: 25, habit: "Podbiega na wprost. Odskocz przed zamachem i uderz, gdy się cofa.", chase: 4.1, stamina: 9, reach: 2.2, message: "Kanibal uderzył cię maczugą!", loot: [{ id: "gold", chance: 60 }, { id: "hide", chance: 35 }], returnDays: 1 } },
};

/** Zdrowie i zdobycz każdego, kogo da się zranić. */
export const lifeOf = (kind: CreatureId): Pick<Threat, "health" | "loot" | "returnDays"> | undefined => creatures[kind].threat ?? creatures[kind].game;

/** Rozmiar ciała tych, które po zranieniu krwawią: od niego zależą ślady na ziemi. Bez krwi są kości, bandaże, pancerzyki i wszystko, co pływa. */
export const BLOODY: Partial<Record<CreatureId, number>> = {
  wildBoar: 1.6, jaguar: 1.7, crocodile: 1.9, monitor: 0.9, viper: 0.4, turtle: 0.8, parrot: 0.35, capybara: 1.1, monkey: 0.6, bat: 0.5, warrior: 1, cannibal: 1, cannibalBrute: 1.2,
};
export const bleeds = (kind: CreatureId) => BLOODY[kind] !== undefined;

/** Skradanie i czujność stworzeń. Czujność rośnie od 0 do 1, a pełna oznacza pogoń. */
export const SNEAK = {
  /** Tempo chodu, zasięg wzroku i głośność kroków skradającego się. */
  pace: 0.45, seen: 0.6, noise: 0.22, shy: 0.45,
  /** Sekundy do zauważenia z bliska i dodatkowo na skraju zasięgu. */
  fast: 0.35, slow: 1.5,
  /** O tyle czujność opada w sekundę, gdy nic nie widać i nie słychać. */
  calm: 0.3,
  /** Z tak bliska wyczuje każdego, kto nie stanął za jego plecami. */
  touch: 1.2,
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
  /** Z tylu metrów przeciwnik zatrzymuje inne zajęcia, i ile sekund po ciosie trwa kłótnia z kimś, kto tylko ucieka. */
  engaged: 9, quarrel: 6,
  /** Zasięg ciosu ponad odległość, z której gryzie samo stworzenie. */
  reach: 0.9,
  /** Z tylu metrów sięga się zwierzęcia, które nie atakuje. */
  game: 1.5,
  /** Tyle siły ma cios kogoś, kto nie ma już staminy. */
  weary: 0.5,
  /** Mocny cios: tyle sekund trzeba trzymać przycisk, ile razy jest silniejszy i ile zabiera staminy. */
  charge: 0.6, heavy: 1.6, heavyStamina: 20,
  /** Cios w stworzenie, które nie zauważyło gracza. */
  ambush: 2.5,
  /** Unik: stamina, sekundy odskoku, ile razy szybszy od chodu i przez ile sekund nic nie rani. */
  dodge: { stamina: 14, time: 0.3, speed: 3.4, safe: 0.5, weary: 0.7 },
};

/** Skąd biorą się stworzenia na heksie: ile grup, ile sztuk w grupie i jak daleko od morza. */
export interface Habitat {
  kind: CreatureId;
  groups: number;
  size: readonly [number, number];
  /** Najmniejsza i największa odległość od brzegu w metrach. */
  shore: readonly [number, number];
}
/** Ile żmij pełza po jednym heksie. */
export const VIPERS: Partial<Record<BiomeId, number>> = { jungle: 6, swamp: 7, savanna: 5, hills: 3 };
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
/** Kto jeszcze czyha przy wodopoju. Na pierwszej wyspie nie ma jaguarów. */
export const DRINKERS: Record<BiomeId, readonly CreatureId[]> = {
  beach: ["monitor"], jungle: ["jaguar", "wildBoar"], swamp: ["crocodile", "crocodile", "monitor"], savanna: ["wildBoar", "monitor"],
  hills: ["wildBoar", "wildBoar"], mountains: ["jaguar", "wildBoar"], volcano: ["monitor", "monitor"], glowwood: ["giantSpider", "jaguar"],
};
/** Tyle dodatkowych krokodyli leży w rozlewiskach bagien. */
export const LURKERS = 5;

/** Kto straszy w podziemiach. */
/** Dzikie zwierzęta, które mają gniazdo w podziemiach. W pierwszej jaskini jest tylko jedno. */
export const nesting: Record<SiteKind, { kind: CreatureId; count: number }> = { cave: { kind: "monitor", count: 2 }, temple: { kind: "jaguar", count: 1 }, fort: { kind: "wildBoar", count: 2 }, bunker: { kind: "monitor", count: 2 } };
export const dwellers: Record<SiteKind, readonly { kind: CreatureId; count: number }[]> = {
  cave: [{ kind: "skeleton", count: 3 }, { kind: "bat", count: 5 }, { kind: "giantSpider", count: 2 }],
  temple: [{ kind: "mummy", count: 5 }, { kind: "bat", count: 3 }, { kind: "giantSpider", count: 1 }],
  fort: [{ kind: "skeleton", count: 7 }, { kind: "bat", count: 2 }],
  bunker: [{ kind: "zombie", count: 6 }],
};
