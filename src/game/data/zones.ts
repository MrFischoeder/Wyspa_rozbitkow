import type { ItemId } from "./items";

export type BiomeId =
  | "beach" | "palm" | "jungle" | "rocks" | "waterfall" | "lake" | "hill"
  | "bamboo" | "mangrove" | "cave" | "meadow" | "canyon" | "cliff";
export type SearchKind = "food" | "materials";

export interface Zone {
  name: string;
  biome: BiomeId;
  description: string;
}

export interface Biome {
  /** Czy jest tu słodka woda, którą można pić. */
  freshWater: boolean;
  /** Szanse na znalezienie w procentach. Każdy zasób losowany jest osobno. */
  resources: Record<SearchKind, Partial<Record<ItemId, number>>>;
}

export const GRID_SIZE = 5;

/** Kolejność ma znaczenie: indeks = rząd * 5 + kolumna. */
export const zones: readonly Zone[] = [
  { name: "Plaża Rozbitków", biome: "beach", description: "Piaszczysta plaża, na której rozbiłeś się o brzeg. Woda lekko pluszcze o brzeg." },
  { name: "Palmowy Gaj", biome: "palm", description: "Gęsty las palmowy. Słychać szum liści na wietrze." },
  { name: "Skaliste Wybrzeże", biome: "rocks", description: "Wybrzeże pełne ostrych skał i głębokich basenów pływowych." },
  { name: "Plaża Wschodnia", biome: "beach", description: "Spokojna plaża z widokiem na wschód. Idealne miejsce na podziwianie wschodu słońca." },
  { name: "Zatoka Mew", biome: "beach", description: "Zatoka pełna ptaków morskich. Słychać ich charakterystyczne krzyki." },
  { name: "Dżungla Zachodnia", biome: "jungle", description: "Gęsta tropikalna dżungla. Bardzo wilgotna i pełna dziwnych dźwięków." },
  { name: "Centrum Wyspy", biome: "jungle", description: "Serce wyspy. Wysokie drzewa tworzą gęsty baldachim." },
  { name: "Wzgórze Widokowe", biome: "hill", description: "Najwyższy punkt wyspy. Stąd widać całe wybrzeże." },
  { name: "Bambusowy Las", biome: "bamboo", description: "Las bambusowy kołyszący się na wietrze. Bardzo uspokajający widok." },
  { name: "Namorzynowy Brzeg", biome: "mangrove", description: "Wybrzeże porośnięte namorzynami. Woda jest tutaj mętna." },
  { name: "Grota", biome: "cave", description: "Ciemna grota w skale. Słychać echo kapania wody." },
  { name: "Wodospad", biome: "waterfall", description: "Piękny wodospad z czystą, słodką wodą. Rajskie miejsce." },
  { name: "Łąka", biome: "meadow", description: "Otwarta przestrzeń porośnięta trawą i kwiatami." },
  { name: "Jezioro", biome: "lake", description: "Spokojne jezioro otoczone palmami. Widać w nim ryby." },
  { name: "Dżungla Wschodnia", biome: "jungle", description: "Gęsta dżungla pełna egzotycznych roślin i owoców." },
  { name: "Plaża Zachodnia", biome: "beach", description: "Szeroka plaża z drobnym piaskiem. Idealna do odpoczynku." },
  { name: "Korytarz Kamienny", biome: "rocks", description: "Wąskie przejście między skałami. Trzeba uważać na ostre krawędzie." },
  { name: "Taras Widokowy", biome: "hill", description: "Naturalny taras skalny z widokiem na ocean." },
  { name: "Pole Kwiatów", biome: "meadow", description: "Pole pełne kolorowych tropikalnych kwiatów." },
  { name: "Plaża Południowa", biome: "beach", description: "Najdłuższa plaża na wyspie. Ciągnie się przez kilkaset metrów." },
  { name: "Mangrowiec", biome: "mangrove", description: "Gęste namorzyny tworzące labirynt korzeni i kanałów." },
  { name: "Wąwóz", biome: "canyon", description: "Głęboki wąwóz z małym strumieniem na dnie." },
  { name: "Plażyczka", biome: "beach", description: "Mała, ukryta plaża. Spokojne i prywatne miejsce." },
  { name: "Skalne Baseny", biome: "rocks", description: "Naturalne baseny w skałach wypełnione czystą wodą morską." },
  { name: "Przylądek", biome: "cliff", description: "Stromy klif z zapierającym dech widokiem na ocean." },
];

export const biomes: Record<BiomeId, Biome> = {
  beach: { freshWater: false, resources: { food: { coconut: 30, fish: 20, shell: 40 }, materials: { wood: 40, stone: 30, shell: 50 } } },
  palm: { freshWater: false, resources: { food: { coconut: 60, berries: 30 }, materials: { wood: 70, leaf: 80 } } },
  jungle: { freshWater: false, resources: { food: { berries: 50, coconut: 20 }, materials: { wood: 60, leaf: 70, rope: 30 } } },
  rocks: { freshWater: false, resources: { food: { shell: 40, fish: 30 }, materials: { stone: 80, shell: 40 } } },
  waterfall: { freshWater: true, resources: { food: { water: 90, fish: 40 }, materials: { stone: 50 } } },
  lake: { freshWater: true, resources: { food: { water: 70, fish: 60 }, materials: { rope: 40, leaf: 50 } } },
  hill: { freshWater: false, resources: { food: { berries: 40 }, materials: { stone: 70, wood: 40 } } },
  bamboo: { freshWater: false, resources: { food: { berries: 30 }, materials: { wood: 90, rope: 60 } } },
  mangrove: { freshWater: false, resources: { food: { fish: 50, shell: 60 }, materials: { wood: 50, rope: 50 } } },
  cave: { freshWater: true, resources: { food: { water: 40 }, materials: { stone: 90 } } },
  meadow: { freshWater: false, resources: { food: { berries: 70 }, materials: { leaf: 60, rope: 40 } } },
  canyon: { freshWater: true, resources: { food: { water: 50 }, materials: { stone: 70 } } },
  cliff: { freshWater: false, resources: { food: {}, materials: { stone: 60 } } },
};

export function zoneAt(id: number): Zone {
  const zone = zones[id];
  if (!zone) throw new Error(`Nie ma strefy ${id}`);
  return zone;
}

export function biomeAt(id: number): Biome {
  return biomes[zoneAt(id).biome];
}

/** Sąsiednie pola bez skosów. */
export function isAdjacent(from: number, to: number): boolean {
  if (!zones[from] || !zones[to]) return false;
  const rows = Math.abs(Math.floor(from / GRID_SIZE) - Math.floor(to / GRID_SIZE));
  const columns = Math.abs((from % GRID_SIZE) - (to % GRID_SIZE));
  return rows + columns === 1;
}
