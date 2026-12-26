import { items, type ItemId } from "./items";

/** Pojemniki, które gracz stawia na ziemi albo w domu. */
export type StoreKind = "basket" | "chest" | "strongChest" | "bunk" | "cot" | "girder" | "cellar" | "bundle" | "woodBarrel" | "metalBarrel" | "granary" | "woodshed" | PackKind | FoundBox;
/** Zdjęte plecaki. Nazywają się tak samo jak rzeczy, które nosi się na plecach. */
export type PackKind = "sack" | "palmBasket" | "backpack" | "bigSack" | "hidePack" | "diveBag";
const pack = (id: PackKind, size: number) => ({ name: items[id].name, icon: items[id].icon, slots: items[id].carry!, size });
/** Pojemniki, których się nie robi: zostają po otwarciu skrzyń i walizek znalezionych na wyspach. */
export type FoundBox = "oldChest" | "suitcase" | "shipBox" | "crate" | "strongbox" | "toolbox" | "firstAidBox";

export const stores: Record<StoreKind, { name: string; icon: string; slots: number; /** Beczka: co i ile porcji się w niej mieści. Naraz tylko jeden płyn. */ holds?: Partial<Record<ItemId, number>>; /** Ile miejsca zajmuje, w metrach od środka. */ size: number }> = {
  basket: { name: "Kosz", icon: "🧺", slots: 6, size: 0.45 },
  chest: { name: "Skrzynia", icon: "📦", slots: 16, size: 0.6 },
  strongChest: { name: "Wzmocniona skrzynia", icon: "🧳", slots: 28, size: 0.7 },
  woodBarrel: { name: "Drewniana beczka", icon: "🍶", slots: 1, holds: { water: 20, dirtyWater: 20 }, size: 0.45 },
  metalBarrel: { name: "Metalowa beczka", icon: "🛢️", slots: 1, holds: { water: 40, dirtyWater: 40, fuel: 12, crude: 24 }, size: 0.45 },
  /** Mebel, w którym nic się nie trzyma. */
  bunk: { name: "Łóżko", icon: "🛏️", slots: 0, size: 0.75 },
  /** Najprostsze łóżko, dla pracownika. */
  cot: { name: "Posłanie", icon: "🛏️", slots: 0, size: 0.75 },
  /** Dół wyłożony kamieniami. Chłodzi, ale nie da się go przesunąć. */
  cellar: { name: "Piwniczka", icon: "🧊", slots: 12, size: 0.8 },
  /** Wspólne pojemniki: biorą z nich i odkładają do nich pracownicy. */
  granary: { name: "Spichlerz", icon: "🌾", slots: 24, size: 1.15 },
  woodshed: { name: "Składzik", icon: "🪵", slots: 24, size: 1 },
  /** To, co miał przy sobie poprzedni rozbitek. */
  bundle: { name: "Rzeczy rozbitka", icon: "🎒", slots: 40, size: 0.45 },
  /** Plecaki położone na ziemi, z całą zawartością. Nigdy nie znikają same. */
  sack: pack("sack", 0.35), palmBasket: pack("palmBasket", 0.35), backpack: pack("backpack", 0.35), bigSack: pack("bigSack", 0.35), hidePack: pack("hidePack", 0.4), diveBag: pack("diveBag", 0.35),
  oldChest: { name: "Stara skrzynia", icon: "📦", slots: 16, size: 0.6 },
  suitcase: { name: "Walizka", icon: "🧳", slots: 6, size: 0.4 },
  shipBox: { name: "Skrzynia ładunkowa", icon: "📦", slots: 14, size: 0.55 },
  crate: { name: "Skrzynka wojskowa", icon: "📦", slots: 10, size: 0.5 },
  strongbox: { name: "Skrzynia kapitana", icon: "🧳", slots: 20, size: 0.7 },
  toolbox: { name: "Skrzynka na narzędzia", icon: "🧰", slots: 6, size: 0.4 },
  firstAidBox: { name: "Apteczka", icon: "🧰", slots: 4, size: 0.35 },
  /** Stalowa kratownica z wraku. Nie da się jej nosić, tylko pchać i holować. */
  girder: { name: "Segment masztu", icon: "🏗️", slots: 0, size: 0.8 },
};
/** Co zostaje ze znalezionej skrzyni po rozebraniu łomem. */
export const boxParts: Record<FoundBox, Partial<Record<ItemId, number>>> = {
  oldChest: { plank: 2 }, shipBox: { plank: 2, nails: 2 }, crate: { plank: 1, nails: 2 }, strongbox: { plank: 2, metal: 1 }, suitcase: { canvas: 1 }, toolbox: { scrap: 1 }, firstAidBox: { scrap: 1 },
};
export const isFound = (kind: StoreKind): kind is FoundBox => ["oldChest", "suitcase", "shipBox", "crate", "strongbox", "toolbox", "firstAidBox"].includes(kind);
const packKinds: readonly string[] = ["sack", "palmBasket", "backpack", "bigSack", "hidePack", "diveBag"];
export const isPack = (kind: StoreKind | ItemId): kind is PackKind => packKinds.includes(kind);
export const isBed = (kind: StoreKind) => kind === "bunk" || kind === "cot";
/** Tyle miejsc daje jedna skrzynia na tratwie. */
export const RAFT_CHEST = 12;
