import { tells } from "../game/mode";
import { crateAround } from "../game/crates";
import { airIn, nextTank, tanksOn } from "../game/air";
import { waters } from "../game/data/liquids";
import { lookOf, pileName } from "./piles";
import { makeOf } from "../game/data/upkeep";
import { captives } from "../game/data/captives";
import { preys } from "../game/data/traps";
import { heldTool } from "../game/upkeep";
import { pages } from "../game/data/story";
import { locks } from "../game/data/locks";
import { creatures, type CreatureId } from "../game/data/creatures";
import { crops } from "../game/data/crops";
import { animals } from "../game/data/animals";
import { items, type ItemId } from "../game/data/items";
import { DIVE } from "../game/data/balance";
import { hazards, type HazardKind } from "../game/data/hazards";
import { milestones, TECH_TREE } from "../game/data/milestones";
import { buildings, recipes, type RecipeId } from "../game/data/recipes";
import { stores } from "../game/data/stores";
import { siteAt } from "../game/data/sites";
import { weathers } from "../game/data/weather";
import { islands, zoneAt } from "../game/data/zones";
import type { NightRisk } from "../game/night";
import type { GameState } from "../game/state";
import { airLeft, bagSlots, bagUsed, canBreathe, canHold, canPower, hasLight, isNight, isSheltered, jobSeconds, type GameEvent, type Rejection } from "../game/turn";
import { spotName } from "../game/data/wrecks";

