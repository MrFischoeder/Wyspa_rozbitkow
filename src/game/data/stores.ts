/** Pojemniki, które gracz stawia na ziemi albo w domu. */
export type StoreKind = "basket" | "chest" | "strongChest" | "bunk";

export const stores: Record<StoreKind, { name: string; icon: string; slots: number; /** Ile miejsca zajmuje, w metrach od środka. */ size: number }> = {
  basket: { name: "Kosz", icon: "🧺", slots: 6, size: 0.45 },
  chest: { name: "Skrzynia", icon: "📦", slots: 16, size: 0.6 },
  strongChest: { name: "Wzmocniona skrzynia", icon: "🧳", slots: 28, size: 0.7 },
  /** Mebel, w którym nic się nie trzyma. */
  bunk: { name: "Łóżko", icon: "🛏️", slots: 0, size: 0.75 },
};
/** Tyle miejsc daje jedna skrzynia na tratwie. */
export const RAFT_CHEST = 12;
