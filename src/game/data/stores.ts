/** Pojemniki, które gracz stawia na ziemi albo w domu. */
export type StoreKind = "basket" | "chest" | "strongChest" | "bunk" | "girder" | "cellar" | "bundle";

export const stores: Record<StoreKind, { name: string; icon: string; slots: number; /** Ile miejsca zajmuje, w metrach od środka. */ size: number }> = {
  basket: { name: "Kosz", icon: "🧺", slots: 6, size: 0.45 },
  chest: { name: "Skrzynia", icon: "📦", slots: 16, size: 0.6 },
  strongChest: { name: "Wzmocniona skrzynia", icon: "🧳", slots: 28, size: 0.7 },
  /** Mebel, w którym nic się nie trzyma. */
  bunk: { name: "Łóżko", icon: "🛏️", slots: 0, size: 0.75 },
  /** Dół wyłożony kamieniami. Chłodzi, ale nie da się go przesunąć. */
  cellar: { name: "Piwniczka", icon: "🧊", slots: 12, size: 0.8 },
  /** To, co miał przy sobie poprzedni rozbitek. */
  bundle: { name: "Rzeczy rozbitka", icon: "🎒", slots: 40, size: 0.45 },
  /** Stalowa kratownica z wraku. Nie da się jej nosić, tylko pchać i holować. */
  girder: { name: "Segment masztu", icon: "🏗️", slots: 0, size: 0.8 },
};
/** Tyle miejsc daje jedna skrzynia na tratwie. */
export const RAFT_CHEST = 12;