export const rejections: Partial<Record<Rejection, string>> = {
  tooHungry: "Nie masz siły z głodu. Najpierw coś zjedz.",
  tooThirsty: "Nie masz siły z pragnienia. Najpierw się napij.",
  tooTired: "⚡ Brak tchu! Odpocznij chwilę, siły same wrócą.",
  swimming: "Tego nie zrobisz w wodzie. Najpierw wyjdź na brzeg.",
  inventoryFull: "Nie masz na to miejsca. Schowaj coś do skrzyni, zrób plecak albo wyrzuć.",
  farFromStore: "Trzeba stać przy pojemniku.",
  storeFull: "Pojemnik jest pełny.",
  storeNotEmpty: "Najpierw opróżnij skrzynię.",
  handsFull: "Masz pełne ręce. Najpierw połóż to, co niesiesz.",
  tooMuchLying: "Na wyspach leży już za dużo twoich rzeczy. Podnieś coś albo schowaj do skrzyni.",
  backpackInUse: "Najpierw opróżnij plecak. Bez niego tyle nie uniesiesz.",
  missingMaterials: "Brakuje materiałów.",
  needsCampfire: "Stań przy ognisku.",
  needsRing: "Do tego trzeba ogniska w kamieniach. Obłóż ognisko sześcioma kamieniami.",
  needsSpit: "Do tego trzeba rusztu. Dostaw stojaki do ogniska w kamieniach.",
  needsSkewer: "Nabij jedzenie na zaostrzony patyk i weź go do ręki.",
  noKettle: "Nad ogniem nie ma garnka. Przenieś go tu z plecaka.",
  potFull: "Więcej do garnka nie wejdzie.",
  potBusy: "Garnek jest zajęty.",
  needsFuel: "Nie ma w nim drewna. Najpierw dołóż patyków.",
  fireFull: "Więcej drewna się nie zmieści.",
  notWorn: "Jest jeszcze w dobrym stanie.",
  needsWorkshop: "Stań przy warsztacie.",
  needsLoom: "Stań przy krośnie.",
  needsDecorticator: "Stań przy skrobaku na korbę.",
  needsTailor: "Stań przy stole krawieckim.",
  needsKiln: "Stań przy piecu glinianym.",
  needsKitchen: "Stań przy kuchni.",
  needsDryer: "Stań przy suszarni.",
  needsTripod: "Do tego trzeba trójnogu z garnkiem.",
  needsOven: "Stań przy kamiennym piecu.",
  needsForge: "Stań przy kuźni.",
  needsRefinery: "Stań przy rafinerii.",
  needsCode: "Sejf ma zamek szyfrowy. Szyfr zna wojsko, poszukaj go w papierach z bunkrów.",
  needsPot: "Potrzebne jest gliniane naczynie, wiadro albo kanister.",
  tribalLand: "Tubylcy nie pozwalają niczego budować na swojej wyspie.",
  tribeAngry: "Osada jest na ciebie zła. Połóż dary na kamieniu przed wejściem.",
  giftToday: "Dziś już dostali od ciebie dar. Przyjdź jutro.",
  fedToday: "Dzisiejsza miska już zjedzona. Przyjdź jutro.",
  needsGranary: "Najpierw zbuduj spichlerz w swojej bazie.",
  needsBed: "Brakuje wolnego łóżka pod dachem. Postaw posłanie w domu albo obok schronienia.",
  needsRoof: "Brakuje miejsca pod dachem: schronienia albo pokoju na parterze obok spichlerza.",
  needsStock: "W spichlerzu jest za mało jedzenia, żeby kogoś zaprosić.",
  oneGranary: "Spichlerz może stać tylko jeden.",
  packInTheWay: "Na plecach masz plecak. Zdejmij go na lądzie albo na tratwie, zanim założysz butle.",
  tanksOnBack: "Najpierw zdejmij butle. Plecak i butle nie zmieszczą się razem na plecach.",
  tooMuchForTank: "Z butlami na plecach masz tylko kilka miejsc przy pasie. Zostaw resztę rzeczy w skrzyni.",
  binFull: "Tam nie ma już wolnego miejsca.",
  cantSling: "Na plecach powiesisz tylko duże narzędzie albo broń.",
  wrongHand: "Światło i tarcza są do lewej ręki, a broń i narzędzia do prawej.",
  noTrust: "Za mało ci ufają, żeby handlować. Przynieś im dar.",
  notFriend: "Wydadzą jeńca tylko przyjacielowi osady.",
  tooPoor: "Brakuje ci monet albo pereł.",
  soldOut: "Na dziś to już wszystko. Przyjdź jutro.",
  emptyPurse: "Osada nie ma już dziś monet.",
  weaponOut: "Z bronią w ręce nikt z tobą nie porozmawia. Schowaj ją.",
  needsVesselInBox: "Woda rozlałaby się w środku. Włóż tam najpierw naczynie, a woda z niego przejdzie razem z nim.",
  needsEmptyVessel: "Potrzebne puste naczynie. Brudna woda zepsułaby tę, którą już niesiesz.",
  dirtyWater: "To brudna woda z bagna. Nie da się jej pić, ale możesz nią podlać grządki.",
  holdVessel: "Weź do ręki naczynie na wodę, na przykład wiadro albo butelkę.",
  emptyVessel: "Naczynie w ręce jest puste.",
  needsVessel: "Nie masz wolnego naczynia na wodę. Zrób wiadro albo zjedz kokos i zachowaj skorupę.",
  needsCanister: "Nie masz pustego kanistra. Zrobisz go w kuźni.",
  wrongLiquid: "Do beczki wejdzie tylko jeden rodzaj płynu naraz.",
  needsSpear: "Tej ryby nie złapiesz ręką. Potrzebna jest włócznia.",
  needsPliers: "Potrzebne są szczypce. Są w skrzynkach z narzędziami przy wrakach.",
  weakPower: "Wołanie o pomoc bierze 60% akumulatora. Poczekaj, aż słońce go naładuje.",
  noAmmo: "Nie masz czym strzelać. Zrób strzały albo bełty.",
  needsSeaWater: "Sól jest z wody morskiej. Zrób ją przy ognisku na heksie z brzegiem.",
  needsGirders: "Obok musi leżeć tyle segmentów masztu. Są przy wrakach na innych wyspach.",
  needsRope: "Do holowania potrzebna jest lina.",
  raftTooWide: "Razem byłyby za duże. Największa tratwa ma 10 na 6 pól.",
  towFull: "Ta tratwa nie uciągnie więcej. Dwa segmenty ciągnie dopiero tratwa z 8 pól.",
  stillTowing: "Najpierw odwiąż segmenty masztu.",
  needsMast: "Radiostacja nie ma anteny. Postaw maszt radiowy do 25 m od niej.",
  noPower: "Za mało prądu. Panel z akumulatorem musi stać do 25 m stąd i się naładować.",
  needsWrench: "Potrzebny jest klucz. Jest w skrzynkach z narzędziami przy wrakach.",
  needsComposter: "Stań przy kompostowniku.",
  needsWater: "Weź do ręki naczynie z wodą, na przykład wiadro.",
  wellEmpty: "Sucho. Woda podchodzi powoli, wróć za kilka godzin.",
  needsWaterHole: "Najpierw wykop dołek na wodę: weź łopatę do ręki, odejdź od morza i naciśnij „Kop”.",
  needsDugWell: "Najpierw pogłęb dołek na wodę, a dopiero potem buduj nad nim studnię.",
  collectorEmpty: "Zbieracz jest pusty. Woda przybywa o świcie.",
  alreadyBuilt: "To już stoi obok.",
  furnaceCold: "Najpierw rozpal piec: dołóż drewna i podłóż ogień.",
  stillBurning: "Tu się jeszcze pali. Poczekaj, aż ogień zgaśnie.",
  notOnBeach: "Tratwę buduje się przy samej wodzie.",
  farFromBoat: "Trzeba stać przy tratwie.",
  missingTools: "Brakuje narzędzia.",
  unknownRecipe: "Tej receptury jeszcze nie znasz. Zobacz kroki milowe w księdze.",
  needsAxe: "Potrzebna jest siekiera w ręce. Zrobisz ją w księdze receptur.",
  needsShovel: "Potrzebna jest łopata. Zrobisz ją w warsztacie.",
  needsPickaxe: "Potrzebny jest kilof. Zrobisz go w księdze receptur.",
  needsCup: "Potrzebny jest pusty kokos na sok. Zostaje po zjedzonym kokosie.",
  sapSlow: "Sok dopiero kapie do kubka. Wróć za kilka godzin.",
  needsKnife: "Potrzebny jest nóż albo ostrze z muszli. Zrobisz je w księdze receptur.",
  needsKindling: "Brakuje podpałki. Weź liść palmowy, wióry ze struganego patyka, korę albo hubkę.",
  needsFire: "Nie masz czym zapalić ognia. Wystarczą dwa patyki.",
  tooWetForFire: "W burzy patyki nie zapłoną. Potrzebne są zapałki, zapalniczka albo krzesiwo z hubką.",
  canoeAlone: "Dłubanki nie da się połączyć z tratwą.",
  needsHammer: "Do budowania potrzebny jest młotek. Zrobisz go w księdze receptur.",
  raftUnfinished: "Tratwa jeszcze nie pływa. Dokończ pokład i napęd.",
  boatHasEnough: "Więcej nie trzeba.",
  notOceanGoing: "Ta tratwa nie przepłynie oceanu.",
  needsProvisions: "Za mały zapas jedzenia na drogę do domu.",
  boatDamaged: "Kadłub jest zbyt uszkodzony. Najpierw go napraw.",
  atSea: "Tego nie zrobisz na wodzie. Najpierw przybij do brzegu.",
  foodWouldSpoil: "Świeże jedzenie zepsuje się w drodze.",
  insideSite: "Tu się nie da. Najpierw wyjdź na zewnątrz.",
  needsKey: "Zamknięte. Klucz leży gdzieś w tych lochach.",
  noTanks: "Nie masz przy sobie żadnej butli do napełnienia.",
  tanksFull: "Wszystkie butle są już pełne.",
  compressorDry: "Sprężarka potrzebuje prądu z panelu do 25 m stąd albo kanistra paliwa.",
  noFuel: "Generator nie ma paliwa. Potrzebny jest kanister.",
  liftDead: "Winda nie ma prądu. Uruchom generator, stoi we wnęce obok.",
  hatchBolted: "Właz jest zaryglowany od dołu.",
  tooDark: "Za ciemno, żeby czegoś szukać. Potrzebna pochodnia.",
  underwater: "Tego nie zrobisz pod wodą. Najpierw wróć na tratwę.",
  tooDeep: "Tratwa jest na górze. Najpierw wypłyń.",
  roughSea: "W burzy fale są za duże na nurkowanie.",
  badPlan: "Tego planu nie da się zbudować.",
  farFromHouse: "Trzeba stać przy domu.",
  noFreshWater: "Tu nie ma słodkiej wody.",
};
const beastNames = Object.fromEntries((Object.keys(creatures) as CreatureId[]).map((id) => [id, creatures[id].name.toLowerCase()])) as Record<CreatureId, string>;
export const causes = {
  ...beastNames,
  snake: hazards.snake.name, treeSnake: hazards.treeSnake.name, spider: hazards.spider.name, dartTrap: hazards.dartTrap.name, brokenFloor: hazards.brokenFloor.name, mine: hazards.mine.name, vent: hazards.vent.name, jellyfish: hazards.jellyfish.name, shark: hazards.shark.name, barracuda: hazards.barracuda.name, moray: hazards.moray.name,
  dark: "upadek w ciemności", animal: "dzikie zwierzę", sea: "zatonięcie tratwy", drowning: "utonięcie", worn: "utonięcie z braku sił", storm: "burza", eruption: "kamień z wulkanu", hunger: "głód", thirst: "pragnienie",
} as const;

