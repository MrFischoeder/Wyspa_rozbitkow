import type { ItemId } from "./items";

// Naczynia i beczki. Woda i paliwo to zwykłe rzeczy liczone w porcjach, a naczynia mówią, ile ich można nosić.

/** Ile porcji wody mieści jedno naczynie. */
export const vessels: Partial<Record<ItemId, number>> = { coconutCup: 1, bottle: 2, pot: 2, gourdFlask: 3, waterskin: 3, canister: 4, bucket: 5, sealedSkin: 6 };
/** Znaleziona butelka ma w środku tyle porcji wody. */
export const BOTTLED = 1;
export const waters: readonly ItemId[] = ["water", "rawWater"];
/** Naczynie, które zostaje po zjedzeniu. */
export const husks: Partial<Record<ItemId, ItemId>> = { coconut: "coconutCup", gourd: "gourdFlask" };
/** Najwyżej tyle pustych kokosów, i tyle samo tykw, zostaje po jedzeniu, żeby nie zaśmiecały plecaka. */
export const CUPS = 3;
