import type { ItemId } from "./items";

/** Rzeczy na mapie, które można zabrać. */
export type NodeKind = "palm" | "tree" | "driftwood" | "stone" | "shell" | "coconut" | "chest" | "fish" | "berryBush" | "leafPlant" | "vine";

export interface GatherNode {
  name: string;
  /** Napis na przycisku akcji. */
  action: string;
  /** Chodzenie i podnoszenie są darmowe, praca kosztuje energię. */
  energy: number;
  /** Jeden z podanych przedmiotów, wylosowany. */
  gives: readonly ItemId[];
  min: number;
  max: number;
  /** Szansa w procentach. Brak oznacza, że zawsze się udaje. Po porażce rzecz zostaje na mapie. */
  chance?: number;
}

/**
 * Drewno liczone pod crafting: tratwa z narzędziami to 26 sztuk, a ze schronieniem i ogniskiem 39.
 * Z toporem drzewo daje 3-4, czyli to około 7-11 ściętych drzew.
 */
export const gatherNodes: Record<NodeKind, GatherNode> = {
  palm: { name: "Palma", action: "Rąb", energy: 1, gives: ["wood"], min: 1, max: 2 },
  tree: { name: "Drzewo", action: "Rąb", energy: 1, gives: ["wood"], min: 2, max: 3 },
  driftwood: { name: "Drewno z morza", action: "Podnieś", energy: 0, gives: ["wood"], min: 1, max: 1 },
  stone: { name: "Kamień", action: "Podnieś", energy: 0, gives: ["stone"], min: 1, max: 1 },
  shell: { name: "Muszla", action: "Podnieś", energy: 0, gives: ["shell"], min: 1, max: 1 },
  coconut: { name: "Kokos", action: "Podnieś", energy: 0, gives: ["coconut"], min: 1, max: 1 },
  chest: { name: "Skrzynia", action: "Otwórz", energy: 0, gives: ["rope", "knife", "water"], min: 1, max: 1 },
  fish: { name: "Ławica ryb", action: "Łów", energy: 1, gives: ["fish"], min: 1, max: 2, chance: 50 },
  berryBush: { name: "Jagody", action: "Zbierz", energy: 0, gives: ["berries"], min: 2, max: 3 },
  leafPlant: { name: "Duże liście", action: "Zbierz", energy: 0, gives: ["leaf"], min: 2, max: 3 },
  vine: { name: "Liana", action: "Zerwij", energy: 1, gives: ["rope"], min: 1, max: 1 },
};
