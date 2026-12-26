import { isEnglish } from "../../i18n/lang";

export type BiomeId = "beach" | "jungle" | "swamp" | "savanna" | "hills" | "mountains" | "volcano" | "glowwood";

/** Heks na mapie świata. Położenie w układzie osiowym: q na wschód, r na południowy wschód. */
export interface Zone {
  name: string;
  biome: BiomeId;
  /** Numer wyspy w `islands`. */
  island: number;
  /** Czego jest tu wyjątkowo dużo. */
  rich?: "hardwood" | "food";
  /** Źródło na plaży. Mają je wyspy bez dżungli, żeby rozbitek nie umarł tam z pragnienia. */
  spring?: boolean;
  /** Z ziemi sączy się tu ropa. */
  oil?: true;
  /** Posągi ludu wysp: strażnik z symbolami albo rząd kamiennych głów. */
  statues?: "tiki" | "moai";
  q: number;
  r: number;
}

/** Wyspy archipelagu. Każda ma coś, czego brakuje na innych. */
export const islands: readonly { name: string; about: string }[] = [
  { name: "Wyspa Rozbitków", about: "Największa. Są tu jaskinie i materiały na pierwszą tratwę." },
  { name: "Wyspa Mahoniowa", about: "Stary las z twardym drewnem na mocną tratwę." },
  { name: "Wyspa Jaguara", about: "Dżungla ze świątyniami, otoczona rafami. Najwięcej drzew kauczukowych." },
  { name: "Wyspa Fortów", about: "Hiszpańskie twierdze z płótnem na żagle. Tylko na jej suchych zboczach rośnie agawa." },
  { name: "Wyspa Bunkrów", about: "Daleka i zaminowana. Wojskowe zapasy i latarka." },
  { name: "Wyspa Żółwia", about: "Najbliższa. Tylko tu jest glina na piec, garnki i cegły, a do tego dużo kokosów i ryb." },
  { name: "Wyspa Ognia", about: "Wulkan z obsydianem, źródła ropy i las świecących grzybów." },
  { name: "Wyspa Pereł", about: "Ciepła laguna i namorzyny. Wokół są małże z perłami i wrak łodzi poławiaczy." },
  { name: "Wyspa Mgieł", about: "Wzgórza i góry daleko od domu. Dużo zwierzyny i jedyne żyły rudy żelaza." },
];

