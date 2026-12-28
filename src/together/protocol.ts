import type { CreatureId } from "../game/data/creatures";
import type { Row } from "./wild";
import { readRaft, type ShipRow } from "./ships";
import type { Aimed, Landed, Loosed } from "./shots";
import type { Angling, FishingTool } from "../game/fishing";
import { armourSlots, type WornIds } from "../game/armour";
import { items, type ArmourSlot, type ItemId } from "../game/data/items";
import { isLook, type LookId } from "../game/data/looks";
import { recipes, type RecipeId } from "../game/data/recipes";
import { sites } from "../game/data/sites";
import { PINS } from "../game/explore";
import { isLog, type Log } from "../game/hearth";
import type { Wet } from "../game/effects";
import type { PotJob } from "../game/kettle";
import { bins } from "../game/bins";
import { RAID } from "../game/data/raid";
import type { Opening } from "../game/house";
import { allEdges, edgeKinds, GRID, houseMaterials, LEVELS, type Level } from "../game/plan";
import { choreIds, type Chore } from "../game/chores";
import type { Berth } from "../game/night";
import type { Bin, GameState, HousePlan, RaftPlan, Store } from "../game/state";
import { stores, type StoreKind } from "../game/data/stores";
import type { GameEvent } from "../game/turn";
import type { Job } from "../models/moves";

// Rozmowa telefonu z serwerem. Telefon mówi tylko, co gracz chce zrobić, a wynik zawsze liczy serwer.

export const ROOM = {
  players: 2,
  /** Tyle razy na sekundę telefon podaje swoje miejsce, a serwer odsyła miejsca wszystkich. */
  rate: 10,
  /** Znaki w kodzie wyspy, bez podobnych do siebie (0 i O, 1 i I). */
  letters: "ABCDEFGHJKLMNPRSTUWXYZ23456789",
  code: 5,
  /** Tyle sekund gry w ciągu dwóch ostatnich dni trzeba, żeby wyspa liczyła gracza. Samo zajrzenie po owoce nic nie daje. */
  counts: 300,
  /** Co tyle sekund telefony dostają świeży zapis wyspy na przechowanie. */
  keep: 60,
  /** Najdłuższy zapis, jaki przyjmie serwer, w znakach. */
  save: 600_000,
  /** Tyle sekund więcej ma gracz na zacięcie ryby, bo wiadomości idą przez sieć. */
  lag: 0.5,
} as const;

/** To, co każdy ma swoje. Reszta stanu gry jest wspólna dla całej wyspy. */
export const OWN = [
  "status", "zone", "site", "sailing", "dive", "air", "light", "charge", "hand", "offhand", "worn", "swimming", "tunnel", "bitten", "position", "health", "hunger", "thirst", "stamina",
  "inventory", "shotWear", "carrying", "journal", "heart", "look", "ailments", "hearty", "heirs", "stats",
] as const satisfies readonly (keyof GameState)[];
export type OwnKey = (typeof OWN)[number];
const own: ReadonlySet<string> = new Set(OWN);
export const isOwn = (key: string): key is OwnKey => own.has(key);

