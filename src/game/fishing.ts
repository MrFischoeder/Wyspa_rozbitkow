import { walkable } from "./coupling";
import { gatherNodes } from "./data/nodes";
import { items } from "./data/items";
import { placeKey, type GameState } from "./state";
import { addItem, bagRoom, chance, countItem, takeTurn, useTool, type TurnResult } from "./turn";

// Tryb łowienia: wędka i rzucana sieć z brzegu, pomostu i tratwy, włócznia na płyciźnie i z pokładu dużej tratwy. Ruch spławika to czyste liczenie, bez rysowania.

export type FishingTool = "fishingRod" | "castNet" | "spear";
const tools: readonly FishingTool[] = ["fishingRod", "castNet", "spear"];
/** Czym gracz łowi. To, co trzyma w ręce, wygrywa z tym, co ma w plecaku. */
export function fishingTool(state: GameState): FishingTool | null {
  return tools.find((id) => state.hand === id && countItem(state, id) > 0) ?? tools.find((id) => countItem(state, id) > 0) ?? null;
}

/** Sekundy, a naprężenie i postęp od 0 do 1. */
export const FISHING = {
  wait: [2.5, 7], bite: 1.7,
  /** Holowanie: ile żyłka naciąga się, gdy ryba płynie spokojnie i gdy szarpie, i jak szybko puszcza. */
  pull: { calm: 0.3, tug: 0.85, loose: 0.7 }, reel: 0.26, slip: 0.05, calm: [1, 2.2], tug: [0.7, 1.3],
  /** Włócznia: tempo cienia ryby, szerokość pola trafienia i liczba rzutów. */
  drift: 0.5, field: 0.24, throws: 3,
  /** Sieć zakrywa więcej wody, ale każdy rzut to wciąganie jej z powrotem: tyle drogi na sekundę, a pustej szybciej. */
  net: { field: 0.32, throws: 2, haul: 0.42, empty: 0.7, more: 50 },
  /** Ile sekund trwa zarzucenie wędki i sieci, a ile wyjęcie ryby z wody. */
  cast: { fishingRod: 1.15, castNet: 1.2 }, land: 0.9,
  /** Praca, z której wynika głód, i dzień, po którym ryby wracają na otwarte morze. */
  work: 25, seaRegrow: 7, pierRegrow: 4,
  /** Tak blisko środka odcinka pomostu trzeba stać, żeby łowić z niego na głębokiej wodzie. */
  pier: 2.4,
};

export interface Angling {
  tool: FishingTool;
  phase: "cast" | "wait" | "bite" | "reel" | "land" | "aim" | "haul" | "caught" | "lost";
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
  /** Czy rzucona sieć nakryła ławicę. */
  hit?: boolean;
}
/** Szerokość pola trafienia. */
export const fieldOf = (tool: FishingTool) => (tool === "castNet" ? FISHING.net.field : FISHING.field);

type Rng = () => number;
const between = (rng: Rng, [from, to]: readonly number[]) => from! + rng() * (to! - from!);

export const startAngling = (tool: FishingTool, rng: Rng): Angling => ({
  tool, phase: tool === "fishingRod" ? "cast" : "aim", time: 0, until: FISHING.cast.fishingRod, progress: 0.15, tension: 0.25, tugging: false,
  mark: 0, field: 0.2 + rng() * 0.55, throws: tool === "castNet" ? FISHING.net.throws : FISHING.throws,
});

/** Kolejna chwila łowienia. `holding` mówi, czy gracz trzyma przycisk i ciągnie. */
export function fishOn(from: Angling, dt: number, holding: boolean, rng: Rng): Angling {
  const now = { ...from, time: from.time + dt };
  if (now.phase === "aim") {
    // Cień pływa tam i z powrotem.
    const way = (now.time * FISHING.drift) % 2;
    return { ...now, mark: way < 1 ? way : 2 - way };
  }
  if (now.phase === "cast") {
    if (now.time < now.until) return now;
    return now.tool === "castNet" ? { ...now, phase: "haul", time: 0, progress: 0 } : { ...now, phase: "wait", time: now.time - now.until, until: between(rng, FISHING.wait) };
  }
  if (now.phase === "haul") {
    // Pustą sieć postać wciąga sama, a pełną trzeba ciągnąć.
    now.progress = Math.min(1, now.progress + dt * (now.hit ? (holding ? FISHING.net.haul : 0) : FISHING.net.empty));
    if (now.progress < 1) return now;
    return now.hit ? { ...now, phase: "caught" } : now.throws <= 0 ? { ...now, phase: "lost" } : { ...now, phase: "aim", time: 0, mark: 0, field: 0.2 + rng() * 0.55 };
  }
  if (now.phase === "land") return now.time >= now.until ? { ...now, phase: "caught" } : now;
  if (now.phase === "wait" && now.time >= now.until) return { ...now, phase: "bite", time: 0, until: FISHING.bite };
  if (now.phase === "bite" && now.time >= now.until) return { ...now, phase: "wait", time: 0, until: between(rng, FISHING.wait) };
  if (now.phase !== "reel") return now;
  if (now.time >= now.until) Object.assign(now, { time: 0, tugging: !now.tugging, until: between(rng, now.tugging ? FISHING.calm : FISHING.tug) });
  now.tension = Math.max(0, now.tension + dt * (holding ? (now.tugging ? FISHING.pull.tug : FISHING.pull.calm) : -FISHING.pull.loose));
  now.progress = Math.max(0, now.progress + dt * (holding ? FISHING.reel : -FISHING.slip));
  if (now.tension >= 1) return { ...now, phase: "lost" };
  return now.progress >= 1 ? { ...now, phase: "land", time: 0, until: FISHING.land } : now;
}