/** Czas gry słowami, np. „3 h” albo „40 min”. */
export const hoursOf = (minutes: number): string => (minutes >= 90 ? `${Math.round(minutes / 60)} h` : `${Math.max(1, Math.round(minutes))} min`);

const taken = (list: readonly { id: ItemId; quantity: number }[]) => list.map(({ id, quantity }) => `${items[id].icon} ${quantity}`).join(", ");
/** Tekst dla gracza albo null, gdy zdarzenia nie trzeba ogłaszać. Bez `told` nie ma w nim czasów ani liczb, które gracz ma odkryć sam. */
export function describe(event: GameEvent, told = true): string | null {
  switch (event.type) {
    case "actionRejected": return rejections[event.reason] ?? null;
    case "hintFound": return "📜 W gnieździe leży strzęp planu! Na górze ekranu widać teraz, gdzie jest skarb.";
    case "pageFound": return `📜 ${pages[event.page].title}. Przeczytasz to w dzienniku, w plecaku.`;
    case "tabletsRead": return "📚 Dwa słowniki pasują do siebie! Tablice wysp da się teraz przeczytać po polsku.";
    case "heartFound": return "❤️‍🔥 Serce Góry! Jest ciepłe i bije. Jego miejsce jest w kraterze wulkanu.";
    case "heartReturned": return "🌋 Serce wpada w ogień, a ziemia cichnie. Zmarli w podziemiach zasypiają na zawsze.";
    case "keyFound": return `${locks[event.lock]!.icon} ${locks[event.lock]!.key}! Poszukaj w tych lochach bramy, do której pasuje.`;
    case "gateOpened": return `🔓 Otwarte: ${locks[event.lock]!.gate.toLowerCase()}.`;
    case "generatorStarted": return "⚙️ Generator ruszył. Winda ma prąd!";
    case "hatchOpened": return "🔓 Rygiel puścił. Drabiną można teraz chodzić w obie strony.";
    case "siteEntered": return null;
    case "surfaced": return null;
    case "tankOpened": return `🧯 Oddychasz z butli${told ? `: ${event.seconds} s powietrza` : ""}. ${event.left > 0 ? `Butle z powietrzem na później: ${event.left}` : "To ostatnia!"}`;
    case "tanksFilled": return `🫧 ${event.count > 1 ? `Napełnione butle: ${event.count}` : "Butla jest pełna"}. ${event.by === "fuel" ? "Poszedł na to kanister paliwa." : told ? "Każda daje " + event.seconds + " s powietrza." : ""}`.trimEnd();
    case "airLow": return told ? `🫧 Powietrza na ${event.seconds} s. Wypływaj!` : "🫧 Powietrze się kończy. Wypływaj!";
    case "torchLit": return !event.source ? `🔥 Pochodnia się wypaliła. Zapalasz od niej następną. ${event.left > 0 ? `W zapasie zostało: ${event.left}` : "To ostatnia!"}` : `🔥 Zapalasz pochodnię${event.source && event.source !== "hearth" ? ` ${litBy[event.source]}` : event.source ? " od ognia" : ""}. ${event.left > 0 ? `Zostało ich: ${event.left}` : "To ostatnia!"}`;
    case "fireOut": return event.near ? "🔥 Ogień zgasł, bo drewno się wypaliło. Dołóż patyków i rozpal go na nowo." : null;
    case "fireLow": return event.near ? "🔥 Ogień dogasa. Dołóż drewna." : null;
    case "fireFed": return `${items[event.itemId].icon} Dokładasz do ognia.${told ? ` Starczy na ${hoursOf(event.minutes)}.` : ""}`;
    case "fireTended": return null;
    case "potReady": return event.near ? `🍲 Gotowe: ${items[event.itemId].icon} ${items[event.itemId].name.toLowerCase()}. Zdejmij z ognia.` : null;
    case "fireLit": return event.source === "hearth" ? null : `🔥 Rozpalasz ogień ${litBy[event.source]}.`;
    case "torchCold": return "🌑 Pochodnia się nie pali. Zapal ją przyciskiem obok.";
    case "batteryLoaded": return `🔋 Wkładasz do latarki nową baterię. ${event.left > 0 ? `Zostało ich: ${event.left}` : "To ostatnia!"}`;
    case "flashlightDead": return "🔦 Latarka nie świeci, brakuje baterii. Są w wojskowych skrzynkach.";
    case "torchSoaked": return "💦 Woda zgasiła pochodnię.";
    case "slung": return event.on ? `🎒 Na plecach: ${items[event.itemId].icon} ${items[event.itemId].name.toLowerCase()}` : `${items[event.itemId].icon} Schowane w plecaku`;
    case "held": return event.itemId ? `✊ W ${event.side === "left" ? "lewej" : "prawej"} ręce: ${lookOf(event.itemId, event.make).icon} ${lookOf(event.itemId, event.make).name.toLowerCase()}` : `${event.side === "left" ? "Lewa" : "Prawa"} ręka jest pusta.`;
    case "lightLow": return `${event.flashlight ? "Bateria zaraz się wyczerpie" : "Pochodnia zaraz zgaśnie"}${told ? `: ${event.minutes} min` : ""}.`;
    case "lightOut": return `🌑 Nie masz światła!${told ? " Zrób pochodnię: 1 patyk i 1 liść." : ""}`;
    case "itemFound": return `${items[event.itemId].icon} ${items[event.itemId].name} +${event.quantity}${waters.includes(event.itemId) ? " · w naczyniach" : ""}${!told ? "" : event.roams ? event.regrowDays === 7 ? " · nowy krzak urośnie za tydzień w innym miejscu" : " · nowa wyrośnie za kilka dni w innym miejscu" : event.regrowDays ? ` · odrośnie za ${event.regrowDays} dni` : ""}`;
    case "sproutBroken": return "🌱 Młody krzak: nic na nim jeszcze nie było.";
    case "foodSpoiled": return `${event.stored ? "W pojemnikach zepsuło się" : "Zepsuło się w nocy"}: ${items[event.itemId].icon} ${items[event.itemId].name} × ${event.quantity}`;
    case "nightFell": return "🌙 Zapadła noc.";
    case "tremor": return event.minutes > 60 ? "🌋 Ziemia drży, a nad wulkanem rośnie czarny dym." + (told ? " Za kilka godzin będzie erupcja." : "") : "🌋 Ziemia drży coraz mocniej! Poszukaj dachu nad głową.";
    case "eruptionStarted": return "🌋 Erupcja! Z nieba lecą kamienie. Uciekaj z czerwonych kręgów albo schowaj się pod dachem.";
    case "eruptionOver": return "🌋 Wulkan cichnie. Stygną nowe skały z obsydianu.";
    case "houseStruck": return `🪨 Kamień z wulkanu trafił w twój dom! Zerwany dach: ${event.count} ${event.count === 1 ? "część" : "części"}. Podejdź i dotknij „Buduj”.`;
    case "exhausted": return event.stat === "stamina" ? "⚡ Opadasz z sił!" : event.stat === "hunger" ? "🍖 Głodujesz! Tracisz zdrowie." : "💧 Usychasz z pragnienia! Tracisz zdrowie.";
    case "ambushed": return `🎯 Z zaskoczenia: ${creatures[event.kind].name.toLowerCase()}!`;
    case "fishLost": return event.nothing ? "🎣 Nic nie bierze. Spróbuj jeszcze raz albo w innym miejscu." : event.tool.toLowerCase().endsWith("spear") ? "🔱 Ryba uciekła." : event.tool === "castNet" ? "🥅 Sieć wyszła pusta, ryby uciekły." : "🎣 Ryba zerwała się z haczyka.";
    case "shot": return null;
    case "shotLost": return `🌊 ${items[event.itemId].name}: przepadło w wodzie.`;
    case "shotBroke": return `💥 ${items[event.itemId].name}: jedna sztuka pękła po kilku strzałach.`;
    case "hazardSlain": return `🪝 Trafione: ${hazards[event.kind].name.toLowerCase()}`;
    case "cooked": return `${items[event.itemId].icon} ${event.quality === "best" ? "Wyszło idealnie" : event.quality === "burnt" ? "Spalone na węgiel, nie da się tego zjeść" : "Gotowe"}${event.quality === "burnt" ? "." : `: ${items[event.itemId].name}${event.quantity > 1 ? ` × ${event.quantity}` : ""}`}`;
    case "nothingFound": return "Tym razem się nie udało.";
    case "radioHeard": return `📡 Jutro: ${weathers[event.weather].icon} ${weathers[event.weather].name.toLowerCase()}.${event.first ? " Na mapie morza są teraz wszystkie wyspy, wraki i ruiny!" : ""}`;
    case "refueled": return `⛽ Wlewasz kanister paliwa. ${event.left > 0 ? `Zostało ich: ${event.left}` : "To ostatni!"}`;
    case "fuelOut": return "⛽ Bak jest pusty, silnik nie działa. Kanistry leżą przy wrakach.";
    case "planted": return `🌱 Posadzone: ${crops[event.kind].name.toLowerCase()}${event.compost ? " z kompostem" : ""}. Podlewaj codziennie z naczynia w ręce, chyba że pada.`;
    case "trapSprung": return `${preys[event.prey].icon} Coś się złapało: ${buildings[event.trap].name.toLowerCase()}.`;
    case "trapBaited": return `${items[event.bait].icon} Przynęta założona. Zajrzyj tu rano albo wieczorem.`;
    case "trapMended": return `${buildings[event.trap].icon} Naprawione: ${buildings[event.trap].name.toLowerCase()}.`;
    case "bedsWatered": return "💧 Grządki podlane do rana.";
    case "drank": return event.thirst >= 1 ? `💧 Napojenie +${Math.round(event.thirst)}` : "Nie chce ci się pić.";
    case "moved": return event.firstVisit ? `Nowe miejsce: ${zoneAt(event.to).name}` : null;
    case "consumed": return `${items[event.itemId].restores?.hunger ? "Zjedzone" : "Użyte"}: ${items[event.itemId].name}`;
    case "attacked": return `Nocny atak: ${animals[event.animal].icon} ${animals[event.animal].name.toLowerCase()}! Zdrowie −${event.amount}`;
    case "tribeTrust": return `🤝 ${event.why === "greeting" ? "Przywitanie" : "Dar przyjęty"}. Zaufanie osady +${event.gained}`;
    case "tribeFriend": return "🛖 Osada uważa cię za przyjaciela!";
    case "bought": return `🪙 Kupione: ${items[event.itemId].name} × ${event.quantity}`;
    case "sold": return `🪙 Sprzedane: ${items[event.itemId].name}, ${event.coins} ${event.coins === 1 ? "moneta" : event.coins < 5 ? "monety" : "monet"}`;
    case "captiveFreed": return `🕊️ ${captives[event.who]!.name}: wolność! Poczeka przy ognisku w osadzie.`;
    case "crewJoined": return `🛶 ${captives[event.who]!.name} przypłynie do ciebie o świcie.`;
    case "raidSighted": return event.runaway !== undefined ? `🔔 Długie łodzie na horyzoncie! Kanibale kogoś gonią. ${captives[event.runaway]!.name} płynie prosto do twojej bazy.` : `🔔 Łodzie kanibali na horyzoncie! Płynie ich ${event.size}. Przygotuj się do obrony.`;
    case "raidLanded": return event.runaway !== undefined ? `🆘 ${captives[event.runaway]!.name}: „${captives[event.runaway]!.plea}” Zatrzymaj pogoń!` : "⚔️ Kanibale są na brzegu! Podchodzą z kilku stron.";
    case "runawaySaved": return event.stays ? `💚 ${captives[event.who]!.name} jest w bezpiecznym miejscu i zostaje w twojej bazie.` : `💚 ${captives[event.who]!.name} jest w bezpiecznym miejscu. U ciebie brakuje dachu albo jedzenia, więc popłynie do osady i tam poczeka na zaproszenie.`;
    case "runawayLost": return `😢 Kanibale złapali uciekiniera (${captives[event.who]!.name}) i odpływają.`;
    case "raidLoot": return `🏃 Kanibal ukradł: ${items[event.itemId].icon} ${items[event.itemId].name} × ${event.quantity}. Dogoń go albo rozbij cały najazd!`;
    case "raidOver": return event.won ? "🏆 Najazd odparty! Kanibale uciekli w popłochu i porzucili zdobycz." : event.stolen.length ? `🛶 Kanibale odpłynęli i zabrali: ${taken(event.stolen)}.` : "🛶 Kanibale odpłynęli z pustymi rękami.";
    case "raidReport": return event.stolen.length ? `🛶 Pod twoją nieobecność bazę napadli kanibale. Zabrali: ${taken(event.stolen)}.` : "🛶 Pod twoją nieobecność kanibale próbowali napaść na bazę, ale obrona wytrzymała.";
    case "fenceBroken": return `💥 ${buildings[event.id].name} nie wytrzymała!`;
    case "fenceMended": return `🔨 ${buildings[event.id].name} jest znowu cała.`;
    case "crewLeft": return event.asked ? `👋 ${captives[event.who]!.name} wraca do osady.` : `😔 ${captives[event.who]!.name} odchodzi z bazy. Zabrakło jedzenia albo dachu.`;
    case "bedGiven": return `🛏️ ${captives[event.who]!.name} ma swoje łóżko.`;
    case "crewSulks": return event.why === "bed" ? `⚠️ ${captives[event.who]!.name}: nie mam własnego łóżka pod dachem. Dziś nie pracuję.` : `⚠️ ${captives[event.who]!.name}: ${event.why === "food" ? "głoduję, w spichlerzu brakuje jedzenia" : "nie mam gdzie spać"}. ${event.left === 1 ? "Jutro odejdę" : `Zostanę jeszcze ${event.left} dni`}, jeśli to się nie zmieni.`;
    case "tribeFed": return "🍲 Miska gulaszu z osadą. Od razu lepiej.";
    case "tribeAngered": return "⚔️ Napaść na osadę! Teraz wszyscy są przeciwko tobie.";
    case "tribePeace": return "🕊️ Osada przyjęła przeprosiny. Zaufanie trzeba zbudować od nowa.";
    case "creatureHit": return null;
    case "creatureSlain": return `${creatures[event.kind].icon} Pokonane: ${creatures[event.kind].name.toLowerCase()}`;
    case "attackAvoided": return `Nocą krążyło tu zwierzę: ${animals[event.animal].icon} ${animals[event.animal].name.toLowerCase()}. Obóz je odstraszył.`;
    case "ailing": return event.kind === "bleeding" ? "🩹 Głęboka rana, krwawisz! Załóż opatrunek albo okład." : event.kind === "poison" ? "🔻 To było trujące! Pomoże napar z mięty." : "🐍 Jad krąży w twojej krwi! Pomoże odtrutka.";
    case "cured": return event.kind === "bleeding" ? "💚 Krwawienie ustało." : event.kind === "poison" ? "💚 Zatrucie minęło." : "💚 Jad przestał działać.";
    case "damaged": return event.cause === "animal" ? null : event.cause === "worn" ? `Brak sił, toniesz! Zdrowie −${Math.ceil(event.amount)}` : event.cause === "drowning" ? `Brakuje ci powietrza! Zdrowie −${event.amount}` : event.cause === "dark" ? `Potykasz się w ciemności! Zdrowie −${event.amount}` : event.cause in creatures ? `${creatures[event.cause as CreatureId].icon} ${creatures[event.cause as CreatureId].threat!.message} Zdrowie −${event.amount}` : event.cause in hazards ? `${hazards[event.cause as HazardKind].icon} ${hazards[event.cause as HazardKind].message} Zdrowie −${event.amount}` : `Zdrowie −${event.amount} (${causes[event.cause]})`;
    case "laidAtFeet": return `${items[event.itemId].icon} Plecak pełny, więc leży przed tobą: ${items[event.itemId].name}${event.quantity > 1 ? ` ×${event.quantity}` : ""}`;
    case "itemDropped": return event.poured ? `💦 Wylane: ${items[event.itemId].name.toLowerCase()}${event.quantity > 1 ? ` ×${event.quantity}` : ""}` : event.lost ? `🌊 Wpadło do wody: ${pileName({ id: event.itemId, inside: event.filled ?? {} })}` : `${items[event.itemId].icon} ${event.sunk ? "Opada na dno" : "Leży obok ciebie"}: ${pileName({ id: event.itemId, inside: event.filled ?? {} })}${event.quantity > 1 ? ` ×${event.quantity}` : ""}`;
    case "spilled": return `${event.from === "boulder" || event.from === "obsidianRock" || event.from === "fallenObsidian" || event.from === "oreVein" ? "Rozbite" : "Ścięte"}! Na ziemi leży: ${(Object.entries(event.items) as [ItemId, number][]).map(([id, count]) => `${items[id].icon} ${items[id].name.toLowerCase()} ${count}`).join(", ")}`;
    case "nutKnocked": return "🥥 Trafiony! Kokos spadł na ziemię.";
    case "hidesRot": return event.gone ? `🦬 Zgniły skóry, których nikt nie oczyścił: ${event.gone}.` : "🦬 Skóry zaczynają gnić. Oczyść je dziś nożem.";
    case "hidesHung": return `🦬 Skóry na stojaku: +${event.count}.${told ? " Potrzebują dwóch suchych dni." : ""}`;
    case "carcassLeft": return `${items[event.itemId].icon} ${items[event.itemId].name} leży na ziemi. Opraw ją nożem albo zanieś do obozu.`;
    case "shouldered": return `${items[event.itemId].icon} Niesiesz w obu rękach: ${items[event.itemId].name.toLowerCase()}`;
    case "putDown": return `${items[event.itemId].icon} ${items[event.itemId].name} leży na ziemi`;
    case "stormBrewing": return "🌧️ Ciemne chmury na horyzoncie. Jutro przyjdzie burza.";
    case "stormPassed": return "🌊 Burza minęła. Na plażach leżą nowe rzeczy, a na brzegu Wyspy Rozbitków osiadł kontener." + (told ? " Za kilka dni zabiorą go fale." : "");
    case "crateGone": return `🌊 Przypływ zabrał kontener ze wszystkim, co w nim zostało.${event.lost ? ` Przepadło też to, co leżało w jego strefie: ${event.lost}.` : ""}`;
    case "milestoneReached": return !TECH_TREE.on ? `🏁 Krok milowy! ${milestones[event.id].icon} ${milestones[event.id].goal.replace(/\.$/, "")}: zrobione.` : `🏁 Krok milowy! Nowe receptury w księdze: ${milestones[event.id].unlocks.map(recipeName).join(", ").toLowerCase()}.`;
    case "dressed": return `${items[event.itemId].icon} ${event.on ? "Zakładasz" : "Zdejmujesz"}: ${items[event.itemId].name.toLowerCase()}`;
    case "itemCrafted": return `${lookOf(event.itemId, event.make).icon} Gotowe: ${lookOf(event.itemId, event.make).name}${event.quantity > 1 ? ` × ${event.quantity}` : ""}`;
    case "toolBroke": return event.itemId === "shellBlade" ? "🐚 Ostrze z muszli pękło. Starczyło na jedną robotę." : event.itemId === "sewingKit" ? "✂️ Zestaw do szycia zużyty." : `💥 Zużyte do końca: ${items[event.itemId].name.toLowerCase()}. Zrób nowe.`;
    case "toolWorn": return `⚠️ ${items[event.itemId].icon} ${items[event.itemId].name}: zaraz się złamie. Naostrz albo napraw w warsztacie.`;
    case "toolMended": return `${event.honed ? "🪨 Naostrzone" : "🔧 Naprawione"}: ${lookOf(event.itemId, event.make).name.toLowerCase()}, stan ${Math.floor(event.condition)}`;
    case "buildingFolded": return `📦 Złożone: ${buildings[event.buildingId].name}. Wybierz nowe miejsce.`;
    case "buildingMoved": return `${buildings[event.buildingId].icon} Stoi w nowym miejscu: ${buildings[event.buildingId].name}`;
    case "buildingBuilt": return `${buildings[event.buildingId].icon} Gotowe: ${buildings[event.buildingId].name}`;
    case "storeBuilt": return `${stores[event.kind].icon} Gotowe: ${stores[event.kind].name}. Podejdź i dotknij „Otwórz”.`;
    case "packOff": return event.forTanks ? `🎒 Butle zajmują plecy, więc ${stores[event.kind].name.toLowerCase()} z rzeczami zostaje ${event.deck ? "na pokładzie" : "na ziemi"}.` : event.deck ? `🎒 Na pokładzie leży ${stores[event.kind].name.toLowerCase()}, razem z zawartością.` : `🎒 Na ziemi leży ${stores[event.kind].name.toLowerCase()}, razem z zawartością. Nie zniknie.`;
    case "packOn": return `🎒 Na plecach: ${stores[event.kind].name.toLowerCase()}.${event.swapped ? " Poprzedni leży obok." : ""}`;
    case "buildingTaken": return `Rozebrane: ${buildings[event.buildingId].name}.${event.returned.length ? ` Wraca: ${event.returned.map(({ id, quantity }) => `${items[id].icon} ${quantity}`).join(" ")}` : ""}`;
    case "storeTaken": return `Rozebrane: ${stores[event.kind].name}.${event.returned.length ? ` Wraca: ${event.returned.map(({ id, quantity }) => `${items[id].icon} ${quantity}`).join(" ")}` : ""}`;
    case "itemsMoved": return null;
    case "housePlanned": return "📐 Dom wytyczony. Stań przy nim i buduj.";
    case "housePiecesBuilt": return event.left === 0 ? "🏠 Dom gotowy! W zamkniętym pokoju nic ci nie grozi." : `🔨 Gotowe części: ${event.count}. Zostało: ${event.left}.`;
    case "housePiecesTaken": return `Rozebrane części: ${event.count}.${event.returned.length ? ` Wraca: ${event.returned.map(({ id, quantity }) => `${items[id].icon} ${quantity}`).join(" ")}` : ""}`;
    case "boatSupplied": return `Na tratwę: ${items[event.itemId].icon} ${event.quantity}`;
    case "raftsJoined": return `🛶 Tratwy połączone. Razem mają ${event.deck} pól pokładu.`;
    case "raftPlanned": return "📐 Miejsce wytyczone. Stań obok i buduj.";
    case "raftPiecesBuilt": return event.canoe ? (event.left === 0 ? "🛶 Dłubanka gotowa! Zepchnij ją na wodę. Tylko nie w burzę." : `🔨 Gotowe części: ${event.count}. Zostało: ${event.left}.`) : event.floats ? "🛶 Tratwa już pływa! Możesz wyruszyć na inne wyspy." : event.left === 0 ? "🛶 Tratwa gotowa!" : `🔨 Gotowe części: ${event.count}. Zostało: ${event.left}.`;
    case "raftPiecesTaken": return `Rozebrane części: ${event.count}.${event.returned.length ? ` Wraca: ${event.returned.map(({ id, quantity }) => `${items[id].icon} ${quantity}`).join(" ")}` : ""}`;
    case "boatRepaired": return `🔧 Kadłub: ${Math.ceil(event.hull)}`;
    case "boatHit": return `💥 Uderzasz w skałę! Kadłub −${event.amount}`;
    case "boxOpened": return `${stores[event.kind].icon} ${stores[event.kind].name} zostaje tutaj. Możesz do niej wracać albo zanieść ją do bazy.`;
    case "treeTapped": return "🧉 Kora nacięta, sok kapie do kubka. " + (told ? "Pierwsza porcja za kilka godzin." : "Zajrzyj tu później.");
    case "girderFreed": return "🏗️ Segment masztu odkręcony. Przepchnij go do tratwy i przywiąż liną.";
    case "hitched": return `🪢 Segment przywiązany do tratwy${event.tow > 1 ? ", razem dwa" : ""}. Popłynie za nią, ale wolniej.`;
    case "unhitched": return "🏗️ Segment odwiązany. Lina wraca do ciebie.";
    case "canoeWobbles": return "⛈️ Dłubanka chwieje się na fali. W burzę łatwo z niej wypaść!";
    case "capsized": return "🌊 Fala wywraca dłubankę! Wracaj na nią, zanim przypłyną rekiny.";
    case "boatSunk": return "🌊 Tratwa tonie! Morze wyrzuca cię na brzeg.";
    case "landed": return event.newIsland ? `🏝️ Nowa wyspa: ${islands[zoneAt(event.zone).island]!.name}. ${islands[zoneAt(event.zone).island]!.about}` : null;
    case "dayStarted": return `Dzień ${event.day}: ${weathers[event.weather].name.toLowerCase()}`;
    default: return null;
  }
}

