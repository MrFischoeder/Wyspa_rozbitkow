import { creatures, type CreatureId } from "../game/data/creatures";
import { crops } from "../game/data/crops";
import { animals } from "../game/data/animals";
import { items, type ItemId } from "../game/data/items";
import { DIVE, SLOTS } from "../game/data/balance";
import { hazards, type HazardKind } from "../game/data/hazards";
import { buildings } from "../game/data/recipes";
import { stores } from "../game/data/stores";
import { siteAt } from "../game/data/sites";
import { weathers } from "../game/data/weather";
import { islands, zoneAt } from "../game/data/zones";
import type { NightRisk } from "../game/night";
import type { GameState } from "../game/state";
import { airLeft, bagSlots, bagUsed, canBreathe, canHold, canPower, countItem, hasLight, isNight, isSheltered, jobSeconds, type GameEvent, type Rejection } from "../game/turn";
import { wreckAt } from "../game/data/wrecks";

export const rejections: Partial<Record<Rejection, string>> = {
  tooHungry: "Nie masz siły z głodu. Najpierw coś zjedz.",
  tooThirsty: "Nie masz siły z pragnienia. Najpierw się napij.",
  tooTired: "Nie masz już sił. Prześpij się albo coś zjedz.",
  swimming: "Tego nie zrobisz w wodzie. Najpierw wyjdź na brzeg.",
  inventoryFull: "Nie masz na to miejsca. Schowaj coś do skrzyni, zrób plecak albo wyrzuć.",
  farFromStore: "Trzeba stać przy pojemniku.",
  storeFull: "Pojemnik jest pełny.",
  storeNotEmpty: "Najpierw opróżnij skrzynię.",
  backpackInUse: "Najpierw opróżnij plecak. Bez niego tyle nie uniesiesz.",
  missingMaterials: "Brakuje materiałów.",
  needsCampfire: "Stań przy ognisku.",
  needsWorkshop: "Stań przy warsztacie.",
  needsLoom: "Stań przy krośnie.",
  needsTailor: "Stań przy stole krawieckim.",
  needsKiln: "Stań przy piecu glinianym.",
  needsKitchen: "Stań przy kuchni.",
  needsDryer: "Stań przy suszarni.",
  needsSmokehouse: "Stań przy wędzarni.",
  needsForge: "Stań przy kuźni.",
  needsPliers: "Potrzebne są szczypce. Są w skrzynkach z narzędziami przy wrakach.",
  noPower: "Za mało prądu. Panel z akumulatorem musi stać do 25 m stąd i się naładować.",
  needsWrench: "Potrzebny jest klucz. Jest w skrzynkach z narzędziami przy wrakach.",
  needsComposter: "Stań przy kompostowniku.",
  needsWater: "Nie masz wody. Nabierz jej do naczynia albo wykop studnię obok.",
  wellEmpty: "Studnia jest pusta. Woda przybywa o świcie.",
  collectorEmpty: "Zbieracz jest pusty. Woda przybywa o świcie.",
  alreadyBuilt: "To już stoi obok.",
  notOnBeach: "Tratwę buduje się przy samej wodzie.",
  farFromBoat: "Trzeba stać przy tratwie.",
  missingTools: "Brakuje narzędzia.",
  needsAxe: "Potrzebna jest siekiera. Zrobisz ją pod „Twórz”.",
  needsShovel: "Potrzebna jest łopata. Zrobisz ją w warsztacie.",
  needsPickaxe: "Potrzebny jest kilof. Zrobisz go pod „Twórz”.",
  needsKnife: "Potrzebny jest nóż. Zrobisz go pod „Twórz”.",
  needsHammer: "Do budowania potrzebny jest młotek. Zrobisz go pod „Twórz”.",
  raftUnfinished: "Tratwa jeszcze nie pływa. Dokończ pokład i napęd.",
  boatHasEnough: "Więcej nie trzeba.",
  notOceanGoing: "Ta tratwa nie przepłynie oceanu.",
  needsProvisions: "Za mały zapas jedzenia na drogę do domu.",
  boatDamaged: "Kadłub jest zbyt uszkodzony. Najpierw go napraw.",
  atSea: "Tego nie zrobisz na wodzie. Najpierw przybij do brzegu.",
  foodWouldSpoil: "Świeże jedzenie zepsuje się w drodze.",
  insideSite: "Tu się nie da. Najpierw wyjdź na zewnątrz.",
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
  snake: hazards.snake.name, spider: hazards.spider.name, dartTrap: hazards.dartTrap.name, brokenFloor: hazards.brokenFloor.name, mine: hazards.mine.name, jellyfish: hazards.jellyfish.name, shark: hazards.shark.name, barracuda: hazards.barracuda.name, moray: hazards.moray.name,
  dark: "upadek w ciemności", animal: "dzikie zwierzę", sea: "zatonięcie tratwy", drowning: "utonięcie", worn: "utonięcie z braku sił", storm: "burza", hunger: "głód", thirst: "pragnienie",
} as const;

