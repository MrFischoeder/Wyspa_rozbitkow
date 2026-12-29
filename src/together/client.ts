import { showPaused } from "../ui/paused";
import { tells } from "../game/mode";
import { coast, fishingTool, type Angling } from "../game/fishing";
import { castSpot } from "../world/angling";
import { createAnglingBar } from "../ui/angling";
import { isEnglish, locale } from "../i18n/lang";
import { ARMS } from "../game/data/balance";
import { stores, type StoreKind } from "../game/data/stores";
import { armsPace, canLift, weightOf } from "../game/hauling";
import { boxFits } from "../world/hauling";
import { createLids, gaze, BOX_FIRST, LID } from "../world/boxes";
import { fullness } from "../game/turn";
import { otherLanguage, switchLanguage } from "../ui/language";
import { wears, wornIds } from "../game/armour";
import { hazards } from "../game/data/hazards";
import { wreckAt, wreckKey } from "../game/data/wrecks";
import { waterTime, waveAt } from "../world/water";
import { waterRoom, wornPack } from "../game/effects";
import { createSeabed } from "../world/seabed";
import { GULLS } from "../world/seabirds";
import { isAttached } from "../world/crates";
import { tapLabel } from "../game/tapping";
import { atBog, atSpring, pileName } from "../ui/piles";
import "../ui/style.css";
import { CAMP_RANGE, DIVE, PLACING, RUN, SLEEP, TIRED_SPEED } from "../game/data/balance";
import { items } from "../game/data/items";
import { lookIds, looks, type LookId } from "../game/data/looks";
import { gatherNodes, treeKinds, type NodeKind } from "../game/data/nodes";
import { biomes, isMurky, zoneAt, zones } from "../game/data/zones";
import { fireSource, isCold, kindlingOf } from "../game/fire";
import { burnsFor, fuelIn } from "../game/hearth";
import { laidNear, readyShooter, throwerOf } from "../game/shooting";
import type { Building, GameState, House, HousePlan, Raft, RaftPlan, Place, Position, Store } from "../game/state";
import { buildings, recipes, type BuildingId } from "../game/data/recipes";
import { canBreak, canFoldNow } from "../game/moving";
import { countItem, isNight, takesWood } from "../game/turn";
import { COOKING } from "../game/data/balance";
import { roastProblem, roastFire, roastLook, toRoast, verdict, type Stove } from "../game/cooking";
import type { ItemId } from "../game/data/items";
import { burns, holdsCrowbar, isHearth, isHot, slungOf } from "../game/effects";
import { createStoveBar } from "../ui/stove";
import { carve } from "../ui/carving";
import { createCompass } from "../ui/compass";
import { createStarName } from "../ui/starName";
import { createControls } from "../ui/controls";
import { goFullscreen } from "../ui/fullscreen";
import { ignores } from "../game/hands";
import { createSound } from "../audio/sound";
import { createMusic } from "../audio/music";
import { songOf } from "../audio/songs";
import { createScape } from "../audio/scape";
import { cueOf, surfaceOf, voiceOf } from "../audio/mix";
import { createVolumeRows } from "../ui/volumeRow";
import { jobTime, type Job } from "../models/moves";
import { lightning } from "../world/weatherView";
import { isYoung } from "../game/tides";
import { createHud, describe, describeSleep, duration, hoursOf, sapling, timed, tideNotice } from "../ui/hud";
import { make } from "../ui/grid";
import { portraits } from "../ui/portraits";
import { bogNear, depthInZone } from "../world/field";
import { createFieldView } from "../world/fieldView";
import { createOcean, DIVE_RANGE, DOCK, nearestShore, seaward, type Voyage } from "../world/ocean";
import { mooring, offEdge, ontoPier, PIER, pierSpot, piersOf, pierUnder } from "../world/pier";
import { shoreProblem } from "../world/shore";
import { builtTraits, canoePlan, finished, hasEngine, isCanoe, movedPlace, seaworthy } from "../game/raftPlan";
import { boatNearby } from "../game/sailing";
import { craft } from "../game/actions";
import { planCraft } from "../game/crafting";
import { SEA } from "../game/data/balance";
import { raftSheets } from "../ui/raftSheet";
import { raftLack, raftOffer } from "../ui/rafts";
import { BOARDING, cruise, follow, fromHull, seatOf, type ShipRow } from "./ships";
import { outlineIsland } from "../world/outline";
import { siteAt } from "../game/data/sites";
import { isHulk } from "../game/data/hulks";
import { scatterAll } from "../world/scatter";
import { worldId, type FieldItem, zoneOf, idInZone } from "../world/fieldItems";
import { isNode, WALK_SPEED } from "../world/walker";
import { serverAddress } from "./address";
import { createBag, stationNear } from "./bag";
import { houseNearby } from "../game/house";
import { plotOf, wallBeside } from "../game/joining";
import { houseSheets } from "../ui/houseSheet";
import { houseLack, houseOffer, ladderOffer, siteProblems } from "../ui/homes";
import { createPlanner } from "../ui/planner";
import { createFencing, fenceOffer } from "../ui/fencing";
import { isFence } from "../game/data/raid";
import { fenceAhead } from "../world/fences";
import { towerBeside, towersOf, towerUnder } from "../world/tower";
import { ownedNow } from "../game/crafting";
import { HIDES, isCarcass } from "../game/data/carcasses";
import { BLOODY, creatures, FIGHT, SNEAK } from "../game/data/creatures";
import { lungeOf, swingOf, vigor } from "../game/fight";
import { isArmed } from "../game/tribe";
import { hasTool, houseCover } from "../game/effects";
import { createBlood, type Bleeder } from "../world/blood";
import { attackerOf, foeNear, isHunting, type Animal } from "../world/creatures";
import { createBeasts } from "./beasts";
import { aimedOf, depthPrey, flightOf, preyNear, rollOf, solidIn, type Loosed, type Prey } from "./shots";
import { aimedAt, fly, lineOfSight, type Spot } from "../world/projectiles";
import { tumbles, type Tumbler } from "../world/tumble";
import { keyOf } from "./key";
import { SIZE } from "../game/data/sizes";
import { isTribal } from "../game/data/tribe";
import { WELL } from "../game/data/crops";
import { digOffer, gardenOffer, rackOffer, rainOffer, trapOffer, wellOffer, type Offer } from "../game/chores";
import { berthOf, BERTHS } from "../game/night";
import { createBedside } from "../ui/bed";
import { createDepths } from "./depths";
import { caveNote, doorNote, machineLabel } from "./below";
import { createCellars, machineAt, rideNow, startRide, type Cellar, type Ride } from "./cellars";
import { insideKey } from "../game/data/sites";
import { isRunning, isUnbolted } from "../game/bunker";
import { isUnlocked } from "../game/locks";
import { hasLight, lampOn } from "../game/effects";
import { DENS } from "./key";
import { atSurface, DIVE_LOOK, SHOAL, swimWay, wreckMiddle, type Point3 } from "../world/underwater";
import { dive } from "../game/diving";;
import { blocksIn, createIsle, sizeOf } from "./isle";
import { ISLES, ROOM, tidyCode, type BoxRef, type IsleNews, type Lie, type Mate, type Refusal, type ToPhone, type ToServer, type Wish } from "./protocol";

// Wspólna wyspa na telefonie. Obraz i chodzenie liczy telefon, a o wszystkim innym rozstrzyga serwer.

carve(document.documentElement);
const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search), address = serverAddress(params);
if (!params.has("debug")) showPaused();
/** Z tak bliska da się otworzyć pojemnik, licząc od jego brzegu. */
const OPENING = 1.8;
const refusals: Record<Refusal, string> = {
  older: "Wczytuję zapis wyspy…",
  badSave: "Tego zapisu nie da się już wczytać. Zacznij nową wyspę.",
  vault: "Serwer nie może teraz odczytać zapisu wyspy. Spróbuj za chwilę.",
  noRoom: "Nie ma wyspy o takim kodzie. Sprawdź kod albo zacznij nową.",
  full: "Na tej wyspie są już dwie osoby.",
  lookTaken: "Tą postacią gra już druga osoba. Wybierz inną.",
  removed: "Tę wyspę usunęła osoba, która ją założyła.",
  notFounder: "Wyspę może usunąć tylko osoba, która ją założyła.",
  crowded: "Wszystkie wyspy są teraz zajęte. Spróbuj za kilka minut.",
};
/** Z tej odległości widać już schody za drzwiami podziemi. */
const DOOR_SEEN = 45;
const sides = ["na wschodzie", "na południowym wschodzie", "na południu", "na południowym zachodzie", "na zachodzie", "na północnym zachodzie", "na północy", "na północnym wschodzie"];
const keyName = (code: string) => `wyspa-razem-${code}`;
/** W trybie prywatnym przeglądarka może nie pozwolić niczego zapamiętać. */
const remember = (code: string, key: string) => { try { localStorage.setItem(keyName(code), key); } catch { /* Bez tego po zerwaniu połączenia działa jeszcze klucz z pamięci strony. */ } };
const recall = (code: string) => { try { return localStorage.getItem(keyName(code)); } catch { return null; } };

/** Wyspy, na których grał ten telefon, od ostatnio granej. Zapis trzyma serwer, a `text` jest pełny tylko wtedy, gdy nie miał on gdzie go schować. */
interface Kept { text: string; age: number; day: number; when: number; look: LookId; /** Czy wyspę założył ten gracz. Starsze zapisy tego nie wiedzą. */ mine?: boolean }
const saveName = "wyspa-razem-zapis-";
let latest: { code: string; kept: Kept } | null = null;
const keptIsles = (): { code: string; kept: Kept }[] => {
  try {
    return Object.keys(localStorage).filter((name) => name.startsWith(saveName)).map((name) => ({ code: name.slice(saveName.length), kept: JSON.parse(localStorage.getItem(name)!) as Kept })).sort((a, b) => b.kept.when - a.kept.when);
  } catch { return []; }
};
const keptOf = (wanted: string | null) => (wanted === null ? undefined : latest?.code === wanted ? latest.kept : keptIsles().find((one) => one.code === wanted)?.kept);
const keepIsle = (wanted: string, kept: Kept) => {
  latest = { code: wanted, kept };
  try {
    for (const old of keptIsles().filter((one) => one.code !== wanted).slice(ISLES.kept - 1)) localStorage.removeItem(saveName + old.code);
    localStorage.setItem(saveName + wanted, JSON.stringify(kept));
  } catch { /* Brak miejsca albo tryb prywatny: zostaje zapis w pamięci strony. */ }
};

/** Dowody usuniętych wysp: przypominają o nich serwerowi, który wstał od nowa. */
const goneName = "wyspa-razem-usuniete";
const proofs = (): { code: string; proof: string }[] => { try { return JSON.parse(localStorage.getItem(goneName) ?? "[]") as { code: string; proof: string }[]; } catch { return []; } };
const forget = (gone: string, proof?: string) => {
  try {
    localStorage.removeItem(saveName + gone);
    localStorage.removeItem(keyName(gone));
    if (proof) localStorage.setItem(goneName, JSON.stringify([{ code: gone, proof }, ...proofs().filter((one) => one.code !== gone)].slice(0, ISLES.gone)));
  } catch { /* Tryb prywatny: nie ma czego usuwać. */ }
  if (latest?.code === gone) latest = null;
};
/** Wychodzi z wyspy do listy wysp, z powodem, jeśli to nie gracz tak chciał. */
const farewellName = "wyspa-razem-uwaga";
const toLobby = (why = "") => {
  try { if (why) sessionStorage.setItem(farewellName, why); } catch { /* Wtedy lista pokaże się bez powodu. */ }
  const mine = socket;
  socket = null;
  mine?.close();
  location.href = `${location.pathname}${params.has("serwer") ? `?${new URLSearchParams({ serwer: params.get("serwer")! })}` : ""}`;
};

let founder: boolean | undefined;
let handing = false, look: LookId = "bearded", code: string | null = null, key: string | null = null, socket: WebSocket | null = null, hear: ((message: ToPhone) => void) | null = null, entering = false;
/** Wiadomości, które przyszły, zanim wczytała się wyspa. Bez nich telefon widziałby rzeczy, których już nie ma. */
const early: ToPhone[] = [];
const send = (message: ToServer) => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message)); };
const sound = createSound(), music = createMusic(), scape = createScape(sound), volume = createVolumeRows(sound, music);
music.wish("theme");
const lobby = element("lobby"), note = element("lobby-note"), codeField = element<HTMLInputElement>("code"), start = element<HTMLButtonElement>("new-isle"), enter = element<HTMLButtonElement>("join-isle");
const waiting = (on: boolean, text = "") => { for (const one of element("lobby-saves").querySelectorAll("button")) one.disabled = on; start.disabled = enter.disabled = on; note.textContent = text; };

