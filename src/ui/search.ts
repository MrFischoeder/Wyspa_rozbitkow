import { items, type ItemId } from "../game/data/items";
import { recipes, type Recipe, type RecipeId } from "../game/data/recipes";
import { needsList } from "../game/parts";
import { madeBy, recipeName } from "./hud";

// Wyszukiwarka w księdze receptur. Nie zważa na polskie znaki, wielkość liter, odmianę słów i drobne literówki.

/** Działy księgi. Ich nazwy też są hasłami. */
export const groups: readonly [Recipe["category"], string][] = [["tools", "Narzędzia"], ["materials", "Materiały"], ["building", "Obóz"], ["stations", "Warsztaty"], ["storage", "Skrzynie i meble"], ["traps", "Pułapki"], ["defence", "Obrona"], ["medicine", "Leki"], ["food", "Jedzenie"]];

/** Hasła, pod którymi ktoś może szukać całego zestawu rzeczy, a nie jednej. Pierwsze są rzeczy najbardziej potrzebne. */
export const topics: readonly { words: string; recipes: readonly RecipeId[] }[] = [
  { words: "szycie szyć uszyć zszywanie krawiec", recipes: ["needle", "thread", "agaveFiber", "canvas", "scrapedHide", "tailor", "loom", "decorticator", "crankedFiber"] },
  { words: "ubranie ubrania odzież ciuchy strój", recipes: ["coat", "sandals", "hideBoots", "hideJacket", "pocketVest", "hideCap", "needle", "thread", "tailor"] },
  { words: "buty obuwie", recipes: ["sandals", "hideBoots"] },
  { words: "pancerz zbroja ochrona osłona", recipes: ["barkArmor", "hideArmor", "plateArmor", "helmet", "hideCap", "hideJacket", "hideBoots", "woodShield"] },
  { words: "wiązanie sznur sznurek powróz", recipes: ["twine", "rope", "fiber"] },
  { words: "pieczenie smażenie grill kijek patyk nabijanie", recipes: ["carveStick", "fishOnStick", "meatOnStick", "lobsterOnStick", "potatoOnStick", "cornOnStick", "rawSkewer", "cookedFish", "roastMeat"] },
  { words: "ogień rozpalanie podpałka palenie ciepło ognisko", recipes: ["campfire", "tinder", "carveStick", "fireSteel", "fireRing", "spit", "torch", "resinTorch", "charcoal"] },
  { words: "światło oświetlenie ciemność noc", recipes: ["torch", "resinTorch", "lamp", "solar"] },
  { words: "woda picie pragnienie deszcz deszczówka", recipes: ["collector", "waterHole", "dugWell", "well", "pot", "bucket", "canister", "woodBarrel", "metalBarrel", "pump"] },
  { words: "jedzenie głód gotowanie pieczenie smażenie obiad kuchnia", recipes: ["stickSpear", "campfire", "spit", "tripod", "kitchen", "pot", "cookedFish", "roastMeat", "skewers", "soup", "stew", "bakedPotato", "roastedCorn"] },
  { words: "zapasy konserwowanie wędzenie suszenie przetwory", recipes: ["dryer", "oven", "salt", "jar", "driedFruit", "smokedFish", "smokedMeat", "saltedFish", "saltedMeat", "jam", "pickles", "pottedMeal", "cellar"] },
  { words: "łowienie wędkarstwo ryby połów", recipes: ["fishingRod", "castNet", "stickSpear", "bambooSpear", "harpoon", "cage", "net", "pier"] },
  { words: "broń walka polowanie", recipes: ["stickSpear", "bambooSpear", "spear", "bow", "arrow", "crossbow", "bolt", "obsidianClub", "obsidianArrow", "metalSpear", "harpoon", "speargun", "knife", "woodShield"] },
  { words: "strzelanie amunicja pociski", recipes: ["bow", "arrow", "obsidianArrow", "crossbow", "bolt", "speargun"] },
  { words: "ostrze cięcie ostre", recipes: ["blade", "shellBlade", "obsidianBlade", "knife", "obsidianKnife", "metalKnife"] },
  { words: "leczenie leki lekarstwo rana rany zdrowie krwawienie jad trucizna zatrucie choroba", recipes: ["bandage", "herbBandage", "poultice", "salve", "antidote", "mintTea", "toadDrops", "strongBrew", "nightSalve", "elixir", "strongAntidote", "moonElixir", "medkit"] },
  { words: "obrona najazd kanibale mur ogrodzenie płot", recipes: ["palisade", "gate", "spikes", "watchtower", "bell"] },
  { words: "pułapka sidła", recipes: ["snare", "pit", "cage", "net"] },
  { words: "plecak torba noszenie", recipes: ["sack", "palmBasket", "bigSack", "backpack", "hidePack", "diveBag", "pocketVest", "pocketJacket"] },
  { words: "ubranie ubrania odzież strój kieszenie pas paski pochwa kurtka rękawice spodnie buty czapka", recipes: ["ropeBelt", "belt", "knifeBelt", "pouchBelt", "pouchKnifeBelt", "bigBelt", "bigKnifeBelt", "hideCap", "hideJacket", "pocketVest", "pocketJacket", "hideGloves", "hidePants", "hideBoots", "sandals", "coat"] },
  { words: "światło latarka czołówka ciemność", recipes: ["torch", "resinTorch", "headlamp", "lamp"] },
  { words: "pojemnik przechowywanie schowek magazyn", recipes: ["basket", "chest", "strongChest", "woodBarrel", "metalBarrel", "woodshed", "granary", "cellar"] },
  { words: "spanie sen łóżko nocleg", recipes: ["cot", "bunk", "shelter"] },
  { words: "drewno rąbanie piłowanie ścinanie kłoda deska", recipes: ["axe", "saw", "splitLog", "chopSticks", "plank", "trunkPlank", "sawnPlank", "hammer"] },
  { words: "kopanie górnictwo skały ruda kruszec", recipes: ["pickaxe", "shovel", "sledge", "metalPickaxe", "metalShovel"] },
  { words: "kowalstwo hutnictwo żelazo stal wytapianie metalowe", recipes: ["forge", "metal", "kiln", "charcoal", "nails", "sheet", "girderSteel", "metalKnife", "metalAxe", "metalPickaxe", "metalShovel", "metalSpear", "pliers", "wrench", "crowbar"] },
  { words: "rozbieranie rozbieranie na części demontaż rozebrać złożyć przenieść", recipes: ["crowbar", "hammer"] },
  { words: "garncarstwo ceramika glina", recipes: ["kiln", "pot", "jar", "brick", "shovel"] },
  { words: "ogród uprawa rolnictwo sadzenie grządka nawóz", recipes: ["bed", "composter", "compost", "waterHole", "dugWell", "well", "bucket"] },
  { words: "butla tlen powietrze nurkowanie pompa", recipes: ["compressor", "snorkel", "fins", "hideFins"] },
  { words: "projekt projektowanie plan rysowanie dom chata tratwa łódź statek", recipes: ["drafting"] },
  { words: "prąd elektryka elektryczność energia", recipes: ["electrics", "solar", "lamp", "pump", "compressor", "wire", "cable", "radio"] },
  { words: "ratunek pomoc maszt sygnał", recipes: ["tower", "radio", "solar", "electrics"] },
  { words: "paliwo benzyna silnik motor", recipes: ["refinery", "fuel", "canister", "engine", "metalBarrel"] },
  { words: "bukłak manierka worek naczynie naczynia zbiornik butelka tykwa woda", recipes: ["waterskin", "sealedSkin", "pot", "bucket"] },
  { words: "nurkowanie pływanie", recipes: ["snorkel", "fins", "hideFins", "diveBag", "headlamp", "speargun", "harpoon", "rawRubber", "rubber"] },
  { words: "guma gumowy kauczuk lateks wulkanizacja uszczelka", recipes: ["rawRubber", "rubber", "fins", "hideFins", "snorkel", "wire", "cable"] },
  { words: "mapa nawigacja kierunek", recipes: ["map", "compass"] },
  { words: "dom budowanie budowa", recipes: ["shelter", "plank", "brick", "nails", "hammer", "saw"] },
];

