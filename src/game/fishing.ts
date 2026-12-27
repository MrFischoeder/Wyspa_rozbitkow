import { walkable } from "./coupling";
import { items, type ItemId } from "./data/items";
import { openSeaAt, wreckKey } from "./data/wrecks";
import type { GameState } from "./state";
import { addItem, bagRoom, chance, countItem, takeTurn, useTool, type TurnResult } from "./turn";

// Tryb łowienia. Ryby pływają po całym morzu, więc łowi się wszędzie tam, gdzie jest woda: z brzegu, pomostu i tratwy. Ruch spławika to czyste liczenie, bez rysowania.

const tools = ["fishingRod", "castNet", "spear", "stickSpear", "bambooSpear"] as const satisfies readonly ItemId[];
export type FishingTool = (typeof tools)[number];
export const isFishingTool = (id: unknown): id is FishingTool => tools.includes(id as FishingTool);
/** Włócznią sięga się tylko do płytkiej wody. */
export const isPole = (tool: FishingTool) => tool !== "fishingRod" && tool !== "castNet";
/** Czym gracz łowi. To, co trzyma w ręce, wygrywa z tym, co ma w plecaku. */
export function fishingTool(state: GameState): FishingTool | null {
  return tools.find((id) => state.hand === id && countItem(state, id) > 0) ?? tools.find((id) => countItem(state, id) > 0) ?? null;
}

/** Sekundy, a naprężenie i postęp od 0 do 1. */
export const FISHING = {
  /** Czekanie na branie: najczęściej krótkie, czasem długie. Potem ryba nieraz tylko skubie i odpływa. */
  wait: [3, 22], nibble: [0.5, 1.2], nibbles: 0.5, leaves: 0.4,
  /** Ile czasu jest na zacięcie: z podpowiedziami i bez nich. */
  bite: { told: 2, watched: 1.4 },
  /** Szansa, że nic nie bierze, i po ilu sekundach gracz się o tym przekonuje. */
  empty: 0.18, patience: [18, 34],
  /** Ryby, które nie zdążyły wrócić na łowisko, wydłużają czekanie: każda o tyle, ale najwyżej tyle razy. */
  tired: 0.45, slowest: 3.5,
  /** Holowanie: ile żyłka naciąga się, gdy ryba płynie spokojnie i gdy szarpie, i jak szybko puszcza. */
  pull: { calm: 0.3, tug: 0.85, loose: 0.7 }, reel: 0.26, slip: 0.05, calm: [1, 2.2], tug: [0.7, 1.3],
  /** Włócznia i sieć: ile trzeba wypatrywać cienia ryby, jak długo kręci się w pobliżu, jego tempo, szerokość pola trafienia i liczba rzutów. */
  look: [2, 14], stay: 7, drift: 0.5, field: 0.24, throws: 3,
  /** Sieć zakrywa więcej wody, ale każdy rzut to wciąganie jej z powrotem: tyle drogi na sekundę, a pustej szybciej. */
  net: { field: 0.32, throws: 2, haul: 0.42, empty: 0.7, more: 50 },
  /** Ile sekund trwa zarzucenie wędki i sieci, a ile wyjęcie ryby z wody. */
  cast: { fishingRod: 1.15, castNet: 1.2 }, land: 0.9,
  /** Praca, z której wynika głód, i dzień, po którym złowiona ryba ma na łowisku następczynię. */
  work: 25, regrow: 4,
  /** Tak daleko od gracza leci wędka, sieć i włócznia, i jak głęboka musi być tam woda. */
  reach: { fishingRod: [6, 8, 10], castNet: [5, 6.5], pole: [2.5, 3.5, 5] }, deep: { line: 0.5, pole: 0.15 },
};

export interface Angling {
  tool: FishingTool;
  /** `none`: nic nie bierze i trzeba zarzucić jeszcze raz. */
  phase: "cast" | "wait" | "nibble" | "bite" | "reel" | "land" | "look" | "aim" | "haul" | "caught" | "lost" | "none";
  time: number;
  /** Ile sekund potrwa ten etap albo spokój ryby. */
  until: number;
  progress: number;
  tension: number;
  tugging: boolean;
  /** Gdzie jest cień ryby i pole trafienia. */
  mark: number;
  field: number;
  throws: number;
  /** Czy rzucona sieć nakryła ryby. */
  hit?: boolean;
  /** Ile razy dłużej trzeba czekać na przełowionym łowisku i ile jest czasu na zacięcie. */
  slow: number;
  window: number;
  /** Ile sekund gracz już czeka i po ilu widać, że nic nie bierze. Null, gdy ryba w końcu przypłynie. */
  waited: number;
  empty: number | null;
}
/** Szerokość pola trafienia. */
export const fieldOf = (tool: FishingTool) => (tool === "castNet" ? FISHING.net.field : FISHING.field);