/** Który pojemnik gracz ma na myśli. Numer mógł się zmienić, gdy druga osoba coś zabrała, więc liczy się też rodzaj i miejsce. `raft` to skrzynie na tratwie. */
export interface BoxRef { index: number; kind: StoreKind | "raft"; x: number; z: number }
export const boxTasks = ["materials", "pour", "fill", "sip", "raze", "wear", "carry", "peek"] as const;
export type BoxTask = (typeof boxTasks)[number];
export const machineTasks = ["gate", "generator", "hatch", "lift", "ladder"] as const;
export type MachineTask = (typeof machineTasks)[number];
export type Wish =
  /** Chowa do pojemnika, wyjmuje z niego i przekłada prosto do drugiego. */
  | { t: "put" | "take"; box: BoxRef; item: ItemId; amount: number; wet?: Wet; apart?: number }
  | { t: "move"; box: BoxRef; into: BoxRef; item: ItemId; amount: number; wet?: Wet; apart?: number }
  /** Cała reszta przy pojemniku: `carry` bierze go w obie ręce, `wear` zakłada plecak z ziemi, a `peek` uchyla wieko. */
  | { t: "box"; box: BoxRef; do: BoxTask }
  /** Gracz odszedł od okna skrzyni. */
  | { t: "shut" }
  /** Zdejmuje plecak na ziemię albo od razu do rąk. */
  | { t: "packOff"; item: ItemId; carry: boolean; turn: number }
  /** Stawia niesiony pojemnik tam, gdzie leży jego cień. */
  | { t: "setBox"; x: number; z: number; turn: number }
  | { t: "gather"; id: number }
  | { t: "craft"; recipe: RecipeId; turn: number; /** Zestaw składników ułożony na siatce. */ set?: number; /** Miejsce wybrane cieniem. */ x?: number; z?: number }
  /** Składa postawioną rzecz, a potem rozstawia ją w nowym miejscu. */
  | { t: "fold"; index: number }
  | { t: "place"; index: number; x: number; z: number; turn: number }
  | { t: "light"; index: number }
  /** Praca przy budowli: grządka, studnia, stojak, pułapka albo zbieracz deszczówki. */
  | ({ t: "tend" } & Chore)
  /** Znak na wspólnej mapie. Istniejący poznaje się po miejscu, bo numery zmieniają się, gdy ktoś jakiś zabierze. */
  | { t: "pin"; do: "add" | "name"; x: number; z: number; text: string }
  | { t: "pin"; do: "drop"; x: number; z: number }
  /** Domy. Stojący dom poznaje się po miejscu, bo numery zmieniają się, gdy ktoś jakiś rozbierze. */
  | { t: "house"; do: "place"; plan: HousePlan; x: number; z: number; turn: number }
  | { t: "house"; do: "plan"; plan: HousePlan; x: number; z: number }
  | { t: "house"; do: "build" | "raze"; x: number; z: number }
  | { t: "house"; do: "refit"; x: number; z: number; level: Level; edge: string; kind: Opening }
  /** Znacznik palisady narysowany na ziemi. Pusta lista go usuwa. */
  | { t: "fence"; spots: { x: number; z: number; turn: number }[] }
  /** Naprawia uszkodzony odcinek muru. */
  | { t: "mendWall"; index: number }
  /** Łodzie. Stojącą poznaje się po miejscu, tak jak dom. */
  | { t: "raft"; do: "place"; plan: RaftPlan; x: number; z: number; turn: number }
  | { t: "raft"; do: "plan"; plan: RaftPlan; x: number; z: number }
  | { t: "raft"; do: "build" | "raze" | "mend"; x: number; z: number }
  /** Wsiada do łodzi obok, z brzegu, z pomostu albo z wody. */
  | { t: "embark" }
  /** Sternik: w którą stronę płynąć. Zero oznacza, że puścił ster. */
  | { t: "steer"; x: number; z: number }
  /** Siada przy sterze zamiast drugiej osoby. */
  | { t: "helm" }
  /** Przybija do brzegu albo do pomostu. */
  | { t: "dock" }
  /** Z pomostu albo z łodzi do wody, a z wody na pomost. */
  | { t: "hop"; turn: number }
  /** Podziemia: otwiera bramę, uruchamia generator, odsuwa rygiel włazu albo jedzie windą i schodzi po drabinie. */
  | { t: "machine"; do: MachineTask }
  /** Wchodzi albo schodzi po drabinie obok. */
  | { t: "climb" }
  /** Kładzie się spać albo na drzemkę. Wstaje przez `stop`. */
  | { t: "sleep"; nap: boolean }
  | { t: "feed"; index: number; log: Log; /** Ile kawałków naraz. */ count: number }
  /** Garnek na ogniu: stawianie, składniki, gotowanie i zdejmowanie dania. */
  | { t: "pot"; index: number; job: PotJob }
  | { t: "eat"; item: ItemId; apart?: number }
  /** Kuca przy ognisku i piecze, a potem zdejmuje z ognia. */
  | { t: "roast"; item: ItemId }
  | { t: "lift" }
  /** Bierze rzecz do ręki, a tę, którą już w niej trzyma, chowa. */
  | { t: "sling"; /** Numer w ekwipunku, null chowa do plecaka, a -1 bierze z pleców do ręki. */ index: number | null }
  | { t: "hold"; item: ItemId; side?: "left" | "right"; /** Osobne okienko w plecaku. */ apart?: number; /** Sztuka ze stosu, jej numer w ekwipunku. */ index?: number }
  /** Zakłada rzecz o tym numerze w ekwipunku albo zdejmuje ją z podanego miejsca. */
  | { t: "wear"; index: number }
  | { t: "unwear"; slot: ArmourSlot }
  | { t: "split"; item: ItemId; amount: number; /** Cały stos na pojedyncze sztuki. */ each?: boolean; index?: number }
  /** Kieszeń kurtki albo worek w ręce, a null z powrotem do plecaka. */
  | { t: "stash"; item: ItemId; bin: Bin | null; apart?: number; index?: number }
  | { t: "hone"; index: number }
  | { t: "mend"; index: number }
  /** Odkłada niesiony pień albo tuszę. */
  | { t: "setDown"; turn: number }
  | { t: "unite"; item: ItemId; apart: number }
  | { t: "drop"; item: ItemId; /** Bez liczby wszystko. */ amount?: number; /** Naczynia razem z wodą. */ wet?: Wet; apart?: number; index?: number }
  | { t: "pick"; index: number }
  /** Rozbija trzymaną muszlę o skałę. */
  | { t: "crack" }
  | { t: "scoop" }
  /** Cios w zwierzę o tym numerze (`Row` w `wild.ts`), unik i skradanie się. */
  | { t: "hit"; id: number; heavy: boolean }
  | { t: "dodge" }
  | { t: "sneak"; on: boolean }
  /** Celuje w tę stronę, a null kończy. Tylko po to, żeby druga osoba to widziała. */
  | { t: "aim"; turn: number | null }
  /** Strzał albo rzut w ten punkt, a gdy celownik złapał zwierzę albo kokos, to w nie. */
  | { t: "shoot"; x: number; y: number; z: number; draw: number; what?: Aimed; id?: number }
  /** Oprawia tuszę, która leży obok. */
  | { t: "dress" }
  /** Łowienie: zarzuca w stronę, w którą patrzy, zacina albo rzuca, i trzyma przycisk. */
  | { t: "cast"; turn: number }
  | { t: "strike" }
  | { t: "pull"; on: boolean }
  | { t: "stop" };