/** Wszystkie wyspy leżą na jednej siatce heksów. Położenie wysp to dawny, stały układ: nowa gra przesuwa całe wyspy (`layout.ts`). Mapa rośnie przez dopisanie heksu. Bok, za którym nic nie ma, to morze. */
export const everyZone: readonly Zone[] = [
  { name: "Plaża Rozbitków", biome: "beach", island: 0, q: -1, r: 0 },
  { name: "Centrum Wyspy", biome: "jungle", island: 0, q: 0, r: 0 },
  { name: "Zatoka Mew", biome: "beach", island: 0, statues: "tiki", q: 0, r: -1 },
  { name: "Wschodnia Sawanna", biome: "savanna", island: 0, q: 1, r: -1 },
  { name: "Zielone Wzgórza", biome: "hills", island: 0, statues: "tiki", q: 1, r: 0 },
  { name: "Plaża Południowa", biome: "beach", island: 0, q: 0, r: 1 },
  { name: "Zachodnie Bagna", biome: "swamp", island: 0, oil: true, q: -1, r: 1 },
  { name: "Mahoniowy Las", biome: "jungle", island: 1, rich: "hardwood", statues: "tiki", q: 3, r: -1 },
  { name: "Zatoka Cieśli", biome: "beach", island: 1, q: 4, r: -1 },
  { name: "Stary Bór", biome: "jungle", island: 1, rich: "hardwood", q: 3, r: 0 },
  { name: "Kamienne Schody", biome: "jungle", island: 2, statues: "tiki", q: -3, r: -1 },
  { name: "Gaj Węża", biome: "jungle", island: 2, q: -3, r: 0 },
  { name: "Port San Rafael", biome: "beach", island: 3, spring: true, q: -2, r: 3 },
  { name: "Przylądek Santa Cruz", biome: "savanna", island: 3, oil: true, statues: "tiki", q: -1, r: 3 },
  { name: "Betonowy Brzeg", biome: "beach", island: 4, statues: "tiki", q: 4, r: -5 },
  { name: "Las Min", biome: "jungle", island: 4, q: 4, r: -4 },
  { name: "Żółwia Plaża", biome: "beach", island: 5, rich: "food", spring: true, statues: "moai", q: 1, r: 2 },
  { name: "Wulkan Popielny", biome: "volcano", island: 6, q: 0, r: -4 },
  { name: "Szare Szczyty", biome: "mountains", island: 6, oil: true, statues: "tiki", q: 1, r: -4 },
  { name: "Świecący Las", biome: "glowwood", island: 6, q: 0, r: -3 },
  { name: "Perłowa Laguna", biome: "beach", island: 7, spring: true, statues: "tiki", q: 3, r: 2 },
  { name: "Namorzyny", biome: "swamp", island: 7, q: 2, r: 3 },
  { name: "Mgliste Wzgórza", biome: "hills", island: 8, statues: "tiki", q: -2, r: -3 },
  { name: "Skalny Grzbiet", biome: "mountains", island: 8, q: -3, r: -3 },
  // Dalej są tereny, które mają tylko większe wyspy (od wersji 0.128). Dawne światy ich nie znają, a kolejność jest w zapisie, więc nowe dopisuj na końcu.
  { name: "Mewi Cypel", biome: "beach", island: 0, spring: true, q: 1, r: -2 },
  { name: "Las Papug", biome: "jungle", island: 0, q: 2, r: -2 },
  { name: "Orla Góra", biome: "mountains", island: 0, q: 2, r: -1 },
  { name: "Wschodni Brzeg", biome: "beach", island: 0, spring: true, q: 2, r: 0 },
  { name: "Stara Dżungla", biome: "jungle", island: 0, q: 1, r: 1 },
  { name: "Wzgórza Cieśli", biome: "hills", island: 1, q: 2, r: 0 },
  { name: "Dębowa Plaża", biome: "beach", island: 1, spring: true, q: 2, r: 1 },
  { name: "Plaża Jaguara", biome: "beach", island: 2, spring: true, q: -4, r: 0 },
  { name: "Mokradła Kajmana", biome: "swamp", island: 2, q: -2, r: -1 },
  { name: "Gąszcz", biome: "jungle", island: 2, q: -4, r: 1 },
  { name: "Wzgórza Strażników", biome: "hills", island: 3, q: -1, r: 2 },
  { name: "Las Konkwistadorów", biome: "jungle", island: 3, q: -2, r: 4 },
  { name: "Złoty Piasek", biome: "beach", island: 3, spring: true, q: 0, r: 2 },
  { name: "Wzgórza Radarowe", biome: "hills", island: 4, q: 5, r: -5 },
  { name: "Czarne Bagno", biome: "swamp", island: 4, q: 3, r: -4 },
  { name: "Zardzewiała Plaża", biome: "beach", island: 4, spring: true, q: 5, r: -4 },
  { name: "Żółwi Gaj", biome: "jungle", island: 5, q: 2, r: 2 },
  { name: "Zatoka Żółwi", biome: "beach", island: 5, rich: "food", q: 1, r: 3 },
  { name: "Czarna Plaża", biome: "beach", island: 6, spring: true, q: -1, r: -3 },
  { name: "Dżungla Popiołów", biome: "jungle", island: 6, q: 1, r: -3 },
  { name: "Gaj Poławiaczy", biome: "jungle", island: 7, q: 3, r: 3 },
  { name: "Różowa Plaża", biome: "beach", island: 7, spring: true, q: 2, r: 2 },
  { name: "Słona Sawanna", biome: "savanna", island: 7, q: 4, r: 2 },
  { name: "Las we Mgle", biome: "jungle", island: 8, q: -3, r: -2 },
  { name: "Cicha Zatoka", biome: "beach", island: 8, spring: true, q: -2, r: -4 },
  { name: "Wietrzna Sawanna", biome: "savanna", island: 8, q: -4, r: -2 },
];
/** Tyle terenów miały wyspy przed powiększeniem. */
export const OLD_ZONES = 24;
/** Tereny obecnego świata: wszystkie albo tylko dawne. Zmienia je `placeIslands`, więc długości nigdy nie zapamiętuj przy wczytaniu modułu. */
export const zones: readonly Zone[] = everyZone.slice(0, OLD_ZONES);

