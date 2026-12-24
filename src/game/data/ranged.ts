import type { ItemId } from "./items";

/** Broń, którą się strzela albo rzuca. Rzucana broń jest sama swoim pociskiem. */
export interface Shooter {
  ammo: ItemId;
  /** Siła trafienia przy pełnym naciągu. */
  power: number;
  /** Metry na sekundę i opadanie w metrach na sekundę do kwadratu. */
  speed: number;
  gravity: number;
  /** Sekundy do pełnego naciągu albo zamachu. Zero oznacza, że strzał ma zawsze pełną siłę. */
  pull: number;
  /** Sekundy do następnego strzału. */
  load: number;
  stamina: number;
  /** Zużycie samej broni przy strzale. */
  wear?: number;
  /** Szansa w procentach, że pocisk da się podnieść. */
  lasts: number;
  /** Lina: po rzucie broń sama wraca, ale nie leci dalej niż tyle metrów. */
  rope?: number;
  /** Działa też w wodzie. */
  water?: true;
  /** Pali się po upadku i straszy zwierzęta. */
  fire?: true;
}

export const shooters: Partial<Record<ItemId, Shooter>> = {
  bow: { ammo: "arrow", power: 44, speed: 30, gravity: 7, pull: 0.9, load: 0.5, stamina: 7, wear: 2, lasts: 75 },
  crossbow: { ammo: "bolt", power: 72, speed: 42, gravity: 5, pull: 0, load: 2.6, stamina: 4, wear: 1.5, lasts: 80 },
  spear: { ammo: "spear", power: 46, speed: 18, gravity: 9, pull: 0.6, load: 0.8, stamina: 12, lasts: 100 },
  harpoon: { ammo: "harpoon", power: 58, speed: 17, gravity: 8, pull: 0.6, load: 1.4, stamina: 12, lasts: 100, rope: 14, water: true },
  speargun: { ammo: "speargun", power: 85, speed: 27, gravity: 5, pull: 0, load: 2.4, stamina: 4, lasts: 100, rope: 22, water: true },
  stone: { ammo: "stone", power: 14, speed: 20, gravity: 9.8, pull: 0.4, load: 0.6, stamina: 4, lasts: 100 },
  stick: { ammo: "stick", power: 8, speed: 17, gravity: 9.8, pull: 0.4, load: 0.6, stamina: 3, lasts: 100 },
  torch: { ammo: "torch", power: 16, speed: 14, gravity: 9.8, pull: 0.4, load: 0.8, stamina: 4, lasts: 100, fire: true },
};

export const SHOOTING = {
  /** Część siły i prędkości przy samym dotknięciu przycisku. */
  weak: 0.4,
  /** Trafienie w stworzenie, które nie zauważyło gracza. */
  ambush: 2,
  /** Tyle minut pali się rzucona pochodnia i na tyle metrów odstrasza. */
  burns: 45, scares: 6,
  /** Najwięcej rzeczy, które mogą leżeć po strzałach. Najstarsze przepadają. */
  lying: 40,
  /** Tyle miejsc z rzeczami wyrzuconymi z plecaka mieści się w świecie. Te nigdy nie przepadają. */
  laid: 400,
  /** Gdy leży ich więcej niż tyle, odłamki i gałęzie układają się w stosy zamiast leżeć osobno. */
  loose: 250,
  /** Z tylu metrów gracz sam podnosi pocisk. */
  pick: 1.3,
  /** Z tylu metrów sięga po rzeczy, które sam położył. */
  reach: 1.7,
};