type Rng = () => number;
const between = (rng: Rng, [from, to]: readonly number[]) => from! + rng() * (to! - from!);
/** Krótkie czekanie trafia się dużo częściej niż długie. */
const patience = (rng: Rng, [from, to]: readonly number[], slow: number) => (from! + rng() ** 2 * (to! - from!)) * slow;
const newField = (rng: Rng) => 0.2 + rng() * 0.55;
/** Następna ryba dopiero przypłynie. */
const again = (now: Angling, rng: Rng): Angling => (now.tool === "fishingRod" ? { ...now, phase: "wait", time: 0, until: patience(rng, FISHING.wait, now.slow) } : { ...now, phase: "look", time: 0, mark: 0, until: patience(rng, FISHING.look, now.slow) });

/** `tired` to liczba ryb złowionych tu w ostatnich dniach, a `told` mówi, czy gra podpowiada, kiedy zaciąć. */
export function startAngling(tool: FishingTool, rng: Rng, { tired = 0, told = true }: { tired?: number; told?: boolean } = {}): Angling {
  const slow = Math.min(FISHING.slowest, 1 + tired * FISHING.tired), now: Angling = {
    tool, phase: "cast", time: 0, until: FISHING.cast.fishingRod, progress: 0.15, tension: 0.25, tugging: false,
    mark: 0, field: newField(rng), throws: tool === "castNet" ? FISHING.net.throws : FISHING.throws,
    slow, window: told ? FISHING.bite.told : FISHING.bite.watched, waited: 0, empty: rng() < FISHING.empty ? between(rng, FISHING.patience) : null,
  };
  return tool === "fishingRod" ? now : again(now, rng);
}

/** Kolejna chwila łowienia. `holding` mówi, czy gracz trzyma przycisk i ciągnie. */
export function fishOn(from: Angling, dt: number, holding: boolean, rng: Rng): Angling {
  const now = { ...from, time: from.time + dt };
  if (now.phase === "wait" || now.phase === "look") {
    now.waited += dt;
    // Pusta woda: spławik czasem drgnie, ale ryby nie będzie.
    if (now.empty !== null && now.waited >= now.empty) return { ...now, phase: "none" };
    if (now.time < now.until) return now;
    if (now.phase === "look") return now.empty !== null ? again(now, rng) : { ...now, phase: "aim", time: 0, mark: 0, field: newField(rng) };
    return now.empty !== null || rng() < FISHING.nibbles ? { ...now, phase: "nibble", time: 0, until: between(rng, FISHING.nibble) } : { ...now, phase: "bite", time: 0, until: now.window };
  }
  if (now.phase === "nibble" && now.time >= now.until) return now.empty !== null || rng() < FISHING.leaves ? again(now, rng) : { ...now, phase: "bite", time: 0, until: now.window };
  if (now.phase === "bite" && now.time >= now.until) return again(now, rng);
  if (now.phase === "aim") {
    if (now.time >= FISHING.stay) return again(now, rng);
    // Cień pływa tam i z powrotem.
    const way = (now.time * FISHING.drift) % 2;
    return { ...now, mark: way < 1 ? way : 2 - way };
  }
  if (now.phase === "cast") {
    if (now.time < now.until) return now;
    return now.tool === "castNet" ? { ...now, phase: "haul", time: 0, progress: 0 } : again(now, rng);
  }
  if (now.phase === "haul") {
    // Pustą sieć postać wciąga sama, a pełną trzeba ciągnąć.
    now.progress = Math.min(1, now.progress + dt * (now.hit ? (holding ? FISHING.net.haul : 0) : FISHING.net.empty));
    if (now.progress < 1) return now;
    return now.hit ? { ...now, phase: "caught" } : now.throws <= 0 ? { ...now, phase: "lost" } : again(now, rng);
  }
  if (now.phase === "land") return now.time >= now.until ? { ...now, phase: "caught" } : now;
  if (now.phase !== "reel") return now;
  if (now.time >= now.until) Object.assign(now, { time: 0, tugging: !now.tugging, until: between(rng, now.tugging ? FISHING.calm : FISHING.tug) });
  pullOn(now, dt, holding);
  if (now.tension >= 1) return { ...now, phase: "lost" };
  return now.progress >= 1 ? { ...now, phase: "land", time: 0, until: FISHING.land } : now;
}
/** Naprężenie żyłki i droga ryby do gracza. */
function pullOn(now: Angling, dt: number, holding: boolean): void {
  now.tension = Math.max(0, now.tension + dt * (holding ? (now.tugging ? FISHING.pull.tug : FISHING.pull.calm) : -FISHING.pull.loose));
  now.progress = Math.max(0, now.progress + dt * (holding ? FISHING.reel : -FISHING.slip));
}
/** To samo, ale bez zmiany etapu: tak telefon na wspólnej wyspie rysuje chwile między wiadomościami z serwera. */
export function coast(from: Angling, dt: number, holding: boolean): Angling {
  const now = { ...from, time: from.time + dt };
  if (now.phase === "reel") { pullOn(now, dt, holding); now.tension = Math.min(0.99, now.tension); now.progress = Math.min(0.99, now.progress); }
  if (now.phase === "haul") now.progress = Math.min(0.99, now.progress + dt * (now.hit ? (holding ? FISHING.net.haul : 0) : FISHING.net.empty));
  if (now.phase === "aim") { const way = (now.time * FISHING.drift) % 2; now.mark = way < 1 ? way : 2 - way; }
  return now;
}

