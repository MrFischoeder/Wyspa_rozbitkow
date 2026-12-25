import type { ItemId } from "./items";
import type { FoundBox, StoreKind } from "./stores";
import type { TrapId } from "./traps";
import type { DefenceId } from "./raid";

/** Stanowiska pracy. Trzeba stać obok, żeby z nich korzystać. */
export type StationId = "workshop" | "loom" | "tailor" | "kiln" | "collector" | "kitchen" | "dryer" | "rack" | "tripod" | "oven" | "bed" | "waterHole" | "dugWell" | "well" | "composter" | "forge" | "electrics" | "decorticator" | "refinery" | "solar" | "lamp" | "pump" | "compressor" | "tower" | "radio";
export type BuildingId = "shelter" | "campfire" | "fireRing" | "spit" | "pier" | StationId | TrapId | DefenceId;
export type MaterialRecipe = "rawRubber" | "rubber" | "agaveFiber" | "crankedFiber" | "scrapedHide" | "thread" | "stick" | "chopSticks" | "splitLog" | "trunkPlank" | "fiber" | "twine" | "rope" | "blade" | "obsidianBlade" | "weave" | "plank" | "canvas" | "sailcloth" | "sealant" | "brick" | "charcoal" | "compost" | "sawnPlank" | "metal" | "nails" | "sheet" | "metalAxe" | "metalPickaxe" | "metalShovel" | "metalSpear" | "strongChest" | "bunk" | "engine" | "fuel" | "wire" | "cable" | "salt" | "jar" | "saw" | "pliers" | "wrench";
export type RecipeId = "fins" | "hideFins" | "woodShield" | "stickSpear" | "bambooSpear" | "skewers" | "compass" | MaterialRecipe | "shellBlade" | "carveStick" | "fireSteel" | "tinder" | "bandage" | "poultice" | "salve" | "antidote" | "herbBandage" | "mintTea" | "toadDrops" | "strongBrew" | "nightSalve" | "elixir" | "sledge" | "cot" | "hideJacket" | "pocketVest" | "sandals" | "hideBoots" | "palmBasket" | "bigSack" | "hidePack" | "girderSteel" | "cookedLobster" | "bucket" | "canister" | "woodBarrel" | "metalBarrel" | "castNet" | "axe" | "obsidianKnife" | "obsidianAxe" | "obsidianClub" | "obsidianArrow" | "hammer" | "fishingRod" | "knife" | "torch" | "resinTorch" | "spear" | "bow" | "arrow" | "crossbow" | "bolt" | "harpoon" | "speargun" | "snorkel" | "backpack" | "shovel" | "pickaxe" | "needle" | "pot" | "coat" | "barkArmor" | "hideArmor" | "plateArmor" | "hideCap" | "helmet" | "medkit" | "waterFilter" | "map" | "cookedFish" | "roastMeat" | "boiledWater" | "driedFruit" | "smokedFish" | "smokedMeat" | "cornBread" | "roast" | "fruitSalad" | "stew" | "compote" | "bakedPotato" | "roastedCorn" | "soup" | "saltedFish" | "saltedMeat" | "jam" | "pickles" | "fishSoup" | "hunterStew" | "pottedMeal" | BuildingId | Exclude<StoreKind, "girder" | "bundle" | FoundBox | "sack">;

export interface Recipe {
  category: "materials" | "tools" | "building" | "stations" | "storage" | "traps" | "defence" | "medicine" | "food";
  requirements: Partial<Record<ItemId, number>>;
  /** Zamienniki: każdy to osobny, pełny zestaw składników. */
  or?: readonly Partial<Record<ItemId, number>>[];
  /** Narzędzia, które trzeba mieć przy sobie albo w pojemniku obok. Trochę się przy tym zużywają. */
  tools?: readonly ItemId[];
  /** Ile sztuk powstaje naraz. */
  count?: number;
  work: number;
  /** Po co to robić, jednym zdaniem dla gracza. */
  purpose: string;
  /** Nazwa, gdy ma być inna niż nazwa wyniku. */
  name?: string;
  /** Metalowe narzędzie zaczyna z zapasem: ujemne zużycie, więc starcza na dłużej. */
  wear?: number;
  /** Ile naprawdę zużywa narzędzia zwykła praca z tą recepturą. Rozłupanie pnia tępi siekierę mniej niż ciosanie deski. */
  ease?: number;
  /** Tyle segmentów masztu musi leżeć obok. */
  girders?: number;
  /** Potrzebna woda morska, więc tylko na heksie z brzegiem. */
  sea?: true;
  /** Co jeszcze zostaje po tej pracy. */
  also?: Partial<Record<ItemId, number>>;
  /** Po zbudowaniu jest zimne i trzeba to rozpalić (`fire.ts`). */
  fire?: true;
  /** Dobudowuje się do tej budowli, zamiast stawiać nową. */
  upgrades?: BuildingId;
  /** Kopanie: ciężka i długa praca, po której chce się jeść. */
  dig?: true;
  /** Przy czym trzeba stać. */
  station?: BuildingId;
  result: { kind: "item"; id: ItemId } | { kind: "building"; id: BuildingId } | { kind: "store"; id: StoreKind };
}

export const buildings: Record<BuildingId, { name: string; icon: string; /** Ile może stać w jednym obozie, gdy więcej niż jedno. */ many?: number }> = {
  shelter: { name: "Schronienie", icon: "⛺" },
  campfire: { name: "Ognisko", icon: "🔥" },
  fireRing: { name: "Ognisko w kamieniach", icon: "🔥" },
  spit: { name: "Ruszt nad ogniem", icon: "🍢" },
  pier: { name: "Pomost", icon: "🚣", many: 24 },
  workshop: { name: "Warsztat", icon: "🧰" },
  loom: { name: "Krosno", icon: "🧶" },
  tailor: { name: "Stół krawiecki", icon: "✂️" },
  kiln: { name: "Piec gliniany", icon: "♨️" },
  collector: { name: "Zbieracz deszczówki", icon: "☔" },
  kitchen: { name: "Kuchnia", icon: "🍳" },
  dryer: { name: "Suszarnia", icon: "🎐" },
  rack: { name: "Stojak na skóry", icon: "🦬", many: 3 },
  tripod: { name: "Trójnóg z garnkiem", icon: "🫕" },
  oven: { name: "Kamienny piec", icon: "💨" },
  bed: { name: "Grządka", icon: "🌱", many: 4 },
  waterHole: { name: "Dołek na wodę", icon: "💧" },
  dugWell: { name: "Studzienka", icon: "💧" },
  well: { name: "Studnia z wiadrem", icon: "⛲" },
  composter: { name: "Kompostownik", icon: "♻️" },
  forge: { name: "Kuźnia", icon: "⚒️" },
  decorticator: { name: "Skrobak na korbę", icon: "⚙️" },
  electrics: { name: "Stół elektryka", icon: "🔌" },
  refinery: { name: "Rafineria", icon: "🏭" },
  solar: { name: "Panel z akumulatorem", icon: "🔆" },
  lamp: { name: "Lampa", icon: "💡" },
  pump: { name: "Pompa", icon: "🚿" },
  compressor: { name: "Sprężarka", icon: "🫧" },
  tower: { name: "Maszt radiowy", icon: "📡" },
  radio: { name: "Radiostacja", icon: "📻" },
  snare: { name: "Wnyki", icon: "➰", many: 3 },
  pit: { name: "Wilczy dół", icon: "🕳️", many: 2 },
  cage: { name: "Klatka na homary", icon: "🦞", many: 2 },
  net: { name: "Sieć", icon: "🥅", many: 2 },
  palisade: { name: "Palisada", icon: "🪵", many: 60 },
  gate: { name: "Brama", icon: "🚪", many: 6 },
  spikes: { name: "Zaostrzone pale", icon: "🔺", many: 20 },
  watchtower: { name: "Wieża strażnicza", icon: "🗼" },
  bell: { name: "Dzwon alarmowy", icon: "🔔" },
};

