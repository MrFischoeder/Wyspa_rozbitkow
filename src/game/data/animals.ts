import type { BiomeId } from "./zones";

export type AnimalId = "boar" | "panther";

export interface Animal {
  name: string;
  icon: string;
  /** Szansa w procentach, że podejdzie nocą do kogoś, kto śpi bez żadnej ochrony. */
  chance: number;
  minDamage: number;
  maxDamage: number;
}

export const animals: Record<AnimalId, Animal> = {
  boar: { name: "Dzik", icon: "🐗", chance: 45, minDamage: 12, maxDamage: 22 },
  panther: { name: "Pantera", icon: "🐆", chance: 70, minDamage: 20, maxDamage: 35 },
};

/** Kto grasuje nocą w danym miejscu. */
export const nightAnimals: Record<BiomeId, AnimalId> = { beach: "boar", savanna: "boar", hills: "boar", swamp: "boar", jungle: "panther", mountains: "panther", volcano: "panther", glowwood: "panther" };

/** Mnożniki ochrony. Ognisko razem ze schronieniem chroni całkowicie. */
export const PROTECTION = {
  campfireChance: 0.35,
  shelterChance: 0.6,
  /** Przez ściany z liści coś czasem się przedrze. */
  palmHouseChance: 0.12,
  /** Pochodnia albo latarka w ręce czuwającego gracza. */
  lightChance: 0.4,
  /** Kto nocą chodzi, ten zwraca na siebie uwagę częściej niż śpiący. */
  awakeFactor: 1.5,
  /** Przez ściany szałasu zwierzę rani słabiej. */
  shelterDamage: 0.5,
};