/** `lush`: rośnie tu to, co w dżungli, i tyle samo jest jedzenia. Inaczej jak na plaży. */
export const biomes: Record<BiomeId, { name: string; freshWater: boolean; lush: boolean }> = {
  beach: { name: "plaża", freshWater: false, lush: false },
  jungle: { name: "dżungla", freshWater: true, lush: true },
  swamp: { name: "bagna", freshWater: true, lush: true },
  savanna: { name: "sawanna", freshWater: false, lush: false },
  hills: { name: "wzgórza", freshWater: true, lush: true },
  mountains: { name: "góry", freshWater: true, lush: true },
  // To samo słowo jest w adresach i odsyłaczach poradnika, więc nie może być w słowniku.
  volcano: { name: isEnglish() ? "volcano" : "wulkan", freshWater: false, lush: true },
  glowwood: { name: "świecący las", freshWater: true, lush: true },
};

/** Boki heksu po kolei, zgodnie z ruchem wskazówek zegara od wschodu. */
export const sides = ["wschód", "południowy wschód", "południowy zachód", "zachód", "północny zachód", "północny wschód"] as const;
const steps = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] as const;

export function zoneAt(id: number): Zone {
  const zone = zones[id];
  if (!zone) throw new Error(`Nie ma heksu ${id}`);
  return zone;
}

/** Heks za podanym bokiem albo null, gdy jest tam morze. */
export function neighborOf(id: number, side: number): number | null {
  const { q, r, island } = zoneAt(id), [dq, dr] = steps[side]!;
  // Wyspy przesuwają się osobno, więc sąsiadem jest tylko teren tej samej wyspy.
  const found = zones.findIndex((zone) => zone.island === island && zone.q === q + dq && zone.r === r + dr);
  return found === -1 ? null : found;
}

export function isAdjacent(from: number, to: number): boolean {
  return zones[from] !== undefined && zones[to] !== undefined && sides.some((_, side) => neighborOf(from, side) === to);
}

/** Czy na heksie jest jeziorko ze słodką wodą. */
/** Bagienne jezioro jest brudne, więc wody pitnej w nim nie ma. */
export const isMurky = (id: number): boolean => zoneAt(id).biome === "swamp";
/** Czy na terenie jest źródło wody, którą da się pić. */
export const hasCleanWater = (id: number): boolean => hasFreshWater(id) && !isMurky(id);
export const hasFreshWater = (id: number): boolean => biomes[zoneAt(id).biome].freshWater || zoneAt(id).spring === true;
/** Czy heks ma brzeg, przy którym da się budować tratwę i przybić. */
export const isCoastal = (id: number): boolean => sides.some((_, side) => neighborOf(id, side) === null);

