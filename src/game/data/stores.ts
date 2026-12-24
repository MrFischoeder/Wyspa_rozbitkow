import type { ItemId } from "./items";

/** Pojemniki, które gracz stawia na ziemi albo w domu. */
export type StoreKind = "basket" | "chest" | "strongChest" | "bunk" | "cot" | "girder" | "cellar" | "bundle" | "woodBarrel" | "metalBarrel" | "granary" | "woodshed";

export const stores: Record<StoreKind, { name: string; icon: string; slots: number; /** Beczka: co i ile porcji się w niej mieści. Naraz tylko jeden płyn. */ holds?: Partial<Record<ItemId, number>>; /** Ile miejsca zajmuje, w metrach od środka. */ size: number }> = {
  basket: { name: "Kosz", icon: "🧺", slots: 6, size: 0.45 },
  chest: { name: "Skrzynia", icon: "📦", slots: 16, size: 0.6 },
  strongChest: { name: "Wzmocniona skrzynia", icon: "🧳", slots: 28, size: 0.7 },
  woodBarrel: { name: "Drewniana beczka", icon: "🍶", slots: 1, holds: { water: 20, rawWater: 20 }, size: 0.45 },
  metalBarrel: { name: "Metalowa beczka", icon: "🛢️", slots: 1, holds: { water: 40, rawWater: 40, fuel: 12, crude: 24 }, size: 0.45 },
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
  /** Stalowa kratownica z wraku. Nie da się jej nosić, tylko pchać i holować. */
  girder: { name: "Segment masztu", icon: "🏗️", slots: 0, size: 0.8 },
};
export const isBed = (kind: StoreKind) => kind === "bunk" || kind === "cot";
/** Tyle miejsc daje jedna skrzynia na tratwie. */
export const RAFT_CHEST = 12;
