import type { Effort } from "./balance";
import type { ItemId } from "./items";

/** Rzeczy na mapie, które można zabrać. */
export type NodeKind = "palm" | "tree" | "mahogany" | "driftwood" | "stone" | "shell" | "coconut" | "chest" | "fish" | "berryBush" | "leafPlant" | "vine"
  // Tylko we wnętrzach.
  | "sailRoll" | "tar" | "urn" | "altar" | "barrel" | "strongbox" | "crate" | "locker" | "motor"
  // Tylko na dnie morza.
  | "goldChest" | "airRack" | "divingGear" | "timber";

export interface GatherNode {
  name: string;
  /** Napis na przycisku akcji. */
  action: string;
  /** Tyle minut dnia zajmuje. */
  minutes: number;
  effort: Effort;
  /** Jeden z podanych przedmiotów, wylosowany. */
  /** Bez tego narzędzia nic z tego nie będzie. */
  needs?: ItemId;
  gives: readonly ItemId[];
  min: number;
  max: number;
  /** Szansa w procentach. Brak oznacza, że zawsze się udaje. Po porażce rzecz zostaje na mapie. */
  chance?: number;
  /** Po tylu dniach pojawia się znowu. Brak oznacza, że nie wraca. */
  regrowDays?: number;
}

/**
 * Drewno liczone pod crafting: mała tratwa z narzędziami to 20 sztuk, a ze schronieniem i ogniskiem 33.
 * Z toporem drzewo daje 3-4, czyli to około 5-9 ściętych drzew.
 */
export const gatherNodes: Record<NodeKind, GatherNode> = {
  palm: { name: "Palma", action: "Rąb", minutes: 35, effort: "hard", gives: ["wood"], min: 1, max: 2 },
  tree: { name: "Drzewo", action: "Rąb", minutes: 45, effort: "hard", gives: ["wood"], min: 2, max: 3 },
  mahogany: { name: "Mahoń", action: "Rąb", minutes: 60, effort: "hard", gives: ["hardwood"], min: 1, max: 2, needs: "axe" },
  driftwood: { name: "Drewno z morza", action: "Podnieś", minutes: 3, effort: "light", gives: ["wood"], min: 1, max: 1 },
  stone: { name: "Kamień", action: "Podnieś", minutes: 3, effort: "light", gives: ["stone"], min: 1, max: 1 },
  shell: { name: "Muszla", action: "Podnieś", minutes: 3, effort: "light", gives: ["shell"], min: 1, max: 1 },
  coconut: { name: "Kokos", action: "Podnieś", minutes: 3, effort: "light", gives: ["coconut"], min: 1, max: 1, regrowDays: 7 },
  chest: { name: "Skrzynia", action: "Otwórz", minutes: 10, effort: "light", gives: ["rope", "knife", "water"], min: 1, max: 1 },
  fish: { name: "Ławica ryb", action: "Łów", minutes: 60, effort: "light", gives: ["fish"], min: 1, max: 1, chance: 45, regrowDays: 6 },
  berryBush: { name: "Jagody", action: "Zbierz", minutes: 15, effort: "light", gives: ["berries"], min: 2, max: 3, regrowDays: 6 },
  leafPlant: { name: "Duże liście", action: "Zbierz", minutes: 15, effort: "light", gives: ["leaf"], min: 2, max: 3, regrowDays: 4 },
  vine: { name: "Liana", action: "Zerwij", minutes: 25, effort: "hard", gives: ["rope"], min: 1, max: 1, regrowDays: 6 },
  sailRoll: { name: "Zwój płótna", action: "Zabierz", minutes: 5, effort: "light", gives: ["sailcloth"], min: 1, max: 1 },
  tar: { name: "Smoła", action: "Zbierz", minutes: 15, effort: "light", gives: ["tar"], min: 1, max: 1 },
  urn: { name: "Urna", action: "Zajrzyj", minutes: 5, effort: "light", gives: ["rope", "tar", "torch"], min: 1, max: 1 },
  altar: { name: "Ołtarz", action: "Zabierz", minutes: 10, effort: "light", gives: ["obsidian"], min: 1, max: 1 },
  barrel: { name: "Beczka", action: "Otwórz", minutes: 5, effort: "light", gives: ["rope", "tar", "water"], min: 1, max: 1 },
  strongbox: { name: "Skrzynia kapitana", action: "Otwórz", minutes: 10, effort: "light", gives: ["compass"], min: 1, max: 1 },
  crate: { name: "Skrzynka wojskowa", action: "Otwórz", minutes: 5, effort: "light", gives: ["cannedFood", "cannedFood", "medkit"], min: 1, max: 1 },
  locker: { name: "Szafka oficera", action: "Otwórz", minutes: 10, effort: "light", gives: ["flashlight"], min: 1, max: 1 },
  motor: { name: "Silnik z ciężarówki", action: "Odkręć", minutes: 45, effort: "hard", gives: ["engine"], min: 1, max: 1 },
  goldChest: { name: "Skrzynia ze skarbem", action: "Otwórz", minutes: 5, effort: "light", gives: ["gold"], min: 8, max: 15 },
  airRack: { name: "Butla tlenowa", action: "Zabierz", minutes: 2, effort: "light", gives: ["airTank"], min: 1, max: 1 },
  divingGear: { name: "Płetwy nurka", action: "Zabierz", minutes: 2, effort: "light", gives: ["fins"], min: 1, max: 1 },
  timber: { name: "Belki z wraku", action: "Zabierz", minutes: 5, effort: "light", gives: ["hardwood"], min: 1, max: 2 },
};
