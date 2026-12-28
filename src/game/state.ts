import { firstAgave } from "./agave";
import type { Mode } from "./mode";
import type { Pin } from "./explore";
import type { LookId } from "./data/looks";
import type { Trade } from "./data/captives";
import type { Idle, Order } from "./data/crew";
import type { PreyId } from "./data/traps";
import type { MilestoneId } from "./data/milestones";
import type { RecipeId } from "./data/recipes";
import type { CropId } from "./data/crops";
import { CLOCK, MAX_STAT, START } from "./data/balance";
import { insideKey } from "./data/sites";
import { wreckKey } from "./data/wrecks";
import type { Ailment, ArmourSlot, ItemId } from "./data/items";
import type { BuildingId } from "./data/recipes";
import type { PackKind, StoreKind } from "./data/stores";
import type { WeatherId } from "./data/weather";
import type { PageId } from "./data/story";
import type { Make } from "./data/upkeep";
import { everyZone } from "./data/zones";
import { firstEruption } from "./eruption";
import type { Log } from "./hearth";
import type { EdgeKind } from "./plan";
import type { TopKind } from "./raftPlan";
import { firstStorm, type Roamer } from "./tides";
import { rollWeather } from "./weather";

export type Bin = "body" | "hand" | "belt" | "sheath";
export interface InventorySlot {
  id: ItemId;
  quantity: number;
  /** Zużycie narzędzia od 0 do 100. Brak oznacza nowe. */
  wear?: number;
  /** Lepsze narzędzie: z obsydianu albo z metalu, także wtedy, gdy zapas stanu już się starł. Leży zawsze w osobnym okienku. */
  make?: Make;
  /** Ile sztuk świeżego jedzenia przetrwało już jedną noc. Te zepsują się o następnym świcie. */
  old?: number;
  /** Osobne okienko, które gracz sam wydzielił, z numerem na tej liście. Nic się do niego nie dokłada. */
  apart?: number;
  /** Osobne okienko włożone do kieszeni kurtki (`body`) albo do worka w lewej ręce (`hand`), patrz `bins.ts`. */
  bin?: Bin;
  /** Ile z tych naczyń ma w sobie brudną wodę. Nowe rozlanie liczy `brand` po każdej czynności. */
  foul?: number;
  /** To duże narzędzie wisi na plecach. Takie miejsce jest jedno i nie zajmuje plecaka. */
  back?: true;
  /** Tę sztukę z kilku takich samych gracz ma w ręce. Liczy się tylko, dopóki rzecz jest trzymana. */
  held?: true;
}

export interface Position {
  x: number;
  z: number;
  /** Piętro domu, na którym stoi gracz. Brak oznacza ziemię albo parter. */
  level?: 0 | 1 | 2 | 3;
}

/** Ubranie, pancerz i sprzęt na sobie. Nie zajmują miejsca w plecaku. */
export type Worn = Partial<Record<ArmourSlot, InventorySlot>>;

/** Coś dla każdego z czterech poziomów domu, od parteru. */
export type Floors<T> = [T, T, T, T];
/** Schody albo drabina na wyższy poziom: pole i kierunek, w którym prowadzą schody, a przy drabinie ściana, o którą stoi. */
export interface Rise { cell: number; way: number; ladder?: true }
/** Plan domu na siatce pól, patrz `plan.ts`. */
export type OtherMaterial = "palm" | "bamboo" | "brick";
export interface HousePlan {
  rooms: Floors<number[]>;
  /** Tylko krawędzie inne niż zwykle, czyli ściana na zewnątrz i przejście między pokojami. */
  edges: Floors<Record<string, EdgeKind>>;
  /** Jak się wchodzi z danego poziomu wyżej. Na ostatnim zawsze null. */
  stairs: Floors<Rise | null>;
  /** Krawędzie, za którymi stoi sąsiedni dom, jako "poziom:krawędź". Pilnuje ich `joining.ts`. */
  joints?: string[];
  /** Z czego mają powstać ściany i podłogi. Brak oznacza deski. */
  material?: OtherMaterial;
}

export interface House {
  place: Place;
  plan: HousePlan;
  /** Nazwy gotowych części. */
  built: string[];
  /** Z czego są gotowe części, które nie są z desek. */
  made?: Record<string, OtherMaterial>;
}

/** Miejsce budowli na mapie świata. Kąt w radianach, `zone` to heks, na którym stoi. */
export interface Place extends Position {
  zone: number;
  turn: number;
}