/** Łączy z serwerem i po zerwaniu połączenia próbuje dalej, dopóki gracz jest na wyspie. */
function connect(): void {
  const mine = new WebSocket(address);
  socket = mine;
  mine.addEventListener("open", () => {
    const kept = keptOf(code);
    send({ t: "join", code, look, key, ...(kept?.text && { age: kept.age, ...(handing && { save: kept.text }) }) });
    handing = false;
  });
  mine.addEventListener("message", ({ data }) => {
    const message = JSON.parse(String(data)) as ToPhone;
    if (message.t === "save") return void (code && keepIsle(code, { text: message.text, age: message.age, day: message.day, when: Date.now(), look, ...(founder !== undefined && { mine: founder }) }));
    if (message.t === "removed") { forget(message.code); return toLobby(refusals.removed); }
    if (message.t === "no" && message.why === "older" && keptOf(code)?.text) {
      // Serwer wstał od nowa, więc telefon oddaje mu wyspę.
      handing = true;
      socket = null;
      mine.close();
      return connect();
    }
    if (message.t === "no") {
      // Odmowa to nie awaria, więc zamknięcie tego połączenia nie próbuje go wznawiać.
      socket = null;
      mine.close();
      if (message.why === "removed" && code) { forget(code); drawIsles(); }
      if (!hear && !entering) return waiting(false, refusals[message.why]);
      return toLobby(message.why === "removed" ? refusals.removed : "Tej wyspy już nie ma. Zacznij nową.");
    }
    if (message.t === "room") {
      ({ code, key } = message);
      look = message.state.look ?? look;
      founder = message.you === 0;
      remember(code, key);
      history.replaceState(null, "", `?${new URLSearchParams({ ...(params.has("serwer") && { serwer: params.get("serwer")! }), wyspa: code })}`);
      if (!hear && !entering) { entering = true; early.length = 0; lobby.hidden = true; element("fade").classList.add("on"); return void requestAnimationFrame(() => setTimeout(() => play(message), 30)); }
    }
    if (hear) hear(message); else if (entering) early.push(message);
  });
  mine.addEventListener("close", () => {
    if (socket !== mine) return;
    if (!hear && !entering) return waiting(false, "Serwer nie odpowiada. Spróbuj jeszcze raz za chwilę.");
    document.body.dataset.link = "off";
    setTimeout(connect, 1500);
  });
}
const begin = (wanted: string | null) => {
  if (wanted !== null && wanted.length < ROOM.code) return void (note.textContent = `Kod ma ${ROOM.code} znaków.`);
  code = wanted;
  key = wanted && recall(wanted);
  waiting(true, "Łączę z serwerem. Gdy dawno nikt nie grał, budzi się nawet minutę.");
  connect();
};
const language = make("button", "", `🌐 ${otherLanguage()}`);
language.id = "language";
language.addEventListener("click", switchLanguage);
element("lobby-form").append(volume, language);
element("lobby-looks").append(...lookIds.map((id) => {
  const button = document.createElement("button"), face = document.createElement("img"), name = document.createElement("b");
  button.type = "button";
  button.dataset.look = id;
  button.setAttribute("aria-pressed", String(id === look));
  face.src = portraits[id];
  face.alt = "";
  name.textContent = looks[id].name;
  button.append(face, name);
  button.addEventListener("click", () => {
    pickLook(id);
  });
  return button;
}));
const saved = element("lobby-saves"), pickLook = (id: LookId) => { look = id; for (const one of element("lobby-looks").children) one.setAttribute("aria-pressed", String((one as HTMLElement).dataset.look === id)); };
/** Co serwer mówi o wyspach z listy, i wyspa, której usunięcie czeka na drugie dotknięcie. */
let news: IsleNews[] = [], sure = "";
/** Lista wysp gracza: założone przez niego, które może usunąć, i te, na które ktoś go zaprosił. */
function drawIsles(): void {
  const rows = keptIsles().map(({ code: name, kept }) => {
    const now = news.find((one) => one.code === name), mine = now?.founder ?? kept.mine, back = make("button", "isle") as HTMLButtonElement, row = make("div", "isle-row", back), here = now?.mates.filter(({ awake }) => awake).map(({ look: who }) => looks[who].name) ?? [];
    back.type = "button";
    back.dataset.isle = name;
    back.append(make("b", "", `Wróć na wyspę ${name}, dzień ${now?.day ?? kept.day}`), make("small", "", here.length ? `Gra teraz: ${here.join(", ")}` : now?.mates.length ? `Razem z: ${now.mates.map(({ look: who }) => looks[who].name).join(", ")}` : `Ostatnio: ${new Date(kept.when).toLocaleDateString(locale(), { day: "numeric", month: "long" })}`));
    back.addEventListener("click", () => { pickLook(kept.look); codeField.value = name; begin(name); });
    // Cudzej wyspy usunąć się nie da. O starszych zapisach nie wiadomo, czyje są, więc rozstrzyga serwer.
    if (mine !== false) {
      const asking = sure === name, drop = make("button", asking ? "drop sure" : "drop", asking ? "Usunąć?" : "✕") as HTMLButtonElement;
      drop.type = "button";
      drop.dataset.drop = name;
      drop.setAttribute("aria-label", asking ? `Na pewno usunąć wyspę ${name}?` : `Usuń wyspę ${name}`);
      drop.addEventListener("click", () => { if (asking) { sure = ""; removeIsle(name, kept); } else { sure = name; note.textContent = "Wyspa zniknie u wszystkich i nie da się jej odzyskać. Dotknij jeszcze raz."; } drawIsles(); });
      row.append(drop);
    }
    return { row, mine };
  });
  const part = (title: string, list: typeof rows, hint = "") => (list.length ? [make("h2", "", title), ...(hint ? [make("p", "", hint)] : []), ...list.map(({ row }) => row)] : []);
  saved.replaceChildren(...part("Założone przez ciebie", rows.filter(({ mine }) => mine === true)), ...part("Wyspy, na które cię zaproszono", rows.filter(({ mine }) => mine === false), "Otworzysz je w każdej chwili, także bez osoby, która je założyła."), ...part("Twoje wyspy", rows.filter(({ mine }) => mine === undefined)));
}
/** Krótka rozmowa z serwerem poza grą. */
const askServer = (question: ToServer, answer: (message: ToPhone) => void, silent: () => void) => {
  const line = new WebSocket(address);
  let heard = false;
  line.addEventListener("open", () => line.send(JSON.stringify(question)));
  line.addEventListener("message", ({ data }) => { heard = true; line.close(); answer(JSON.parse(String(data)) as ToPhone); });
  line.addEventListener("close", () => { if (!heard) silent(); });
};
function removeIsle(name: string, kept: Kept): void {
  waiting(true, "Usuwam wyspę…");
  askServer({ t: "remove", code: name, key: recall(name) ?? "", ...(kept.text && { save: kept.text }) }, (message) => {
    if (message.t === "removed") forget(name, message.proof);
    else if (message.t === "no" && message.why === "removed") forget(name);
    else if (message.t === "no") keepIsle(name, { ...kept, mine: false });
    latest = null;
    drawIsles();
    waiting(false, message.t === "removed" ? `Wyspa ${name} usunięta.` : message.t === "no" ? refusals[message.why] : "");
  }, () => { drawIsles(); waiting(false, "Serwer nie odpowiada. Spróbuj jeszcze raz za chwilę."); });
}
drawIsles();
try { note.textContent = sessionStorage.getItem(farewellName) ?? ""; sessionStorage.removeItem(farewellName); } catch { /* Bez powodu też da się grać dalej. */ }
if (address && (keptIsles().length || proofs().length)) askServer({ t: "isles", list: keptIsles().flatMap(({ code: name }) => { const word = recall(name); return word ? [{ code: name, key: word }] : []; }), gone: proofs() }, (message) => {
  if (message.t !== "isles") return;
  news = message.list;
  for (const name of message.gone) forget(name);
  if (!hear && !entering) { drawIsles(); if (start.disabled) waiting(true, note.textContent ?? ""); }
}, () => { /* Serwer śpi: lista i tak jest w telefonie. */ });
codeField.value = tidyCode(params.get("wyspa") ?? "");
codeField.addEventListener("input", () => { codeField.value = tidyCode(codeField.value); });
start.addEventListener("click", () => begin(null));
element("lobby-form").addEventListener("submit", (e) => { e.preventDefault(); begin(tidyCode(codeField.value)); });
if (!address) waiting(true, "Serwer wspólnej wyspy jeszcze nie działa. Zajrzyj tu za jakiś czas.");

