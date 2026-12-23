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
import { airLeft, bagSlots, bagUsed, canBreathe, countItem, hasLight, isNight, type GameEvent, type Rejection } from "../game/turn";
import { wreckAt } from "../game/data/wrecks";

export const rejections: Partial<Record<Rejection, string>> = {
  tooHungry: "Nie masz siły z głodu. Najpierw coś zjedz.",
  tooThirsty: "Nie masz siły z pragnienia. Najpierw się napij.",
  tooTired: "Nie masz już sił. Prześpij się, odpocznij albo coś zjedz.",
  notDark: "Jest jasno, szkoda pochodni.",
  alreadyLit: "Masz już światło.",
  inventoryFull: "Nie masz na to miejsca. Schowaj coś do skrzyni, zrób plecak albo wyrzuć.",
  farFromStore: "Trzeba stać przy pojemniku.",
  storeFull: "Pojemnik jest pełny.",
  storeNotEmpty: "Najpierw opróżnij skrzynię.",
  backpackInUse: "Najpierw opróżnij plecak. Bez niego tyle nie uniesiesz.",
  missingMaterials: "Brakuje materiałów.",
  needsCampfire: "Stań przy ognisku.",
  alreadyBuilt: "To już stoi obok.",
  notOnBeach: "Tratwę buduje się przy samej wodzie.",
  farFromBoat: "Trzeba stać przy tratwie.",
  missingTools: "Brakuje narzędzi.",
  needsAxe: "Do tak twardego drewna potrzebny jest topór.",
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
export const causes = {
  snake: hazards.snake.name, spider: hazards.spider.name, dartTrap: hazards.dartTrap.name, brokenFloor: hazards.brokenFloor.name, mine: hazards.mine.name, jellyfish: hazards.jellyfish.name, shark: hazards.shark.name,
  dark: "upadek w ciemności", animal: "dzikie zwierzę", sea: "zatonięcie tratwy", drowning: "utonięcie", storm: "burza", hunger: "głód", thirst: "pragnienie",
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
    case "lightLow": return `Pochodnia zaraz zgaśnie: ${event.minutes} min.`;
    case "lightOut": return "🌑 Nie masz światła! Zrób pochodnię: 1 drewno i 1 liść.";
    case "itemFound": return `${items[event.itemId].icon} ${items[event.itemId].name} +${event.quantity}${event.regrowDays ? ` · ${event.itemId === "fish" ? "ryby wrócą" : "odrośnie"} za ${event.regrowDays} dni` : ""}`;
    case "foodSpoiled": return `${event.stored ? "W pojemnikach zepsuło się" : "Zepsuło się w nocy"}: ${items[event.itemId].icon} ${items[event.itemId].name} × ${event.quantity}`;
    case "nightFell": return "🌙 Zapadła noc.";
    case "exhausted": return event.stat === "energy" ? "⚡ Opadasz z sił! Idziesz powoli i nie dasz rady pracować." : event.stat === "hunger" ? "🍖 Głodujesz! Tracisz zdrowie." : "💧 Usychasz z pragnienia! Tracisz zdrowie.";
    case "nothingFound": return "Tym razem się nie udało.";
    case "drank": return event.thirst >= 1 ? `💧 Napojenie +${Math.round(event.thirst)}` : "Nie chce ci się pić.";
    case "moved": return event.firstVisit ? `Nowe miejsce: ${zoneAt(event.to).name}` : null;
    case "consumed": return `${items[event.itemId].restores?.hunger ? "Zjedzone" : "Użyte"}: ${items[event.itemId].name}`;
    case "attacked": return `Nocny atak: ${animals[event.animal].icon} ${animals[event.animal].name.toLowerCase()}! Zdrowie −${event.amount}`;
    case "attackAvoided": return `Nocą krążyło tu zwierzę: ${animals[event.animal].icon} ${animals[event.animal].name.toLowerCase()}. Obóz je odstraszył.`;
    case "damaged": return event.cause === "animal" ? null : event.cause === "drowning" ? `Brakuje ci powietrza! Zdrowie −${event.amount}` : event.cause === "dark" ? `Potykasz się w ciemności! Zdrowie −${event.amount}` : event.cause in hazards ? `${hazards[event.cause as HazardKind].icon} ${hazards[event.cause as HazardKind].message} Zdrowie −${event.amount}` : `Zdrowie −${event.amount} (${causes[event.cause]})`;
    case "rested": return `💤 Odpoczynek: energia +${Math.round(event.energy)}${event.health >= 1 ? `, zdrowie +${Math.round(event.health)}` : ""}`;
    case "itemDropped": return `Wyrzucone: ${items[event.itemId].name}`;
    case "itemCrafted": return `${items[event.itemId].icon} Gotowe: ${items[event.itemId].name}`;
    case "buildingBuilt": return `${buildings[event.buildingId].icon} Gotowe: ${buildings[event.buildingId].name}`;
    case "storeBuilt": return `${stores[event.kind].icon} Gotowe: ${stores[event.kind].name}. Podejdź i dotknij „Otwórz”.`;
    case "storeTaken": return `Rozebrane: ${stores[event.kind].name}.${event.returned.length ? ` Wraca: ${event.returned.map(({ id, quantity }) => `${items[id].icon} ${quantity}`).join(" ")}` : ""}`;
    case "itemsMoved": return null;
    case "housePlanned": return "📐 Dom wytyczony. Stań przy nim i buduj.";
    case "housePiecesBuilt": return event.left === 0 ? "🏠 Dom gotowy! W zamkniętym pokoju nic ci nie grozi." : `🔨 Gotowe części: ${event.count}. Zostało: ${event.left}.`;
    case "housePiecesTaken": return `Rozebrane części: ${event.count}.${event.wood ? ` Drewno +${event.wood}` : ""}`;
    case "boatSupplied": return `Na tratwę: ${items[event.itemId].icon} ${event.quantity}`;
    case "raftPlanned": return "📐 Tratwa wytyczona. Stań przy niej i buduj.";
    case "raftPiecesBuilt": return event.floats ? "🛶 Tratwa już pływa! Możesz wyruszyć na inne wyspy." : event.left === 0 ? "🛶 Tratwa gotowa!" : `🔨 Gotowe części: ${event.count}. Zostało: ${event.left}.`;
    case "raftPiecesTaken": return `Rozebrane części: ${event.count}.${event.returned.length ? ` Wraca: ${event.returned.map(({ id, quantity }) => `${items[id].icon} ${quantity}`).join(" ")}` : ""}`;
    case "boatRepaired": return `🔧 Kadłub: ${Math.ceil(event.hull)}`;
    case "boatHit": return `💥 Uderzasz w skałę! Kadłub −${event.amount}`;
    case "boatSunk": return "🌊 Tratwa tonie! Morze wyrzuca cię na brzeg.";
    case "landed": return event.newIsland ? `🏝️ Nowa wyspa: ${islands[zoneAt(event.zone).island]!.name}. ${islands[zoneAt(event.zone).island]!.about}` : null;
    case "slept": return `${event.atSea ? (event.sheltered ? "Sen w kajucie" : "Sen na kotwicy") : event.inside ? "Sen na zimnej podłodze" : event.sheltered ? "Sen w schronieniu" : "Sen pod gołym niebem"}${event.sleptWell ? "" : ", niespokojny z głodu"}: energia +${Math.round(event.energy)}${event.health >= 1 ? `, zdrowie +${Math.round(event.health)}` : ""}`;
    case "dayStarted": return `Dzień ${event.day}: ${weathers[event.weather].name.toLowerCase()}`;
    default: return null;
  }
}

