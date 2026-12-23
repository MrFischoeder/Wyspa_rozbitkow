import type { ItemId } from "./items";

// Naczynia i beczki. Woda i paliwo to zwykłe rzeczy liczone w porcjach, a naczynia mówią, ile ich można nosić.

/** Ile porcji wody mieści jedno naczynie. */
export const vessels: Partial<Record<ItemId, number>> = { coconutCup: 1, pot: 2, canister: 4, bucket: 5 };
export const waters: readonly ItemId[] = ["water", "rawWater"];
/** Najwyżej tyle pustych kokosów zostaje po jedzeniu, żeby nie zaśmiecały plecaka. */
export const CUPS = 3;