/** Roślina w grządce. */
export interface Crop {
  kind: CropId;
  /** Ile dobrych dni już ma za sobą. */
  grown: number;
  watered: boolean;
  compost?: boolean;
}

export interface Building extends Place {
  id: BuildingId;
  /** Porcje wody w zbieraczu albo studni. */
  water?: number;
  /** Prąd w akumulatorze panelu, 0-100. */
  power?: number;
  /** Co rośnie w grządce. */
  crop?: Crop;
  /** Ułożone, ale jeszcze nierozpalone ognisko, trójnóg albo kuchnia. */
  cold?: true;
  /** Ile drewna zostało w ognisku (`HEARTH`). Bez tej liczby jest pełne. */
  fuel?: number;
  /** Co leży w ogniu, w kawałkach (`pileIn` w `hearth.ts`). */
  pile?: Partial<Record<Log, number>>;
  /** Garnek stojący na ogniu albo wiszący na trójnogu. */
  pot?: Kettle;
  /** Skóry na stojaku i po ilu suchych dniach. */
  hides?: { count: number; dried: number };
  /** Stan pułapki. */
  trap?: TrapState;
  /** Ile uderzeń przyjęła już palisada albo brama. */
  hurt?: number;
}
/** Garnek na ogniu: najpierw składniki, potem danie, które dochodzi (`left` minut), a na końcu gotowe czeka. */
export interface Kettle { inside: { id: ItemId; quantity: number }[]; dish?: { id: ItemId; count: number }; left?: number }
/** Ile zdobyczy pułapka jeszcze wytrzyma, czy ma przynętę i co w niej siedzi od którego dnia. */
export interface TrapState { left: number; bait?: true; prey?: PreyId; since?: number }

/** Najazd kanibali na bazę. */
export interface Raid {
  /** Dzień, w którym zauważono łodzie, i heks z bazą. */
  day: number;
  zone: number;
  phase: "coming" | "ashore";
  /** Ile minut do lądowania albo do odpłynięcia. */
  left: number;
  size: number;
  /** Gracz broni bazy sam. */
  seen?: true;
  /** Kogo gonią (numer z `captives`) i czy już go złapali. */
  runaway?: number;
  caught?: true;
  /** Co już zabrali. */
  loot: InventorySlot[];
}

/** Ktoś, kto pracuje w bazie za jedzenie i dach nad głową. */
export interface Worker {
  /** Numer z `captives`. */
  who: number;
  job: Trade | null;
  /** Co robi w warsztacie. */
  order?: Order;
  /** Dzień, od którego jest na miejscu. */
  from: number;
  /** Ile dni z rzędu czegoś mu brakuje i czego. */
  sulk: number;
  why?: "food" | "roof" | "bed";
  /** Dlaczego nie ma co robić. */
  idle?: Idle;
  /** Co zrobił dzisiaj. */
  made: InventorySlot[];
}

/** Kosz albo skrzynia z zawartością. */
export interface Store extends Place {
  kind: StoreKind;
  items: InventorySlot[];
  /** Łóżko: który pracownik w nim śpi (numer z `captives`). */
  owner?: number;
  /** Łóżko gracza. Pracownicy go nie zajmują. */
  mine?: true;
  /** Skrzynia w kontenerze ze sztormu: o świcie tego dnia zabiorą ją fale, chyba że gracz ją przestawi. */
  washed?: number;
}

/** Plan tratwy na siatce pól, patrz `raftPlan.ts`. */
export interface RaftPlan {
  deck: number[];
  /** Pola pokładu wzmocnione twardym drewnem i smołą. */
  strong: number[];
  /** Pola pokładu z bambusa zamiast z kłód. */
  bamboo?: number[];
  /** Pola z kadłubem łodzi: gładkim, lekkim i mocnym. */
  shell?: number[];
  /** Co stoi na polach pokładu. */
  tops: Record<number, TopKind>;
  /** Dłubanka z pływakiem, a nie tratwa z pól. */
  canoe?: true;
}

