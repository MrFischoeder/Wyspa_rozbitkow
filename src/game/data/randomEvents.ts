import type { ItemId } from "./items";
import type { BiomeId } from "./zones";

export type RandomEventId = "treasureChest" | "wildAnimal" | "fruitTree" | "freshSpring";

export interface RandomEvent {
  id: RandomEventId;
  name: string;
  /** Szansa w procentach po każdym ruchu i szukaniu. */
  chance: number;
  /** Brak listy oznacza, że zdarza się wszędzie. */
  biomes?: BiomeId[];
  effect:
    | { kind: "oneOf"; items: ItemId[] }
    | { kind: "items"; id: ItemId; min: number; max: number }
    | { kind: "damage"; min: number; max: number }
    | { kind: "thirst"; amount: number };
}

export const randomEvents: readonly RandomEvent[] = [
  { id: "treasureChest", name: "Skrzynia na plaży", chance: 8, biomes: ["beach"], effect: { kind: "oneOf", items: ["rope", "knife", "water"] } },
  { id: "wildAnimal", name: "Dziki zwierzak", chance: 5, effect: { kind: "damage", min: 5, max: 19 } },
  { id: "fruitTree", name: "Drzewo owocowe", chance: 15, biomes: ["palm", "jungle", "meadow"], effect: { kind: "items", id: "berries", min: 2, max: 4 } },
  { id: "freshSpring", name: "Źródełko", chance: 10, biomes: ["waterfall", "jungle", "lake"], effect: { kind: "thirst", amount: 30 } },
];