/** Ostrzeżenie na noc: kto grasuje, jak duże jest ryzyko i czego brakuje obozowi. */
export function describeRisk({ animal, atSea, chance, shelter, campfire, spear, indoors }: NightRisk): string {
  if (atSea) return "Na wodzie zwierzęta ci nie grożą.";
  if (indoors) return "Dom jest zamknięty. Nic tu nie wejdzie.";
  if (chance === 0) return "Ogień i schronienie odstraszą zwierzęta. Tu jest bezpiecznie.";
  const level = chance >= 50 ? "duże" : chance >= 20 ? "średnie" : "małe";
  const missing = shelter ? "Obok nie ma ogniska." : campfire ? "Obok nie ma schronienia." : "Obok nie ma schronienia ani ogniska.";
  return `${missing} ${animals[animal].icon} ${animals[animal].name} może zaatakować, ryzyko ${level}.${spear ? " Masz włócznię, więc zrani słabiej." : ""}`;
}

/** Jak nazwać użycie rzeczy, która coś przywraca. */
export const useVerb = (id: ItemId) => (items[id].restores?.hunger ? "Zjedz" : items[id].restores?.thirst ? "Wypij" : "Użyj");

/** Od tej wartości głód, pragnienie i energia świecą na czerwono. */
const LOW = 25;

