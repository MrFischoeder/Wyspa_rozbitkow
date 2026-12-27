import type { Effort } from "./balance";
import type { LockId } from "./locks";
import type { ItemId } from "./items";
import type { FoundBox, StoreKind } from "./stores";

/** Rzeczy na mapie, które można zabrać. */
export type NodeKind = "treeFungus" | "mooncapRing" | "gourdVine" | "palm" | "tree" | "mahogany" | "acacia" | "mangrove" | "copal" | "deadTree" | "giantMushroom" | "obsidianRock" | "fallenObsidian" | "oreVein" | "glowcap" | "driftwood" | "stone" | "shell" | "coconut" | "chest" | "fish" | "berryBush" | "leafPlant" | "vine"
  // Tylko we wnętrzach.
  | "sailRoll" | "tar" | "urn" | "altar" | "barrel" | "strongbox" | "crate" | "locker" | "motor" | "batteryBox" | "cableDrum" | "ironKey" | "captainKey" | "nest" | "oilSeep" | "washedCan" | "fuelDrum"
  // Fabuła: strony dziennika i sejf z Sercem Góry.
  | "helenaCase" | "tablet" | "friarBook" | "letter" | "report" | "fieldNotes" | "stationLog" | "heartSafe"
  // Przy wrakach na lądzie.
  | "suitcase" | "shipBox"
  // Leżą i rosną na ziemi.
  | "wreckCompressor" | "washedPlank" | "rubberTree" | "stickPile" | "bush" | "fallenFrond" | "fiberPlant" | "bambooClump" | "agavePlant" | "aloePlant" | "guacoPlant" | "redBerryBush" | "wolfBerryBush" | "mintPatch" | "plantainPatch" | "boleteRing" | "amanitaRing" | "firstAidBox" | "sewingBox" | "compassCase" | "mapCase" | "vestCase" | "armourStand" | "oldSack" | "reedBed" | "fallenLog" | "resinStump" | "clayPit" | "boulder" | "bananaPlant" | "mangoTree" | "pineapplePlant" | "wildPotato" | "wildCorn" | "toolbox" | "scrapPile" | "plating" | "fuelCan" | "wreckEngine" | "wiring" | "console" | "wreckPanel" | "wreckRadio"
  | "mastPart"
  // Przyczepione do wraków i kontenerów.
  | "tornPlate" | "hangingWire" | "cratePlate" | "crateDoor"
  // Tylko na dnie morza.
  | "goldChest" | "airRack" | "divingGear" | "timber" | "grouper" | "clam"
  | "sledgeChest" | "tankChest" | "harpoonChest" | "navyChest";

export interface GatherNode {
  name: string;
  /** Napis na przycisku akcji. */
  action: string;
  /** Ile to pracy: patrz `jobSeconds`. */
  work: number;
  effort: Effort;
  /** Jeden z podanych przedmiotów, wylosowany. */
  /** Bez tego narzędzia nic z tego nie będzie. */
  needs?: ItemId;
  /** Albo tym. */
  orNeeds?: ItemId;
  /** Wszystko spada na ziemię obok, a nie do plecaka. */
  spills?: true;
  gives: readonly ItemId[];
  /** Nic nie trafia do plecaka, a na ziemi zostaje ciężka rzecz do pchania. */
  leaves?: StoreKind;
  /** Skrzynia nie znika po otwarciu: zostaje taki pojemnik, a w nim to, czego gracz nie zmieścił. Tylko na lądzie: pod wodą i w podziemiach pojemników nie ma. */
  box?: FoundBox;
  /** Wskazówka, gdzie w tych podziemiach leży skarb. */
  hint?: true;
  /** Klucz do bramy w tych samych lochach. Nic nie trafia do plecaka. */
  key?: LockId;
  /** Strona dziennika. Która, mówi miejsce, patrz `story.ts`. */
  page?: true;
  /** Sejf z Sercem Góry. */
  heart?: true;
  /** Gracz dostaje po jednej sztuce wszystkiego z listy, a nie jedną wylosowaną. */
  all?: true;
  min: number;
  max: number;
  /** Co jeszcze przy okazji trafia do gracza, jeśli ma na to miejsce. */
  extra?: { id: ItemId; min: number; max: number };
  /** Szansa w procentach. Brak oznacza, że zawsze się udaje. Po porażce rzecz zostaje na mapie. */
  chance?: number;
  /** Po tylu dniach pojawia się znowu. Brak oznacza, że nie wraca. */
  regrowDays?: number;
  /** Ścięta roślina nie odrasta w tym samym miejscu. Po `regrowDays` dniach albo trochę później wyrasta nowa, gdzie indziej na tym samym heksie, więc nigdy nie ma ich tam więcej niż na początku. */
  roams?: true;
}

