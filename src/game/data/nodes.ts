import type { ItemId } from "./items";

/** Rzeczy na mapie, z którymi gracz może coś zrobić. */
export type NodeKind = "palm" | "tree" | "driftwood" | "stone" | "shell" | "coconut" | "chest";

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
}

export const gatherNodes: Record<NodeKind, GatherNode> = {
  palm: { name: "Palma", action: "Rąb", energy: 1, gives: ["wood"], min: 2, max: 3 },
  tree: { name: "Drzewo", action: "Rąb", energy: 1, gives: ["wood"], min: 3, max: 4 },
  driftwood: { name: "Drewno z morza", action: "Podnieś", energy: 0, gives: ["wood"], min: 1, max: 1 },
  stone: { name: "Kamień", action: "Podnieś", energy: 0, gives: ["stone"], min: 1, max: 1 },
  shell: { name: "Muszla", action: "Podnieś", energy: 0, gives: ["shell"], min: 1, max: 1 },
  coconut: { name: "Kokos", action: "Podnieś", energy: 0, gives: ["coconut"], min: 1, max: 1 },
  chest: { name: "Skrzynia", action: "Otwórz", energy: 0, gives: ["rope", "knife", "water"], min: 1, max: 1 },
};