/** Dom i tratwa powstają z planu, a nie z receptury, więc szuka się ich osobno. */
const planned = { house: "dom chata budynek ściana dach podłoga piętro schody drabina drzwi okno", raft: "tratwa łódź łódka statek żagiel wiosło pokład ster dłubanka kajak" };

/** Tekst małymi literami i bez polskich znaków. */
export const plain = (text: string) => text.toLowerCase().replaceAll("ł", "l").normalize("NFD").replace(/\p{M}/gu, "");
const wordsOf = (text: string) => plain(text).match(/[a-z0-9]+/g) ?? [];
/** Końcówki, którymi słowo może się różnić w odmianie: igła, igły, igłą, igłami. */
const ENDING = /^([aeiouy][a-z]{0,2}|m|mi|w|ow|k|)$/;

/** Czy słowo z księgi pasuje do wpisanego. */
function fits(word: string, asked: string): boolean {
  if (word.startsWith(asked)) return true;
  if (asked.length < 3) return false;
  let same = 0;
  while (same < word.length && word[same] === asked[same]) same++;
  // Wspólny początek musi być większą częścią słowa, żeby „ściana” nie pasowała do „ścięty”.
  return same >= 3 && same * 2 > asked.length && ENDING.test(word.slice(same)) && ENDING.test(asked.slice(same));
}

/** Czy słowa różnią się najwyżej jedną literą: brakującą, dodatkową, inną albo zamienioną z sąsiednią. */
function almost(word: string, asked: string): boolean {
  if (asked.length < 4 || Math.abs(word.length - asked.length) > 1) return false;
  let from = 0;
  while (from < asked.length && word[from] === asked[from]) from++;
  const a = word.slice(from), b = asked.slice(from);
  return a.slice(1) === b.slice(1) || a.slice(1) === b || a === b.slice(1) || (a[0] === b[1] && a[1] === b[0] && a.slice(2) === b.slice(2));
}