/** Tratwa, także niedokończona. Podczas żeglugi jej miejsce na brzegu jest nieaktualne. */
export interface Raft extends Place {
  plan: RaftPlan;
  /** Nazwy gotowych części. */
  built: string[];
  /** Stan kadłuba. Rośnie razem z pokładem. */
  hull: number;
  /** Paliwo w baku, w minutach pracy silnika. */
  fuel?: number;
  /** Zapakowany zapas na powrót do domu, w sytości. */
  food: number;
  /** Ile segmentów masztu ciągnie na linie. Brak oznacza, że żadnego. */
  tow?: number;
  /** Zdjęte plecaki, które leżą na pokładzie, dopóki gracz nosi butle. */
  packs?: { kind: PackKind; items: InventorySlot[] }[];
  /** Ktoś teraz nią płynie. Ustawia to tylko serwer wspólnej wyspy. */
  crew?: true;
  /** Zawartość skrzyń na pokładzie. Tonie razem z tratwą. */
  cargo: InventorySlot[];
}

/** Gracz pod wodą. Jego miejsce przy wraku jest w `position`. */
export interface Dive {
  /** Wrak albo kwadrat dna, w którym jest teraz nurek. Miejsce nurka to zwykłe `position` na mapie. */
  wreck: number;
  /** Wysokość względem powierzchni, pod wodą ujemna. */
  y: number;
  /** Ile sekund wystarczy jeszcze wdech. Bez powietrza lekko ujemne, zanim gracz straci zdrowie. */
  breath: number;
  /** Nurek ma głowę w powietrzu, które zostało w zatopionym statku. */
  air?: true;
}

/** Strzała, kamień albo rzucona broń, która leży na ziemi, albo rzeczy wyrzucone z plecaka. */
export interface Dropped {
  itemId: ItemId;
  site: number | null;
  x: number;
  y: number;
  z: number;
  wear?: number;
  make?: Make;
  /** Ile sztuk gracz tu położył. Brak oznacza jedną rzecz po strzale. */
  quantity?: number;
  /** Ile z tych sztuk przetrwało już jedną noc. */
  old?: number;
  /** Ile porcji wody stoi w tych naczyniach. */
  filled?: { water?: number; dirtyWater?: number };
  /** W którą stronę leży pień. */
  turn?: number;
  /** Ile minut będzie się jeszcze palić rzucona pochodnia. */
  burns?: number;
}

export interface Hunted { id: number; hurt: number; day: number }

/** Kontener na plaży: gdzie stoi, po której burzy i którego dnia o świcie zabiorą go fale. */
export interface Ashore { zone: number; x: number; z: number; turn: number; storm: number; goes: number }