/** Szerokość heksu w metrach. Wszystkie wyspy leżą na jednej ciągłej mapie. */
export const HEX = 600;
/** Przesunięcie całej wyspy na siatce heksów. */
export interface Shift { q: number; r: number }
/** Układ wysp nowej gry. `wide` to większe wyspy. */
export interface Layout { wide: boolean; /** Surowce rozdzielone między wyspy (od wersji 0.133). */ split?: true; /** Dodatkowe jaskinie z syfonami (od wersji 0.150). */ deep?: true; shifts: readonly Shift[]; /** Wspólna wyspa, z której nie da się jeszcze odpłynąć: jest na niej wszystko. */ shared?: true }
/** Surowce, po które w nowym świecie trzeba popłynąć: na której wyspie leżą. */
export const SPECIAL = { clay: 5, oil: 6, obsidian: 6, ore: 8, rubber: 2, agave: 3 } as const;
/** Czy na tym terenie jest surowiec, w którym specjalizuje się jedna z wysp. W dawnym świecie i na wspólnej wyspie jest wszędzie, a w świecie z wersji 0.128 osobno leży tylko glina. */
export const yields = (what: keyof typeof SPECIAL, id: number): boolean => !(what === "clay" ? placed?.wide : placed?.split) || placed?.shared === true || zoneAt(id).island === SPECIAL[what];
/** Czy w obecnym świecie surowce są rozdzielone między wyspy. */
export const isSplit = (): boolean => placed?.split === true && !placed.shared;
/** Czy w obecnym świecie są jaskinie z niższymi poziomami. */
export const hasNewCaves = (): boolean => placed?.deep === true;
interface Spot { x: number; z: number }

// Świat na raz jest jeden, więc układ wysp jest wspólny dla całej gry. Obiekty zostają te same, zmieniają się tylko liczby.
const centers: Spot[] = everyZone.map(() => ({ x: 0, z: 0 }));
/** Środek i promień morza oraz środki wysp w obecnym układzie. */
export const archipelago = { center: { x: 0, z: 0 } as Spot, radius: 0, islands: islands.map((): Spot => ({ x: 0, z: 0 })) };

let placed: Layout | null = null;
/** Obecny układ, żeby przekazać go procesowi w tle. */
export const currentLayout = () => placed;
/** Ustawia układ wysp, zanim powstanie świat. `null` to dawny, stały układ. */
export function placeIslands(layout: Layout | null): void {
  placed = layout;
  (zones as Zone[]).splice(0, Infinity, ...everyZone.slice(0, layout?.wide ? everyZone.length : OLD_ZONES));
  const middle = (list: readonly Spot[]): Spot => ({ x: list.reduce((sum, o) => sum + o.x, 0) / list.length, z: list.reduce((sum, o) => sum + o.z, 0) / list.length });
  zones.forEach((zone, id) => {
    const { q, r } = layout?.shifts[zone.island] ?? { q: 0, r: 0 };
    centers[id]!.x = (zone.q + q + (zone.r + r) / 2) * HEX;
    centers[id]!.z = (((zone.r + r) * Math.sqrt(3)) / 2) * HEX;
  });
  archipelago.islands.forEach((spot, island) => Object.assign(spot, middle(centers.filter((_, id) => zones[id]?.island === island))));
  const { center } = Object.assign(archipelago, { center: Object.assign(archipelago.center, middle(centers.slice(0, zones.length))) });
  // Dalej niż tyle metrów od środka archipelagu łódź nie popłynie.
  archipelago.radius = Math.max(...centers.slice(0, zones.length).map((o) => Math.hypot(o.x - center.x, o.z - center.z))) + 800;
}
placeIslands(null);

/** Środek heksu na mapie świata. Oś x to wschód, oś z to południe. */
export function zoneCenter(id: number): Spot {
  zoneAt(id);
  return { ...centers[id]! };
}
/** Ten sam środek jako obiekt, który nadąża za układem wysp. */
export const liveCenter = (id: number): Readonly<Spot> => centers[id]!;
/** Heks, którego środek jest najbliżej. Na lądzie to zawsze ten, na którym stoi gracz. */
export function zoneUnder({ x, z }: Spot): number {
  let best = 0, distance = Infinity;
  zones.forEach((_, id) => { const o = centers[id]!, d = (o.x - x) ** 2 + (o.z - z) ** 2; if (d < distance) { distance = d; best = id; } });
  return best;
}