/** Ostrzeżenie na noc: kto grasuje, jak duże jest ryzyko i czego brakuje obozowi. */
export function describeRisk({ animal, atSea, chance, shelter, campfire, weapon, indoors, frail, lamp }: NightRisk): string {
  if (atSea) return "Na wodzie zwierzęta ci nie grożą.";
  if (lamp) return "Lampa odstrasza zwierzęta, dopóki ma prąd.";
  if (indoors) return "Dom jest zamknięty. Nic tu nie wejdzie.";
  if (frail) return chance === 0 ? "Dom jest zamknięty, a ogień odstrasza zwierzęta. Tu jest bezpiecznie." : "Ściany z liści są słabe. Zwierzę może się przedrzeć, ryzyko małe. Rozpal obok ognisko albo wzmocnij ściany.";
  if (chance === 0) return "Ogień i schronienie odstraszą zwierzęta. Tu jest bezpiecznie.";
  const level = chance >= 50 ? "duże" : chance >= 20 ? "średnie" : "małe";
  const missing = shelter ? "Obok nie ma ogniska." : campfire ? "Obok nie ma schronienia." : "Obok nie ma schronienia ani ogniska.";
  return `${missing} ${animals[animal].icon} ${animals[animal].name} może zaatakować, ryzyko ${level}.${weapon ? ` Masz broń (${items[weapon].icon} ${items[weapon].name.toLowerCase()}), więc zrani słabiej.` : ""}`;
}