/** Cały stan gry. Zwykłe dane, które można zapisać jako JSON. */
export interface GameState {
  /** Ziarno wyspy. Nie zmienia się w trakcie gry. */
  seed: number;
  /** Położenie wysp wynika z seeda. Brak oznacza dawny, stały układ. */
  scattered?: true;
  /** Nacięte kauczukowce: heks, numer drzewa i chwila, od której kapie sok. */
  taps?: { zone: number; id: number; at: number }[];
  /** Większe wyspy. Brak oznacza świat sprzed wersji 0.128, który zostaje przy swoich. */
  wide?: true;
  /** Surowce rozdzielone między wyspy. Brak oznacza świat sprzed wersji 0.133. */
  split?: true;
  /** Dodatkowe jaskinie z niższymi poziomami. Brak oznacza świat sprzed wersji 0.150. */
  deep?: true;
  /** Bieżący stan generatora losowego. */
  rng: number;
  status: "playing" | "won" | "lost";
  day: number;
  /** Godzina w minutach od północy, od 0 do 1440. Numer dnia zmienia się o świcie. */
  minute: number;
  zone: number;
  /** Jaskinia albo ruiny, w których jest gracz. Null oznacza, że stoi na heksie. */
  site: number | null;
  /** Numer łodzi, którą płynie gracz. Null oznacza stały ląd. Na morzu `zone` to ostatni odwiedzony heks. */
  sailing: number | null;
  /** Nurkowanie przy wraku. Łódź czeka wtedy na górze, więc `sailing` dalej ją wskazuje. */
  dive: Dive | null;
  /** Ile sekund powietrza zostało w otwartej butli. */
  air: number;
  /** Ile minut będzie się jeszcze palić zapalona pochodnia. */
  light: number;
  /** Ile minut będzie jeszcze świecić bateria włożona do latarki. */
  charge: number;
  /** Broń albo światło w ręce. Ręka jest jedna. */
  hand: ItemId | null;
  /** Lewa ręka: światło albo tarcza. */
  offhand: ItemId | null;
  /** Pancerz na sobie. Brak oznacza, że gracz nic nie nosi. */
  worn?: Worn;
  /** Gracz płynie wpław po morzu. */
  swimming: boolean;
  /** Zalany tunel w jaskini albo bunkrze: ile sekund zostało wdechu i czy nad głową jest tylko skała. */
  tunnel: { breath: number; under: boolean } | null;
  /** Zwierzę już tej nocy dopadło śpiącego. Spłoszone nie wróci do niego przed świtem. */
  bitten: boolean;
  /** Gdzie jest gracz: na mapie świata, a we wnętrzu i pod wodą względem środka tego miejsca. Null, gdy miejsce ma dopiero wskazać świat. */
  position: Position | null;
  discovered: boolean[];
  health: number;
  /** Wskaźniki zmieniają się z czasem, więc bywają ułamkowe. Zdrowie też, gdy gracz głoduje. */
  hunger: number;
  thirst: number;
  /** Siły postaci. Spadają zawsze, a przy pracy szybciej. */
  stamina: number;
  inventory: InventorySlot[];
  weather: WeatherId;
  /** Dzień najbliższej burzy i ile burz już przeszło. Od ich liczby zależy, co i gdzie leży na plażach. */
  stormDay: number;
  storms: number;
  /** Dzień, w którym minęła ostatnia burza. Od niego zależy, które kontenery jeszcze leżą, patrz `crates.ts`. */
  stormed?: number;
  /** Miejsca kontenerów ze sztormu, które mapa już ustawiła. Fale zabiorą stąd wszystko, także rzeczy gracza. */
  ashore?: Ashore[];
  /** Pogoda na jutro, jeśli gracz usłyszał ją przez radio. */
  forecast?: WeatherId;
  /** Kratki mapy, które gracz już widział (`explore.ts`). Bez tego pola mapa zna całe odwiedzone heksy. */
  seen?: number[];
  /** Plany podziemi: poznane kratki wnętrza o danym numerze, zapisane tak jak `seen`. */
  caves?: Record<number, number[]>;
  /** Znaki, które gracz sam postawił na mapie. */
  pins?: Pin[];
  /** Znacznik palisady narysowany na ziemi: miejsca, w których gracz chce wkopać pale. */
  fencePlan?: { x: number; z: number; turn: number }[];
  /** Czy gracz zna z radia całą mapę. */
  charted?: boolean;
  /** Numery rzeczy zabranych lub ściętych na mapie, osobno dla każdego heksu i wnętrza, patrz `placeKey`. */
  gathered: Record<number, number[]>;
  /** Zebrane jedzenie, które odrośnie podanego dnia. Do tego czasu jest też w `gathered`. */
  regrowing: { zone: number; id: number; day: number; /** Roślina, która wyrośnie w nowym miejscu, a nie w starym. */ kind?: Roamer; /** Dzień, w którym krzak będzie już pełny. */ full?: number }[];
  /** Rośliny, które wyrosły w nowych miejscach. Gdzie rosną, liczy `world/finds.ts` z numeru, a `sprouted` to numer następnej. */
  sprouts: { zone: number; id: number; kind: Roamer; /** Dzień, w którym krzak będzie już pełny. */ full?: number }[];
  sprouted: number;
  /** Ile razy użyto strzał i bełtów od ostatniego, który pękł. */
  shotWear: Partial<Record<ItemId, number>>;
  /** Erupcje, po których leżą jeszcze obsydianowe skały: numer na liście i dzień. */
  eruptions: { id: number; day: number }[];
  /** Tylko na wspólnej wyspie: ile osób naprawdę tu ostatnio grało. */
  castaways?: number;
  /** Podziemia, w których ktoś teraz jest. Ustawia to tylko serwer wspólnej wyspy. */
  occupied?: number[];
  /** Tylko na wspólnej wyspie: ile razy więcej jest jedzenia niż dla jednej osoby. Pierwszy jest dzisiejszy dzień, dalej poprzednie. */
  plenty?: number[];
  /** Ranne i pokonane stworzenia z miejsc jak w `gathered`. `day` to dzień, od którego stworzenie znów jest zdrowe. */
  hunted: Record<number, Hunted[]>;
  /** Zrobione kroki milowe. Odkrywają receptury. */
  milestones: MilestoneId[];
  /** Rzeczy ułożone już kiedyś na siatce craftingu: dalej robi się je prosto z księgi. */
  mastered: RecipeId[];
  /** Stosunki z osadą na Wyspie Ognia. `gave` i `fed` to dzień ostatniego daru i ostatniej gościny. */
  tribe: { trust: number; met: boolean; angry: boolean; gave?: number; fed?: number; market?: { day: number; bought: Record<number, number>; earned: number } };
  /** Wykupieni jeńcy, numery z `captives`. */
  freed: number[];
  /** Wolni ludzie, którzy mieszkają i pracują w bazie gracza. */
  crew: Worker[];
  /** Najazd, który właśnie trwa, i za ile minut będzie następny. Brak drugiego oznacza, że nikt jeszcze nie wie o bazie. */
  raid?: Raid;
  raidIn?: number;
  /** Tratwy gracza. */
  boats: Raft[];
  /** Budowle działają tylko w pobliżu, patrz `isNear`. */
  buildings: Building[];
  /** Domy gracza, także niedokończone. */
  houses: House[];
  /** Pojemniki stojące na mapie. */
  stores: Store[];
  /** Pociski i rzucona broń, które leżą na ziemi. */
  dropped: Dropped[];
  /** Ciężka rzecz niesiona w obu rękach. */
  carrying: ItemId | null;
  /** Znalezione strony dziennika, w kolejności znajdowania. */
  journal: PageId[];
  /** Serce Góry: przy graczu albo oddane górze. Brak oznacza, że leży w sejfie. */
  heart?: "carried" | "returned";
  /** Za ile minut wybuchnie wulkan. Zero i mniej oznacza, że właśnie wybucha, a brak, że śpi na zawsze. */
  volcano?: number;
  /** Ilu rozbitków zginęło już przed obecnym. Brak oznacza, że śmierć kończy grę. */
  heirs?: number;
  /** Tryb gry. Brak oznacza grę sprzed wyboru trybu. */
  mode?: Mode;
  /** Wygląd rozbitka. Brak oznacza, że gracz jeszcze nie wybrał. */
  look?: LookId;
  /** Krwawienie i jad: ile minut jeszcze potrwają. */
  ailments?: Partial<Record<Ailment, number>>;
  /** Ile minut działa jeszcze ciepły posiłek. */
  hearty?: number;
  /** Segmenty masztu z zatopionej tratwy, którym świat ma jeszcze wskazać miejsce na brzegu. */
  adrift?: number;
  stats: { itemsCrafted: number; distanceTraveled: number; foodEaten: number };
}