/** Dotknięcie przycisku: zacięcie ryby albo rzut włócznią lub siecią. Kto zatnie za wcześnie, ten płoszy rybę i czeka od nowa. */
export function strikeFish(from: Angling, rng: Rng): Angling {
  if (from.phase === "bite") return { ...from, phase: "reel", time: 0, until: between(rng, FISHING.calm) };
  if (from.phase === "wait") return from.time < 0.6 ? from : { ...from, time: 0, until: between(rng, FISHING.wait) };
  if (from.phase !== "aim") return from;
  const hit = Math.abs(from.mark - from.field) <= fieldOf(from.tool) / 2;
  if (from.tool === "castNet") return { ...from, phase: "cast", time: 0, until: FISHING.cast.castNet, throws: from.throws - 1, hit };
  if (hit) return { ...from, phase: "caught" };
  return from.throws <= 1 ? { ...from, throws: 0, phase: "lost" } : { ...from, throws: from.throws - 1, field: 0.2 + rng() * 0.55 };
}

/** Ławica na heksie albo, z `zone` równym numerowi miejsca, łowisko na otwartym morzu. */
export interface Shoal { id: number; zone?: number }
/** Numer łowiska w `gathered` kwadratu dna, daleko od numerów rzeczy na dnie. */
export const SEA_SHOAL = 100_000;
const keyOf = (state: GameState, { zone }: Shoal) => zone ?? placeKey(state);
export const hasFish = (state: GameState, shoal: Shoal) => !(state.gathered[keyOf(state, shoal)] ?? []).includes(shoal.id);

/** Koniec łowienia. Złowiona ryba znika z łowiska na kilka dni, a spłoszona zostaje. */
export function endFishing(state: GameState, shoal: Shoal, tool: FishingTool, caught: boolean): TurnResult {
  // Włócznią sięga się do wody tylko z burty tratwy, po której da się chodzić.
  const raft = state.sailing === null ? undefined : state.boats[state.sailing];
  const at = state.position, onPier = at !== null && state.buildings.some(({ id, x, z }) => id === "pier" && Math.hypot(x - at.x, z - at.z) < FISHING.pier);
  return takeTurn(state, { work: FISHING.work }, (turn) => {
    if (state.site !== null || (raft && (shoal.id !== SEA_SHOAL || (tool === "spear" && !walkable(raft)))) || (!raft && shoal.id === SEA_SHOAL && !onPier)) return "notHere";
    if (countItem(state, tool) === 0) return "missingTools";
    if (!hasFish(state, shoal)) return "alreadyGathered";
    useTool(turn, tool, tool === "spear" ? items.spear.wear!.hit! / 2 : items[tool].wear!.gather!);
    if (!caught) return void turn.events.push({ type: "fishLost", tool });
    const key = keyOf(state, shoal), afloat = state.sailing !== null, regrowDays = afloat ? FISHING.seaRegrow : shoal.id === SEA_SHOAL ? FISHING.pierRegrow : gatherNodes.fish.regrowDays!;
    // Na głębokiej wodzie trafia się czasem większa ryba, a sieć zagarnia kilka naraz.
    const quantity = Math.min(tool === "castNet" ? (chance(turn, FISHING.net.more) ? 3 : 2) : afloat && chance(turn, 25) ? 2 : 1, bagRoom(turn.state, "fish"));
    if (quantity <= 0 || !addItem(turn, "fish", quantity)) return "inventoryFull";
    turn.state.gathered[key] = [...(turn.state.gathered[key] ?? []), shoal.id];
    turn.state.regrowing.push({ zone: key, id: shoal.id, day: turn.state.day + regrowDays });
    turn.events.push({ type: "itemFound", itemId: "fish", quantity, regrowDays });
  });
}