/** Tekst dla gracza albo null, gdy zdarzenia nie trzeba ogłaszać. */
export function describe(event: GameEvent): string | null {
  switch (event.type) {
    case "actionRejected": return rejections[event.reason] ?? null;
    case "siteEntered": return null;
    case "surfaced": return null;
    case "tankOpened": return `🧯 Otwierasz butlę: ${DIVE.tank} s powietrza. ${event.left > 0 ? `Zostało butli: ${event.left}` : "To ostatnia!"}`;
    case "airLow": return `🫧 Powietrza na ${event.seconds} s. Wypływaj!`;
    case "torchLit": return `🔥 Zapalasz pochodnię. ${event.left > 0 ? `Zostało ich: ${event.left}` : "To ostatnia!"}`;
    case "batteryLoaded": return `🔋 Wkładasz do latarki nową baterię. ${event.left > 0 ? `Zostało ich: ${event.left}` : "To ostatnia!"}`;
    case "flashlightDead": return "🔦 Latarka nie świeci, brakuje baterii. Są w wojskowych skrzynkach.";
    case "torchSoaked": return "💦 Woda zgasiła pochodnię.";
    case "held": return event.itemId ? `✊ W ręce: ${items[event.itemId].icon} ${items[event.itemId].name.toLowerCase()}` : "Masz pustą rękę.";
    case "lightLow": return `${event.flashlight ? "Bateria zaraz się wyczerpie" : "Pochodnia zaraz zgaśnie"}: ${event.minutes} min.`;
    case "lightOut": return "🌑 Nie masz światła! Zrób pochodnię: 1 patyk i 1 liść.";
    case "itemFound": return `${items[event.itemId].icon} ${items[event.itemId].name} +${event.quantity}${event.regrowDays ? ` · ${event.itemId === "fish" ? "ryby wrócą" : "odrośnie"} za ${event.regrowDays} dni` : ""}`;
    case "foodSpoiled": return `${event.stored ? "W pojemnikach zepsuło się" : "Zepsuło się w nocy"}: ${items[event.itemId].icon} ${items[event.itemId].name} × ${event.quantity}`;
    case "nightFell": return "🌙 Zapadła noc.";
    case "exhausted": return event.stat === "energy" ? "⚡ Opadasz z sił! Idziesz powoli i nie dasz rady pracować." : event.stat === "hunger" ? "🍖 Głodujesz! Tracisz zdrowie." : "💧 Usychasz z pragnienia! Tracisz zdrowie.";
    case "nothingFound": return "Tym razem się nie udało.";
    case "radioHeard": return `📡 Jutro: ${weathers[event.weather].icon} ${weathers[event.weather].name.toLowerCase()}.${event.first ? " Na mapie morza są teraz wszystkie wyspy, wraki i ruiny!" : ""}`;
    case "refueled": return `⛽ Wlewasz kanister paliwa. ${event.left > 0 ? `Zostało ich: ${event.left}` : "To ostatni!"}`;
    case "fuelOut": return "⛽ Bak jest pusty, silnik nie działa. Kanistry leżą przy wrakach.";
    case "planted": return `🌱 Posadzone: ${crops[event.kind].name.toLowerCase()}${event.compost ? " z kompostem" : ""}. Podlewaj codziennie.`;
    case "bedsWatered": return "💧 Grządki podlane do rana.";
    case "drank": return event.thirst >= 1 ? `💧 Napojenie +${Math.round(event.thirst)}` : "Nie chce ci się pić.";
    case "moved": return event.firstVisit ? `Nowe miejsce: ${zoneAt(event.to).name}` : null;
    case "consumed": return `${items[event.itemId].restores?.hunger ? "Zjedzone" : "Użyte"}: ${items[event.itemId].name}`;
    case "attacked": return `Nocny atak: ${animals[event.animal].icon} ${animals[event.animal].name.toLowerCase()}! Zdrowie −${event.amount}`;
    case "creatureHit": return null;
    case "creatureSlain": return `${creatures[event.kind].icon} Pokonane: ${creatures[event.kind].name.toLowerCase()}`;
    case "attackAvoided": return `Nocą krążyło tu zwierzę: ${animals[event.animal].icon} ${animals[event.animal].name.toLowerCase()}. Obóz je odstraszył.`;
    case "damaged": return event.cause === "animal" ? null : event.cause === "worn" ? `Brak sił, toniesz! Zdrowie −${Math.ceil(event.amount)}` : event.cause === "drowning" ? `Brakuje ci powietrza! Zdrowie −${event.amount}` : event.cause === "dark" ? `Potykasz się w ciemności! Zdrowie −${event.amount}` : event.cause in creatures ? `${creatures[event.cause as CreatureId].icon} ${creatures[event.cause as CreatureId].threat!.message} Zdrowie −${event.amount}` : event.cause in hazards ? `${hazards[event.cause as HazardKind].icon} ${hazards[event.cause as HazardKind].message} Zdrowie −${event.amount}` : `Zdrowie −${event.amount} (${causes[event.cause]})`;
    case "itemDropped": return `Wyrzucone: ${items[event.itemId].name}`;
    case "itemCrafted": return `${items[event.itemId].icon} Gotowe: ${items[event.itemId].name}${event.quantity > 1 ? ` × ${event.quantity}` : ""}`;
    case "toolBroke": return `💥 Zużyte do końca: ${items[event.itemId].name.toLowerCase()}. Zrób nowe narzędzie.`;
    case "toolWorn": return `⚠️ ${items[event.itemId].icon} ${items[event.itemId].name}: to narzędzie zaraz się zużyje.`;
    case "buildingBuilt": return `${buildings[event.buildingId].icon} Gotowe: ${buildings[event.buildingId].name}`;
    case "storeBuilt": return `${stores[event.kind].icon} Gotowe: ${stores[event.kind].name}. Podejdź i dotknij „Otwórz”.`;
    case "storeTaken": return `Rozebrane: ${stores[event.kind].name}.${event.returned.length ? ` Wraca: ${event.returned.map(({ id, quantity }) => `${items[id].icon} ${quantity}`).join(" ")}` : ""}`;
    case "itemsMoved": return null;
    case "housePlanned": return "📐 Dom wytyczony. Stań przy nim i buduj.";
    case "housePiecesBuilt": return event.left === 0 ? "🏠 Dom gotowy! W zamkniętym pokoju nic ci nie grozi." : `🔨 Gotowe części: ${event.count}. Zostało: ${event.left}.`;
    case "housePiecesTaken": return `Rozebrane części: ${event.count}.${event.returned.length ? ` Wraca: ${event.returned.map(({ id, quantity }) => `${items[id].icon} ${quantity}`).join(" ")}` : ""}`;
    case "boatSupplied": return `Na tratwę: ${items[event.itemId].icon} ${event.quantity}`;
    case "raftPlanned": return "📐 Tratwa wytyczona. Stań przy niej i buduj.";
    case "raftPiecesBuilt": return event.floats ? "🛶 Tratwa już pływa! Możesz wyruszyć na inne wyspy." : event.left === 0 ? "🛶 Tratwa gotowa!" : `🔨 Gotowe części: ${event.count}. Zostało: ${event.left}.`;
    case "raftPiecesTaken": return `Rozebrane części: ${event.count}.${event.returned.length ? ` Wraca: ${event.returned.map(({ id, quantity }) => `${items[id].icon} ${quantity}`).join(" ")}` : ""}`;
    case "boatRepaired": return `🔧 Kadłub: ${Math.ceil(event.hull)}`;
    case "boatHit": return `💥 Uderzasz w skałę! Kadłub −${event.amount}`;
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
export const useVerb = (id: ItemId) => (items[id].restores?.hunger ? "Zjedz" : items[id].restores?.thirst ? "Wypij" : "Użyj");

/** Od tej wartości głód, pragnienie i energia świecą na czerwono. */
const LOW = 25;

/** Czy jest ciemno, a gracz ma przy sobie światło, którego nie trzyma. */
export const canLight = (state: GameState) => (isNight(state) || state.site !== null) && !hasLight(state) && state.sailing === null && !state.swimming && (canHold(state, "torch") || (canHold(state, "flashlight") && canPower(state)));

/** Ile potrwa praca na ekranie, np. „10 s”. */
export const duration = (work: number) => `${Math.max(1, Math.round(jobSeconds(work)))} s`;
/** To samo jako dopisek do nazwy. Drobne czynności są prawie od razu, więc nic nie dopisujemy. */
export const timed = (name: string, work: number) => (jobSeconds(work) < 2 ? name : `${name} · ${duration(work)}`);
/** Podsumowanie snu po wstaniu. */
export function describeSleep(state: GameState, before: { energy: number; health: number }): string {
  const place = state.sailing !== null ? (isSheltered(state) ? "Sen w kajucie" : "Sen na kotwicy") : state.site !== null ? "Sen na zimnej podłodze" : isSheltered(state) ? "Sen w schronieniu" : "Sen pod gołym niebem";
  const energy = Math.max(0, Math.round(state.energy - before.energy)), health = Math.round(state.health - before.health);
  return `${place}: energia +${energy}${health >= 1 ? `, zdrowie +${health}` : ""}`;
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

export function createHud(find: (id: string) => HTMLElement, onUse: (id: ItemId) => void, onHold: (id: ItemId | null) => void): Hud {
  const action = find("action") as HTMLButtonElement;
  let shown: string | undefined, bag = "";
  return {
    update(state) {
      find("place-name").textContent = state.dive ? wreckAt(state.dive.wreck).name : state.sailing !== null ? "Otwarte morze" : state.site === null ? zoneAt(state.zone).name : siteAt(state.site).name;
      find("date").textContent = `· Dzień ${state.day} ${state.weather === "sunny" && isNight(state) ? "🌙" : weathers[state.weather].icon}`;
      find("health").textContent = `❤️ ${Math.ceil(state.health)}`;
      find("hunger").textContent = `🍖 ${Math.ceil(state.hunger)}`;
      find("thirst").textContent = `💧 ${Math.ceil(state.thirst)}`;
      find("energy").textContent = `⚡ ${Math.ceil(state.energy)}`;
      find("energy").classList.toggle("low", state.energy < LOW);
      find("hunger").classList.toggle("low", state.hunger < LOW);
      find("thirst").classList.toggle("low", state.thirst < LOW);
      const dive = state.dive ?? state.tunnel;
      find("breath").hidden = !dive;
      if (dive) {
        const seconds = Math.ceil(airLeft(state)), lungs = dive.breath > 0 || canBreathe(state), tanks = countItem(state, "airTank");
        find("breath-text").textContent = lungs ? `🫁 ${Math.ceil(Math.max(0, dive.breath))} s${state.air > 0 || tanks > 0 ? ` + 🧯 ${Math.ceil(state.air + tanks * DIVE.tank)} s` : ""}` : state.air > 0 || tanks > 0 ? `🧯 ${seconds} s` : "Brak powietrza!";
        find("breath-bar").style.width = `${Math.round(100 * (lungs ? Math.max(0, dive.breath) / DIVE.lungs : state.air / DIVE.tank))}%`;
        find("breath").classList.toggle("low", seconds <= DIVE.low);
        find("breath").classList.toggle("tank", !lungs);
      }
      // Ekwipunek odświeżamy tylko po zmianie, żeby nie podmieniać przycisku pod palcem.
      const { hand } = state, contents = `${JSON.stringify(state.inventory)}${hand}`, used = bagUsed(state), slots = bagSlots(state);
      if (contents === bag) return;
      bag = contents;
      const room = document.createElement("span");
      room.className = used >= slots ? "room-left full" : "room-left";
      room.textContent = `${slots > SLOTS.pockets ? "🎒" : "✋"} ${used}/${slots}`;
      room.setAttribute("role", "img");
      room.setAttribute("aria-label", `Zajęte miejsca: ${used} z ${slots}`);
      // Ostatniej zapalonej pochodni nie ma już w ekwipunku, ale dalej jest w ręce.
      const burning = hand === "torch" && countItem(state, "torch") === 0 ? [{ id: hand, quantity: 0 }] : [];
      find("bag").replaceChildren(...[...burning, ...state.inventory.filter(({ id }) => id !== "backpack")].map(({ id, quantity }) => {
        const { name, icon, restores, hold } = items[id], held = id === hand, verb = restores ? useVerb(id) : hold === undefined ? null : held ? "Opuść" : "Weź do ręki";
        const slot = document.createElement(verb ? "button" : "span");
        slot.className = held ? "slot held" : "slot";
        slot.title = name;
        slot.dataset.item = id;
        slot.setAttribute("aria-label", `${verb ? `${verb}: ` : ""}${name}, sztuk: ${quantity}`);
        if (!verb) slot.setAttribute("role", "img");
        const count = document.createElement("b");
        count.textContent = quantity > 0 ? String(quantity) : "";
        slot.append(icon, count);
        if (verb) slot.addEventListener("click", () => (hold === undefined ? onUse(id) : onHold(held ? null : id)));
        return slot;
      }), room);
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
    say(text) {
      const line = document.createElement("p");
      line.textContent = text;
      find("log").append(line);
      while (find("log").childElementCount > 5) find("log").firstElementChild!.remove();
      setTimeout(() => line.remove(), 3200);
    },
    setNotice(text) {
      const notice = find("notice");
      if (notice.textContent !== text) notice.textContent = text;
    },
  };
}