/** Jak nazwać użycie rzeczy, która coś przywraca. */
/** Nazwa i ikona tego, co powstaje z receptury. */
export const madeBy = (id: RecipeId) => { const { result } = recipes[id]; return result.kind === "item" ? lookOf(result.id, makeOf(result.id, recipes[id].wear)) : result.kind === "store" ? stores[result.id] : buildings[result.id]; };
export const recipeName = (id: RecipeId) => recipes[id].name ?? madeBy(id).name;
export const useVerb = (id: ItemId) => (items[id].restores?.hunger ? "Zjedz" : items[id].restores?.thirst ? "Wypij" : "Użyj");

/** Od tej wartości głód, pragnienie i stamina świecą na czerwono. */
const LOW = 25;

/** Czy jest ciemno, a gracz ma przy sobie światło, którego nie trzyma. */
/** Czym zapalono ogień, jako część zdania. */
const litBy = { torch: "od palącej się pochodni", lighter: "zapalniczką", fireSteel: "krzesiwem", matches: "zapałką", sticks: "dwoma patykami" } as const;
export const canLight = (state: GameState) => (isNight(state) || state.site !== null) && !hasLight(state) && state.sailing === null && !state.swimming && (canHold(state, "torch") || (canHold(state, "flashlight") && canPower(state)));