export type ToServer = { t: "join"; code: string | null; look: LookId; key: string | null; /** Ile sekund gry ma zapis w telefonie. */ age?: number; /** Sam zapis, gdy serwer o niego poprosi. */ save?: string } | { t: "at"; x: number; z: number; /** Pod wodą: wysokość nurka. */ y?: number; /** Piętro domu, żeby serwer mógł poprawić pomyłkę. */ level?: Level; /** Podziemia, w których jest gracz. */ site?: number }
  /** Lista wysp pamiętanych przez telefon i dowody usuniętych. */
  | { t: "isles"; list: { code: string; key: string }[]; gone: { code: string; proof: string }[] }
  /** Założyciel usuwa wyspę. */
  | { t: "remove"; code: string; key: string; save?: string } | Wish;
/** Tyle wysp pamięta telefon, od ostatnio granej, i tyle dowodów usunięcia. */
export const ISLES = { kept: 6, gone: 40 };

/** Gdzie ktoś śpi. */
export interface Lie { kind: Berth["kind"] | "ground"; x: number; z: number; turn: number; /** Piętro domu. */ level?: Level }
/** Drugi rozbitek widziany z daleka: to samo, co rysuje `mateView.ts`. */
export interface Mate { /** Podziemia, w których jest. */ site?: number; /** Jedzie windą albo schodzi po drabinie: na tej wysokości, a `up` to 1 na górze i 0 na dole. */ ride?: { lift: boolean; y: number; up: number }; /** Płynie łodzią. */ ship?: true; /** Piętro domu. */ level?: Level; /** Płynie wpław. */ swims?: true; /** Nurkuje na tej wysokości, a z `dry` stoi w pokoju z powietrzem. */ y?: number; dry?: true; /** Skrada się. */ low?: true; /** Celuje w tę stronę. */ aim?: number; /** Ile ciosów już zadał i w którą stronę ostatni, żeby było widać zamach. */ blow?: { n: number; x: number; z: number }; /** Krwawi. */ sore?: true; id: number; look: LookId; x: number; z: number; hand: ItemId | null; offhand: ItemId | null; /** Na plecach. */ back?: ItemId; /** Ubranie i plecak. */ worn?: WornIds; pack?: ItemId; lit: boolean; /** Co niesie w obu rękach: pień, tuszę albo pojemnik. */ load?: ItemId; box?: StoreKind; /** Skrzynia, do której właśnie zagląda. */ peek?: { x: number; z: number }; /** Praca, którą właśnie wykonuje, i w którą stronę patrzy. */ work?: { job: Job | null; x: number; z: number; /** Co trzyma nad ogniem. */ roast?: ItemId; high?: boolean; /** Czym łowi i co się dzieje z rybą. */ fish?: { tool: FishingTool; phase: Angling["phase"] } }; /** Leży i śpi, na posłaniu albo na ziemi. */ lies?: Lie; /** Stracił połączenie i śpi. */ away?: true }
/** `older`: serwer nie ma tej wyspy albo ma jej starszą wersję i prosi telefon o zapis. */
export type Refusal = "older" | "badSave" | "noRoom" | "full" | "lookTaken" | "crowded" | "removed" | "notFounder" | "vault";
/** Co serwer wie o wyspie, na której gracz ma swoje miejsce. */
export interface IsleNews { code: string; /** Dzień w grze, gdy wyspa śpi, a zna go tylko serwer. */ day?: number; founder: boolean; mates: { look: LookId; awake: boolean }[] }
export type ToPhone =
  | { t: "room"; code: string; key: string; you: number; state: GameState }
  | { t: "no"; why: Refusal }
  /** Odpowiedź na pytanie z listy wysp: które usunął założyciel i co słychać na tych, które teraz działają. */
  | { t: "isles"; gone: string[]; list: IsleNews[] }
  /** Wyspa usunięta. `proof` dostaje tylko założyciel: jego telefon przypomina o usunięciu serwerowi, który wstał od nowa. */
  | { t: "removed"; code: string; proof?: string }
  /** Zapis wyspy na przechowanie. */
  | { t: "save"; /** Pusty, gdy wyspę zapisał już serwer. */ text: string; age: number; day: number }
  | { t: "mates"; list: Mate[]; /** Zegar zwierząt z dna, ten sam na serwerze i na telefonach. */ now: number; /** Łodzie, w których ktoś siedzi. */ ships?: ShipRow[] }
  /** Zmienione części stanu. Klucze z `gone` zniknęły. */
  | { t: "state"; patch: Partial<GameState>; gone?: string[] }
  | { t: "events"; list: GameEvent[] }
  | { t: "work"; text: string; /** To samo po angielsku. */ en: string; seconds: number; job: Job | null; x: number; z: number }
  /** Pieczenie: co leży nad ogniem, jak bardzo jest upieczone i jak szybko się piecze. */
  | { t: "roast"; item: ItemId; x: number; z: number; high: boolean; done: number; pace: number }
  /** Łowienie: branie losuje serwer, a telefon rysuje tylko chwile między wiadomościami. */
  | { t: "angling"; now: Angling; x: number; z: number }
  | { t: "rest" }
  /** Gracz położył się spać. Wstaje na `rest`. */
  | { t: "asleep"; at: Lie }
  /** Pojemnik w rękach gracza. Póki go niesie, nikt inny do niego nie sięgnie. */
  | { t: "arms"; box: Store | null }
  /** Druga osoba była szybsza i tej rzeczy już nie ma. */
  | { t: "gone" }
  /** Z ciemności wychodzi zwierzę. */
  | { t: "prowler"; kind: CreatureId }
  /** Zwierzęta w pobliżu: te, które się ruszyły, i numery tych, których już nie widać. `new` znaczy, że to cała lista od nowa. */
  | { t: "wild"; list: Row[]; gone?: number[]; new?: true }
  /** Pocisk w locie i to, jak skończył. */
  | { t: "loosed"; shot: Loosed }
  | { t: "landed"; shot: Landed }
  /** Zacięcie za wcześnie. */
  | { t: "early" }
  /** Nie ma tu miejsca na budowę. */
  | { t: "cramped"; /** Dołek na wodę za blisko morza. */ salty?: true; /** Pomost nie ma tu od czego się zacząć. */ pier?: true }
  /** Serwer nie zgadza się z miejscem gracza i podaje właściwe. */
  | { t: "pull"; x: number; z: number; /** Pod wodą. Bez niego głowa jest nad wodą. */ y?: number; /** Piętro domu. */ level?: Level; /** Podziemia. Bez nich jest to miejsce na wyspie. */ site?: number }
  /** Gracz jedzie windą albo schodzi po drabinie. Kiedy dojedzie, mówi `pull`. */
  | { t: "ride"; lift: boolean };