const AT_SEA = 1000;
/** Numer miejsca, w którym jest gracz: heks, wnętrze, morze albo wrak. */
export const placeKey = ({ zone, site, sailing, dive }: Pick<GameState, "zone" | "site" | "sailing" | "dive">) => (dive ? wreckKey(dive.wreck) : sailing !== null ? AT_SEA : site === null ? zone : insideKey(site));

export function newGame(seed: number): GameState {
  const { weather, rng } = rollWeather(seed >>> 0);
  return {
    seed: seed >>> 0,
    scattered: true,
    wide: true,
    split: true,
    deep: true,
    rng,
    status: "playing",
    day: 1,
    minute: CLOCK.dawn,
    zone: START.zone,
    site: null,
    sailing: null,
    dive: null,
    air: 0,
    light: 0,
    charge: 0,
    hand: null,
    offhand: null,
    swimming: false,
    tunnel: null,
    bitten: false,
    position: null,
    discovered: everyZone.map((_, id) => id === START.zone),
    seen: [],
    health: MAX_STAT,
    hunger: MAX_STAT,
    thirst: MAX_STAT,
    stamina: MAX_STAT,
    inventory: START.items.map((slot) => ({ ...slot })),
    weather,
    stormDay: firstStorm(seed >>> 0),
    storms: 0,
    milestones: [], mastered: [],
    tribe: { trust: 0, met: false, angry: false },
    freed: [],
    crew: [],
    gathered: {},
    regrowing: [],
    sprouts: firstAgave(seed >>> 0),
    sprouted: 0,
    shotWear: {},
    eruptions: [],
    hunted: {},
    boats: [],
    buildings: [],
    houses: [],
    stores: [],
    dropped: [], carrying: null,
    journal: [],
    volcano: firstEruption(seed >>> 0),
    stats: { itemsCrafted: 0, distanceTraveled: 0, foodEaten: 0 },
  };
}