function play(first: ToPhone & { t: "room" }): void {
  let state = first.state, player: Position = first.state.position!, mates: Mate[] = [], target: FieldItem | null = null, job: { text: string; seconds: number; time: number; tool: Job | null } | null = null, errand: (() => void) | null = null, runs = false, shift = false;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)"), canvas = element<HTMLCanvasElement>("scene"), isle = createIsle(state.seed, state.wide === true), { land, walker: ground } = isle, sea = createOcean(land), seabed = createSeabed(state.seed, land, sea.wrecks, sea.items), depths = createDepths(isle, state.seed, () => state.gathered, seabed);
  const view = createFieldView(canvas, land, () => motion.matches, seabed), controls = createControls(canvas, element("stick"), element("knob")), hud = createHud(element), action = element<HTMLButtonElement>("action");
  view.onCry((at, gain) => scape.at(at, { id: "gull", gain }, GULLS.hears));
  ground.add(sea.items);
  /** Podziemia, w których jest gracz. Telefon wie o przejściu przez drzwi pierwszy, a serwer je sprawdza. */
  const cellars = createCellars(isle);
  let cellar: Cellar | null = null, walker = ground, ride: Ride | null = null;
  const floor = () => cellar ?? isle, siteNow = () => cellar?.site ?? null, together = ({ site, away }: Mate) => (site ?? null) === siteNow() || away;
  void view.setLook(state.look ?? "bearded");
  view.populate(sea.items, []);
  const inFront = () => view.toWorld(0, -1);
  const invite = () => {
    const link = `${location.origin}${location.pathname}?wyspa=${first.code}`;
    if (navigator.share) void navigator.share({ title: "Wyspa Rozbitków", text: `Dołącz do mojej wyspy. Kod: ${first.code}`, url: link }).catch(() => { /* Gracz zamknął okno wysyłania. */ });
    else void navigator.clipboard?.writeText(link).then(() => hud.say("Link skopiowany. Wyślij go drugiej osobie."), () => hud.say(`Podaj drugiej osobie kod: ${first.code}`));
  };
  /** Pieczenie, tak jak liczy je serwer. */
  let roast: { item: ItemId; now: Stove; at: Position; high: boolean } | null = null;
  const stoveBar = createStoveBar(element), endRoast = () => { if (!roast) return; roast = null; stoveBar.hide(); view.setRoast(null); document.body.classList.remove("fishing"); };
  element("stove-stop").addEventListener("click", () => ask({ t: roast && verdict(roast.now) ? "lift" : "stop" }));
  /** Łowienie: serwer mówi, co robi ryba, a telefon rysuje chwile między wiadomościami. */
  let angling: { now: Angling; at: { x: number; z: number } } | null = null, pulling = false;
  const anglingBar = createAnglingBar(element, (one) => hud.setAction(one)), endFishing = () => { if (!angling) return; angling = null; pull(false); anglingBar.hide(); view.setFishing(null); document.body.classList.remove("fishing"); };
  const pull = (on: boolean) => { if (pulling !== on) { pulling = on; if (angling || !on) ask({ t: "pull", on }); } };
  element("angling-stop").addEventListener("click", () => ask({ t: "stop" }));
  const wayOf = () => { const { x, z } = inFront(); return Math.atan2(x, z); };
  const fishing = () => { const tool = fishingTool(state); return tool !== null && state.hand === tool && !state.carrying && !arms ? castSpot(land, tool, player, inFront()) : null; };
  element("fish").addEventListener("click", () => { if (fishing()) ask({ t: "cast", turn: wayOf() }); element("fish").blur(); });
  action.addEventListener("pointerdown", () => pull(angling !== null));
  for (const end of ["pointerup", "pointercancel"]) window.addEventListener(end, () => pull(false));
  window.addEventListener("keydown", (e) => { if (angling && (e.code === "KeyE" || e.code === "Space")) pull(true); });
  window.addEventListener("keyup", (e) => { if (aiming && (e.code === "KeyE" || e.code === "Space")) release(); if (e.code === "KeyE" || e.code === "Space") pull(false); });
  /** Zakładka „Wyspa”: kod, zaproszenie i kto tu jest. */
  const isleTab = () => {
    const people = [`${looks[state.look ?? "bearded"].name}: ty`, ...mates.map(({ look: who, away }) => `${looks[who].name}: ${away ? "brak połączenia" : "gra teraz"}`)], ask = make("button", "", "📜 Zaproś drugą osobę");
    ask.id = "invite";
    ask.addEventListener("click", invite);
    return [make("h3", "", `Kod wyspy: ${first.code}`), ...(mates.length ? [] : [ask]), ...people.map((one) => make("p", "", one)), volume, quit, make("p", "lead", "Wyspa zapisuje się sama, więc możesz wyjść w każdej chwili. Czeka potem na liście wysp.")];
  };
  const quit = make("button", "", "🚪 Wyjdź do menu") as HTMLButtonElement;
  quit.id = "quit";
  quit.type = "button";
  quit.addEventListener("click", () => toLobby());
  element("to-menu").addEventListener("click", () => { element("to-menu").blur(); bag.showIsle(); });
  /** Pojemnik w rękach: zna go tylko ten, kto go niesie. */
  let arms: Store | null = null, faced: Faced | null = null, picked = "", then: "open" | "carry" | null = null;
  interface Faced { key: string; kind: StoreKind; name: string; place: Place; index: number; item: FieldItem | null }
  const lids = createLids(), boxMenu = element("box-menu"), boxRef = (index: number): BoxRef => { const { kind, x, z } = state.stores[index]!; return { index, kind, x, z }; };
  /** Budowlę najpierw ustawia się cieniem, a resztę serwer robi od razu. */
  const request = (wish: Wish) => { if (wish.t === "craft" && recipes[wish.recipe].result.kind !== "item" && !recipes[wish.recipe].upgrades && wish.recipe !== "pier") startPlacing(recipes[wish.recipe].result.id as BuildingId | StoreKind, wish); else ask(wish); };
  const bag = createBag(element, request, () => { const way = inFront(); return Math.atan2(way.x, way.z); }, isleTab, {
    get outlines() { return [outlineIsland(land, zoneAt(state.zone).island)]; },
    whereabouts: () => ({ x: player.x, z: player.z, heading: view.yaw() + Math.PI }),
    landmarks: () => [
      ...land.entrances.map(({ x, z, site }) => ({ x, z, zone: siteAt(site).zone, icon: siteAt(site).kind === "cave" ? "🕳️" : "🏛️" })),
      ...[...isle.settled.values()].flatMap(({ fixed }) => fixed.filter(({ kind }) => isHulk(kind))).map(({ id, x, z }) => ({ x, z, zone: zoneOf(id), icon: "🔩" })),
      ...mates.filter(({ away }) => !away).map(({ x, z, look: who }) => ({ x, z, zone: state.zone, icon: looks[who].name, known: true })),
    ],
    entrances: () => land.entrances,
    interiorOf: (site) => cellars.at(site, state).land,
  }, {
    plan(index) { bag.close(); if (!job && !arms) planner.open(houseSheet(index === null ? null : state.houses[index] ?? null)); },
    refit(kind) {
      const here = { ...state, position: player }, house = state.houses[houseNearby(here)], wall = house && wallBeside(house, player);
      bag.close();
      if (wall) ask({ t: "house", do: "refit", ...spotOf(house), level: wall.level, edge: wall.edge, kind });
    },
    demolish: () => raze(),
    fence() {
      bag.close();
      if (job || arms || afloat || isTribal(state.zone)) return hud.say(isTribal(state.zone) ? "Na ziemi osady nie wolno budować." : "Stań na lądzie, pod gołym niebem.");
      fencing.open();
    },
  }, {
    held: () => arms, setDown: () => errand?.(), gone: () => hud.say("👋 Tej skrzyni już tu nie ma. Druga osoba ją zabrała."),
    peek(index) { const store = state.stores[index]; if (!store) return; if (lids.open(store, performance.now())) showCamp(); const key = `${store.x}|${store.z}`; if (key !== peeked) { peeked = key; ask({ t: "box", box: boxRef(index), do: "peek" }); } },
  }, {
    canoe() { bag.close(); if (!job && !arms) placeRaft(canoePlan); },
    plan(index) { bag.close(); redrawn = index === null ? null : state.boats[index] ?? null; if (!job && !arms) planner.open(raftSheet(redrawn)); },
    repair: () => atBoat("mend"), dismantle: () => atBoat("raze"),
  });
  /** Łódź poznaje się po miejscu, tak jak dom. */
  const atBoat = (what: "build" | "mend" | "raze") => { const near = boatNearby({ ...state, position: player }); bag.close(); if (near) ask({ t: "raft", do: what, x: near.boat.x, z: near.boat.z }); };
  let redrawn: Raft | null = null;
  const placeRaft = (plan: RaftPlan) => startPlacing("drafting", null, undefined, undefined, plan);
  const raftSheet = raftSheets({
    confirm(plan, raft) {
      if (!raft) return placeRaft(plan);
      const index = state.boats.findIndex(({ x, z }) => x === raft.x && z === raft.z), grows = plan.deck.some((cell) => !raft.plan.deck.includes(cell)), place = { ...movedPlace(raft.plan, plan, raft), turn: raft.turn }, problem = grows ? shoreProblem(land, plan, place, walker.obstacles(place, { raft: index })) : null;
      if (problem === "tree" || problem === "rock" || problem === "building" || problem === "edge") return hud.say(`Nie da się tak rozbudować. ${siteProblems[problem]}`);
      ask({ t: "raft", do: "plan", plan, x: raft.x, z: raft.z });
    },
    dismantle: () => atBoat("raze"),
    crowbar: () => { const near = boatNearby({ ...state, position: player }); return holdsCrowbar(state) && near !== null && near.boat.x === redrawn?.x && near.boat.z === redrawn.z; },
  });
  let peeked = "";
  const ask = (wish: Wish) => send(wish);
  /** Dom poznaje się po miejscu, bo numery zmieniają się, gdy druga osoba jakiś rozbierze. */
  const spotOf = ({ place: { x, z } }: House) => ({ x, z }), raze = () => { const house = state.houses[houseNearby({ ...state, position: player })]; bag.close(); if (house) ask({ t: "house", do: "raze", ...spotOf(house) }); };
  const planner = createPlanner(element, (id) => ownedNow({ ...state, position: player }, id));
  /** Znacznik palisady jest wspólny: wkopuje przy nim pale, kto akurat ma czas. */
  const fencing = createFencing({
    element, canvas, view, player: () => player, state: () => state, fits: (spot) => isle.fitsFence(state, spot),
    done(spots, note) { ask({ t: "fence", spots }); if (note) hud.say(note); },
  });
  const houseSheet = houseSheets({
    confirm(plan, house) {
      if (!house) return startPlacing("drafting", null, undefined, plan);
      const problem = walker.siteProblem(plan, house.place, state.houses.find((one) => one.place.x === house.place.x && one.place.z === house.place.z));
      if (problem) return hud.say(`Nie da się tak rozbudować. ${siteProblems[problem]}`);
      ask({ t: "house", do: "plan", plan, ...spotOf(house) });
    },
    demolish: raze,
    crowbar: () => holdsCrowbar(state) && houseNearby({ ...state, position: player }) >= 0,
  });
  /** Cień nowej albo przenoszonej budowli. Stoi tuż przed graczem i idzie razem z nim. */
  let placing: { id: BuildingId | StoreKind; quarter: number; wish: Wish & { t: "craft" } | null; moved?: Building; place: Place; ok: boolean; /** Plan nowego domu i miejsce na niego. */ house?: { plan: HousePlan; plot: ReturnType<typeof plotOf>; checked: number }; /** Plan nowej łodzi. */ raft?: { plan: RaftPlan; reach: number; checked: number } } | null = null, folding: Building | null = null;
  const isMoved = (one: Building) => { const old = placing?.moved; return old !== undefined && old.id === one.id && old.x === one.x && old.z === one.z; };
  const startPlacing = (id: BuildingId | StoreKind, wish: (Wish & { t: "craft" }) | null, moved?: Building, plan?: HousePlan, raft?: RaftPlan) => {
    placing = { id, quarter: 0, wish, ...(plan && { house: { plan, plot: plotOf(plan), checked: -Infinity } }), ...(raft && { raft: { plan: raft, reach: builtTraits(finished(raft)).radius + 4, checked: -Infinity } }), ...(moved && { moved }), place: { zone: 0, x: 0, z: 0, turn: 0 }, ok: false };
    element("placing").hidden = false;
    document.body.classList.add("placing");
    if (moved) showCamp();
  };
  const stopPlacing = () => {
    if (!placing) return;
    const { moved } = placing;
    placing = null;
    element("placing").hidden = true;
    document.body.classList.remove("placing");
    view.setShade(null);
    view.preview(null);
    if (moved) showCamp();
  };
  /** Zarys nowego domu przed graczem. */
  const aimHouse = () => {
    const { house, quarter } = placing!, { plan, plot, checked } = house!, now = performance.now();
    view.setTarget(null);
    view.setGlow(null);
    if (now - checked > 80) {
      const spot = plot(state.houses, player, inFront(), quarter), place = { zone: 0, x: spot.x, z: spot.z, turn: Math.atan2(Math.sin(spot.turn), Math.cos(spot.turn)) }, problem = isTribal(state.zone) ? "building" : walker.siteProblem(plan, place);
      house!.checked = now;
      placing = { ...placing!, place, ok: problem === null };
      view.preview(plan, place, problem === null);
      hud.setAction({ verb: "Postaw tu", detail: problem === null ? "Dom" : "Tu się nie da" });
      errand = () => {
        if (problem) return hud.say(siteProblems[problem]);
        stopPlacing();
        ask({ t: "house", do: "place", plan, x: place.x, z: place.z, turn: place.turn });
      };
    }
  };
  /** Zarys nowej łodzi: dziób patrzy w morze, a miejsce musi być przy samej wodzie. */
  const aimRaft = () => {
    const { raft, quarter } = placing!, { plan, reach, checked } = raft!, now = performance.now(), way = inFront(), name = plan.canoe ? "Dłubanka" : "Tratwa";
    view.setTarget(null);
    view.setGlow(null);
    if (now - checked <= 80) return;
    const spot = { x: player.x + way.x * reach, z: player.z + way.z * reach }, place = { zone: 0, ...spot, turn: seaward(sea, spot) + (quarter * Math.PI) / 2 }, problem = isTribal(state.zone) ? "building" : shoreProblem(land, plan, place, walker.obstacles(place));
    raft!.checked = now;
    placing = { ...placing!, place, ok: problem === null };
    view.preview(plan, place, problem === null);
    hud.setAction({ verb: "Postaw tu", detail: problem === null ? name : "Tu się nie da" });
    errand = () => {
      if (problem) return hud.say(siteProblems[problem]);
      stopPlacing();
      ask({ t: "raft", do: "place", plan, x: place.x, z: place.z, turn: place.turn });
    };
  };
  const SALTY = "Za blisko morza, woda byłaby słona. Odejdź w głąb wyspy.", salty = (id: string, { x, z }: { x: number; z: number }) => id === "waterHole" && land.shoreAt(x, z) < WELL.inland;
  const aimShade = () => {
    if (placing!.house) return aimHouse();
    if (placing!.raft) return aimRaft();
    const { id, quarter, moved } = placing!, way = inFront(), radius = sizeOf(id), away = radius + PLACING.gap;
    if (isFence(id)) {
      const index = moved ? state.buildings.findIndex(isMoved) : undefined;
      if (index === -1) return stopPlacing();
      const { spot, stands } = fenceAhead(moved ? { ...state, buildings: state.buildings.filter((one) => !isMoved(one)) } : state, land, player, way, quarter, (p) => walker.obstacles(p));
      placing = { ...placing!, place: { zone: 0, ...spot }, ok: stands && !isTribal(state.zone) };
      return showShade(index);
    }
    const box = id in stores, place = { zone: 0, x: player.x + way.x * away, z: player.z + way.z * away, turn: Math.atan2(-way.x, -way.z) + (quarter * Math.PI) / 4, ...(box && player.level && { level: player.level }) }, index = moved ? state.buildings.findIndex(isMoved) : undefined;
    if (index === -1) return stopPlacing();
    placing = { ...placing!, place, ok: (box ? isle.isRoom(player, place, radius) : isle.isFree(state, place, radius, index)) && !salty(id, place) };
    showShade(index);
  };
  const showShade = (index: number | undefined) => {
    const { id, moved, place, ok: free } = placing!;
    view.setShade({ kind: id, place, ok: free });
    view.setTarget(null);
    view.setGlow(null);
    hud.setAction({ verb: moved ? "Rozstaw tu" : "Postaw tu", detail: free ? (id in stores ? stores[id as StoreKind] : buildings[id as BuildingId]).name : "Tu się nie da" });
    errand = () => {
      const { wish, place: { x, z, turn }, ok } = placing!;
      if (!ok) return hud.say(salty(id, placing!.place) ? SALTY : "Tu się nie zmieści. Znajdź miejsce, w którym cień jest zielony.");
      stopPlacing();
      ask(wish ? { ...wish, x, z, turn: Math.atan2(Math.sin(turn), Math.cos(turn)) } : { t: "place", index: index!, x, z, turn: Math.atan2(Math.sin(turn), Math.cos(turn)) });
    };
  };
  element("place-turn").addEventListener("click", () => { if (placing) placing.quarter++; });
  element("place-cancel").addEventListener("click", stopPlacing);
  /** Budowla przy graczu, którą da się złożyć. */
  const foldable = () => state.carrying || arms ? -1 : state.buildings.findIndex((one) => (canFoldNow(state, one.id) || canBreak(state, one.id)) && !isHot(one) && Math.hypot(one.x - player.x, one.z - player.z) < SIZE[one.id] + 1.8);
  element("fold").addEventListener("click", () => { const index = foldable(); element("fold").blur(); if (index < 0 || job || placing) return; if (!holdsCrowbar(state)) folding = state.buildings[index]!; ask({ t: "fold", index }); });

  const showFinds = () => {
    const all = [...isle.settled.values()];
    view.setLoose(all.flatMap(({ loose }) => loose));
    view.setNuts(all.flatMap(({ nuts }) => nuts));
  };
  /** Najbliższy pojemnik albo zamknięta skrzynia, na którą patrzy gracz. */
  const faceBox = (closed: FieldItem | null): Faced | null => {
    const way = inFront();
    let best: Faced | null = null, look = closed ? gaze(player, way, { ...closed, radius: closed.radius }) + (gatherNodes[closed.kind as NodeKind]?.box ? 0 : BOX_FIRST) : Infinity;
    if (closed && isNode(closed)) { const { box, name } = gatherNodes[closed.kind]; if (box) best = { key: `item${closed.id}`, kind: box, name, place: { x: closed.x, z: closed.z, turn: closed.turn, zone: state.zone }, index: -1, item: closed }; }
    state.stores.forEach((one, index) => {
      const { slots, size, name } = stores[one.kind];
      if (!slots || (one.level ?? 0) !== (player.level ?? 0) || Math.hypot(one.x - player.x, one.z - player.z) >= size + OPENING) return;
      const now = gaze(player, way, { x: one.x, z: one.z, radius: size });
      if (now < look) { look = now; best = { key: `store${one.kind}${one.x}|${one.z}`, kind: one.kind, name: `${name} ${fullness({ ...stores[one.kind], items: one.items }).join("/")}`, place: one, index, item: null }; }
    });
    return best;
  };
  const chooseBox = (on: boolean) => { picked = on && faced ? faced.key : ""; boxMenu.hidden = !picked; document.body.classList.toggle("choosing", picked !== ""); };
  const openStore = (index: number) => { scape.play({ id: "chest" }); bag.openBox(index); };
  const liftStore = (index: number) => {
    if (state.hand || state.offhand || state.carrying) return hud.say(`Do tego potrzebujesz obu pustych rąk. Schowaj najpierw: ${[state.hand, state.offhand, state.carrying].flatMap((id) => (id ? [items[id].name.toLowerCase()] : [])).join(" i ")}.`);
    ask({ t: "box", box: boxRef(index), do: "carry" });
  };
  const useBox = (what: "open" | "carry") => {
    const box = faced;
    chooseBox(false);
    if (!box || job || roast || arms) return;
    // Znalezioną skrzynię trzeba najpierw podważyć, a potem jest już zwykłym pojemnikiem.
    if (box.item) { then = what; return ask({ t: "gather", id: box.item.id }); }
    if (what === "open") openStore(box.index); else liftStore(box.index);
  };
  for (const what of ["open", "carry"] as const) element(`box-${what}`).addEventListener("click", (e) => { (e.currentTarget as HTMLElement).blur(); useBox(what); });
  const showCamp = () => view.setCamp(placing?.moved ? { ...state, buildings: state.buildings.filter((one) => !isMoved(one)) } : state, blocksIn(state), ground, lids.isOpen);
  const populate = (zone: number, found?: readonly FieldItem[]) => {
    if (!isle.settle(zone, state, found)) return;
    view.populate(isle.settled.get(zone)!.fixed, (state.gathered[zone] ?? []).map((id) => worldId(zone, id)));
    showFinds();
  };
  const near = (zone: number) => -depthInZone(zone, player), order = zones.map((_, id) => id).sort((a, b) => near(a) - near(b)), soon = order.filter((id) => near(id) < 60);
  for (const zone of soon) populate(zone);
  scatterAll(land, order.filter((id) => !soon.includes(id)), populate);
  ground.setBlocks(blocksIn(state));
  ground.setHouses(state.houses);
  ground.setTowers(towersOf(state.buildings));
  ground.setPiers(piersOf(state.buildings));
  /** Przechodzi do podziemi albo z powrotem na wyspę. */
  const goTo = (site: number | null) => {
    if (site === siteNow()) return;
    takeAim(false);
    stopPlacing();
    cellar = site === null ? null : cellars.at(site, state);
    walker = cellar?.walker ?? ground;
    ride = null;
    foe = brawl = target = errand = null;
    beasts.clear();
    wounds.clear();
    aching.clear();
    still.clear();
    state = { ...state, site };
    view.setTarget(null);
    view.setGlow(null);
    view.enter(cellar ? { field: cellar.land, items: cellar.items, walker } : { field: land, items: [], walker }, new Set(cellar ? state.gathered[insideKey(cellar.site)] ?? [] : []), player, null);
    if (!cellar) view.populate([], [...isle.settled.keys()].flatMap((zone) => (state.gathered[zone] ?? []).map((id) => worldId(zone, id))));
    afloat = floor().isAfloat(player, false);
    view.setMates(mates.filter(together));
    show();
  };
  /** Drzwi podziemi. Ze skrzynią w rękach nikt się przez nie nie zmieści. */
  let refusedAt = -1e9;
  const crossDoor = () => {
    if (under || ride || state.sailing !== null) return;
    const to = cellars.crossing(siteNow(), player, state);
    if (to === undefined) return;
    if (arms) { if (performance.now() - refusedAt > 4000) { refusedAt = performance.now(); hud.say("Najpierw odłóż to, co niesiesz."); } return; }
    goTo(to);
    tellPlace();
  };

  let roofed = false;
  const isRoofed = () => cellar === null && houseCover({ ...state, position: player }) !== null;
  const show = () => {
    hud.update(state);
    view.setTime(state.minute, state.day);
    view.setWeather(state.weather, roofed = isRoofed());
    view.setHand(state.hand, state.offhand, !asleep && (cellar !== null || isNight(state) || state.dive !== null || state.offhand === "torch") && hasLight(state), state.light, lampOn(state));
    document.body.classList.toggle("in-tunnel", state.tunnel !== null);
    view.setSlung(slungOf(state)?.id ?? null);
    view.setClothes(wornIds(state));
    view.setBackpack(wornPack(state));
    view.setDiving({ fins: wears(state, "fins") });
    view.setTaps(state.taps);
    view.setLugging(state.carrying, arms?.kind ?? null);
    bag.update({ ...state, position: player });
    element("bag-open").hidden = element("map-open").hidden = false;
    document.body.dataset.buildings = state.buildings.map(({ id, cold }) => (cold ? `${id}:zimne` : id)).join(" ");
    document.body.dataset.stores = state.stores.map(({ kind }) => kind).join(" ");
    document.body.dataset.bag = state.inventory.map(({ id, quantity }) => `${id}:${quantity}`).join(" ");
  };
  /** Rzeczy z dna, których już nie ma. */
  const deepGone = ({ gathered }: GameState) => Object.entries(gathered).filter(([key]) => Number(key) >= wreckKey(0)).map(([key, ids]) => `${key}:${ids.length}`).join();
  /** Łodzie na brzegu i na kotwicy. O płynących mówi osobna wiadomość. */
  const berthed = ({ boats }: GameState) => JSON.stringify(boats.map((one, i) => (one.crew ? i : [one.x, one.z, one.turn, one.plan, one.built])));
  const take = (next: GameState) => {
    const before = state;
    // Gdzie jest nurek, telefon wie wcześniej niż serwer, a ile ma powietrza, liczy serwer.
    state = under ? { ...next, dive: { ...(next.dive ?? before.dive ?? { breath: DIVE.lungs }), ...diving() } } : next.dive ? { ...next, dive: null } : next;
    // O tym, gdzie jest gracz, mówi telefon albo wiadomość „pull”, bo stan przychodzi z opóźnieniem.
    if (state.site !== siteNow()) state = { ...state, site: siteNow() };
    if (cellar) { const key = insideKey(cellar.site), was = before.gathered[key] ?? [], ids = state.gathered[key] ?? []; if (was !== ids) { cellars.at(cellar.site, state); for (const id of ids) if (!was.includes(id)) view.remove(id); } }
    if (before.gathered !== state.gathered && deepGone(before) !== deepGone(state)) view.sea.setGone(depths.takenAt);
    const { removed, restored, moved } = isle.sync(before, state);
    // W podziemiach widać tylko ich rzeczy. To, co ubyło na wyspie, znika po powrocie.
    for (const id of cellar ? [] : removed) {
      const item = isle.find(id);
      // Drzewo pada w stronę przeciwną do tego, kto stoi bliżej.
      const by = item && [player, ...mates].sort((a, b) => Math.hypot(a.x - item.x, a.z - item.z) - Math.hypot(b.x - item.x, b.z - item.z))[0];
      if (item && by && treeKinds.has(item.kind) && Math.hypot(player.x - item.x, player.z - item.z) < 60) { scape.at(item, { id: "treefall" }, 60, 1.45); void view.fell(item, by); }
      else { if (item && (["pickaxe", "sledge"] as (string | undefined)[]).includes(gatherNodes[item.kind as NodeKind]?.needs)) scape.at(item, { id: "rock" }); view.remove(id); }
    }
    if (restored.length) view.restore(restored);
    if (moved.length) showFinds();
    if (before.buildings !== state.buildings || before.stores !== state.stores || before.houses !== state.houses || before.fencePlan !== state.fencePlan || (before.boats !== state.boats && berthed(before) !== berthed(state))) showCamp();
    if (state.sailing !== null && before.sailing === null) { stopPlacing(); takeAim(false); if (planner.isOpen()) planner.close(); bag.close(); view.level(); }
    if (state.sailing === null && before.sailing !== null) view.leaveBoat();
    if (then && opened) {
      const index = state.stores.findIndex((one) => !before.stores.some(({ kind, x, z }) => kind === one.kind && x === one.x && z === one.z)), what = then;
      if (index >= 0) { then = null; opened = false; show(); return void (what === "open" ? openStore(index) : liftStore(index)); }
    }
    show();
  };
  let opened = false;
  let met: Set<number> | null = null;
  hear = (message) => {
    switch (message.t) {
      case "room": {
        document.body.dataset.link = "on";
        job = null;
        getUp();
        endRoast();
        endFishing();
        hud.setWork(null);
        view.setWork(null);
        player = message.state.position ?? player;
        foe = brawl = null;
        self = message.you;
        flights.length = rolling.length = 0;
        still.clear();
        takeAim(false);
        if (sneaking) ask({ t: "sneak", on: true });
        comeUp();
        goTo(message.state.site);
        if (message.state.dive) goUnder({ ...player, y: message.state.dive.y });
        view.sea.setGone(depths.takenAt);
        return take(message.state);
      }
      case "state": {
        const next = { ...state, ...message.patch };
        for (const gone of message.gone ?? []) delete next[gone as keyof GameState];
        return take(next);
      }
      case "mates": {
        // Kogo jeszcze tu nie było, tego właśnie wyrzuciło morze. Kto sam dopiero wchodzi, zastaje innych na miejscu.
        if (met) for (const { id, look: who } of message.list) if (!met.has(id)) hud.say(`🌊 Morze wyrzuciło na plażę nowego rozbitka: ${looks[who].name}. Obok leżą rzeczy z rozbitej łodzi.`);
        met = new Set([...(met ?? []), ...message.list.map(({ id }) => id)]);
        mates = message.list;
        for (const index of [...ships.keys()]) if (!message.ships?.some(({ i }) => i === index)) ships.delete(index);
        for (const row of message.ships ?? []) { const known = ships.get(row.i); if (known) Object.assign(known, { row, age: 0 }); else ships.set(row.i, { row, age: 0, at: { x: row.x, z: row.z, heading: row.turn, speed: row.v } }); }
        // Meduzy i rekiny z dna pływają według zegara serwera, więc obie osoby widzą je w tym samym miejscu.
        const ahead = message.now - seconds();
        seaShift = Math.abs(ahead - seaShift) > 0.7 ? ahead : seaShift + (ahead - seaShift) * 0.05;
        view.sea.setClock(seaShift);
        // Skrzynia, do której zagląda druga osoba, stoi otwarta na obu telefonach.
        for (const { peek } of mates) if (peek && lids.open(peek, performance.now())) showCamp();
        document.body.dataset.mates = mates.map(({ look: who, x, z, away }) => `${who}:${x.toFixed(1)},${z.toFixed(1)}${away ? ":śpi" : ""}`).join(" "); return view.setMates(mates.filter(together));
      }
      case "events": for (const event of message.list) { if (event.type === "boxOpened") opened = true; if (event.type === "actionRejected") then = null; if (event.type === "stalked") continue; const text = describe(event, tells(state)); if (text) hud.say(text); if (event.type === "damaged") hud.flash(); const cue = cueOf(event, { armed: state.hand !== null, shielded: state.offhand !== null && items[state.offhand].block !== undefined }); if (cue) scape.play(cue); if (event.type === "buildingFolded" && folding) { startPlacing(folding.id, null, folding); folding = null; } if (event.type === "torchLit" && !event.source) view.swapTorch(); } return;
      case "work": job = { text: isEnglish() ? message.en : message.text, seconds: message.seconds, time: 0, tool: message.job }; bag.close(); return view.setWork({ at: message, job: message.job }, player);
      case "roast": bag.close(); document.body.classList.add("fishing"); roast = { item: message.item, at: { x: message.x, z: message.z }, high: message.high, now: { done: message.done, gust: 1, left: 1, pace: message.pace } }; return;
      case "angling": {
        if (!angling) { bag.close(); document.body.classList.add("fishing"); const dx = message.x - player.x, dz = message.z - player.z; view.lookAt(player, { x: player.x + dx * 0.94 + dz * 0.34, z: player.z + dz * 0.94 - dx * 0.34 }); }
        angling = { now: message.now, at: { x: message.x, z: message.z } };
        return;
      }
      case "prowler": { const { icon, name } = creatures[message.kind]; return hud.say(`${icon} Z ciemności wychodzi ${name.toLowerCase()}! Broń się, odskocz albo uciekaj do ognia.`); }
      case "loosed": flights.push(message.shot); if (message.shot.by !== self && (message.shot.site ?? null) === siteNow()) scape.at(message.shot.flight, { id: /arrow|bolt|harpoon/i.test(message.shot.flight.itemId) ? "bow" : "swing" }); return;
      case "landed": {
        const { n, roll } = message.shot, one = flights.findIndex((o) => o.n === n), here = (flights[one]?.site ?? null) === siteNow();
        if (message.shot.shark && flights[one]?.by === self) hud.say("🪝 Trafiony rekin odpływa.");
        if (one >= 0) flights.splice(one, 1);
        still.delete(n);
        if (roll && here) rolling.push({ path: rollOf(floor(), roll), time: 0, end: message.shot.end ?? roll });
        return;
      }
      case "wild": if (message.new) beasts.clear(); return beasts.take(message.list, message.gone ?? []);
      case "early": return hud.say("Za wcześnie. Ryba się spłoszyła, czekaj dalej.");
      case "asleep": {
        bag.close();
        stopPlacing();
        asleep = { at: message.at, health: state.health };
        document.body.classList.add("asleep");
        const { kind } = message.at;
        return view.setAsleep(true, kind === "ground" ? null : { ...message.at, ...BERTHS[kind] });
      }
      case "rest": job = null; getUp(); endRoast(); endFishing(); hud.setWork(null); return view.setWork(null);
      case "gone": then = null; return hud.say("👋 Ktoś był szybszy. Tej rzeczy już tu nie ma.");
      case "arms": {
        if (message.box && !arms) { bag.close(); hud.say(`✋ Niesiesz: ${stores[message.box.kind].name}.`); }
        arms = message.box;
        view.setShade(null);
        view.setLugging(state.carrying, arms?.kind ?? null);
        return bag.update({ ...state, position: player });
      }
      case "cramped": return hud.say(message.salty ? SALTY : message.pier ? "Stań na plaży, blisko wody, albo na końcu pomostu." : "Za ciasno na budowę. Znajdź równe, wolne miejsce.");
      case "ride": if (cellar) { bag.close(); takeAim(false); ride = startRide(cellar, player, message.lift); } return;
      case "pull": {
        ride = null;
        player = { x: message.x, z: message.z, ...(message.level && { level: message.level }) };
        if (message.y === undefined) goTo(message.site ?? null);
        if (state.sailing !== null) { state = { ...state, sailing: null }; view.leaveBoat(); afloat = isle.isAfloat(player, false); sent = { ...player }; }
        if (message.y === undefined) return comeUp();
        if (under) under.at = { ...player, y: message.y }; else goUnder({ ...player, y: message.y });
        return;
      }
    }
  };

  // Walka. Kto kogo dosięgnął, rozstrzyga serwer, a telefon od razu pokazuje zamach i odskok.
  const beasts = createBeasts(), blood = createBlood(), wounds = new Map<Animal, number>(), aching = new Set<string>();
  let foe: Animal | null = null, brawl: Animal | null = null, quarrel: { one: Animal; until: number } | null = null, struck = 0, pressed = Infinity, spent = 0, sneaking = false, evade: { left: number; way: Position } | null = null, rested = 0;
  const seconds = () => performance.now() / 1000, unaware = (one: Animal) => one.mood === "calm" || one.mood === "tired", charged = () => performance.now() - pressed > FIGHT.charge * 1000;
  const healthOf = ({ spawn: { id, kind, zone } }: Animal) => vigor(state, { id, kind, ...(zone !== undefined && zone < DENS && { zone }) });
  const hit = (one: Animal, heavy = false) => {
    if (seconds() - struck < swingOf(state.hand)) return;
    struck = seconds();
    scape.play({ id: "swing", gain: 0.7 });
    view.strike(player, one);
    quarrel = { one, until: struck + FIGHT.quarrel };
    ask({ t: "hit", id: keyOf(one), heavy });
  };
  /** Zamach, gdy przeciwnik jest jeszcze za daleko na cios. */
  // Celowanie. Telefon mierzy i rysuje lot, a czy pocisk trafił, mówi serwer.
  const flights: Loosed[] = [], rolling: { path: Tumbler[]; time: number; end: { x: number; z: number } }[] = [], solidOut = solidIn(isle, () => depths.at(0, player)), solid = (x: number, y: number, z: number) => (cellar ? cellar.walker.stopsShot(x, y, z) : solidOut(x, y, z)), SIGHT = 90;
  let aiming = false, pullSince: number | null = null, loadedAt = 0, finger: { x: number; y: number } | null = null, hintUntil = 0, aims = 0, facing = 0;
  const canAim = () => state.sailing === null && !job && !roast && !angling && !asleep && !arms && !placing && !bag.isOpen() && !bedside.isOpen() && state.status === "playing" && !state.carrying && readyShooter(state) !== null;
  const drawn = () => { const pull = readyShooter(state)?.pull ?? 0; return pullSince === null ? 0 : pull === 0 ? 1 : Math.min(1, (seconds() - pullSince) / pull); };
  const farFrom = (one: { x: number; z: number; y?: number }) => Math.hypot(one.x - player.x, one.z - player.z, under && one.y !== undefined ? one.y - under.at.y : 0);
  /** Zwierzęta z dna, których nie zasłania wrak, skała ani dno. */
  const deepOnes = (): Prey[] => {
    if (cellar || land.shoreAt(player.x, player.z) > 25) return [];
    const from = under?.at ?? { ...player, y: afloat ? 0.3 : walker.footing(player) + 1.5 };
    return depthPrey(depths.at(0, player), seconds() + seaShift, player, 40).filter((one) => { const far = farFrom(one); for (let d = 0.6; d < far - one.r - 0.3; d += 0.5) { const k = d / far, y = from.y + (one.y - from.y) * k; if (y < 0 && solid(from.x + (one.x - from.x) * k, y, from.z + (one.z - from.z) * k)) return false; } return true; });
  };
  const prey = () => [...deepOnes(), ...preyNear(floor(), [...(afloat ? [] : beasts.near()), ...beasts.sharks()], player, 75).filter(({ nut }) => !afloat || !nut)];
  const goalOf = (eye: Spot, way: Spot, range: number): Prey | null => { const all = prey(); return aimedAt(eye, way, all, range) ?? all.find((one) => { const away = farFrom(one); return !one.nut && !one.hazard && !under && away < 3.6 && (one.x - player.x) * way.x + (one.z - player.z) * way.z > away * 0.3; }) ?? null; };
  const takeAim = (on: boolean) => {
    if (on === aiming || (on && !canAim())) return;
    aiming = on;
    pullSince = null;
    if (on) hintUntil = aims++ < 2 ? seconds() + 5 : 0;
    document.body.classList.toggle("aiming", on);
    element("aim").setAttribute("aria-pressed", String(on));
    element("sight").hidden = !on;
    if (!on) { view.setArc(null); view.setAiming(null); return ask({ t: "aim", turn: null }); }
    const by = throwerOf(state)!, way = inFront(), near = prey().filter((one) => !one.nut && (!one.hazard || under) && farFrom(one) < 25 && (one.x - player.x) * way.x + (one.z - player.z) * way.z > farFrom(one) * 0.35).sort((a, b) => farFrom(a) - farFrom(b))[0]
      ?? (tumbles(by) ? prey().filter((one) => one.nut?.ripe && farFrom(one) < 14).sort((a, b) => farFrom(a) - farFrom(b))[0] : undefined);
    view.setAiming({ item: by, draw: 0 });
    facing = NaN;
    if (!near) return;
    const away = farFrom(near) || 1;
    view.lookAt(player, { x: near.x - ((near.z - player.z) / away) * 0.85, z: near.z + ((near.x - player.x) / away) * 0.85 });
    if (near.nut || near.hazard) view.look(0, -Math.atan2(near.y - (under ? under.at.y + 0.15 : walker.footing(player) + 1.65), away) - view.pitch());
  };
  const release = () => {
    const draw = drawn(), shooter = readyShooter(state);
    if (pullSince === null) return;
    pullSince = null;
    if (!shooter || !aiming || seconds() < loadedAt) return;
    const { eye, way, reach } = view.sight(), mark = goalOf(eye, way, (shooter.rope ?? shooter.aim) + reach), to = mark ?? lineOfSight(eye, way, reach + 0.5, SIGHT, solid);
    loadedAt = seconds() + shooter.load;
    // Zanim serwer policzy strzał, musi wiedzieć, gdzie gracz stoi.
    tellPlace();
    ask({ t: "shoot", x: to.x, y: to.y, z: to.z, draw, ...(mark && { what: aimedOf(mark), id: mark.key }) });
    view.strike(player, to);
  };
  const showAim = () => {
    const shooter = readyShooter(state), by = throwerOf(state);
    if (!shooter || !by || !canAim()) return takeAim(false);
    const { eye, way, reach } = view.sight(), mark = goalOf(eye, way, (shooter.rope ?? shooter.aim) + reach), wait = loadedAt - seconds(), left = countItem(state, shooter.ammo), draw = drawn();
    view.setTarget(null);
    view.setGlow(null);
    view.setAiming({ item: by, draw });
    const to = mark ?? lineOfSight(eye, way, reach + 0.5, SIGHT, solid), ghost = flightOf(shooter, shooter.ammo, view.muzzle(), to, mark !== null, pullSince === null ? 1 : draw), dots = [{ x: ghost.x, y: ghost.y, z: ghost.z }];
    let landed = false;
    while (dots.length < 60 && !landed) { landed = fly(ghost, 0.05, solid, mark ? [mark] : []) !== null; dots.push({ x: ghost.x, y: ghost.y, z: ghost.z }); }
    view.setArc(shooter.ammo === by ? dots.slice(1) : dots.slice(-2), landed);
    element("sight").classList.toggle("locked", mark !== null);
    element("sight").style.setProperty("--draw", draw.toFixed(2));
    hud.setAction(wait > 0 ? { verb: shooter.pull === 0 ? "Ładujesz" : "Chwila", detail: `${items[shooter.ammo].name} × ${left}` } : { verb: shooter.ammo === by ? "Rzuć" : "Strzel", detail: pullSince !== null && shooter.pull > 0 ? (draw < 1 ? "Naciągasz…" : "Puść!") : shooter.rope ? "Na linie" : `${items[shooter.ammo].name} × ${left}` });
    const animal = mark?.animal, shark = animal && beasts.sharks().includes(animal);
    aimNote = mark?.hazard ? `${hazards[mark.hazard.kind].icon ?? "🦈"} ${hazards[mark.hazard.kind].name} · ${Math.round(farFrom(mark))} m` : mark?.nut ? (mark.nut.ripe ? "🥥 Dojrzały kokos. Traf go, a spadnie." : "🥥 Zielony kokos. Jeszcze nie spadnie.") : shark ? `${creatures.reefShark.icon} ${creatures.reefShark.name} · ${Math.round(farFrom(animal!))} m` : animal ? `${creatures[animal.spawn.kind].icon} ${creatures[animal.spawn.kind].name} ❤️ ${healthOf(animal)}% · ${Math.round(farFrom(animal))} m` : seconds() > hintUntil ? "" : shooter.pull === 0 ? "Przesuń palcem, żeby mierzyć. Dotknij, żeby strzelić." : "Przytrzymaj przycisk, mierz tym samym palcem i puść.";
    // Druga osoba widzi, w którą stronę celuje.
    const turn = Math.atan2(way.x, way.z);
    if (!(Math.abs(turn - facing) < 0.12) && seconds() - aimTold > 0.2) { facing = turn; aimTold = seconds(); ask({ t: "aim", turn }); }
  };
  let aimNote = "", aimTold = 0;
  element("aim").addEventListener("click", () => { takeAim(!aiming); element("aim").blur(); });
  /** Rusza pociskami i toczącymi się rzeczami. Pocisk, który już w coś uderzył, czeka na wiadomość z serwera. */
  const flyShots = (dt: number) => {
    const mine = flights.filter(({ site }) => (site ?? null) === siteNow());
    for (const one of mine) if (!still.has(one.n)) { if (fly(one.flight, dt, solid, [...preyNear(floor(), [...beasts.near(), ...beasts.sharks()], one.flight, 12), ...(!cellar && one.flight.y < 0.5 && one.by === self ? depthPrey(depths.at(0, player), seconds() + seaShift, one.flight, 12) : [])]) !== null) still.add(one.n); }
    for (const one of [...rolling]) { one.time += dt; if (one.time * 30 >= one.path.length - 1) rolling.splice(rolling.indexOf(one), 1); }
    view.setShots(mine.map(({ flight }) => flight), state.dropped, siteNow(), rolling.map(({ path, time }) => path[Math.min(path.length - 1, Math.floor(time * 30))]!), new Set(rolling.map(({ end }) => `${end.x},${end.z}`)));
  };
  const still = new Set<number>();
  let self = first.you;
  /** Zamach, gdy przeciwnik jest jeszcze za daleko na cios. */
  const swipe = (one: Animal) => { if (seconds() - struck < swingOf(state.hand)) return; struck = seconds(); scape.play({ id: "swing", gain: 0.7 }); view.strike(player, one); };
  const evadeNow = () => {
    if (state.sailing !== null || job || roast || angling || asleep || arms || afloat || ride || evade || state.status !== "playing" || seconds() < rested) return;
    const wish = controls.direction(), rival = foeNear(beasts.near(), walker, player, 4), way = wish.x || wish.y ? view.toWorld(wish.x, wish.y) : rival ? { x: player.x - rival.x, z: player.z - rival.z } : null;
    if (!way) return;
    const long = Math.hypot(way.x, way.z) || 1;
    rested = seconds() + FIGHT.dodge.time + 0.1;
    evade = { left: FIGHT.dodge.time * (state.stamina < FIGHT.dodge.stamina ? FIGHT.dodge.weary : 1), way: { x: way.x / long, z: way.z / long } };
    ask({ t: "dodge" });
  };
  element("dodge").addEventListener("click", evadeNow);
  const sneak = (on: boolean) => {
    if (sneaking === on) return;
    if (on) { runs = false; run.setAttribute("aria-pressed", "false"); }
    sneaking = on;
    element("sneak").setAttribute("aria-pressed", String(on));
    view.setSneaking(on);
    ask({ t: "sneak", on });
  };
  element("sneak").addEventListener("click", () => { element("sneak").blur(); sneak(!sneaking); });
  /** Gdy zwierzę rusza na gracza, plecak się zamyka, a praca przerywa: ręce są od razu wolne. */
  const brace = () => {
    const near = beasts.near(), enemy = attackerOf(near.filter(({ rival }) => rival === 0), walker, player);
    if (enemy) quarrel = { one: enemy, until: seconds() + FIGHT.quarrel };
    if (enemy && !brawl && !asleep) {
      if (job || roast || angling) { ask({ t: "stop" }); hud.say(`${creatures[enemy.spawn.kind].icon} ${creatures[enemy.spawn.kind].name} rusza na ciebie! Praca przerwana.`); }
      if (bag.isOpen()) bag.close();
      planner.close();
      if (fencing.isOpen()) fencing.close();
      if (placing) stopPlacing();
    }
    brawl = enemy ?? (quarrel && quarrel.one.mood !== "dead" && near.includes(quarrel.one) && seconds() < quarrel.until ? attackerOf([quarrel.one], walker, player, quarrel.one) : null);
  };
  /** Krew: ranne zwierzęta i ranni rozbitkowie zostawiają ślady. */
  const bleed = (dt: number, moved: number) => {
    const list: Bleeder[] = [], people = [{ id: "me", ...player, sore: Boolean(state.ailments?.bleeding), speed: moved / Math.max(dt, 0.001) }, ...mates.filter((one) => together(one) && !one.away).map(({ id, x, z, level, sore }) => ({ id: `mate${id}`, x, z, ...(level && { level }), sore: sore === true, speed: 1 }))];
    for (const { id, sore, speed, ...at } of people) {
      if (!sore) { aching.delete(id); continue; }
      const one: Bleeder = { id, x: at.x, z: at.z, y: walker.footing(at), wound: 1, size: 1, speed };
      list.push(one);
      if (!aching.has(id)) { aching.add(id); blood.burst(one); }
    }
    for (const one of beasts.near()) {
      const size = BLOODY[one.spawn.kind], was = wounds.get(one) ?? 0;
      wounds.set(one, one.hurt);
      if (!size || healthOf(one) >= 100) continue;
      const it: Bleeder = { id: String(keyOf(one)), x: one.x, z: one.z, y: walker.footing(one) + one.lift, wound: 0.45 + Math.min(size, 1) * 0.35, size, speed: one.mood === "dead" ? 0 : one.speed };
      list.push(it);
      if (one.hurt > was + 0.3) blood.burst(it);
    }
    if (wounds.size > 200) wounds.clear();
    blood.update(dt, list, (at) => { const y = walker.footing(at); return y < 0.03 ? null : y; }, state.weather === "rain" || state.weather === "storm");
    view.setBlood(blood, Boolean(state.ailments?.bleeding));
  };

  // Nurkowanie. Telefon płynie od razu, a serwer sprawdza drogę i liczy powietrze, znaleziska i ukąszenia.
  let under: { at: Point3; dry: boolean } | null = null, seaShift = 0, ducking = 0, warnedAt = -1e9, gasped = 0;
  const diving = () => { const { at } = under!, air = depths.at(0, at).airAt(at); return { wreck: seabed.spotAt(at), y: at.y, air: air ? true as const : undefined! }; };
  const goUnder = (at: Point3) => {
    under = { at, dry: false };
    player = { x: at.x, z: at.z };
    afloat = true;
    view.setDive({ solid: (x, y, z) => depths.at(0, player).solid({ x, y, z }) });
  };
  /** Głowa nad wodą. */
  const comeUp = () => {
    if (!under) return;
    under = null;
    view.setDry(false);
    view.setDive(null);
    takeAim(false);
    state = { ...state, dive: null };
    show();
  };
  /** Pod wodę: pływak patrzy w dół i płynie przed siebie. */
  const duck = (dt: number, ahead: boolean) => {
    ducking = afloat && !cellar && !under && ahead && view.pitch() > DIVE_LOOK && state.swimming && depths.canDuck(player) ? ducking + dt : 0;
    if (ducking < 0.35) return;
    ducking = 0;
    const spot = seabed.spotAt(player), { state: next, events } = dive({ ...state, position: player }, spot), refused = events.find(({ type }) => type === "actionRejected");
    if (refused || !next.dive) { if (refused && performance.now() - warnedAt > 8000) { warnedAt = performance.now(); hud.say(describe(refused, tells(state)) ?? ""); } return; }
    if (bag.isOpen()) bag.close();
    takeAim(false);
    tellPlace();
    goUnder({ ...player, y: next.dive.y });
    // Kto wpłynął w sam maszt, zanurza się tuż obok niego.
    const at = under!.at, diver = depths.at(0, at);
    for (let i = 0; i < 40 && diver.solid(under!.at); i++) under!.at = { ...at, x: at.x + Math.cos(i * 2.4) * (0.6 + i * 0.12), z: at.z + Math.sin(i * 2.4) * (0.6 + i * 0.12) };
    player = { x: under!.at.x, z: under!.at.z };
    state = { ...state, position: player, dive: next.dive };
    tellPlace();
    show();
  };
  const swimUnder = (dt: number, wish: { x: number; y: number }, free: boolean) => {
    if (!under || !state.dive) return;
    const to = swimWay(wish, view.pitch()), way = view.toWorld(to.x, to.y), lift = Math.max(-1, Math.min(1, to.lift + controls.lift())), diver = depths.at(0, under.at);
    if (free) for (let left = dt; left > 0; left -= 0.05) under.at = diver.step(under.at, way, lift, Math.min(left, 0.05), wears(state, "fins"));
    player = { x: under.at.x, z: under.at.z };
    const air = diver.airAt(under.at);
    if (air && !state.dive.air && performance.now() > gasped) { gasped = performance.now() + 20_000; hud.say(air.floor === null ? "💨 Pod sufitem zostało trochę powietrza. Możesz złapać oddech." : "💨 Tu nie ma wody! Możesz oddychać i chodzić."); }
    under.dry = air !== null && air.floor !== null;
    view.setDry(under.dry);
    const { air: _air, ...rest } = state.dive;
    state = { ...state, dive: { ...rest, wreck: seabed.spotAt(player), y: under.at.y, ...(air && { air: true as const }) } };
    if (free && ((lift > 0.2 && atSurface(under.at.y)) || seabed.heightAt(player.x, player.z) > SHOAL)) { tellPlace(); comeUp(); tellPlace(); }
  };
  const lookUnder = (at: Point3) => {
    const here = { ...state, position: player };
    target = depths.at(0, at).nearest(at);
    errand = null;
    view.setGlow(null);
    view.setTarget(target);
    const laid = target ? -1 : laidNear(here, at.y);
    if (laid >= 0) { const one = state.dropped[laid]!; errand = () => ask({ t: "pick", index: laid }); hud.setAction({ verb: "Podnieś", detail: `${pileName({ id: one.itemId, inside: one.filled ?? {} })}${(one.quantity ?? 1) > 1 ? ` ×${one.quantity}` : ""}` }); }
    else if (target) { const { id } = target, { action: verb, name } = gatherNodes[target.kind as NodeKind]; errand = () => ask({ t: "gather", id }); hud.setAction({ verb, detail: name }); }
    else hud.setAction(null);
  };
  const deepNote = (at: Point3) => `${state.dive?.air ? "💨 Powietrze · " : at.y < -DIVE.deep ? "⚠️ Ciśnienie, powietrze ucieka 2 razy szybciej · " : ""}Głębokość ${Math.max(0, -at.y).toFixed(0)} m`;
  const wreckBelow = () => sea.wrecks.findIndex((spot) => Math.hypot(spot.x - player.x, spot.z - player.z) < DIVE_RANGE || Math.hypot(wreckMiddle(spot).x - player.x, wreckMiddle(spot).z - player.z) < 24), bedNote = () => `Dno, ok. ${Math.max(1, Math.round(-seabed.heightAt(player.x, player.z)))} m`;
  /** Wrak pod pływakiem albo głębokość dna. */
  const duckNote = () => {
    if (!depths.canDuck(player)) return "";
    const below = wreckBelow();
    return ` · 🤿 Popatrz w dół i płyń, a zanurkujesz. ${below >= 0 ? `Wrak, ${wreckAt(below).depth} m w dół` : bedNote()}`;
  };
  let told = 0, sent: { x: number; z: number; y?: number; level?: Position["level"]; site?: number } = { ...first.state.position! };
  const tellPlace = () => { if (state.sailing !== null || ride) return; told = performance.now(); sent = { x: player.x, z: player.z, ...(cellar && { site: cellar.site }), ...(under ? { y: under.at.y } : player.level && { level: player.level }) }; send({ t: "at", ...sent }); };

  // Łodzie. Sternik widzi swój ruch od razu, a miejsce z serwera powoli go poprawia.
  const ships = new Map<number, { row: ShipRow; age: number; at: Voyage }>();
  const myShip = () => (state.sailing === null ? null : ships.get(state.sailing) ?? null), atHelm = () => myShip()?.row.crew[0] === self;
  let steered = { x: 0, z: 0 }, steeredAt = 0, tookHelm = 0;
  const steerTo = (way: { x: number; z: number }) => {
    const now = performance.now(), turned = Math.hypot(way.x - steered.x, way.z - steered.z), stops = way.x === 0 && way.z === 0;
    if (turned < 0.02 ? stops || now - steeredAt < 500 : now - steeredAt < 90 && !stops) return;
    steered = way;
    steeredAt = now;
    ask({ t: "steer", x: way.x, z: way.z });
  };
  const floatShips = (dt: number, wish: { x: number; y: number }, idle: boolean) => {
    const way = idle && (wish.x !== 0 || wish.y !== 0) ? view.toWorld(wish.x, wish.y) : { x: 0, z: 0 }, helm = atHelm();
    if (state.sailing !== null && myShip()) {
      if (helm) steerTo(way);
      // Pasażer przejmuje ster, gdy łódź stoi, a on rusza joystickiem.
      else if ((way.x !== 0 || way.z !== 0) && myShip()!.at.speed < 1.5 && performance.now() - tookHelm > 600) { tookHelm = performance.now(); steered = { x: 0, z: 0 }; ask({ t: "helm" }); }
    }
    const shown = [...ships].flatMap(([index, ship]) => {
      const raft = state.boats[index], mine = index === state.sailing;
      if (!raft) return [];
      ship.age += dt;
      if (mine && helm && !ship.row.glides) ship.at = follow(cruise(ship.at, way, dt, raft, sea, { buildings: state.buildings, weather: state.weather, time: seconds() + seaShift }).at, ship.row, ship.age, Math.min(1, dt * 1.5), Math.min(1, dt * 0.4));
      else ship.at = follow(ship.at, ship.row, ship.age, Math.min(1, dt * 7));
      const seat = seatOf(raft);
      if (mine) { player = { x: ship.at.x, z: ship.at.z }; view.sail(raft, ship.at, null, helm ? null : seat); }
      return [{ key: index, raft, voyage: ship.at, ...(mine && { mine: true as const }), crew: ship.row.crew.map((id, nth) => ({ id, seat: nth === 0 ? null : seat })) }];
    });
    view.setShips(shown);
    document.body.dataset.sail = state.sailing === null ? "" : helm ? "helm" : "crew";
  };
  /** Na łodzi: przybicie, nurkowanie i to, kto steruje. */
  const lookAtSea = () => {
    const ship = myShip(), raft = ship && state.boats[ship.row.i];
    target = errand = null;
    view.setTarget(null);
    view.setGlow(null);
    if (!ship || !raft || ship.row.glides) return hud.setAction(null);
    const berth = atHelm() ? mooring(land, state.buildings, state.boats.filter((_, i) => i !== state.sailing), raft, player) : null, zone = nearestShore(player);
    if (berth || (atHelm() && land.shoreAt(player.x, player.z) > -DOCK)) { errand = () => ask({ t: "dock" }); return hud.setAction(berth ? { verb: "Przycumuj", detail: "Do pomostu" } : { verb: "Przybij", detail: state.discovered[zone] ? zoneAt(zone).name : "Nieznany brzeg" }); }
    if (!depths.canDuck(player)) return hud.setAction(null);
    errand = () => ask({ t: "hop", turn: 0 });
    hud.setAction({ verb: "Nurkuj", detail: wreckBelow() >= 0 ? `${wreckAt(wreckBelow()).depth} m w dół` : bedNote() });
  };
  const sailNote = () => {
    const ship = myShip(), raft = ship && state.boats[ship.row.i];
    if (!raft) return null;
    if (!atHelm()) { const pilot = mates.find(({ id }) => id === ship.row.crew[0]); return pilot ? `🛶 Steruje ${looks[pilot.look].name}. Gdy łódź stanie, przejmiesz ster joystickiem.` : null; }
    return `${hasEngine(raft) ? `⛽ ${Math.ceil(((raft.fuel ?? 0) / SEA.tank) * 100)}% · ` : ""}Kadłub ${Math.ceil(raft.hull)}/${builtTraits(raft).hull}${state.weather === "storm" ? ` · ⛈️ ${isCanoe(raft) ? "trzymaj się, łatwo wypaść!" : "burza niszczy tratwę!"}` : ""}`;
  };
  /** Z wody na pomost. */
  const climbPier = () => { const piers = piersOf(state.buildings); return !pierUnder(piers, player) && PIER.deck - walker.footing(player) >= 0.5 ? ontoPier(piers, player, 2.4) : null; };
  /** Co proponuje duży przycisk: rzecz z ziemi, zbieranie albo ognisko. */
  /** Cień następnego odcinka muru, dopóki przycisk go proponuje. */
  let fenceShade = false;
  const lookAround = () => {
    if (fenceShade) { fenceShade = false; view.setShade(null); }
    faced = null;
    foe = null;
    if (state.sailing !== null) return lookAtSea();
    if (under) return lookUnder(under.at);
    if (afloat) {
      target = errand = null;
      view.setTarget(null);
      view.setGlow(null);
      if (cellar) return hud.setAction(null);
      const raft = state.boats.find((one) => seaworthy(one) && fromHull(one, player) < BOARDING);
      if (raft) { errand = () => ask({ t: "embark" }); return hud.setAction({ verb: "Na tratwę", detail: "Z wody na pokład" }); }
      if (climbPier()) { errand = () => ask({ t: "hop", turn: 0 }); return hud.setAction({ verb: "Na pomost", detail: "Wejdź z wody" }); }
      return hud.setAction(null);
    }
    if (arms) {
      const way = inFront(), { size, name } = stores[arms.kind], away = size + ARMS.gap, place = { zone: 0, x: player.x + way.x * away, z: player.z + way.z * away, turn: Math.atan2(-way.x, -way.z), ...(player.level && { level: player.level }) }, ok = boxFits(land, walker, player, place, size);
      target = null;
      view.setTarget(null);
      view.setGlow(null);
      view.setShade({ kind: arms.kind, place, ok });
      hud.setAction({ verb: "Połóż", detail: ok ? name : "Tu się nie da" });
      errand = () => (ok ? ask({ t: "setBox", x: place.x, z: place.z, turn: place.turn }) : hud.say("Tu się nie zmieści. Znajdź miejsce, w którym cień jest zielony."));
      return;
    }
    const here = { ...state, position: player }, laid = laidNear(here, walker.footing(player));
    target = laid >= 0 ? null : walker.nearest(player, (kind) => { if (kind === "water") return true; const { needs } = gatherNodes[kind]; return ignores(state, kind) ? null : !needs || countItem(state, needs) > 0; });
    foe = foeNear(beasts.near(), walker, player, lungeOf(state.hand), state.carrying ? 0 : target ? Math.hypot(target.x - player.x, target.z - player.z) : Infinity);
    // Gołą ręką nikt nie zaczepia spokojnego zwierzęcia, gdy obok leży coś do podniesienia.
    if (foe && laid >= 0 && !isArmed(state) && !creatures[foe.spawn.kind].threat) foe = null;
    const rival = foe ?? (state.carrying ? null : brawl);
    if (rival) {
      target = null;
      view.setTarget(null);
      view.setGlow(null);
      const one = rival, sure = foe !== null, ready = sure && charged();
      action.classList.toggle("charged", ready);
      errand = () => (sure ? hit(one) : swipe(one));
      return hud.setAction(sure ? { verb: ready ? "Mocny cios" : unaware(one) ? "Zaskocz" : "Uderz", detail: `${creatures[one.spawn.kind].name} ❤️ ${healthOf(one)}%` } : { verb: "Uderz", detail: `${creatures[one.spawn.kind].name} · ${Math.max(1, Math.round(Math.hypot(one.x - player.x, one.z - player.z)))} m` });
    }
    action.classList.remove("charged");
    view.setTarget(target && isAttached(target.kind) ? null : target);
    view.setGlow(target && isAttached(target.kind) ? target : null);
    errand = null;
    const offer = (verb: string, detail: string, wish: Wish) => { errand = () => ask(wish); hud.setAction({ verb, detail }); };
    if (cellar) return lookInside(cellar, here, laid, offer);
    const rungs = isle.walker.rungsBy(player);
    if (rungs) { view.setTarget(null); view.setGlow(null); return offer(rungs.up ? "Wejdź" : "Zejdź", "Drabina", { t: "climb" }); }
    const towers = towersOf(state.buildings), up = towerBeside(towers, player), on = towerUnder(towers, player);
    if (on || up) { view.setTarget(null); view.setGlow(null); return offer(on ? "Zejdź" : "Wejdź", on ? "Na ziemię" : "Na wieżę", { t: "climb" }); }
    if (laid >= 0 && isCarcass(state.dropped[laid]!.itemId) && !state.carrying && hasTool(state, "knife")) return offer("Oprawiaj", `${items[state.dropped[laid]!.itemId].name} · ${duration(HIDES.dress)}`, { t: "dress" });
    if (laid >= 0) return offer("Podnieś", pileName({ id: state.dropped[laid]!.itemId, inside: state.dropped[laid]!.filled ?? {} }), { t: "pick", index: laid });
    if (state.hand === "shell" && walker.rockAt(player)) { view.setTarget(null); return offer("Rozbij", "Muszla o skałę", { t: "crack" }); }
    faced = faceBox(target);
    if (faced) {
      const { key, kind, name } = faced;
      target = null;
      view.setTarget(null);
      view.setGlow(null);
      errand = () => { if (picked) chooseBox(false); else if (canLift(kind)) chooseBox(true); else useBox("open"); };
      return hud.setAction(picked === key ? { verb: "Zamknij", detail: name } : { verb: "Otwórz", detail: name });
    }
    const ladder = ladderOffer(here);
    if (ladder && ladder.away < 0.75) { view.setTarget(null); return offer(ladder.verb, ladder.detail, { t: "climb" }); }
    const hearth = state.buildings.findIndex((one) => isHearth(one.id) && Math.hypot(one.x - player.x, one.z - player.z) < 2.6), fire = state.buildings[hearth];
    const tinder = kindlingOf(here);
    if (fire && isCold(fire) && fuelIn(fire) > 0 && tinder && fireSource(here)) { return offer("Rozpal", `Podpałka: ${items[tinder].name.toLowerCase()}`, { t: "light", index: hearth }); }
    // Patyk z jedzeniem w ręce od razu się piecze, a wszystko inne przy ogniu i na stanowiskach robi się w ich oknie.
    const raw = toRoast(here), over = roastFire(here), bench = state.buildings[stationNear(here)];
    if (over && raw && !roastProblem(here, raw)) { view.setTarget(null); return offer("Upiecz", items[raw].name, { t: "roast", item: raw }); }
    const raising = houseOffer(here);
    if (raising) { view.setTarget(null); return offer("Buduj", raising.detail, { t: "house", do: "build", ...spotOf(raising.house) }); }
    const fence = state.carrying ? null : fenceOffer(here, player, inFront(), land, (p) => walker.obstacles(p));
    if (fence) {
      view.setTarget(null);
      hud.setAction({ verb: fence.verb, detail: fence.detail });
      if (fence.do === "add") { fenceShade = true; view.setShade({ kind: fence.id, place: fence.spot, ok: true }); }
      errand = () => {
        if (fence.do === "mend") return ask({ t: "mendWall", index: fence.index });
        if (fence.do === "add") return ask({ t: "craft", recipe: fence.id, turn: fence.spot.turn, x: fence.spot.x, z: fence.spot.z });
        if (fence.do === "learn") return bag.open();
        hud.say("Brakuje rzeczy na palisadę. Potrzebne materiały są w recepturach.");
      };
      return;
    }
    if (climbPier()) { view.setTarget(null); return offer("Na pomost", "Wejdź z wody", { t: "hop", turn: 0 }); }
    const plank = state.carrying || job ? null : pierSpot(land, state.buildings, player, walker.obstacles(player), false, inFront());
    if (plank && !craft(here, "pier", { x: player.x, z: player.z, turn: 0 }).events.some(({ type }) => type === "actionRejected")) { view.setTarget(null); fenceShade = true; view.setShade({ kind: "pier", place: plank, ok: true }); return offer("Dostaw", `Pomost · ${duration(planCraft(here, "pier").work)}`, { t: "craft", recipe: "pier", turn: wayOf() }); }
    const boat = raftOffer(here), nearer = (one: { x: number; z: number }) => boat !== null && fromHull(boat.boat, player) < Math.hypot(one.x - player.x, one.z - player.z) - 1;
    if (ladder) { view.setTarget(null); return offer(ladder.verb, ladder.detail, { t: "climb" }); }
    const berth = berthOf(here);
    if (berth) { view.setTarget(null); hud.setAction({ verb: isNight(state) || state.minute >= SLEEP.evening ? "Śpij" : "Połóż się", detail: berth.kind === "shelter" ? "W szałasie" : BERTHS[berth.kind].title }); errand = () => bedside.ask(here); return; }
    const chore = gardenOffer(here) ?? rackOffer(here) ?? trapOffer(here) ?? rainOffer(here) ?? wellOffer(here);
    if (chore) return propose(chore);
    if (bench && !nearer(bench)) { view.setTarget(null); hud.setAction({ verb: "Użyj", detail: `${buildings[bench.id].name}${bench.pot?.dish && !bench.pot.left ? ` · gotowe: ${items[bench.pot.dish.id].name.toLowerCase()}` : isCold(bench) ? " · trzeba rozpalić" : takesWood(bench.id) ? ` · pali się ${hoursOf(burnsFor(bench))}` : ""}` }); errand = () => bag.atWork(); return; }
    if (state.buildings.some((one) => one.id === "drafting" && Math.hypot(one.x - player.x, one.z - player.z) <= SIZE.drafting + OPENING && !nearer(one))) { view.setTarget(null); hud.setAction({ verb: "Projektuj", detail: "Dom albo tratwa" }); errand = () => bag.design(); return; }
    if (target?.kind === "water") return offer(atSpring(state).verb, atSpring(state).detail, { t: "gather", id: target.id });
    if (target?.kind === "rubberTree") { const { verb, detail } = tapLabel(here, zoneOf(target.id), idInZone(target.id)); return offer(verb, detail, { t: "gather", id: target.id }); }
    if (target && isYoung(state, zoneOf(target.id), idInZone(target.id))) return offer(sapling.verb, sapling.detail, { t: "gather", id: target.id });
    if (target && isNode(target)) { const { action: verb, name, work, needs } = gatherNodes[target.kind as NodeKind]; return offer(verb, needs && countItem(state, needs) === 0 ? `${name} · potrzeba: ${items[needs].name.toLowerCase()}` : timed(name, work), { t: "gather", id: target.id }); }
    target = walker.bushAt(player);
    view.setTarget(target && isAttached(target.kind) ? null : target);
    view.setGlow(target && isAttached(target.kind) ? target : null);
    if (target && isYoung(state, zoneOf(target.id), idInZone(target.id))) return offer(sapling.verb, sapling.detail, { t: "gather", id: target.id });
    if (target) { const { action: verb, name, work } = gatherNodes.bush; return offer(verb, timed(name, work), { t: "gather", id: target.id }); }
    if (boat?.do === "build") return offer("Buduj", boat.detail, { t: "raft", do: "build", x: boat.boat.x, z: boat.boat.z });
    if (boat && (!boat.boat.crew || fromHull(boat.boat, player) < BOARDING)) return offer(boat.boat.crew ? "Wsiądź" : "Wypłyń", boat.detail, { t: "embark" });
    if (!state.carrying && offEdge(land, piersOf(state.buildings), player, inFront())) return offer("Do wody", "Zejdź z pomostu", { t: "hop", turn: wayOf() });
    if (waterRoom(here, "dirtyWater") > 0 && isMurky(here.zone) && bogNear(isle.land, player, inFront())) return offer(atBog(here).verb, atBog(here).detail, { t: "scoop" });
    if (state.hand === "shovel" && !isTribal(state.zone) && !state.buildings.some((one) => one.id === "waterHole" && Math.hypot(one.x - player.x, one.z - player.z) <= CAMP_RANGE)) return propose(digOffer(here, "waterHole"));
    hud.setAction(null);
  };
  /** W podziemiach: bramy, winda, generator, rzeczy z ziemi i znaleziska. */
  const lookInside = ({ land: inside }: Cellar, here: GameState, laid: number, offer: (verb: string, detail: string, wish: Wish) => void) => {
    const machine = state.carrying ? null : machineAt(inside, { ...here, site: inside.site }, player);
    if (machine) {
      const { verb, detail } = machineLabel(state, machine);
      view.setTarget(null);
      view.setGlow(null);
      return offer(verb, detail, { t: "machine", do: machine.do === "hatch" && (isUnbolted(state) || !machine.below) ? "ladder" : machine.do });
    }
    if (laid >= 0) {
      const { itemId, filled } = state.dropped[laid]!;
      return isCarcass(itemId) && !state.carrying && hasTool(state, "knife") ? offer("Oprawiaj", `${items[itemId].name} · ${duration(HIDES.dress)}`, { t: "dress" }) : offer("Podnieś", pileName({ id: itemId, inside: filled ?? {} }), { t: "pick", index: laid });
    }
    if (state.hand === "shell" && walker.rockAt(player)) { view.setTarget(null); return offer("Rozbij", "Muszla o skałę", { t: "crack" }); }
    if (!target || !isNode(target)) return hud.setAction(null);
    const { id } = target, { action: verb, name, work, needs } = gatherNodes[target.kind as NodeKind];
    offer(verb, needs && countItem(state, needs) === 0 ? `${name} · potrzeba: ${items[needs].name.toLowerCase()}` : timed(name, work), { t: "gather", id });
  };
  /** Czy gracz stracił grunt pod nogami. Telefon wie to od razu, a serwer po chwili. */
  let afloat = isle.isAfloat(player, false), chased = false, circling = false;
  const sideOfWorld = (dx: number, dz: number) => sides[(Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) + 8) % 8]!;
  /** W wodzie na dole ekranu widać, gdzie jest brzeg i czy starczy sił. */
  const shoreNote = () => {
    const { x, z } = player, away = Math.max(5, Math.round(-land.shoreAt(x, z) / 5) * 5);
    return `🏊 Brzeg ${sideOfWorld(land.shoreAt(x + 4, z) - land.shoreAt(x - 4, z), land.shoreAt(x, z + 4) - land.shoreAt(x, z - 4))}, ${away} m${state.stamina <= 0 ? " · ⚠️ Toniesz z braku sił!" : state.stamina < 30 ? " · Zostało mało sił, wracaj!" : ""}`;
  };
  const watchSharks = () => {
    const mine = beasts.sharks().find(({ rival }) => rival === 0), now = mine !== undefined && mine.aware > 0;
    if (now && !chased) hud.say("🦈 Rekin cię wyczuł i podpływa. Wracaj na brzeg.");
    if (mine && !now && !circling) hud.say(`🦈 Pod wodą krąży rekin, ${sideOfWorld(mine.x - player.x, mine.z - player.z)}.`);
    chased = now;
    circling = mine !== undefined;
  };
  /** Praca przy budowli albo kopanie studni. */
  const propose = ({ verb, detail, chore, dig }: Offer) => {
    view.setTarget(null);
    hud.setAction({ verb, detail });
    errand = () => (dig ? request({ t: "craft", recipe: dig, turn: wayOf() }) : chore ? ask({ t: "tend", ...chore }) : bag.open());
  };
  /** Sen: gdzie gracz leży i z jakim zdrowiem się położył. */
  let asleep: { at: Lie; health: number } | null = null;
  const bedside = createBedside(element, { say: hud.say, lieDown: (nap) => ask({ t: "sleep", nap }), calm: true });
  const getUp = () => { if (!asleep) return; const before = asleep; asleep = null; document.body.classList.remove("asleep"); view.setAsleep(false); hud.say(describeSleep(state, before)); };
  element("sleep").addEventListener("click", () => { element("sleep").blur(); if (!job && !roast && !angling && !arms) bedside.ask({ ...state, position: player }); });
  /** Tuż po ostatnim ciosie szybkie dotknięcia nie zaczynają i nie przerywają następnej pracy. */
  const justStruck = () => !foe && !brawl && seconds() - struck < 0.6;
  const act = () => { if (aiming || bedside.isOpen() || justStruck()) return; if (asleep) return ask({ t: "stop" }); if (angling) return ask({ t: "strike" }); if (roast) return verdict(roast.now) ? ask({ t: "lift" }) : hud.say("Jeszcze surowe. Poczekaj chwilę."); if (job) return ask({ t: "stop" }); if (!bag.isOpen()) errand?.(); };
  action.addEventListener("click", () => { if (performance.now() > spent) act(); });
  // Mocny cios: przytrzymanie i puszczenie. Telefon po długim dotknięciu nie zawsze wysyła kliknięcie.
  action.addEventListener("contextmenu", (e) => e.preventDefault());
  action.addEventListener("pointerdown", (e) => {
    pressed = performance.now();
    if (!aiming) return;
    action.setPointerCapture(e.pointerId);
    finger = { x: e.clientX, y: e.clientY };
    pullSince = seconds();
  });
  action.addEventListener("pointermove", (e) => { if (!aiming || !finger) return; controls.nudge(e.clientX - finger.x, e.clientY - finger.y); finger = { x: e.clientX, y: e.clientY }; });
  action.addEventListener("pointerup", () => {
    if (aiming) { finger = null; spent = performance.now() + 350; return release(); }
    if (charged() && foe && !job) { spent = performance.now() + 350; hit(foe, true); } });
  for (const name of ["pointerup", "pointercancel", "blur"]) window.addEventListener(name, () => { pressed = Infinity; if (name !== "pointerup") { pullSince = null; finger = null; } });
  element("bag-open").addEventListener("click", () => bag.open());
  element("map-open").addEventListener("click", () => bag.showMap());
  const run = element("run");
  run.hidden = false;
  run.addEventListener("click", () => { runs = !runs; if (runs) sneak(false); run.setAttribute("aria-pressed", String(runs)); });
  window.addEventListener("keydown", (e) => { if (e.target instanceof HTMLInputElement) return; if (e.code.startsWith("Shift")) { shift = true; if (!e.repeat && beasts.near().some((one) => one.rival === 0 && isHunting(one))) evadeNow(); } if (e.repeat) return; if (e.code === "KeyQ") takeAim(!aiming); if (e.code === "Escape") takeAim(false); if (aiming) { if (e.code === "KeyE" || e.code === "Space") pullSince = seconds(); return; } if (e.code === "KeyE") act(); if (e.code === "KeyC") sneak(!sneaking); if (e.code === "KeyF" && foe && !job) hit(foe, true); });
  window.addEventListener("keyup", (e) => { if (e.code.startsWith("Shift")) shift = false; });
  window.addEventListener("blur", () => { shift = false; });
  const compass = createCompass(element("compass")), nameStars = createStarName(element("stars"));
  const resize = () => view.resize(window.innerWidth, window.innerHeight);
  resize();
  window.addEventListener("resize", resize);
  goFullscreen(hud.say);

  view.enter({ field: land, items: [], walker }, new Set(), player, (200 * Math.PI) / 180);
  showCamp();
  view.sea.setGone(depths.takenAt);
  if (state.dive) goUnder({ ...player, y: state.dive.y });
  { const { site } = state; state = { ...state, site: null }; goTo(site); }
  show();
  for (const message of early.splice(0)) hear(message);
  const debug = params.has("debug") || params.has("serwer");
  let last = performance.now(), winded = false;
  /** Kod widać na ekranie tylko chwilę na początku. */
  const codeUntil = last + 14_000;
  const loop = (now: number) => {
    const dt = Math.min(0.4, Math.max(0.001, (now - last) / 1000)), looked = controls.takeLook(), wish = controls.direction(), from = player;
    last = now;
    view.look(-looked.x * 0.006, looked.y * 0.004);
    if (state.stamina <= 0) winded = true; else if (state.stamina >= RUN.from) winded = false;
    if (asleep && (wish.x !== 0 || wish.y !== 0) && now - told > 500) { told = now; ask({ t: "stop" }); }
    beasts.step(dt, (x, z) => waveAt(x, z, waterTime.value, -land.heightAt(x, z)));
    if (state.sailing !== null || ride) afloat = false;
    else if (!under && afloat !== floor().isAfloat(player, afloat)) { afloat = !afloat; if (afloat) { stopPlacing(); sneak(false); } }
    watchSharks();
    brace();
    if (ride) { ride.time = Math.min(ride.seconds, ride.time + dt); const { x, z } = rideNow(ride); player = { x, z }; evade = null; }
    const idle = !ride && !job && !roast && !angling && !asleep && !bedside.isOpen() && !bag.isOpen() && !planner.isOpen() && !fencing.isOpen() && state.status === "playing" && document.body.dataset.link !== "off";
    floatShips(dt, wish, idle);
    if (state.sailing !== null) evade = null;
    else if (under) swimUnder(dt, wish, idle);
    else if (evade) {
      for (let left = Math.min(dt, evade.left); left > 0; left -= 0.05) player = floor().step(player, evade.way, Math.min(left, 0.05) * FIGHT.dodge.speed);
      evade.left -= dt;
      if (evade.left <= 0) evade = null;
    } else if (idle && (wish.x !== 0 || wish.y !== 0)) {
      const pace = (state.stamina <= 0 ? TIRED_SPEED : (runs || shift) && !winded && !sneaking && !afloat ? RUN.pace : 1) * (afloat && wears(state, "fins") ? DIVE.fins : 1) * (sneaking ? SNEAK.pace : 1) * (arms ? armsPace(weightOf({ ...state, stores: [arms] }, { kind: "store", index: 0 }) ?? 0) : 1);
      player = floor().step(player, view.toWorld(wish.x, wish.y), dt * pace, !arms);
    }
    crossDoor();
    fencing.update(dt);
    if (roofed !== isRoofed()) view.setWeather(state.weather, roofed = !roofed);
    duck(dt, idle && wish.y < -0.4);
    if (now - told > 1000 / ROOM.rate && Math.hypot(player.x - sent.x, player.z - sent.z, under && sent.y !== undefined ? under.at.y - sent.y : 0) > 0.02) tellPlace();
    if (asleep) { hud.setAction({ verb: "Wstań", detail: `Zdrowie ${Math.floor(state.health)}` }); view.setTarget(null); }
    else if (job) { job.time += dt; hud.setWork(job.text, Math.min(1, job.time / job.seconds)); hud.setAction({ verb: "Przerwij", detail: "" }); view.setTarget(null); }
    else if (roast) {
      // Między wiadomościami z serwera pasek idzie dalej w tym samym tempie.
      roast.now.done = Math.min(COOKING.end, roast.now.done + dt * roast.now.pace);
      stoveBar.show(roast.now);
      view.setRoast({ at: roast.at, high: roast.high, item: roastLook(roast.now, roast.item) });
      hud.setAction({ verb: "Zdejmij", detail: "Z ognia" });
      view.setTarget(null);
    } else if (angling) {
      angling.now = coast(angling.now, dt, pulling);
      anglingBar.show(angling.now, tells(state));
      view.setFishing({ ...angling, pulling });
      view.setTarget(null);
    } else if (ride) { target = errand = null; view.setTarget(null); hud.setAction(null); } else if (placing) aimShade(); else if (aiming) { foe = null; faced = null; showAim(); } else lookAround();
    flyShots(dt);
    element("aim").hidden = ride !== null || !aiming && !canAim();
    const hunted = beasts.near().some((one) => one.rival === 0 && isHunting(one));
    element("dodge").hidden = !!job || !!roast || !!angling || !!asleep || !!arms || bag.isOpen() || !hunted;
    element("sneak").hidden = !!job || !!roast || !!angling || !!placing || !!asleep || afloat || state.sailing !== null || bag.isOpen();
    run.hidden = afloat || state.sailing !== null;
    if (job || roast || angling || asleep) { foe = null; takeAim(false); }
    view.setCreatures([...beasts.near(), ...beasts.sharks()], hunted || chased);
    bleed(dt, Math.hypot(player.x - from.x, player.z - from.z));
    element("sleep").hidden = !!job || !!roast || !!angling || !!placing || !!asleep || !!arms || cellar !== null || afloat || state.sailing !== null || bag.isOpen() || !(isNight(state) || state.minute >= SLEEP.evening);
    element("fish").hidden = !!asleep || !!job || !!roast || !!angling || !!placing || cellar !== null || bag.isOpen() || afloat || state.sailing !== null || fishing() === null;
    if (asleep || job || roast || angling || placing) faced = null;
    if (picked && (bag.isOpen() || (faced as Faced | null)?.key !== picked)) chooseBox(false);
    view.setFocus(faced && { ...(faced as Faced).place, y: Math.max(0, walker.footing((faced as Faced).place)), kind: (faced as Faced).kind, open: lids.isOpen((faced as Faced).place) });
    if (lids.count() && lids.update(now, state.stores.filter((one) => Math.hypot(one.x - player.x, one.z - player.z) < LID.near))) showCamp();
    if (!bag.isOpen()) peeked = "";
    document.body.dataset.arms = arms?.kind ?? "";
    element("fold").hidden = !!asleep || !!job || !!roast || !!angling || !!placing || cellar !== null || bag.isOpen() || afloat || state.sailing !== null || foldable() < 0;
    // Rzecz, którą złoży przycisk, świeci, a jej nazwa jest na przycisku.
    const apart = element("fold").hidden ? null : state.buildings[foldable()] ?? null;
    view.setFolding(target && isAttached(target.kind) ? null : apart);
    if (apart) { const text = `${holdsCrowbar(state) ? "🪝 Rozbierz" : "📦 Złóż"}: ${buildings[apart.id].name.toLowerCase()}`; if (element("fold").textContent !== text) element("fold").textContent = text; }
    const mate = mates[0], away = mate ? Math.hypot(mate.x - player.x, mate.z - player.z) : 0;
    hud.setNotice(document.body.dataset.link === "off" ? "📡 Brak połączenia. Łączę ponownie…" : aiming && aimNote ? aimNote : (asleep ? (mates.every(({ lies, away }) => lies || away) ? "💤 Śpisz. Zegar płynie teraz szybciej." : "💤 Śpisz. Zegar przyspieszy, gdy położą się wszyscy.") : mate?.lies ? `💤 ${looks[mate.look].name} śpi. Połóż się i ty, a noc minie szybciej.` : under ? deepNote(under.at) : state.sailing !== null ? sailNote() : afloat && !cellar ? `${shoreNote()}${duckNote()}` : null) ?? (cellar ? ride ? "" : caveNote({ ...state, position: player }, cellar, player, afloat) : null) ?? tideNotice(state, player) ?? raftLack({ ...state, position: player }) ?? houseLack({ ...state, position: player }) ?? doorNote(cellars, player) ?? (!mate ? (now < codeUntil ? `Kod wyspy: ${first.code}. Zaproszenie jest w plecaku, w zakładce Wyspa.` : "") : mate.away ? `💤 ${looks[mate.look].name}: brak połączenia` : mate.site !== undefined && mate.site !== siteNow() ? `${looks[mate.look].name}: ${siteAt(mate.site).name}` : away > 25 ? `${looks[mate.look].name}: ${Math.round(away)} m ${sides[(Math.round(Math.atan2(mate.z - player.z, mate.x - player.x) / (Math.PI / 4)) + 8) % 8]}` : ""));
    if (cellar) {
      const inside = { ...state, site: cellar.site }, rider = mates.find((one) => one.ride?.lift && one.site === cellar!.site)?.ride;
      view.setGates((lock) => isUnlocked(inside, lock));
      if (cellar.land.basement) view.setMachines(ride?.lift ? rideNow(ride).up : rider?.up ?? (cellar.land.isLow(player) ? 0 : 1), isRunning(inside), isUnbolted(inside));
    } else {
      // Schody za najbliższymi drzwiami widać, zanim gracz wejdzie.
      const far = (door: { x: number; z: number }) => Math.hypot(door.x - player.x, door.z - player.z), door = cellars.doors.reduce((best, one) => (far(one) < far(best) ? one : best));
      if (far(door) < DOOR_SEEN) view.approach(cellars.at(door.site, state).land); else if (far(door) > DOOR_SEEN + 20) view.approach(null);
    }
    view.render(now / 1000, dt, under ? under.at : ride ? { ...player, y: rideNow(ride).y } : player, Math.min(WALK_SPEED * RUN.pace * dt, Math.hypot(player.x - from.x, player.z - from.z)));
    const shore = land.shoreAt(player.x, player.z), { biome } = zoneAt(state.zone), foot = walker.footing(player), place = under ? "dive" as const : cellar ? "site" as const : "land" as const;
    scape.frame({
      dt, player, right: view.toWorld(1, 0), moved: Math.min(WALK_SPEED * RUN.pace * dt, Math.hypot(player.x - from.x, player.z - from.z)), running: (runs || shift) && !winded && !afloat, sneaking, leaping: false, swimming: afloat && state.sailing === null, diving: under !== null && !under.dry,
      flash: !cellar && state.weather === "storm" ? lightning(now / 1000) : 0, weather: state.weather, work: job && { job: job.tool, time: job.time, beat: job.tool ? jobTime(job.tool) : 1 },
      surface: () => surfaceOf({ place, deck: roofed, above: foot - (cellar?.land ?? land).heightAt(player.x, player.z), deep: (cellar?.land.waterAt(player.x, player.z) ?? 0) - foot, shore, biome }),
      scene: () => ({ place, shore, height: cellar ? 0 : foot, weather: state.weather, dark: isNight(state), lush: biomes[biome].lush, indoors: roofed, fire: state.buildings.reduce((best, one) => (burns(one) ? Math.min(best, Math.hypot(one.x - player.x, one.z - player.z)) : best), Infinity) }),
    });
    scape.beasts(beasts.near());
    music.wish(songOf({ place, over: state.status === "playing" ? null : "lost", fight: chased || brawl !== null && voiceOf(brawl.spawn.kind) !== null, weather: state.weather, sailing: state.sailing !== null, dark: isNight(state) }));
    compass.update(state, view.yaw(), under ? under.at : player);
    nameStars(view.gazing());
    hud.setClock(view.shownMinute());
    document.body.dataset.pos = `${player.x.toFixed(1)},${player.z.toFixed(1)}${under ? `,${under.at.y.toFixed(1)}` : ""}`;
    if (debug) { const { triangles, drawCalls } = view.stats(); document.body.dataset.cost = `${triangles},${drawCalls}`; document.body.dataset.target = target?.kind ?? ""; document.body.dataset.beasts = beasts.near().map((one) => `${one.spawn.kind}:${one.mood}:${one.x.toFixed(1)},${one.z.toFixed(1)}`).join(" "); }
    if (!document.body.dataset.ready && document.body.dataset.body) { document.body.dataset.ready = "true"; element("fade").classList.remove("on"); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