const isNumber = (value: unknown, most: number): value is number => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= most;
const isIndex = (value: unknown): value is number => isNumber(value, 1e9) && Number.isInteger(value) && value >= 0;
const isLevel = (value: unknown): value is Level => LEVELS.some((one) => one === value);
/** Plan domu z telefonu. Rysunek musi mieć dokładnie taki kształt jak w grze, a czy dom ma sens, sprawdzają potem zasady. */
export function readPlan(raw: unknown): HousePlan | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { rooms, edges, stairs, material } = raw as Record<string, unknown>, whole = (list: unknown): list is unknown[] => Array.isArray(list) && list.length === LEVELS.length;
  const isCell = (value: unknown) => isIndex(value) && value < GRID * GRID;
  if (!whole(rooms) || !whole(edges) || !whole(stairs) || (material !== undefined && !(typeof material === "string" && material !== "wood" && isKeyOf(houseMaterials, material)))) return null;
  if (!rooms.every((cells) => Array.isArray(cells) && cells.length <= GRID * GRID && cells.every(isCell))) return null;
  if (!edges.every((kinds) => typeof kinds === "object" && kinds !== null && !Array.isArray(kinds) && Object.entries(kinds as object).every(([edge, kind]) => allEdges.includes(edge) && edgeKinds.some((one) => one === kind)))) return null;
  const read = stairs.map((rise: unknown) => {
    if (rise === null) return null;
    const { cell, way, ladder } = (typeof rise === "object" ? rise : {}) as Record<string, unknown>;
    return isCell(cell) && isIndex(way) && way < 4 ? { cell: cell as number, way, ...(ladder === true && { ladder: true as const }) } : undefined;
  });
  if (read.some((rise) => rise === undefined)) return null;
  // Styki z sąsiednim domem liczy serwer, więc tego, co mówi o nich telefon, nie czyta.
  return { rooms, edges, stairs: read, ...(material !== undefined && { material }) } as unknown as HousePlan;
}
const slots = Object.fromEntries(armourSlots.map((slot) => [slot, true])) as Record<ArmourSlot, true>;
const isKeyOf = <T extends object>(list: T, value: unknown): value is keyof T => typeof value === "string" && Object.hasOwn(list, value);