export interface Found {
  /** To, czego gracz szuka. */
  exact: RecipeId[];
  /** Receptury na składniki i narzędzia do tego, czego szuka. */
  parts: RecipeId[];
  /** Do czego przydaje się szukana rzecz. */
  uses: RecipeId[];
  /** Szukana rzecz, której się nie wytwarza, tylko znajduje. */
  loose: ItemId[];
  house: boolean;
  raft: boolean;
}

/** Słowa, które nic nie mówią o szukanej rzeczy. */
const SMALL = new Set(["do", "na", "ze", "od", "dla", "jak", "co", "zrobic", "robic", "potrzebuje"]);
const all = Object.keys(recipes) as RecipeId[];
const setsOf = (id: RecipeId) => [recipes[id].requirements, ...(recipes[id].or ?? [])];
const itemsIn = (id: RecipeId) => [...setsOf(id).flatMap((set) => needsList(set).map(([item]) => item)), ...(recipes[id].tools ?? [])];
const once = <T>(list: readonly T[], without: readonly T[] = []) => [...new Set(list)].filter((one) => !without.includes(one));

/** Szuka w księdze. `allowed` mówi, które receptury gracz może zobaczyć. */
export function search(text: string, allowed: (id: RecipeId) => boolean): Found | null {
  const words = wordsOf(text).filter((word) => word.length > 1), telling = words.filter((word) => !SMALL.has(word)), asked = telling.length ? telling : words;
  if (!asked.length) return null;
  const known = all.filter(allowed), look = (like: (word: string, one: string) => boolean): Found => {
    const has = (words: string) => { const list = wordsOf(words); return asked.every((one) => list.some((word) => like(word, one))); };
    // Najpierw rzeczy, których nazwa zaczyna się od szukanego słowa: „nóż” to nóż, a dopiero potem „obsydianowy nóż”.
    const rank = (id: RecipeId) => { const list = wordsOf(recipeName(id)); return Number(!like(list[0]!, asked[0]!)) * 10 + list.length; };
    const named = known.filter((id) => has(recipeName(id)) || has(madeBy(id).name)).sort((a, b) => rank(a) - rank(b));
    const topic = topics.filter(({ words }) => has(words)).flatMap((one) => one.recipes), group = groups.filter(([, title]) => has(title)).flatMap(([category]) => known.filter((id) => recipes[id].category === category));
    const exact = once([...named, ...topic, ...group]).filter(allowed);
    const loose = (Object.keys(items) as ItemId[]).filter((id) => has(items[id].name) && !all.some((one) => recipes[one].result.kind === "item" && recipes[one].result.id === id));
    const wanted = new Set<string>(loose), stands = new Set<string>();
    for (const id of named) { const { kind, id: made } = recipes[id].result; (kind === "item" ? wanted : stands).add(made); }
    const needed = new Set<string>(named.flatMap(itemsIn)), places = new Set<string>(named.flatMap((id) => recipes[id].station ?? []));
    const makes = (id: RecipeId) => { const { kind, id: made } = recipes[id].result; return kind === "item" ? needed.has(made) : kind === "building" && places.has(made); };
    const parts = once(known.filter(makes), exact);
    const uses = once(known.filter((id) => itemsIn(id).some((item) => wanted.has(item)) || stands.has(recipes[id].station ?? "") || has(recipes[id].purpose)), [...exact, ...parts]);
    return { exact, parts, uses, loose, house: has(planned.house), raft: has(planned.raft) };
  };
  const found = look(fits), empty = ({ exact, uses, loose, house, raft }: Found) => !exact.length && !uses.length && !loose.length && !house && !raft;
  // Literówki dopiero wtedy, gdy nic nie pasuje, żeby nie mieszały się z trafnymi wynikami.
  return empty(found) ? look((word, one) => fits(word, one) || almost(word, one) || almost(word.slice(0, one.length), one)) : found;
}

/** Pole wyszukiwania. Jest jedno na cały czas gry, bo wstawione od nowa chowałoby klawiaturę telefonu. */
export function createSearch(changed: () => void) {
  const field = document.createElement("input"), clear = document.createElement("button"), bar = document.createElement("div");
  field.type = "text";
  field.className = "pin-text";
  field.dataset.key = "search";
  field.placeholder = "Szukaj, np. igła albo szycie";
  field.setAttribute("aria-label", "Szukaj w recepturach");
  field.autocomplete = "off";
  field.enterKeyHint = "search";
  field.maxLength = 40;
  clear.type = "button";
  clear.className = "do plain";
  clear.dataset.key = "search-clear";
  clear.textContent = "Wyczyść";
  bar.className = "search";
  bar.append(field);
  const show = () => { if (!field.value) clear.remove(); else if (!clear.isConnected) bar.append(clear); changed(); };
  field.addEventListener("input", show);
  // Litery to nie sterowanie postacią.
  field.addEventListener("keydown", (e) => { if (e.code === "Escape") return; e.stopPropagation(); if (e.code === "Enter") field.blur(); });
  clear.addEventListener("click", () => { field.value = ""; show(); });
  return { bar, text: () => field.value, typing: () => document.activeElement === field && bar.isConnected };
}
/** Ile receptur pokazać w dalszych częściach wyników. */
export const MOST_USES = 12;