/** Ile potrwa praca na ekranie, np. „10 s”. */
export const duration = (work: number) => `${Math.max(1, Math.round(jobSeconds(work)))} s`;
/** To samo jako dopisek do nazwy. Drobne czynności są prawie od razu, więc nic nie dopisujemy. */
/** Przycisk przy krzaku, który jeszcze rośnie. */
export const sapling = { verb: "Połam", detail: "Młody krzak · jeszcze nic nie da" } as const;
export const timed = (name: string, work: number) => (jobSeconds(work) < 2 ? name : `${name} · ${duration(work).replace(" ", "\u00a0")}`);
/** Podsumowanie snu po wstaniu. */
export function describeSleep(state: GameState, before: { health: number }): string {
  const place = state.sailing !== null ? (isSheltered(state) ? "Sen w kajucie" : "Sen na kotwicy") : state.site !== null ? "Sen na zimnej podłodze" : isSheltered(state) ? "Sen w schronieniu" : "Sen pod gołym niebem";
  const health = Math.round(state.health - before.health);
  return `${place}: ${health >= 1 ? `zdrowie +${health}` : "odpoczynek"}`;
}

export interface Hud {
  setClock(minute: number): void;
  /** Pasek postępu czynności, od 0 do 1. Null go chowa. */
  setWork(text: string | null, done?: number): void;
  update(state: GameState): void;
  /** Napis na dużym przycisku: co zrobić i z czym. Null chowa przycisk. */
  setAction(label: { verb: string; detail: string } | null): void;
  /** Czerwony błysk po utracie zdrowia. */
  flash(): void;
  /** Krótki komunikat, który sam znika. */
  say(text: string): void;
  setNotice(text: string): void;
}