/** Wszystko, co się rąbie i co zostawia pień. */
export const treeKinds: ReadonlySet<string> = new Set(["palm", "tree", "mahogany", "acacia", "mangrove", "copal", "deadTree", "giantMushroom"]);

/** Drzewa i głazy nigdy nie odrastają. Mała tratwa potrzebuje około 14 kłód, czyli siedmiu pni z trzech drzew. Pierwsze narzędzia powstają z patyków, włókien i kamieni, które zbiera się rękami. */
export const gatherNodes: Record<NodeKind, GatherNode> = {
  palm: { name: "Palma", action: "Rąb", work: 35, effort: "hard", gives: ["trunk"], min: 1, max: 1, needs: "axe", spills: true, extra: { id: "leaf", min: 4, max: 6 } },
  tree: { name: "Drzewo", action: "Rąb", work: 45, effort: "hard", gives: ["trunk"], min: 2, max: 3, needs: "axe", spills: true, extra: { id: "branch", min: 2, max: 3 } },
  mahogany: { name: "Mahoń", action: "Rąb", work: 60, effort: "hard", gives: ["hardwood"], min: 2, max: 3, needs: "axe", spills: true },
  acacia: { name: "Akacja", action: "Rąb", work: 40, effort: "hard", gives: ["trunk"], min: 1, max: 2, needs: "axe", spills: true, extra: { id: "branch", min: 2, max: 3 } },
  mangrove: { name: "Namorzyn", action: "Rąb", work: 40, effort: "hard", gives: ["trunk"], min: 1, max: 2, needs: "axe", spills: true, extra: { id: "bark", min: 1, max: 2 } },
  copal: { name: "Kopalowiec", action: "Rąb", work: 45, effort: "hard", gives: ["trunk"], min: 2, max: 3, needs: "axe", spills: true, extra: { id: "resin", min: 0, max: 1 } },
  deadTree: { name: "Spalone drzewo", action: "Rąb", work: 25, effort: "hard", gives: ["charcoal"], min: 2, max: 3, needs: "axe", spills: true },
  giantMushroom: { name: "Olbrzymi grzyb", action: "Rąb", work: 25, effort: "hard", gives: ["bark"], min: 3, max: 4, needs: "axe", spills: true, extra: { id: "fiber", min: 2, max: 4 } },
  // Bogactwa Wyspy Ognia.
  fallenObsidian: { name: "Skała z wulkanu", action: "Odłup", work: 40, effort: "hard", gives: ["obsidian"], min: 2, max: 4, needs: "hammer", orNeeds: "pickaxe", spills: true },
  obsidianRock: { name: "Obsydian", action: "Rozbij", work: 45, effort: "hard", gives: ["obsidian"], min: 1, max: 2, needs: "pickaxe", orNeeds: "sledge", spills: true },
  oreVein: { name: "Ruda żelaza", action: "Rozbij", work: 45, effort: "hard", gives: ["scrap"], min: 3, max: 5, needs: "pickaxe", orNeeds: "sledge", spills: true },
  glowcap: { name: "Świecące grzybki", action: "Zbierz", work: 10, effort: "light", gives: ["compost"], min: 1, max: 2, regrowDays: 6 },
  driftwood: { name: "Drewno z morza", action: "Podnieś", work: 3, effort: "light", gives: ["stick"], min: 3, max: 4 },
  stone: { name: "Kamień", action: "Podnieś", work: 3, effort: "light", gives: ["stone"], min: 1, max: 1 },
  shell: { name: "Muszla", action: "Podnieś", work: 3, effort: "light", gives: ["shell"], min: 1, max: 1 },
  coconut: { name: "Kokos", action: "Podnieś", work: 3, effort: "light", gives: ["coconut"], min: 1, max: 1 },
  chest: { name: "Skrzynia", action: "Otwórz", work: 10, effort: "light", gives: ["rope", "knife", "bottle"], min: 1, max: 1, box: "oldChest" },
  fish: { name: "Ławica ryb", action: "Łów", work: 60, effort: "light", gives: ["fish"], min: 1, max: 1, chance: 45, regrowDays: 6 },
  berryBush: { name: "Jagody", action: "Zbierz", work: 15, effort: "light", gives: ["berries"], min: 2, max: 3, regrowDays: 7, roams: true },
  leafPlant: { name: "Duże liście", action: "Zbierz", work: 15, effort: "light", gives: ["leaf"], min: 3, max: 5, regrowDays: 4 },
  vine: { name: "Liana", action: "Zerwij", work: 25, effort: "hard", gives: ["vine"], min: 3, max: 4, regrowDays: 6, roams: true },
  washedPlank: { name: "Deski z morza", action: "Podnieś", work: 4, effort: "light", gives: ["plank"], min: 1, max: 2 },
  stickPile: { name: "Patyki", action: "Zbierz", work: 8, effort: "light", gives: ["stick"], min: 2, max: 4 },
  /** Krzaków jest pełno, więc gałązek na ognisko nigdy nie zabraknie. */
  bush: { name: "Krzak", action: "Połam", work: 16, effort: "light", gives: ["stick"], min: 2, max: 3, regrowDays: 7, roams: true },
  fallenFrond: { name: "Liść palmowy", action: "Podnieś", work: 3, effort: "light", gives: ["leaf"], min: 1, max: 1 },
  fiberPlant: { name: "Włóknista trawa", action: "Zbierz", work: 10, effort: "light", gives: ["fiber"], min: 4, max: 6, regrowDays: 4 },
  vestCase: { name: "Skrzynia z kamizelką", action: "Otwórz", work: 10, effort: "light", gives: ["kevlar"], min: 1, max: 1, box: "crate" },
  armourStand: { name: "Zbroja konkwistadora", action: "Zdejmij", work: 15, effort: "light", gives: ["cuirass", "morion"], all: true, min: 1, max: 1 },
  oldSack: { name: "Stary worek", action: "Weź", work: 5, effort: "light", gives: ["sack"], min: 1, max: 1 },
  aloePlant: { name: "Aloes", action: "Zerwij", work: 10, effort: "light", gives: ["aloe"], min: 1, max: 2, regrowDays: 5, roams: true },
  guacoPlant: { name: "Guako", action: "Zerwij", work: 10, effort: "light", gives: ["guaco"], min: 1, max: 2, regrowDays: 5, roams: true },
  redBerryBush: { name: "Czerwone jagody", action: "Zbierz", work: 12, effort: "light", gives: ["redBerries"], min: 2, max: 4, regrowDays: 7, roams: true },
  wolfBerryBush: { name: "Wilcze jagody", action: "Zbierz", work: 12, effort: "light", gives: ["darkBerries"], min: 2, max: 3, regrowDays: 7, roams: true },
  mintPatch: { name: "Mięta", action: "Zerwij", work: 8, effort: "light", gives: ["mint"], min: 2, max: 4, regrowDays: 5, roams: true },
  gourdVine: { name: "Tykwy", action: "Zbierz", work: 12, effort: "light", gives: ["gourd"], min: 1, max: 2, regrowDays: 28 },
  plantainPatch: { name: "Babka", action: "Zerwij", work: 8, effort: "light", gives: ["plantain"], min: 2, max: 4, regrowDays: 5, roams: true },
  boleteRing: { name: "Brązowe grzyby", action: "Zbierz", work: 8, effort: "light", gives: ["bolete"], min: 1, max: 3, regrowDays: 6, roams: true },
  amanitaRing: { name: "Czerwone grzyby", action: "Zbierz", work: 8, effort: "light", gives: ["amanita"], min: 1, max: 2, regrowDays: 6, roams: true },
  // Rośnie na pniu, dopóki drzewo stoi. Ścięte drzewo zrzuca go na ziemię i nowy już tam nie wyrośnie.
  treeFungus: { name: "Lakownica na pniu", action: "Odetnij", work: 12, effort: "light", gives: ["reishi"], min: 1, max: 2, regrowDays: 8 },
  // Tylko w jaskiniach.
  mooncapRing: { name: "Księżycowe grzyby", action: "Zbierz", work: 8, effort: "light", gives: ["mooncap"], min: 1, max: 2, regrowDays: 6 },
  firstAidBox: { name: "Skrzynka z lekami", action: "Otwórz", work: 8, effort: "light", gives: ["bandage", "pills", "pills", "antidote", "medkit"], min: 1, max: 2, box: "firstAidBox" },
  sewingBox: { name: "Pudełko z przyborami do szycia", action: "Weź", work: 6, effort: "light", gives: ["sewingKit"], min: 1, max: 2, extra: { id: "thread", min: 2, max: 4 } },
  compassCase: { name: "Kompas z mostka", action: "Weź", work: 6, effort: "light", gives: ["compass"], min: 1, max: 1 },
  mapCase: { name: "Zwinięta mapa", action: "Weź", work: 5, effort: "light", gives: ["map"], min: 1, max: 1 },
  agavePlant: { name: "Agawa", action: "Zetnij", work: 18, effort: "light", gives: ["agave"], min: 2, max: 3, needs: "knife", regrowDays: 6, roams: true },
  bambooClump: { name: "Bambus", action: "Zetnij", work: 25, effort: "hard", gives: ["bamboo"], min: 6, max: 8, needs: "knife", regrowDays: 5, roams: true },
  reedBed: { name: "Trzciny", action: "Zetnij", work: 14, effort: "light", gives: ["reed"], min: 5, max: 7, needs: "knife", regrowDays: 4 },
  fallenLog: { name: "Zwalony pień", action: "Okoruj", work: 18, effort: "light", gives: ["bark"], min: 4, max: 6, needs: "knife", regrowDays: 8 },
  // Zbieranie soku opisuje `tapping.ts`: drzewo zostaje, a sok kapie do kubka.
  rubberTree: { name: "Kauczukowiec", action: "Natnij", work: 14, effort: "light", gives: ["latex"], min: 1, max: 4, needs: "knife", regrowDays: 1 },
  resinStump: { name: "Pień z żywicą", action: "Zbierz", work: 14, effort: "light", gives: ["resin"], min: 2, max: 3, needs: "knife", regrowDays: 6 },
  clayPit: { name: "Glina", action: "Kop", work: 35, effort: "hard", gives: ["clay"], min: 5, max: 7, needs: "shovel", regrowDays: 7 },
  boulder: { name: "Głaz", action: "Rozbij", work: 40, effort: "hard", gives: ["stone"], min: 8, max: 11, needs: "pickaxe", orNeeds: "sledge", spills: true },
  bananaPlant: { name: "Bananowiec", action: "Zbierz", work: 15, effort: "light", gives: ["banana"], min: 2, max: 3, regrowDays: 10 },
  mangoTree: { name: "Drzewko mango", action: "Zbierz", work: 15, effort: "light", gives: ["mango"], min: 2, max: 3, regrowDays: 10 },
  pineapplePlant: { name: "Ananas", action: "Zerwij", work: 10, effort: "light", gives: ["pineapple"], min: 1, max: 2, regrowDays: 10 },
  // Dzikie uprawy nie odrastają: dalej rosną już tylko w grządkach.
  wildPotato: { name: "Dziki batat", action: "Wykop", work: 20, effort: "hard", gives: ["sweetPotato"], min: 2, max: 3, needs: "shovel" },
  wildCorn: { name: "Dzika kukurydza", action: "Zerwij", work: 12, effort: "light", gives: ["corn"], min: 1, max: 2 },
  // Przy każdym wraku na lądzie. Nie odrastają.
  toolbox: { name: "Skrzynka z narzędziami", action: "Otwórz", work: 10, effort: "light", gives: ["saw", "pliers", "wrench", "crowbar"], all: true, min: 1, max: 1, box: "toolbox" },
  scrapPile: { name: "Złom", action: "Zbierz", work: 15, effort: "light", gives: ["scrap"], min: 3, max: 4 },
  // Części wraku: wiszą na nim, a po zdjęciu znikają z modelu.
  tornPlate: { name: "Naderwana blacha", action: "Oderwij", work: 15, effort: "light", gives: ["scrap"], min: 3, max: 4 },
  cratePlate: { name: "Ściana kontenera", action: "Odkręć", work: 25, effort: "hard", gives: ["scrap"], min: 1, max: 1, needs: "wrench" },
  crateDoor: { name: "Drzwi kontenera", action: "Odkręć", work: 30, effort: "hard", gives: ["scrap"], min: 2, max: 2, needs: "wrench" },
  hangingWire: { name: "Kable we wraku", action: "Wytnij", work: 15, effort: "light", gives: ["wire"], min: 3, max: 5, needs: "pliers" },
  plating: { name: "Blacha z wraku", action: "Odkręć", work: 30, effort: "hard", gives: ["sheet"], min: 1, max: 2, needs: "wrench" },
  fuelCan: { name: "Kanister", action: "Zabierz", work: 5, effort: "light", gives: ["fuel"], min: 1, max: 2 },
  oilSeep: { name: "Złoże ropy", action: "Nabierz", work: 30, effort: "light", gives: ["crude"], min: 3, max: 4, needs: "pot", regrowDays: 4 },
  washedCan: { name: "Kanister z morza", action: "Zabierz", work: 5, effort: "light", gives: ["fuel"], min: 1, max: 1 },
  fuelDrum: { name: "Beczka paliwa", action: "Przelej", work: 15, effort: "light", gives: ["fuel"], min: 2, max: 3 },
  wreckEngine: { name: "Silnik z wraku", action: "Odkręć", work: 60, effort: "hard", gives: ["brokenEngine"], min: 1, max: 1, needs: "wrench" },
  wiring: { name: "Przewody z wraku", action: "Wytnij", work: 15, effort: "light", gives: ["wire"], min: 3, max: 5, needs: "pliers" },
  console: { name: "Konsola", action: "Rozbierz", work: 25, effort: "light", gives: ["electronics"], min: 2, max: 2, needs: "pliers" },
  wreckPanel: { name: "Panel słoneczny z wraku", action: "Odkręć", work: 30, effort: "hard", gives: ["brokenPanel"], min: 1, max: 1, needs: "wrench" },
  wreckCompressor: { name: "Sprężarka nurków", action: "Odkręć", work: 50, effort: "hard", gives: ["brokenCompressor"], min: 1, max: 1, needs: "wrench" },
  wreckRadio: { name: "Radio pokładowe", action: "Zabierz", work: 20, effort: "light", gives: ["brokenRadio"], min: 1, max: 1 },
  mastPart: { name: "Segment masztu", action: "Odkręć", work: 70, effort: "hard", gives: [], leaves: "girder", min: 1, max: 1, needs: "wrench" },
  sailRoll: { name: "Zwój płótna", action: "Zabierz", work: 5, effort: "light", gives: ["sailcloth"], min: 1, max: 1 },
  tar: { name: "Smoła", action: "Zbierz", work: 15, effort: "light", gives: ["tar"], min: 1, max: 1 },
  urn: { name: "Urna", action: "Zajrzyj", work: 5, effort: "light", gives: ["rope", "tar", "torch"], min: 1, max: 1 },
  altar: { name: "Ołtarz", action: "Zabierz", work: 10, effort: "light", gives: ["obsidian"], min: 1, max: 1 },
  barrel: { name: "Beczka", action: "Otwórz", work: 5, effort: "light", gives: ["rope", "tar", "bottle"], min: 1, max: 1 },
  strongbox: { name: "Skrzynia kapitana", action: "Otwórz", work: 10, effort: "light", gives: ["compass"], min: 1, max: 1, box: "strongbox" },
  crate: { name: "Skrzynka wojskowa", action: "Otwórz", work: 5, effort: "light", gives: ["cannedFood", "cannedFood", "medkit", "battery"], min: 1, max: 1, box: "crate" },
  locker: { name: "Szafka oficera", action: "Otwórz", work: 10, effort: "light", gives: ["flashlight"], min: 1, max: 1, extra: { id: "lighter", min: 1, max: 1 } },
  motor: { name: "Silnik z ciężarówki", action: "Odkręć", work: 45, effort: "hard", gives: ["engine"], min: 1, max: 1 },
  nest: { name: "Gniazdo", action: "Przeszukaj", work: 12, effort: "light", gives: [], hint: true, min: 1, max: 1 },
  ironKey: { name: "Gniazdo", action: "Przeszukaj", work: 12, effort: "light", gives: [], key: 0, min: 1, max: 1 },
  captainKey: { name: "Klucz kapitana", action: "Weź", work: 3, effort: "light", gives: [], key: 1, min: 1, max: 1 },
  helenaCase: { name: "Walizka z inicjałami H. W.", action: "Otwórz", work: 10, effort: "light", gives: [], page: true, min: 1, max: 1 },
  tablet: { name: "Kamienna tablica", action: "Odrysuj", work: 15, effort: "light", gives: [], page: true, min: 1, max: 1 },
  friarBook: { name: "Księga zakonnika", action: "Zabierz", work: 5, effort: "light", gives: [], page: true, min: 1, max: 1 },
  letter: { name: "Stary list", action: "Zabierz", work: 5, effort: "light", gives: [], page: true, min: 1, max: 1 },
  report: { name: "Wojskowe papiery", action: "Zabierz", work: 5, effort: "light", gives: [], page: true, min: 1, max: 1 },
  stationLog: { name: "Papiery ze stacji", action: "Zabierz", work: 8, effort: "light", gives: [], page: true, min: 1, max: 1 },
  fieldNotes: { name: "Obóz Heleny", action: "Przeszukaj", work: 12, effort: "light", gives: [], page: true, min: 1, max: 1 },
  heartSafe: { name: "Sejf", action: "Otwórz", work: 20, effort: "light", gives: [], heart: true, min: 1, max: 1 },
  cableDrum: { name: "Bęben z kablem", action: "Odwiń", work: 25, effort: "light", gives: ["cable"], min: 2, max: 2 },
  batteryBox: { name: "Pudło baterii", action: "Otwórz", work: 5, effort: "light", gives: ["battery"], min: 2, max: 3 },
  suitcase: { name: "Walizka", action: "Przeszukaj", work: 10, effort: "light", gives: ["medkit", "torch", "rope", "bottle", "sewingKit"], min: 1, max: 1, extra: { id: "matches", min: 0, max: 3 }, box: "suitcase" },
  shipBox: { name: "Skrzynia ładunkowa", action: "Otwórz", work: 10, effort: "light", gives: ["rope", "cannedFood", "tar", "stone"], min: 1, max: 2, extra: { id: "matches", min: 1, max: 4 }, box: "shipBox" },
  goldChest: { name: "Skrzynia ze skarbem", action: "Otwórz", work: 5, effort: "light", gives: ["gold"], min: 8, max: 15 },
  // Skrzynie z zatopionych statków: w każdej jest coś, czego nie ma na plaży.
  sledgeChest: { name: "Skrzynia mechanika", action: "Otwórz", work: 6, effort: "light", gives: ["sledge"], min: 1, max: 1 },
  tankChest: { name: "Skrzynia nurków", action: "Otwórz", work: 6, effort: "light", gives: ["airTank"], min: 2, max: 3 },
  harpoonChest: { name: "Skrzynia harpunników", action: "Otwórz", work: 6, effort: "light", gives: ["speargun"], min: 1, max: 1 },
  navyChest: { name: "Skrzynia wojskowa", action: "Otwórz", work: 6, effort: "light", gives: ["kevlar"], min: 1, max: 1, extra: { id: "airTank", min: 1, max: 2 } },
  airRack: { name: "Butla tlenowa", action: "Zabierz", work: 2, effort: "light", gives: ["airTank"], min: 1, max: 1 },
  divingGear: { name: "Płetwy nurka", action: "Zabierz", work: 2, effort: "light", gives: ["fins"], min: 1, max: 1 },
  // Perła trafia się mniej więcej w co drugim małżu.
  clam: { name: "Małż", action: "Otwórz", work: 12, effort: "light", gives: ["shell"], min: 1, max: 1, extra: { id: "pearl", min: 0, max: 1 }, needs: "knife", regrowDays: 14 },
  grouper: { name: "Granik", action: "Ugódź", work: 8, effort: "light", gives: ["fish"], min: 1, max: 1, regrowDays: 8, needs: "spear" },
  timber: { name: "Belki z wraku", action: "Zabierz", work: 5, effort: "light", gives: ["hardwood"], min: 1, max: 2 },
};