/** Czy pochodnię z ekwipunku można teraz zapalić dotknięciem. We wnętrzach zapala się sama. */
export const canLight = (state: GameState) => isNight(state) && !hasLight(state) && state.site === null && state.sailing === null && countItem(state, "torch") > 0;

/** Czas trwania dla gracza, np. „45 min” albo „3 godz.”. */
export const duration = (minutes: number) => (minutes >= 60 ? `${(Math.round(minutes / 30) / 2).toLocaleString("pl")} godz.` : `${minutes} min`);

export interface Hud {
  setClock(minute: number): void;
  /** Pasek postępu czynności. Null go chowa. */
  setWork(text: string | null): void;
  update(state: GameState): void;
  /** Napis na dużym przycisku: co zrobić i z czym. Null chowa przycisk. */
  setAction(label: { verb: string; detail: string } | null): void;
  /** Czerwony błysk po utracie zdrowia. */
  flash(): void;
  /** Krótki komunikat, który sam znika. */
  say(text: string): void;
  setNotice(text: string): void;
}

export function createHud(find: (id: string) => HTMLElement, onUse: (id: ItemId) => void): Hud {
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
      const { dive } = state;
      find("breath").hidden = !dive;
      if (dive) {
        const seconds = Math.ceil(airLeft(state)), lungs = dive.breath > 0 || canBreathe(state), tanks = countItem(state, "airTank");
        find("breath-text").textContent = lungs ? `🫁 ${Math.ceil(Math.max(0, dive.breath))} s${state.air > 0 || tanks > 0 ? ` + 🧯 ${Math.ceil(state.air + tanks * DIVE.tank)} s` : ""}` : state.air > 0 || tanks > 0 ? `🧯 ${seconds} s` : "Brak powietrza!";
        find("breath-bar").style.width = `${Math.round(100 * (lungs ? Math.max(0, dive.breath) / DIVE.lungs : state.air / DIVE.tank))}%`;
        find("breath").classList.toggle("low", seconds <= DIVE.low);
        find("breath").classList.toggle("tank", !lungs);
      }
      // Ekwipunek odświeżamy tylko po zmianie, żeby nie podmieniać przycisku pod palcem.
      const torch = canLight(state), contents = `${JSON.stringify(state.inventory)}${torch}`, used = bagUsed(state), slots = bagSlots(state);
      if (contents === bag) return;
      bag = contents;
      const room = document.createElement("span");
      room.className = used >= slots ? "room-left full" : "room-left";
      room.textContent = `${slots > SLOTS.pockets ? "🎒" : "✋"} ${used}/${slots}`;
      room.setAttribute("role", "img");
      room.setAttribute("aria-label", `Zajęte miejsca: ${used} z ${slots}`);
      find("bag").replaceChildren(...state.inventory.filter(({ id }) => id !== "backpack").map(({ id, quantity }) => {
        const { name, icon, restores } = items[id], verb = restores ? useVerb(id) : id === "torch" && torch ? "Zapal" : null;
        const slot = document.createElement(verb ? "button" : "span");
        slot.className = "slot";
        slot.title = name;
        slot.dataset.item = id;
        slot.setAttribute("aria-label", `${verb ? `${verb}: ` : ""}${name}, sztuk: ${quantity}`);
        if (!verb) slot.setAttribute("role", "img");
        const count = document.createElement("b");
        count.textContent = String(quantity);
        slot.append(icon, count);
        if (verb) slot.addEventListener("click", () => onUse(id));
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
    setWork(text) {
      find("work").hidden = text === null;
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