/** W strefie kontenera: ile zostało czasu, zanim zabiorą ją fale. */
export function tideNotice(state: Parameters<typeof crateAround>[0] & Pick<GameState, "mode">, at: { x: number; z: number }): string | null {
  const crate = crateAround(state, at);
  return crate ? tells(state) ? `🌊 Strefa fal: ${crate.goes - state.day <= 1 ? "o świcie zniknie" : `za ${crate.goes - state.day} dni zniknie`} stąd wszystko. Wynieś rzeczy za linię na piasku.` : "🌊 Dotąd dochodzą fale." : null;
}

/** Jak długo wisi napis, w milisekundach: tyle, żeby spokojnie go przeczytać. */
const READ = { least: 3200, most: 16_000, start: 500, letter: 70, spare: 1000, lines: 5, waiting: 8 };
export function createHud(find: (id: string) => HTMLElement): Hud {
  const waiting: string[] = [];
  let readBy = 0;
  function say(text: string): void {
    // Czego nie widać, bo jest już pełno napisów, to poczeka na swoją kolej, np. wieści o świcie.
    if (find("log").childElementCount >= READ.lines) { waiting.push(text); if (waiting.length > READ.waiting) waiting.shift(); return; }
    const line = document.createElement("p"), now = performance.now();
    // Napisy czyta się po kolei, więc następny wisi też przez czas czytania poprzednich.
    readBy = Math.max(now, readBy) + READ.start + text.length * READ.letter;
    const life = Math.min(READ.most, Math.max(READ.least, readBy - now + READ.spare));
    line.textContent = text;
    line.style.setProperty("--life", `${Math.round(life)}ms`);
    find("log").append(line);
    setTimeout(() => { line.remove(); const next = waiting.shift(); if (next !== undefined) say(next); }, life);
  }
  const action = find("action") as HTMLButtonElement;
  let shown: string | undefined;
  return {
    update(state) {
      find("place-name").textContent = state.dive ? spotName(state.dive.wreck) : state.sailing !== null ? "Otwarte morze" : state.site === null ? zoneAt(state.zone).name : siteAt(state.site).name;
      find("date").textContent = `· Dzień ${state.day} ${state.weather === "sunny" && isNight(state) ? "🌙" : weathers[state.weather].icon}`;
      find("health").textContent = `❤️ ${Math.ceil(state.health)}`;
      find("hunger").textContent = `🍖 ${Math.ceil(state.hunger)}`;
      const tool = heldTool(state);
      find("tool").hidden = tool === null;
      if (tool) {
        find("tool").textContent = `${lookOf(tool.id, tool.make).icon} ${Math.max(1, Math.floor(tool.condition))}`;
        find("tool").title = `${lookOf(tool.id, tool.make).name}: stan`;
      }
      find("tool").classList.toggle("low", tool !== null && tool.condition <= LOW);
      find("thirst").textContent = `💧 ${Math.ceil(state.thirst)}`;
      find("stamina").textContent = `⚡ ${Math.ceil(state.stamina)}`;
      find("stamina").style.setProperty("--left", `${Math.round(state.stamina)}%`);
      find("stamina").classList.toggle("low", state.stamina < LOW);
      find("hunger").classList.toggle("low", state.hunger < LOW);
      find("thirst").classList.toggle("low", state.thirst < LOW);
      // Krwawienie i jad: ile jeszcze potrwają.
      const { bleeding, venom, poison } = state.ailments ?? {}, still = (minutes: number) => (minutes >= 60 ? `: ${Math.ceil(minutes / 60)} h` : `: ${Math.ceil(minutes)} min`), left = (minutes: number) => (tells(state) ? still(minutes) : "");
      find("ailments").hidden = !state.ailments || state.status !== "playing";
      find("ailments").textContent = [bleeding && `🩹 Krwawisz${left(bleeding)}`, venom && `🐍 Jad${left(venom)}`, poison && `🔻 Zatrucie${left(poison)}`].filter(Boolean).join("\n");
      const dive = state.dive ?? state.tunnel;
      find("breath").hidden = !dive;
      if (dive) {
        const seconds = Math.ceil(airLeft(state)), lungs = dive.breath > 0 || canBreathe(state), spare = airLeft(state) - Math.max(0, dive.breath), tank = nextTank(tanksOn(state));
        find("breath-text").textContent = !tells(state) ? (lungs ? `🫁${spare > 0 ? " + 🧯" : ""}` : spare > 0 ? "🧯" : "Brak powietrza!") : lungs ? `🫁 ${Math.ceil(Math.max(0, dive.breath))} s${spare > 0 ? ` + 🧯 ${Math.ceil(spare)} s` : ""}` : spare > 0 ? `🧯 ${seconds} s` : "Brak powietrza!";
        find("breath-bar").style.width = `${Math.round(100 * (lungs ? Math.max(0, dive.breath) / DIVE.lungs : (state.air || (tank ? airIn(tank) : 0)) / DIVE.tank))}%`;
        find("breath").classList.toggle("low", seconds <= DIVE.low);
        find("breath").classList.toggle("tank", !lungs);
      }
      // Rzeczy widać dopiero w plecaku, a na ekranie zostaje tylko, ile jest w nim miejsca.
      const used = bagUsed(state), slots = bagSlots(state), text = `${used}/${slots}`;
      if (find("bag-room").textContent !== text) find("bag-room").textContent = text;
      find("bag-open").classList.toggle("full", used >= slots);
    },
    setAction(label) {
      const text = label ? `${label.verb}|${label.detail}` : "";
      if (text === shown) return;
      shown = text;
      action.hidden = label === null;
      if (!label) return;
      find("action-verb").textContent = label.verb;
      find("action-name").textContent = label.detail;
    },
    setClock(minute) {
      const total = Math.floor(minute), text = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
      if (find("clock").textContent !== text) find("clock").textContent = text;
    },
    setWork(text, done = 0) {
      find("work").hidden = text === null;
      find("work-bar").style.transform = `scaleX(${done})`;
      if (text !== null) find("work-text").textContent = text;
    },
    flash() {
      const hurt = find("hurt");
      hurt.classList.remove("on");
      void hurt.offsetWidth;
      hurt.classList.add("on");
    },
    say,
    setNotice(text) {
      const notice = find("notice");
      if (notice.textContent !== text) notice.textContent = text;
    },
  };
}
