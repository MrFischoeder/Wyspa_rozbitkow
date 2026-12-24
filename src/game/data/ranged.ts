import type { ItemId } from "./items";

/** Broń, którą się strzela albo rzuca. Rzucana broń jest sama swoim pociskiem. */
export interface Shooter {
  ammo: ItemId;
  /** Siła trafienia przy pełnym naciągu. */
  power: number;
  /** Metry na sekundę i opadanie w metrach na sekundę do kwadratu, już po prostym odcinku. */
  speed: number;
  gravity: number;
  /** Sekundy do pełnego naciągu albo zamachu. Zero oznacza, że strzał ma zawsze pełną siłę. */
  pull: number;
  /** Sekundy do następnego strzału. */
  load: number;
  stamina: number;
  /** Zużycie samej broni przy strzale. */
  wear?: number;
  /** Tyle metrów pocisk leci prosto przy pełnym naciągu, a dopiero potem opada. */
  straight: number;
  /** Z tylu metrów celownik łapie cel. */
  aim: number;
  /** Lepsze pociski do tej samej broni. Gdy gracz je ma, idą pierwsze. */
  best?: { ammo: ItemId; power: number; uses: number };
  /** Co który strzał pęka jeden pocisk. Bez tego nie pęka żaden. */
  uses?: number;
  /** Lina: po rzucie broń sama wraca, ale nie leci dalej niż tyle metrów. */
  rope?: number;
  /** Działa też w wodzie. */
  water?: true;
  /** Pali się po upadku i straszy zwierzęta. */
  fire?: true;
}

export const shooters: Partial<Record<ItemId, Shooter>> = {
  bow: { ammo: "arrow", power: 44, speed: 38, gravity: 7, pull: 0.9, load: 0.5, stamina: 7, wear: 2, straight: 34, aim: 55, uses: 4, best: { ammo: "obsidianArrow", power: 66, uses: 8 } },
  crossbow: { ammo: "bolt", power: 72, speed: 50, gravity: 5, pull: 0, load: 2.6, stamina: 4, wear: 1.5, straight: 50, aim: 70, uses: 5 },
  spear: { ammo: "spear", power: 46, speed: 25, gravity: 9.8, pull: 0.6, load: 0.8, stamina: 12, straight: 18, aim: 30 },
  stickSpear: { ammo: "stickSpear", power: 27, speed: 22, gravity: 9.8, pull: 0.5, load: 0.7, stamina: 9, straight: 12, aim: 22 },
  bambooSpear: { ammo: "bambooSpear", power: 35, speed: 24, gravity: 9.8, pull: 0.6, load: 0.8, stamina: 11, straight: 16, aim: 27 },
  harpoon: { ammo: "harpoon", power: 58, speed: 20, gravity: 8, pull: 0.6, load: 1.4, stamina: 12, straight: 14, aim: 14, rope: 14, water: true },
  speargun: { ammo: "speargun", power: 85, speed: 27, gravity: 5, pull: 0, load: 2.4, stamina: 4, straight: 22, aim: 22, rope: 22, water: true },
  stone: { ammo: "stone", power: 14, speed: 25, gravity: 9.8, pull: 0.4, load: 0.6, stamina: 4, straight: 14, aim: 24 },
  stick: { ammo: "stick", power: 8, speed: 20, gravity: 9.8, pull: 0.4, load: 0.6, stamina: 3, straight: 9, aim: 16 },
  torch: { ammo: "torch", power: 16, speed: 17, gravity: 9.8, pull: 0.4, load: 0.8, stamina: 4, straight: 7, aim: 13, fire: true },
};

/** Włócznie, które rzucone z pokładu wracają na lince. */
export const spears: ReadonlySet<ItemId> = new Set(["spear", "stickSpear", "bambooSpear"]);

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

/** Broń z lepszymi pociskami, jeśli takie do niej są. */
export const upgraded = (shooter: Shooter): Shooter => ({ ...shooter, ...shooter.best });
/** Broń, z której leci taki pocisk, razem z siłą i wytrzymałością tego pocisku. */
export function shooterFor(itemId: ItemId): { by: ItemId; shooter: Shooter } | null {
  for (const [by, shooter] of Object.entries(shooters) as [ItemId, Shooter][]) {
    if (shooter.ammo === itemId) return { by, shooter };
    if (shooter.best?.ammo === itemId) return { by, shooter: upgraded(shooter) };
  }
  return null;
}