export const recipes: Record<RecipeId, Recipe> = {
  // Materiały. Kolejność i koszty: `KATALOG_CRAFTINGU.md`.
  stick: { category: "materials", purpose: "Patyki leżą też na ziemi.", work: 14, requirements: { branch: 1 }, tools: ["knife"], count: 3, result: { kind: "item", id: "stick" } },
  chopSticks: { category: "materials", ease: 0.25, name: "Patyki z pnia", purpose: "Połóż pień obok siebie i porąb go siekierą.", work: 27, requirements: { trunk: 1 }, tools: ["axe"], count: 8, result: { kind: "item", id: "stick" } },
  splitLog: { category: "materials", ease: 0.25, name: "Kłody z pnia", purpose: "Siekiera służy za klin, a młotek ją wbija. Na palisadę, wieżę i tratwę.", work: 22, requirements: { trunk: 1 }, tools: ["axe", "hammer"], count: 2, result: { kind: "item", id: "wood" } },
  trunkPlank: { category: "materials", ease: 0.25, name: "Deski z pnia", purpose: "Piła daje z pnia najwięcej desek.", work: 31, requirements: { trunk: 1 }, tools: ["saw"], count: 6, result: { kind: "item", id: "plank" } },
  fiber: { category: "materials", purpose: "Z liany albo z kory. Włókna daje też włóknista trawa i agawa.", work: 14, requirements: { vine: 1 }, or: [{ bark: 1 }], tools: ["knife"], count: 3, result: { kind: "item", id: "fiber" } },
  twine: { category: "materials", purpose: "Wiąże narzędzia i kosze.", work: 18, requirements: { fiber: 3 }, result: { kind: "item", id: "twine" } },
  thread: { category: "materials", purpose: "Do szycia skór i ubrań.", work: 14, requirements: { fiber: 1 }, or: [{ sinew: 1 }], tools: ["knife"], count: 2, result: { kind: "item", id: "thread" } },
  agaveFiber: { category: "materials", name: "Włókno z agawy", purpose: "Zeskrobujesz miąższ nożem, więc włókien jest mało. Skrobak na korbę daje trzy razy więcej.", work: 27, requirements: { agave: 2 }, tools: ["knife"], count: 2, result: { kind: "item", id: "fiber" } },
  crankedFiber: { category: "materials", name: "Włókno ze skrobaka", purpose: "Wsuwasz liście, kręcisz korbą, a bęben sam zdziera miąższ. Z jednego liścia są 3 włókna.", work: 27, requirements: { agave: 3 }, count: 9, station: "decorticator", result: { kind: "item", id: "fiber" } },
  scrapedHide: { category: "materials", purpose: "Oczyszczona skóra już nie gnije. Potem powieś ją na stojaku.", work: 27, requirements: { rawHide: 1 }, or: [{ oldHide: 1 }], tools: ["knife"], result: { kind: "item", id: "scrapedHide" } },
  rope: { category: "materials", purpose: "Potrzebna do schronienia, skrzyni i tratwy.", work: 27, requirements: { twine: 3 }, or: [{ vine: 3 }], result: { kind: "item", id: "rope" } },
  obsidianBlade: { category: "materials", purpose: "Na mocniejszy nóż, siekierę, strzały i maczugę.", work: 22, requirements: { obsidian: 1 }, tools: ["hammer"], count: 2, result: { kind: "item", id: "obsidianBlade" } },
  blade: { category: "materials", purpose: "Na nóż i siekierę.", work: 18, requirements: { stone: 2 }, result: { kind: "item", id: "blade" } },
  weave: { category: "materials", purpose: "Na kosz, plecak i żagiel.", work: 22, requirements: { leaf: 4 }, or: [{ reed: 4 }], result: { kind: "item", id: "weave" } },
  plank: { category: "materials", purpose: "Na dom, tratwę i skrzynie.", work: 22, requirements: { wood: 1 }, tools: ["axe"], count: 2, result: { kind: "item", id: "plank" } },
  canvas: { category: "materials", purpose: "Na żagiel, płaszcz i apteczkę.", work: 27, requirements: { fiber: 6 }, station: "loom", result: { kind: "item", id: "canvas" } },
  sailcloth: { category: "materials", purpose: "Na płócienny żagiel tratwy. Nie trzeba go już szukać w ruinach.", work: 50, requirements: { canvas: 3, twine: 2 }, tools: ["needle"], station: "tailor", result: { kind: "item", id: "sailcloth" } },
  sealant: { category: "materials", purpose: "Smoła z żywicy, na wzmocniony pokład.", work: 31, requirements: { resin: 2, fiber: 2 }, tools: ["knife"], station: "workshop", result: { kind: "item", id: "tar" } },
  rawRubber: { category: "materials", purpose: "Sok z kauczukowca gęstnieje na kiju w dymie ogniska.", work: 22, requirements: { latex: 2, stick: 1 }, station: "campfire", result: { kind: "item", id: "rawRubber" } },
  rubber: { category: "materials", purpose: "Kauczuk wypalony w ogniu już się nie klei i nie pęka.", work: 31, requirements: { rawRubber: 1 }, station: "campfire", result: { kind: "item", id: "rubber" } },
  brick: { category: "materials", purpose: "Na murowany dom.", work: 22, requirements: { clay: 2, stick: 1 }, count: 2, station: "kiln", result: { kind: "item", id: "brick" } },
  charcoal: { category: "materials", purpose: "Na filtr do wody.", work: 18, requirements: { branch: 1 }, or: [{ stick: 2 }], count: 2, station: "campfire", result: { kind: "item", id: "charcoal" } },
  compost: { category: "materials", purpose: "Dodany przy sadzeniu przyspiesza wzrost o połowę.", work: 14, requirements: { leaf: 6 }, or: [{ bark: 4 }, { fiber: 8 }], station: "composter", result: { kind: "item", id: "compost" } },
  sawnPlank: { category: "materials", name: "Deska z tartaku", purpose: "Piła marnuje mniej drewna niż siekiera.", work: 18, requirements: { wood: 1 }, count: 3, tools: ["saw"], station: "workshop", result: { kind: "item", id: "plank" } },
  metal: { category: "materials", purpose: "Na gwoździe, blachę i narzędzia.", work: 27, requirements: { scrap: 2 }, tools: ["hammer"], station: "kiln", result: { kind: "item", id: "metal" } },
  nails: { category: "materials", purpose: "Na wzmocnioną skrzynię i łóżko.", work: 18, requirements: { metal: 1 }, count: 6, tools: ["hammer"], station: "workshop", result: { kind: "item", id: "nails" } },
  sheet: { category: "materials", purpose: "Można ją też odkręcić z wraku.", work: 36, requirements: { metal: 2 }, tools: ["hammer", "pliers"], station: "forge", result: { kind: "item", id: "sheet" } },
  wire: { category: "materials", purpose: "Przewody są też przy wrakach.", work: 27, requirements: { metal: 1, rawRubber: 1 }, count: 3, tools: ["pliers"], station: "workshop", result: { kind: "item", id: "wire" } },
  salt: { category: "materials", purpose: "Odparowana woda morska. Tylko na heksie z brzegiem.", work: 24, requirements: { stick: 2 }, count: 3, tools: ["pot"], station: "fireRing", sea: true, result: { kind: "item", id: "salt" } },
  jar: { category: "materials", purpose: "Na przetwory, które się nie psują.", work: 30, requirements: { clay: 2, stick: 1 }, count: 3, station: "kiln", result: { kind: "item", id: "jar" } },
  cable: { category: "materials", purpose: "Łączy antenę na maszcie z radiostacją.", work: 36, requirements: { wire: 3, rubber: 1 }, tools: ["pliers"], station: "workshop", result: { kind: "item", id: "cable" } },
  fuel: { category: "materials", purpose: "Ropa sączy się z ziemi w górach Wyspy Ognia.", work: 54, requirements: { crude: 3, charcoal: 1, canister: 2 }, count: 2, station: "refinery", result: { kind: "item", id: "fuel" } },
  engine: { category: "materials", purpose: "Naprawiony silnik z wraku. Do tratwy, na rufę.", work: 63, requirements: { brokenEngine: 1, metal: 3, sheet: 1, rubber: 1 }, tools: ["wrench", "pliers"], station: "forge", result: { kind: "item", id: "engine" } },
  map: { category: "tools", purpose: "Zaznacza jaskinie, ruiny i wraki na odkrytych terenach.", work: 22, requirements: { canvas: 1, charcoal: 1 }, result: { kind: "item", id: "map" } },
  knife: { category: "tools", purpose: "Pierwsze narzędzie. Więcej liści, włókien i lian.", work: 31, requirements: { blade: 1, stick: 1, twine: 1 }, result: { kind: "item", id: "knife" } },
  obsidianKnife: { category: "tools", name: "Obsydianowy nóż", purpose: "Starcza na dwa razy dłużej i bije mocniej niż kamienny.", work: 36, requirements: { obsidianBlade: 1, stick: 1, resin: 1 }, wear: -100, result: { kind: "item", id: "knife" } },
  obsidianAxe: { category: "tools", name: "Obsydianowa siekiera", purpose: "Starcza na dwa razy dłużej i bije mocniej niż kamienna.", work: 45, requirements: { obsidianBlade: 2, stick: 2, rope: 1 }, tools: ["knife"], wear: -100, result: { kind: "item", id: "axe" } },
  obsidianClub: { category: "tools", purpose: "Najmocniejsza broń do ręki.", work: 54, requirements: { plank: 1, obsidianBlade: 4, resin: 1, rope: 1 }, tools: ["knife"], result: { kind: "item", id: "obsidianClub" } },
  obsidianArrow: { category: "tools", purpose: "Ranią mocniej niż zwykłe strzały i wytrzymują więcej strzałów.", work: 27, requirements: { stick: 2, obsidianBlade: 1, leaf: 1 }, tools: ["knife"], count: 4, result: { kind: "item", id: "obsidianArrow" } },
  axe: { category: "tools", purpose: "Bez niej nie zetniesz drzewa i nie zrobisz desek.", work: 40, requirements: { blade: 1, stick: 2, rope: 1 }, tools: ["knife"], result: { kind: "item", id: "axe" } },
  hammer: { category: "tools", purpose: "Potrzebny do budowania domu, tratwy, schronienia i skrzyń.", work: 36, requirements: { stone: 2, stick: 1, rope: 1 }, tools: ["knife"], result: { kind: "item", id: "hammer" } },
  castNet: { category: "tools", purpose: "Zarzucasz ją z brzegu, stojąc w wodzie, z pomostu albo z tratwy. Łapie dwie albo trzy ryby naraz.", work: 50, requirements: { twine: 6, stone: 3 }, tools: ["knife"], result: { kind: "item", id: "castNet" } },
  fishingRod: { category: "tools", purpose: "Ryby biorą częściej.", work: 40, requirements: { stick: 2, twine: 2, shell: 1 }, or: [{ bamboo: 2, twine: 2, shell: 1 }], tools: ["knife"], result: { kind: "item", id: "fishingRod" } },
  shellBlade: { category: "tools", purpose: "Rozbij muszlę kamieniem. Ostrze zastępuje nóż przy jednej robocie.", work: 9, requirements: { shell: 1 }, tools: ["stone"], result: { kind: "item", id: "shellBlade" } },
  carveStick: { category: "materials", name: "Struganie patyka", purpose: "Zaostrzony patyk i 3 porcje wiórów na podpałkę.", work: 12, requirements: { stick: 1 }, tools: ["knife"], also: { shavings: 3 }, result: { kind: "item", id: "sharpStick" } },
  fireSteel: { category: "tools", purpose: "Z hubką albo wiórami zapala ognisko i pochodnie, nawet w burzy.", work: 18, requirements: { scrap: 1, stone: 1 }, result: { kind: "item", id: "fireSteel" } },
  tinder: { category: "tools", purpose: "Do krzesiwa. Jedna hubka to jedno zapalenie.", work: 14, requirements: { bark: 1, fiber: 1 }, count: 3, result: { kind: "item", id: "tinder" } },
  torch: { category: "tools", purpose: "Światło na 2,5 godziny w jaskiniach, ruinach i nocą. Weź kilka.", work: 10, requirements: { stick: 1, leaf: 1 }, or: [{ stick: 1, fiber: 1 }], result: { kind: "item", id: "torch" } },
  resinTorch: { category: "tools", purpose: "Jedna porcja żywicy starcza na trzy pochodnie.", work: 18, requirements: { stick: 3, fiber: 2, resin: 1 }, count: 3, result: { kind: "item", id: "torch" } },
  pickaxe: { category: "tools", purpose: "Rozbija skałki. Z jednej jest 5-7 kamieni.", work: 54, requirements: { blade: 2, stick: 2, rope: 2 }, tools: ["knife", "hammer"], result: { kind: "item", id: "pickaxe" } },
  woodShield: { category: "tools", purpose: "Zatrzymuje prawie połowę ciosu. Trzyma się ją w lewej ręce.", work: 36, requirements: { plank: 3, rope: 1 }, tools: ["hammer"], result: { kind: "item", id: "woodShield" } },
  sledge: { category: "tools", purpose: "Rozbija głazy na jeszcze więcej kamieni niż kilof.", work: 54, requirements: { metal: 3, stick: 2 }, tools: ["hammer", "pliers"], station: "forge", result: { kind: "item", id: "sledge" } },
  shovel: { category: "tools", purpose: "Kopie glinę na piec, cegły i naczynia. Zrobisz ją ręcznie. Deski czasem wyrzuca morze.", work: 40, requirements: { plank: 2, stick: 1, rope: 1 }, tools: ["knife"], result: { kind: "item", id: "shovel" } },
  compass: { category: "tools", purpose: "Namagnesowana igła kręci się w drewnianym pudełku i zawsze pokazuje północ. Gotowe kompasy leżą przy wrakach.", work: 30, requirements: { metal: 1, needle: 1, plank: 1 }, tools: ["pliers"], station: "forge", result: { kind: "item", id: "compass" } },
  needle: { category: "tools", purpose: "Z kolca na końcu liścia agawy, z kości albo z ości ryby. Do szycia skór, żagla i płaszcza. Starcza na 5 szyć.", work: 14, requirements: { agave: 1 }, or: [{ bone: 1 }, { fish: 1 }], tools: ["knife"], result: { kind: "item", id: "needle" } },
  pot: { category: "tools", purpose: "Do gotowania i na 2 porcje wody.", work: 36, requirements: { clay: 3, stick: 1 }, station: "kiln", result: { kind: "item", id: "pot" } },
  bucket: { category: "tools", purpose: "Mieści 5 porcji wody.", work: 36, requirements: { plank: 3, rope: 1 }, tools: ["knife", "hammer"], station: "workshop", result: { kind: "item", id: "bucket" } },
  canister: { category: "tools", purpose: "Mieści 4 porcje wody, a rafineria naleje do niego paliwo.", work: 40, requirements: { sheet: 1 }, count: 2, tools: ["hammer", "pliers"], station: "forge", result: { kind: "item", id: "canister" } },
  coat: { category: "tools", purpose: "Chroni przed burzą, gdy nie masz dachu.", work: 63, requirements: { weave: 3, canvas: 2, thread: 2 }, tools: ["needle"], station: "tailor", result: { kind: "item", id: "coat" } },
  barkArmor: { category: "tools", purpose: "Prosty pancerz na początek. Noś go na sobie, a rany będą lżejsze.", work: 40, requirements: { bark: 6, rope: 2 }, tools: ["knife"], result: { kind: "item", id: "barkArmor" } },
  sandals: { category: "tools", purpose: "Trochę chronią przed ukąszeniami.", work: 27, requirements: { weave: 1, twine: 2 }, tools: ["knife"], result: { kind: "item", id: "sandals" } },
  hideBoots: { category: "tools", purpose: "Wąż i pająk prawie nic ci w nich nie zrobią.", work: 45, requirements: { hide: 2, thread: 2 }, tools: ["needle", "knife"], result: { kind: "item", id: "hideBoots" } },
  hideJacket: { category: "tools", purpose: "Lekka osłona, w której burza cię nie rani.", work: 54, requirements: { hide: 3, thread: 2 }, tools: ["needle", "knife"], station: "tailor", result: { kind: "item", id: "hideJacket" } },
  pocketVest: { category: "tools", purpose: "4 dodatkowe miejsca na rzeczy, ale słabsza osłona.", work: 54, requirements: { hide: 2, thread: 3, canvas: 1 }, tools: ["needle", "knife"], station: "tailor", result: { kind: "item", id: "pocketVest" } },
  hideCap: { category: "tools", purpose: "Osłania głowę.", work: 27, requirements: { hide: 1, thread: 1 }, tools: ["needle"], result: { kind: "item", id: "hideCap" } },
  hideArmor: { category: "tools", purpose: "Lekki i mocniejszy niż kora. Nie przeszkadza w pływaniu.", work: 63, requirements: { hide: 3, thread: 3 }, tools: ["needle", "knife"], station: "tailor", result: { kind: "item", id: "hideArmor" } },
  helmet: { category: "tools", purpose: "Najlepsza osłona głowy, ale pływa się w nim ciężko.", work: 54, requirements: { sheet: 1, hide: 1 }, tools: ["hammer", "pliers"], station: "forge", result: { kind: "item", id: "helmet" } },
  plateArmor: { category: "tools", purpose: "Zatrzymuje najwięcej. W wodzie jest ciężki, więc zdejmij go przed pływaniem.", work: 72, requirements: { sheet: 3, hide: 1, rope: 2 }, tools: ["hammer", "pliers"], station: "forge", result: { kind: "item", id: "plateArmor" } },
  // Leki: im więcej pracy, tym mocniejszy.
  bandage: { category: "medicine", purpose: "Zatrzymuje krwawienie po głębokiej ranie i leczy 8 punktów.", work: 18, requirements: { fiber: 3 }, or: [{ canvas: 1 }], tools: ["knife"], count: 2, result: { kind: "item", id: "bandage" } },
  poultice: { category: "medicine", purpose: "Zatrzymuje krwawienie i leczy 16 punktów. Aloes rośnie na plażach i zboczach.", work: 22, requirements: { aloe: 2, leaf: 1 }, tools: ["knife"], result: { kind: "item", id: "poultice" } },
  salve: { category: "medicine", purpose: "Aloes z żywicą. Zatrzymuje krwawienie i leczy 28 punktów.", work: 36, requirements: { aloe: 4, resin: 1 }, tools: ["pot"], station: "fireRing", count: 2, result: { kind: "item", id: "salve" } },
  antidote: { category: "medicine", purpose: "Zatrzymuje jad węży i pająków. Guako rośnie w dżungli.", work: 27, requirements: { guaco: 2, water: 1 }, station: "campfire", result: { kind: "item", id: "antidote" } },
  herbBandage: { category: "medicine", purpose: "Zatrzymuje krwawienie i leczy 12 punktów. Babka rośnie prawie wszędzie.", work: 14, requirements: { plantain: 2, fiber: 2 }, result: { kind: "item", id: "herbBandage" } },
  mintTea: { category: "medicine", purpose: "Leczy zatrucie po trujących jagodach i grzybach.", work: 20, requirements: { mint: 2, water: 1 }, station: "campfire", result: { kind: "item", id: "mintTea" } },
  toadDrops: { category: "medicine", purpose: "Trucizna z muchomora, rozcieńczona z guako, zwalcza jad i zatrucie.", work: 27, requirements: { amanita: 1, guaco: 1, water: 1 }, tools: ["pot"], station: "campfire", result: { kind: "item", id: "toadDrops" } },
  strongBrew: { category: "medicine", purpose: "Leczy 18 punktów i na długo oddaje siły.", work: 27, requirements: { redBerries: 2, bolete: 1, water: 1 }, tools: ["pot"], station: "campfire", result: { kind: "item", id: "strongBrew" } },
  nightSalve: { category: "medicine", purpose: "Zatrzymuje krwawienie i leczy 34 punkty.", work: 36, requirements: { darkBerries: 2, plantain: 2, aloe: 2 }, tools: ["pot"], station: "fireRing", result: { kind: "item", id: "nightSalve" } },
  elixir: { category: "medicine", purpose: "Leczy 50 punktów, zatrzymuje krwawienie, jad i zatrucie.", work: 45, requirements: { redBerries: 2, plantain: 2, amanita: 1, darkBerries: 1, water: 1 }, tools: ["pot"], station: "tripod", result: { kind: "item", id: "elixir" } },
  medkit: { category: "medicine", purpose: "Leczy 40 punktów zdrowia, zatrzymuje krwawienie i jad.", work: 36, requirements: { canvas: 2, resin: 1 }, tools: ["knife"], station: "workshop", result: { kind: "item", id: "medkit" } },
  waterFilter: { category: "tools", purpose: "Czysta woda prosto ze zbiornika, bez gotowania.", work: 36, requirements: { canvas: 2, charcoal: 2, bamboo: 1 }, tools: ["knife"], station: "workshop", result: { kind: "item", id: "waterFilter" } },
  girderSteel: { category: "tools", name: "Metal z segmentu masztu", purpose: "Tnie segment leżący obok kuźni na metal do bazy. Na maszt potrzeba trzech segmentów, a nowych nie przybędzie.", work: 60, requirements: { charcoal: 2 }, tools: ["saw", "hammer"], station: "forge", girders: 1, count: 8, result: { kind: "item", id: "metal" } },
  metalAxe: { category: "tools", name: "Metalowa siekiera", purpose: "Starcza na trzy razy dłużej niż kamienna.", work: 54, requirements: { metal: 2, stick: 1 }, tools: ["hammer", "pliers"], station: "forge", wear: -200, result: { kind: "item", id: "axe" } },
  metalPickaxe: { category: "tools", name: "Metalowy kilof", purpose: "Starcza na trzy razy dłużej niż kamienny.", work: 54, requirements: { metal: 2, stick: 2 }, tools: ["hammer", "pliers"], station: "forge", wear: -200, result: { kind: "item", id: "pickaxe" } },
  metalShovel: { category: "tools", name: "Metalowa łopata", purpose: "Starcza na trzy razy dłużej niż drewniana.", work: 54, requirements: { sheet: 1, stick: 1 }, tools: ["hammer", "pliers"], station: "forge", wear: -200, result: { kind: "item", id: "shovel" } },
  metalSpear: { category: "tools", name: "Metalowa włócznia", purpose: "Starcza na trzy razy dłużej niż zwykła.", work: 54, requirements: { metal: 1, stick: 2, rope: 1 }, tools: ["hammer", "pliers"], station: "forge", wear: -200, result: { kind: "item", id: "spear" } },
  saw: { category: "tools", purpose: "Z kłody robi 3 deski zamiast 2.", work: 54, requirements: { metal: 1, plank: 1 }, tools: ["hammer", "pliers"], station: "forge", result: { kind: "item", id: "saw" } },
  pliers: { category: "tools", purpose: "Do obróbki złomu i metalu.", work: 54, requirements: { metal: 2 }, tools: ["hammer"], station: "forge", result: { kind: "item", id: "pliers" } },
  wrench: { category: "tools", purpose: "Odkręca blachę z wraków.", work: 54, requirements: { metal: 2 }, tools: ["hammer"], station: "forge", result: { kind: "item", id: "wrench" } },
  stickSpear: { category: "tools", purpose: "Zaostrz nożem kij, a drugim go wzmocnij. Wystarczą zwykłe patyki i ostrze z muszli.", work: 14, requirements: { stick: 2 }, or: [{ branch: 2 }], tools: ["knife"], result: { kind: "item", id: "stickSpear" } },
  bambooSpear: { category: "tools", purpose: "Ścięty na ukos bambus. Dłuższa niż kij i mocniejsza.", work: 16, requirements: { bamboo: 2 }, tools: ["knife"], result: { kind: "item", id: "bambooSpear" } },
  spear: { category: "tools", purpose: "Nocne zwierzęta ranią o połowę słabiej. Obsydian leży po erupcjach i w świątyniach.", work: 36, requirements: { stick: 2, twine: 1, obsidian: 1 }, tools: ["knife"], result: { kind: "item", id: "spear" } },
  bow: { category: "tools", purpose: "Trafia z daleka, zanim zwierzę do ciebie dobiegnie.", work: 45, requirements: { stick: 3, twine: 2 }, or: [{ bamboo: 2, twine: 2 }], tools: ["knife"], result: { kind: "item", id: "bow" } },
  arrow: { category: "tools", purpose: "Strzały do łuku.", work: 22, requirements: { stick: 2, stone: 1, leaf: 1 }, tools: ["knife"], count: 4, result: { kind: "item", id: "arrow" } },
  crossbow: { category: "tools", purpose: "Najmocniejsza broń. Po każdym strzale trzeba ją długo ładować.", work: 72, requirements: { hardwood: 2, metal: 2, rope: 1, twine: 2 }, tools: ["knife", "hammer"], station: "workshop", result: { kind: "item", id: "crossbow" } },
  bolt: { category: "tools", purpose: "Bełty do kuszy.", work: 27, requirements: { metal: 1, stick: 2 }, tools: ["hammer", "pliers"], station: "forge", count: 6, result: { kind: "item", id: "bolt" } },
  speargun: { category: "tools", purpose: "Najlepsza obrona przed rekinami, wpław i pod wodą.", work: 60, requirements: { hardwood: 1, metal: 2, rope: 2, rubber: 1 }, tools: ["knife", "hammer"], station: "workshop", result: { kind: "item", id: "speargun" } },
  harpoon: { category: "tools", purpose: "Broni przed rekinami i mureną, także pod wodą.", work: 45, requirements: { stick: 3, rope: 2, obsidian: 1 }, or: [{ stick: 3, rope: 2, metal: 1 }], tools: ["knife"], result: { kind: "item", id: "harpoon" } },
  snorkel: { category: "tools", purpose: "Pod wodą oddychasz przez nią do 3 metrów głębokości. Dobra na początek nurkowania.", work: 30, requirements: { stick: 1, shell: 2, rawRubber: 1 }, or: [{ bamboo: 1, shell: 2, rawRubber: 1 }], tools: ["knife"], result: { kind: "item", id: "snorkel" } },
  fins: { category: "tools", purpose: "Gumowe płetwy. Pływasz w nich szybciej o prawie połowę.", work: 45, requirements: { rubber: 3, twine: 2 }, tools: ["knife"], station: "workshop", result: { kind: "item", id: "fins" } },
  hideFins: { category: "tools", name: "Płetwy ze skóry", purpose: "Skóra powleczona żywicą albo kauczukiem nie nasiąka i trzyma kształt. Zrobisz je bez warsztatu.", work: 54, requirements: { hide: 2, resin: 2, twine: 2 }, or: [{ hide: 2, rawRubber: 2, twine: 2 }, { hide: 2, rubber: 1, twine: 2 }], tools: ["knife"], result: { kind: "item", id: "fins" } },
  shelter: { category: "building", purpose: "Lepszy sen i ochrona przed burzą. Zwierzęta atakują rzadziej i słabiej.", work: 58, requirements: { stick: 6, leaf: 8, rope: 2 }, or: [{ bamboo: 5, leaf: 8, rope: 2 }], tools: ["knife", "hammer"], result: { kind: "building", id: "shelter" } },
  campfire: { category: "building", purpose: "Ułóż patyki, a potem rozpal je podpałką. Na zaostrzonym patyku upieczesz nad nim rybę, mięso i warzywa. Trzeba dokładać drewna, bo zgaśnie. Odstrasza nocne zwierzęta, a razem ze schronieniem daje pełne bezpieczeństwo.", work: 18, requirements: { stick: 5 }, fire: true, result: { kind: "building", id: "campfire" } },
  fireRing: { category: "building", purpose: "Obkładasz ognisko kamieniami. Piecze się szybciej, drewno starcza prawie dwa razy dłużej, a na kamieniach można postawić garnek: gotować wodę, sól i maść.", work: 18, requirements: { stone: 6 }, upgrades: "campfire", result: { kind: "building", id: "fireRing" } },
  spit: { category: "building", purpose: "Dwa stojaki i kij nad ogniskiem w kamieniach. Piecze się na nim dwa razy szybciej niż nad samymi patykami i bez zaostrzonego patyka. Zrobisz też szaszłyki.", work: 22, requirements: { stick: 4 }, upgrades: "fireRing", result: { kind: "building", id: "spit" } },
  pier: { category: "building", purpose: "Odcinek pomostu od plaży w głąb morza, 3 metry. Następne dostawiasz z jego końca. Przy pomoście cumuje się tratwę i nie trzeba jej spychać z piasku.", work: 45, requirements: { wood: 2, plank: 2, rope: 1 }, or: [{ bamboo: 5, plank: 2, rope: 1 }], tools: ["axe", "hammer"], result: { kind: "building", id: "pier" } },
  workshop: { category: "stations", purpose: "Tu powstaje kilof, apteczka i smoła z żywicy.", work: 63, requirements: { plank: 8, stick: 4, rope: 2 }, tools: ["axe", "hammer"], result: { kind: "building", id: "workshop" } },
  loom: { category: "stations", purpose: "Tka płótno z włókien.", work: 63, requirements: { bamboo: 6, plank: 4, rope: 2 }, tools: ["knife", "hammer"], result: { kind: "building", id: "loom" } },
  tailor: { category: "stations", purpose: "Tu uszyjesz żagiel i płaszcz.", work: 63, requirements: { plank: 6, stick: 2, rope: 2 }, tools: ["knife", "hammer"], result: { kind: "building", id: "tailor" } },
  kiln: { category: "stations", purpose: "Wypala cegły i naczynia.", work: 63, requirements: { clay: 12, stone: 8 }, tools: ["shovel", "hammer"], result: { kind: "building", id: "kiln" } },
  collector: { category: "stations", purpose: "Zbiera wodę pitną: dużo w deszczowy dzień, po trochu z rosy.", work: 45, requirements: { bamboo: 4, leaf: 6, rope: 2 }, tools: ["knife", "hammer"], result: { kind: "building", id: "collector" } },
  kitchen: { category: "stations", purpose: "Zastępuje ognisko i trójnóg, a do tego robi sałatki, dżem i dania w słoikach.", work: 63, requirements: { stone: 8, clay: 4, plank: 4, pot: 1 }, tools: ["hammer"], fire: true, result: { kind: "building", id: "kitchen" } },
  rack: { category: "stations", purpose: "Suszy naraz 4 oczyszczone skóry. Schną dwa dni, a w deszcz dłużej.", work: 27, requirements: { stick: 6, twine: 3 }, tools: ["knife"], result: { kind: "building", id: "rack" } },
  dryer: { category: "stations", purpose: "Suszy owoce na zapas.", work: 45, requirements: { stick: 6, rope: 4, weave: 2 }, tools: ["knife", "hammer"], result: { kind: "building", id: "dryer" } },
  tripod: { category: "stations", purpose: "Zupy, gulasze i kompot. Ma własny ogień, więc zastępuje ognisko, i własny garnek.", work: 45, requirements: { stick: 5, stone: 6, rope: 1, pot: 1 }, or: [{ bamboo: 3, stone: 6, rope: 1, pot: 1 }], tools: ["knife"], fire: true, result: { kind: "building", id: "tripod" } },
  oven: { category: "stations", purpose: "Piecze i wędzi na zapas. Nie trzeba przy nim pilnować ognia.", work: 63, requirements: { stone: 16, clay: 3, stick: 4 }, tools: ["hammer"], result: { kind: "building", id: "oven" } },
  bed: { category: "stations", purpose: "Posadzisz w niej bataty, kukurydzę albo ananasy. W obozie mieszczą się 4 grządki.", work: 45, requirements: { plank: 4, leaf: 4 }, tools: ["shovel", "hammer"], result: { kind: "building", id: "bed" } },
  composter: { category: "stations", purpose: "Zamienia liście, korę i trawę w kompost.", work: 45, requirements: { plank: 6, rope: 2 }, tools: ["axe", "hammer"], result: { kind: "building", id: "composter" } },
  waterHole: { category: "stations", purpose: "Mieści 2 porcje i napełnia się od nowa przez 8 godzin. Kop z dala od morza, bo blisko brzegu woda jest słona.", work: 70, dig: true, requirements: { stone: 3 }, tools: ["shovel"], result: { kind: "building", id: "waterHole" } },
  dugWell: { category: "stations", purpose: "Pogłębiony i obłożony kamieniami dołek. Mieści 5 porcji i napełnia się przez 12 godzin.", work: 110, dig: true, requirements: { stone: 10 }, upgrades: "waterHole", tools: ["shovel"], result: { kind: "building", id: "dugWell" } },
  well: { category: "stations", purpose: "Głęboka studnia, której woda się nie kończy. Trzeba tylko poczekać, aż wiadro zjedzie na dno i wróci.", work: 140, dig: true, requirements: { stone: 8, plank: 6, wood: 3, rope: 3, bucket: 1 }, upgrades: "dugWell", tools: ["shovel", "hammer"], result: { kind: "building", id: "well" } },
  forge: { category: "stations", purpose: "Tu powstają metalowe narzędzia i blacha.", work: 90, requirements: { brick: 12, stone: 8, metal: 2 }, tools: ["hammer"], result: { kind: "building", id: "forge" } },
  decorticator: { category: "stations", purpose: "Z liści agawy robi dużo włókna na nić, sznurek i płótno. Kręci się nim ręcznie, bez prądu.", work: 63, requirements: { plank: 4, blade: 3, stick: 3, stone: 2 }, tools: ["hammer"], result: { kind: "building", id: "decorticator" } },
  electrics: { category: "stations", purpose: "Uczy, jak budować panel, lampy, pompy i radiostację.", work: 63, requirements: { plank: 6, metal: 2, nails: 6 }, tools: ["hammer", "pliers"], result: { kind: "building", id: "electrics" } },
  refinery: { category: "stations", purpose: "Z ropy robi paliwo do silnika i generatora.", work: 90, requirements: { brick: 8, sheet: 2, metal: 2, rubber: 1 }, tools: ["hammer", "wrench"], result: { kind: "building", id: "refinery" } },
  solar: { category: "stations", purpose: "W dzień ładuje akumulator. Zasila wszystko w promieniu 25 m, a latarka ładuje się obok niego sama.", work: 90, requirements: { brokenPanel: 1, battery: 2, electronics: 1, wire: 3, sheet: 1 }, tools: ["pliers", "wrench"], result: { kind: "building", id: "solar" } },
  lamp: { category: "stations", purpose: "Świeci w nocy, a w jej świetle nie zaatakuje cię żadne zwierzę. Potrzebuje prądu z panelu.", work: 45, requirements: { electronics: 1, wire: 2, metal: 1, wood: 1 }, tools: ["pliers", "hammer"], result: { kind: "building", id: "lamp" } },
  pump: { category: "stations", purpose: "Co rano podlewa grządki wodą ze studni. Potrzebuje prądu z panelu.", work: 63, requirements: { electronics: 1, wire: 2, metal: 3 }, tools: ["pliers", "wrench"], result: { kind: "building", id: "pump" } },
  compressor: { category: "stations", purpose: "Napełnia butle tlenowe. Bierze prąd z panelu, a gdy go brakuje, jeden kanister paliwa. Uszkodzona leży przy niektórych statkach na brzegu.", work: 81, requirements: { brokenCompressor: 1, metal: 2, rubber: 2, wire: 1 }, tools: ["wrench", "pliers"], result: { kind: "building", id: "compressor" } },
  tower: { category: "stations", purpose: "Antena dla radiostacji. Trzy stalowe segmenty muszą leżeć obok. Przyholuj je tratwą z innych wysp.", work: 150, requirements: { cable: 3, metal: 4, nails: 12, rope: 4, plank: 4, electronics: 1 }, girders: 3, tools: ["wrench", "pliers"], result: { kind: "building", id: "tower" } },
  radio: { category: "stations", purpose: "Wezwiesz przez nią ratunek, a na co dzień usłyszysz pogodę na jutro i poznasz mapę. Do 25 m obok muszą stać maszt i panel z akumulatorem.", work: 90, requirements: { brokenRadio: 1, electronics: 2, wire: 3, sheet: 1, plank: 4 }, tools: ["pliers", "wrench"], result: { kind: "building", id: "radio" } },
  strongChest: { category: "storage", purpose: "28 miejsc na rzeczy, prawie dwa razy więcej niż w zwykłej skrzyni.", work: 63, requirements: { plank: 8, sheet: 2, nails: 8 }, tools: ["saw", "hammer"], result: { kind: "store", id: "strongChest" } },
  cot: { category: "storage", purpose: "Dla ciebie albo dla pracownika. Podejdź i się połóż, a będzie twoje. Pracownik bez łóżka pod dachem z tobą nie zamieszka.", work: 45, requirements: { stick: 6, weave: 2, twine: 2 }, tools: ["knife"], result: { kind: "store", id: "cot" } },
  bunk: { category: "storage", purpose: "Wygodne łóżko dla ciebie albo dla pracownika. Pod dachem śpi się w nim o ćwierć lepiej.", work: 63, requirements: { plank: 4, weave: 4, nails: 4 }, tools: ["saw", "hammer"], result: { kind: "store", id: "bunk" } },
  palmBasket: { category: "storage", purpose: "6 dodatkowych miejsc na rzeczy, które nosisz. Upleciesz go bez narzędzi.", work: 45, requirements: { leaf: 6, twine: 2 }, result: { kind: "item", id: "palmBasket" } },
  bigSack: { category: "storage", purpose: "Doszyj skórę do starego worka, a zmieści 10 rzeczy zamiast 4.", work: 45, requirements: { sack: 1, hide: 1, thread: 2 }, tools: ["knife", "needle"], result: { kind: "item", id: "bigSack" } },
  hidePack: { category: "storage", purpose: "14 dodatkowych miejsc na rzeczy, które nosisz. Największy plecak.", work: 81, requirements: { hide: 4, thread: 4, rope: 1 }, tools: ["knife", "needle"], result: { kind: "item", id: "hidePack" } },
  backpack: { category: "storage", purpose: "8 dodatkowych miejsc na rzeczy, które nosisz.", work: 63, requirements: { weave: 4, rope: 2 }, tools: ["knife"], result: { kind: "item", id: "backpack" } },
  basket: { category: "storage", purpose: "6 miejsc na rzeczy. Tani, wystarczą liście i sznurek.", work: 63, requirements: { weave: 4, twine: 2 }, tools: ["knife"], result: { kind: "store", id: "basket" } },
  cellar: { category: "storage", purpose: "12 miejsc w chłodnym dole. Świeże jedzenie psuje się tu cztery razy wolniej. Nie da się jej przesunąć.", work: 81, requirements: { stone: 12, clay: 4, plank: 4 }, tools: ["shovel", "hammer"], result: { kind: "store", id: "cellar" } },
  granary: { category: "storage", purpose: "Serce wspólnej bazy: 24 miejsca na jedzenie, z których jedzą też pracownicy. Świeże jedzenie psuje się tu dwa razy wolniej. Może stać tylko jeden.", work: 90, requirements: { plank: 10, stick: 6, rope: 3, leaf: 8 }, tools: ["axe", "hammer"], result: { kind: "store", id: "granary" } },
  woodshed: { category: "storage", purpose: "24 miejsca na drewno i materiały. Stąd biorą je i tu odkładają pracownicy.", work: 72, requirements: { plank: 6, stick: 6, rope: 2, leaf: 6 }, tools: ["axe", "hammer"], result: { kind: "store", id: "woodshed" } },
  chest: { category: "storage", purpose: "16 miejsc na rzeczy. Stanie na ziemi albo na podłodze domu.", work: 58, requirements: { plank: 4, rope: 2 }, tools: ["axe", "hammer"], result: { kind: "store", id: "chest" } },
  woodBarrel: { category: "storage", purpose: "Zapas 20 porcji wody. Gotowanie i podlewanie obok bierze ją stąd.", work: 58, requirements: { plank: 6, rope: 2, resin: 1 }, or: [{ plank: 6, rope: 2, tar: 1 }], tools: ["axe", "hammer"], result: { kind: "store", id: "woodBarrel" } },
  metalBarrel: { category: "storage", purpose: "Mieści 40 porcji wody albo 12 kanistrów paliwa, albo 24 porcje ropy.", work: 63, requirements: { sheet: 3, nails: 4 }, tools: ["hammer", "wrench"], result: { kind: "store", id: "metalBarrel" } },
  snare: { category: "traps", purpose: "Pętla na małe zwierzęta. Przynętą są owoce.", work: 20, requirements: { twine: 2, stick: 3 }, tools: ["knife"], result: { kind: "building", id: "snare" } },
  pit: { category: "traps", purpose: "Przykryty dół na dziki i inną grubą zwierzynę. Przynętą jest mięso, ryba albo owoce.", work: 72, requirements: { stick: 8, leaf: 8 }, tools: ["shovel"], result: { kind: "building", id: "pit" } },
  cage: { category: "traps", purpose: "Stoi w płytkiej wodzie i łapie homary. Przynętą jest ryba albo mięso.", work: 45, requirements: { bamboo: 4, twine: 3 }, tools: ["knife"], result: { kind: "building", id: "cage" } },
  net: { category: "traps", purpose: "Rozpięta w płytkiej wodzie łapie ryby bez przynęty, ale sztormy ją rwą.", work: 45, requirements: { twine: 6, stick: 3 }, tools: ["knife"], result: { kind: "building", id: "net" } },
  palisade: { category: "defence", purpose: "Odcinek muru z pali. Następne same się do niego dostawiają. Zatrzymuje ludzi, zwierzęta i oszczepy.", work: 36, requirements: { wood: 2, twine: 1 }, tools: ["axe"], result: { kind: "building", id: "palisade" } },
  gate: { category: "defence", purpose: "Przejście w palisadzie. Ty i twoi ludzie przechodzicie, a obcy muszą ją wyważyć.", work: 54, requirements: { wood: 2, plank: 2, rope: 1 }, tools: ["axe", "hammer"], result: { kind: "building", id: "gate" } },
  spikes: { category: "defence", purpose: "Kto na nie wbiegnie, ten się rani i zwalnia. Ty możesz przejść ostrożnie.", work: 36, requirements: { stick: 6, twine: 1 }, or: [{ sharpStick: 4, twine: 1 }], tools: ["knife"], result: { kind: "building", id: "spikes" } },
  watchtower: { category: "defence", purpose: "Wejdziesz na nią po drabinie i postrzelasz z góry z łuku, a nikt cię tam nie dosięgnie. Łodzie widać z niej dwa razy wcześniej, a podczas najazdu ktoś z twoich ludzi strzela z niej z łuku.", work: 90, requirements: { trunk: 4, plank: 6, rope: 4 }, tools: ["axe", "hammer"], result: { kind: "building", id: "watchtower" } },
  bell: { category: "defence", purpose: "Bije, gdy widać łodzie. Słychać go na całej wyspie, także przez sen.", work: 45, requirements: { metal: 2, wood: 2, rope: 1 }, tools: ["hammer"], result: { kind: "building", id: "bell" } },
  cookedFish: { category: "food", purpose: "Syci bardziej niż surowa, leczy i się nie psuje. Nadaje się na zapas.", work: 20, requirements: { fish: 1 }, tools: ["sharpStick"], station: "campfire", result: { kind: "item", id: "cookedFish" } },
  cookedLobster: { category: "food", purpose: "Syci najlepiej ze wszystkiego, co upieczesz na kiju.", work: 20, requirements: { lobster: 1 }, tools: ["sharpStick"], station: "campfire", result: { kind: "item", id: "cookedLobster" } },
  roastMeat: { category: "food", purpose: "Syci dwa razy bardziej niż surowe i się nie psuje.", work: 20, requirements: { meat: 1 }, tools: ["sharpStick"], station: "campfire", result: { kind: "item", id: "roastMeat" } },
  skewers: { category: "food", purpose: "Mięso z warzywem albo owocem. Z jednego kawałka mięsa są dwie porcje.", work: 24, requirements: { meat: 1, sweetPotato: 1 }, or: [{ meat: 1, corn: 1 }, { meat: 1, pineapple: 1 }], count: 2, station: "spit", result: { kind: "item", id: "skewers" } },
  boiledWater: { category: "food", purpose: "Poi dwa razy lepiej niż surowa.", work: 9, requirements: { rawWater: 1 }, tools: ["pot"], station: "fireRing", result: { kind: "item", id: "water" } },
  smokedFish: { category: "food", purpose: "Syci najbardziej i się nie psuje.", work: 27, requirements: { fish: 1, stick: 1 }, tools: ["knife"], station: "oven", result: { kind: "item", id: "smokedFish" } },
  smokedMeat: { category: "food", purpose: "Mięso na długą drogę. Nie psuje się.", work: 40, requirements: { meat: 2, stick: 2 }, count: 2, tools: ["knife"], station: "oven", result: { kind: "item", id: "smokedMeat" } },
  cornBread: { category: "food", purpose: "Chleb z kukurydzy, który się nie psuje.", work: 36, requirements: { corn: 2, water: 1 }, or: [{ corn: 2, rawWater: 1 }], count: 3, station: "oven", result: { kind: "item", id: "cornBread" } },
  roast: { category: "food", purpose: "Duża pieczeń na kilka ciepłych posiłków.", work: 54, requirements: { meat: 2, sweetPotato: 2 }, count: 4, tools: ["knife"], station: "oven", result: { kind: "item", id: "roast" } },
  driedFruit: { category: "food", purpose: "Świeże owoce psują się po dwóch nocach, a suszone nigdy.", work: 18, requirements: { banana: 2 }, or: [{ mango: 2 }, { pineapple: 2 }, { berries: 2 }], count: 2, tools: ["knife"], station: "dryer", result: { kind: "item", id: "driedFruit" } },
  fruitSalad: { category: "food", purpose: "Syci i poi.", work: 18, requirements: { banana: 1, mango: 1, pineapple: 1 }, count: 2, tools: ["knife"], station: "kitchen", result: { kind: "item", id: "fruitSalad" } },
  stew: { category: "food", purpose: "Dwie duże porcje z jednej ryby.", work: 36, requirements: { fish: 1, coconut: 1, water: 1 }, or: [{ fish: 1, coconut: 1, rawWater: 1 }], count: 2, tools: ["knife"], station: "tripod", result: { kind: "item", id: "stew" } },
  compote: { category: "food", purpose: "Picie na zapas, które się nie psuje.", work: 27, requirements: { mango: 2, water: 1 }, or: [{ mango: 2, rawWater: 1 }, { banana: 2, water: 1 }, { banana: 2, rawWater: 1 }, { pineapple: 2, water: 1 }, { pineapple: 2, rawWater: 1 }], count: 2, station: "tripod", result: { kind: "item", id: "compote" } },
  bakedPotato: { category: "food", purpose: "Z jednej grządki są 4 bataty.", work: 14, requirements: { sweetPotato: 1 }, tools: ["sharpStick"], station: "campfire", result: { kind: "item", id: "bakedPotato" } },
  roastedCorn: { category: "food", purpose: "Z jednej grządki są 4 kolby.", work: 11, requirements: { corn: 1 }, tools: ["sharpStick"], station: "campfire", result: { kind: "item", id: "roastedCorn" } },
  soup: { category: "food", purpose: "Syci i poi.", work: 27, requirements: { sweetPotato: 1, corn: 1, water: 1 }, or: [{ sweetPotato: 1, corn: 1, rawWater: 1 }], count: 2, tools: ["knife"], station: "tripod", result: { kind: "item", id: "soup" } },
  fishSoup: { category: "food", purpose: "Rozgrzewa: stamina wraca po niej szybciej.", work: 32, requirements: { fish: 1, sweetPotato: 1, water: 1 }, or: [{ fish: 1, sweetPotato: 1, rawWater: 1 }, { fish: 1, corn: 1, water: 1 }, { fish: 1, corn: 1, rawWater: 1 }], count: 2, tools: ["knife"], station: "tripod", result: { kind: "item", id: "fishSoup" } },
  hunterStew: { category: "food", purpose: "Najbardziej rozgrzewa i leczy. Stamina wraca po nim szybciej.", work: 40, requirements: { meat: 1, sweetPotato: 1, water: 1 }, or: [{ meat: 1, sweetPotato: 1, rawWater: 1 }, { meat: 1, corn: 1, water: 1 }, { meat: 1, corn: 1, rawWater: 1 }], count: 2, tools: ["knife"], station: "tripod", result: { kind: "item", id: "hunterStew" } },
  saltedFish: { category: "food", purpose: "Zapas bez ognia: ryba w soli się nie psuje.", work: 18, requirements: { fish: 2, salt: 1 }, count: 2, tools: ["knife"], result: { kind: "item", id: "saltedFish" } },
  saltedMeat: { category: "food", purpose: "Mięso w soli, wysuszone na wietrze. Nie psuje się.", work: 24, requirements: { meat: 2, salt: 1 }, count: 2, tools: ["knife"], station: "dryer", result: { kind: "item", id: "saltedMeat" } },
  jam: { category: "food", purpose: "Owoce na zapas, syci bardziej niż suszone.", work: 32, requirements: { berries: 3, jar: 1 }, or: [{ banana: 3, jar: 1 }, { mango: 3, jar: 1 }, { pineapple: 3, jar: 1 }], count: 2, tools: ["pot"], station: "kitchen", result: { kind: "item", id: "jam" } },
  pickles: { category: "food", purpose: "Warzywa z grządki na długą drogę.", work: 20, requirements: { corn: 2, salt: 1, jar: 1 }, or: [{ sweetPotato: 2, salt: 1, jar: 1 }], count: 2, tools: ["knife"], result: { kind: "item", id: "pickles" } },
  pottedMeal: { category: "food", purpose: "Zupa albo gulasz zamknięte w słoiku się nie psują.", work: 14, requirements: { stew: 1, jar: 1 }, or: [{ hunterStew: 1, jar: 1 }, { fishSoup: 1, jar: 1 }, { soup: 1, jar: 1 }], station: "kitchen", result: { kind: "item", id: "pottedMeal" } },
};