function readPot(raw: unknown): PotJob | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { do: what, item, count } = raw as Record<string, unknown>;
  switch (what) {
    case "hang": case "take": case "start": case "serve": return { do: what };
    case "fill": return isKeyOf(items, item) && isIndex(count) && count > 0 && count < 100 ? { do: what, item, count } : null;
    case "empty": return isKeyOf(items, item) ? { do: what, item } : null;
    default: return null;
  }
}
const readBox = (raw: unknown): BoxRef | null => {
  if (typeof raw !== "object" || raw === null) return null;
  const { index, kind, x, z } = raw as Record<string, unknown>;
  return isIndex(index) && (kind === "raft" || isKeyOf(stores, kind)) && isNumber(x, 1e5) && isNumber(z, 1e5) ? { index, kind, x, z } : null;
};
/** Czyta wiadomość od gracza. Wszystko, co nie jest dokładnie takie, jak trzeba, odrzuca. */
export function readWish(text: string): ToServer | null {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  if (typeof raw !== "object" || raw === null) return null;
  const { t, x, z, id, index, slot, recipe, turn, log, item, set, amount, code, look, key, age, save, side, wet, apart, each, count, job, bin, box, into, carry, on, list, gone } = raw as Record<string, unknown>;
  if (apart !== undefined && !isIndex(apart)) return null;
  const own = apart !== undefined ? { apart } : {};
  const pairs = (all: unknown, second: "key" | "proof", most: number) => {
    if (!Array.isArray(all) || all.length > most) return null;
    const read = all.map((one: unknown) => { const { code: name, [second]: word } = (one ?? {}) as Record<string, unknown>; return typeof name === "string" && name.length <= 8 && typeof word === "string" && word.length <= 64 ? { code: name, word } : null; });
    return read.some((one) => one === null) ? null : (read as { code: string; word: string }[]);
  };
  switch (t) {
    case "isles": {
      const known = pairs(list, "key", ISLES.kept * 2), away = pairs(gone, "proof", ISLES.gone);
      return known && away ? { t, list: known.map(({ code: name, word }) => ({ code: name, key: word })), gone: away.map(({ code: name, word }) => ({ code: name, proof: word })) } : null;
    }
    case "remove": return typeof code === "string" && code.length <= 8 && typeof key === "string" && key.length <= 64 && (save === undefined || (typeof save === "string" && save.length <= ROOM.save)) ? { t, code, key, ...(save !== undefined && { save: save as string }) } : null;
    case "put": case "take": case "move": {
      const ref = readBox(box), other = readBox(into);
      if (!ref || !isKeyOf(items, item) || !isIndex(amount) || amount < 1 || amount > 1000) return null;
      const part = { box: ref, item, amount, ...((wet === true || wet === "dirty") && { wet: wet as Wet }), ...own };
      return t !== "move" ? { t, ...part } : other ? { t, ...part, into: other } : null;
    }
    case "box": { const ref = readBox(box), task = boxTasks.find((one) => one === (raw as Record<string, unknown>).do); return ref && task ? { t, box: ref, do: task } : null; }
    case "packOff": return isKeyOf(items, item) && typeof carry === "boolean" && isNumber(turn, 100) ? { t, item, carry, turn } : null;
    case "setBox": return isNumber(x, 1e5) && isNumber(z, 1e5) && isNumber(turn, 100) ? { t, x, z, turn } : null;
    case "split": return isKeyOf(items, item) && isIndex(amount) && amount > 0 && amount < 1000 ? { t, item, amount, ...(each === true && { each }), ...(isIndex(index) && { index }) } : null;
    case "stash": return isKeyOf(items, item) && (bin === null || bins.includes(bin as Bin)) ? { t, item, bin: bin as Bin | null, ...own, ...(isIndex(index) && { index }) } : null;
    case "setDown": return isNumber(turn, 100) ? { t, turn } : null;
    case "unite": return isKeyOf(items, item) && isIndex(apart) ? { t, item, apart } : null;
    case "join": return isLook(look) && (code === null || (typeof code === "string" && code.length <= 12)) && (key === null || (typeof key === "string" && key.length <= 64)) && (age === undefined || isNumber(age, 1e9)) && (save === undefined || (typeof save === "string" && save.length <= ROOM.save)) ? { t, code, look, key, ...(age !== undefined && { age }), ...(save !== undefined && { save }) } : null;
    case "at": { const { y, level, site } = raw as Record<string, unknown>; return isNumber(x, 1e5) && isNumber(z, 1e5) && (y === undefined || isNumber(y, 100)) && (level === undefined || isLevel(level)) && (site === undefined || (isIndex(site) && site < sites.length)) ? { t, x, z, ...(site !== undefined && { site }), ...(y !== undefined && { y }), ...(level !== undefined && { level }) } : null; }
    case "gather": return isIndex(id) ? { t, id } : null;
    case "craft": return isKeyOf(recipes, recipe) && isNumber(turn, 100) && (set === undefined || (isIndex(set) && set <= (recipes[recipe].or?.length ?? 0))) ? { t, recipe, turn, ...(set !== undefined && { set }), ...(isNumber(x, 1e5) && isNumber(z, 1e5) && { x, z }) } : null;
    case "place": return isIndex(index) && isNumber(x, 1e5) && isNumber(z, 1e5) && isNumber(turn, 100) ? { t, index, x, z, turn } : null;
    case "unwear": return isKeyOf(slots, slot) ? { t, slot } : null;
    case "light": case "fold": case "pick": case "wear": case "hone": case "mend": return isIndex(index) ? { t, index } : null;
    case "pin": {
      const { do: what, x, z, text } = raw as Record<string, unknown>;
      if (!isNumber(x, 20_000) || !isNumber(z, 20_000)) return null;
      return what === "drop" ? { t, do: what, x, z } : (what === "add" || what === "name") && typeof text === "string" && text.length <= PINS.text ? { t, do: what, x, z, text } : null;
    }
    case "tend": { const { what, kind } = raw as Record<string, unknown>, chore = choreIds.find((one) => one === what); return chore && isIndex(index) && (kind === undefined || isKeyOf(items, kind)) ? { t, what: chore, index, ...(kind !== undefined && { kind }) } : null; }
    case "machine": { const task = machineTasks.find((one) => one === (raw as Record<string, unknown>).do); return task ? { t, do: task } : null; }
    case "climb": case "embark": case "helm": case "dock": return { t };
    case "steer": return isNumber(x, 2) && isNumber(z, 2) ? { t, x, z } : null;
    case "hop": return isNumber(turn, 100) ? { t, turn } : null;
    case "raft": {
      const { do: what, plan } = raw as Record<string, unknown>;
      if (!isNumber(x, 1e5) || !isNumber(z, 1e5)) return null;
      if (what === "build" || what === "raze" || what === "mend") return { t, do: what, x, z };
      const drawn = readRaft(plan);
      if (!drawn) return null;
      return what === "plan" ? { t, do: what, plan: drawn, x, z } : what === "place" && isNumber(turn, 100) ? { t, do: what, plan: drawn, x, z, turn } : null;
    }
    case "mendWall": return isIndex(index) ? { t, index } : null;
    case "fence": {
      const { spots } = raw as Record<string, unknown>;
      const read = Array.isArray(spots) && spots.length <= RAID.plan ? spots.map((one: unknown) => { const { x, z, turn } = (typeof one === "object" && one !== null ? one : {}) as Record<string, unknown>; return isNumber(x, 1e5) && isNumber(z, 1e5) && isNumber(turn, 100) ? { x, z, turn } : null; }) : [null];
      return read.includes(null) ? null : { t, spots: read as { x: number; z: number; turn: number }[] };
    }
    case "house": {
      const { do: what, plan, level, edge, kind } = raw as Record<string, unknown>;
      if (!isNumber(x, 1e5) || !isNumber(z, 1e5)) return null;
      if (what === "build" || what === "raze") return { t, do: what, x, z };
      if (what === "refit") return isLevel(level) && typeof edge === "string" && allEdges.includes(edge) && (kind === "wall" || kind === "door" || kind === "window") ? { t, do: what, x, z, level, edge, kind } : null;
      const drawn = readPlan(plan);
      if (!drawn) return null;
      return what === "plan" ? { t, do: what, plan: drawn, x, z } : what === "place" && isNumber(turn, 100) ? { t, do: what, plan: drawn, x, z, turn } : null;
    }
    case "sleep": { const { nap } = raw as Record<string, unknown>; return typeof nap === "boolean" ? { t, nap } : null; }
    case "feed": return isIndex(index) && isKeyOf(items, log) && isLog(log) && isIndex(count) && count > 0 && count < 100 ? { t, index, log, count } : null;
    case "pot": { const task = readPot(job); return isIndex(index) && task ? { t, index, job: task } : null; }
    case "drop": return isKeyOf(items, item) && (amount === undefined || (isIndex(amount) && amount > 0 && amount < 1000)) ? { t, item, ...(amount !== undefined && { amount }), ...(isIndex(index) && { index }), ...((wet === true || wet === "dirty") && { wet }), ...own } : null;
    case "eat": return isKeyOf(items, item) ? { t, item, ...own } : null;
    case "roast": return isKeyOf(items, item) ? { t, item } : null;
    case "sling": return index === null || index === -1 || isIndex(index) ? { t, index } : null;
    case "hold": return isKeyOf(items, item) && (side === undefined || side === "left" || side === "right") ? { t, item, ...(side && { side }), ...own, ...(isIndex(index) && { index }) } : null;
    case "hit": { const { heavy } = raw as Record<string, unknown>; return isIndex(id) && typeof heavy === "boolean" ? { t, id, heavy } : null; }
    case "aim": return turn === null || isNumber(turn, 100) ? { t, turn } : null;
    case "shoot": {
      const { y, draw, what } = raw as Record<string, unknown>;
      if (!isNumber(x, 1e5) || !isNumber(y, 1e4) || !isNumber(z, 1e5) || !isNumber(draw, 1) || draw < 0) return null;
      return { t, x, y, z, draw, ...((what === "beast" || what === "nut" || what === "sea") && isIndex(id) && { what, id }) };
    }
    case "sneak": return typeof on === "boolean" ? { t, on } : null;
    case "dodge": case "dress":
    case "stop": case "shut": case "lift": case "crack": case "scoop": case "strike": return { t };
    case "cast": return isNumber(turn, 100) ? { t, turn } : null;
    case "pull": return typeof on === "boolean" ? { t, on } : null;
    default: return null;
  }
}
/** Kod wpisany z telefonu: bez spacji i małych liter. */
export const tidyCode = (text: string): string => text.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, ROOM.code);