/** Dotknięcie przycisku: zacięcie ryby albo rzut włócznią lub siecią. Kto zatnie za wcześnie, ten płoszy rybę i czeka od nowa. */
export function strikeFish(from: Angling, rng: Rng): Angling {
  if (from.phase === "bite") return { ...from, phase: "reel", time: 0, until: between(rng, FISHING.calm) };
  if (from.phase === "nibble") return again(from, rng);
  if (from.phase === "wait") return from.time < 0.6 ? from : again(from, rng);
  if (from.phase !== "aim") return from;
  const hit = Math.abs(from.mark - from.field) <= fieldOf(from.tool) / 2;
  if (from.tool === "castNet") return { ...from, phase: "cast", time: 0, until: FISHING.cast.castNet, throws: from.throws - 1, hit };
  if (hit) return { ...from, phase: "caught" };
  return from.throws <= 1 ? { ...from, throws: 0, phase: "lost" } : again({ ...from, throws: from.throws - 1 }, rng);
}

/** Od tego numeru zaczynają się złowione ryby w `gathered` kwadratu morza, daleko od numerów rzeczy na dnie. */
export const SEA_SHOAL = 100_000;
/** Kwadrat morza, w którym pływa spławik. */
export const waterOf = (at: { x: number; z: number }) => wreckKey(openSeaAt(at));
/** Ile ryb złowiono tu w ostatnich dniach. */
export const tiredness = (state: GameState, water: number) => (state.gathered[water] ?? []).filter((id) => id >= SEA_SHOAL).length;

/** Koniec łowienia. `nothing` znaczy, że nic nie brało. Każda złowiona ryba na kilka dni wydłuża czekanie w tym miejscu. Że przed graczem jest woda, pilnują `main.ts` i serwer, bo zasady nie znają brzegu. */
export function endFishing(state: GameState, water: number, tool: FishingTool, end: "caught" | "lost" | "nothing"): TurnResult {
  // Włócznią sięga się do wody tylko z burty tratwy, po której da się chodzić.
  const raft = state.sailing === null ? undefined : state.boats[state.sailing];
  return takeTurn(state, { work: FISHING.work }, (turn) => {
    if (state.site !== null || state.dive || (raft && isPole(tool) && !walkable(raft))) return "notHere";
    if (countItem(state, tool) === 0) return "missingTools";
    // Kto tylko czekał, ten stracił czas, a nie wędkę.
    if (end !== "nothing") useTool(turn, tool, isPole(tool) ? items[tool].wear!.hit! / 2 : items[tool].wear!.gather!);
    if (end !== "caught") return void turn.events.push({ type: "fishLost", tool, ...(end === "nothing" && { nothing: true }) });
    // Na głębokiej wodzie trafia się czasem większa ryba, a sieć zagarnia kilka naraz.
    const quantity = Math.min(tool === "castNet" ? (chance(turn, FISHING.net.more) ? 3 : 2) : raft && chance(turn, 25) ? 2 : 1, bagRoom(turn.state, "fish"));
    if (quantity <= 0 || !addItem(turn, "fish", quantity)) return "inventoryFull";
    const taken = turn.state.gathered[water] ?? [], id = Math.max(SEA_SHOAL - 1, ...taken) + 1;
    turn.state.gathered[water] = [...taken, id];
    turn.state.regrowing.push({ zone: water, id, day: turn.state.day + FISHING.regrow });
    turn.events.push({ type: "itemFound", itemId: "fish", quantity });
  });
}
