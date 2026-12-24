import type { CreatureId } from "./creatures";
import type { ItemId } from "./items";

// Tusze: co zostaje z upolowanego zwierzęcia i co da się z niego wykroić.

export type CarcassId = "boarCarcass" | "jaguarCarcass" | "crocodileCarcass" | "monitorCarcass" | "capybaraCarcass" | "monkeyCarcass" | "turtleCarcass";
export interface Carcass { kind: CreatureId; gives: readonly { id: ItemId; count: number }[]; /** Ile kości zostaje, gdy tusza zgnije. */ bones: number }

export const carcasses: Record<CarcassId, Carcass> = {
  boarCarcass: { kind: "wildBoar", gives: [{ id: "meat", count: 2 }, { id: "rawHide", count: 1 }, { id: "sinew", count: 1 }, { id: "bone", count: 2 }], bones: 2 },
  jaguarCarcass: { kind: "jaguar", gives: [{ id: "meat", count: 1 }, { id: "rawHide", count: 2 }, { id: "sinew", count: 2 }, { id: "bone", count: 2 }], bones: 2 },
  crocodileCarcass: { kind: "crocodile", gives: [{ id: "meat", count: 2 }, { id: "rawHide", count: 2 }, { id: "sinew", count: 1 }, { id: "bone", count: 3 }], bones: 3 },
  monitorCarcass: { kind: "monitor", gives: [{ id: "meat", count: 1 }, { id: "rawHide", count: 1 }, { id: "sinew", count: 1 }, { id: "bone", count: 1 }], bones: 1 },
  capybaraCarcass: { kind: "capybara", gives: [{ id: "meat", count: 2 }, { id: "rawHide", count: 1 }, { id: "bone", count: 1 }], bones: 1 },
  monkeyCarcass: { kind: "monkey", gives: [{ id: "meat", count: 1 }, { id: "sinew", count: 1 }, { id: "bone", count: 1 }], bones: 1 },
  turtleCarcass: { kind: "turtle", gives: [{ id: "meat", count: 1 }, { id: "bone", count: 2 }], bones: 2 },
};
export const carcassIds = Object.keys(carcasses) as CarcassId[];
export const isCarcass = (id: ItemId): id is CarcassId => Object.hasOwn(carcasses, id);
export const carcassOf = (kind: CreatureId): CarcassId | undefined => carcassIds.find((id) => carcasses[id].kind === kind);

export const HIDES = {
  /** Wysiłek i stępienie noża przy oprawianiu. */
  dress: 45, wear: 3,
  /** Praca przy stojaku. */
  work: 14,
  /** Tyle skór mieści stojak i tyle suchych świtów schną. W deszczowy dzień nie schną wcale. */
  rack: 4, days: 2,
} as const;
