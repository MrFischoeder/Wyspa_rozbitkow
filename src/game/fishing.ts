import { walkable } from "./coupling";
import { gatherNodes } from "./data/nodes";
import { items } from "./data/items";
import { placeKey, type GameState } from "./state";
import { addItem, bagRoom, chance, countItem, takeTurn, useTool, type TurnResult } from "./turn";

// Tryb łowienia: wędka z brzegu i z tratwy, włócznia na płyciźnie i z pokładu dużej tratwy. Ruch spławika to czyste liczenie, bez rysowania.

export type FishingTool = "fishingRod" | "spear";
/** Czym gracz łowi. Włócznia w ręce wygrywa z wędką w plecaku. */
export function fishingTool(state: GameState): FishingTool | null {
  if (state.hand === "spear" && countItem(state, "spear") > 0) return "spear";
  return (["fishingRod", "spear"] as const).find((id) => countItem(state, id) > 0) ?? null;
}

/** Sekundy, a naprężenie i postęp od 0 do 1. */
export const FISHING = {
  wait: [2.5, 7], bite: 1.7,
  /** Holowanie: ile żyłka naciąga się, gdy ryba płynie spokojnie i gdy szarpie, i jak szybko puszcza. */
  pull: { calm: 0.3, tug: 0.85, loose: 0.7 }, reel: 0.26, slip: 0.05, calm: [1, 2.2], tug: [0.7, 1.3],
  /** Włócznia: tempo cienia ryby, szerokość pola trafienia i liczba rzutów. */
  drift: 0.5, field: 0.24, throws: 3,
  /** Praca, z której wynika głód, i dzień, po którym ryby wracają na otwarte morze. */
  work: 25, seaRegrow: 7,
};

export interface Angling {
  tool: FishingTool;
  phase: "wait" | "bite" | "reel" | "aim" | "caught" | "lost";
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
}

type Rng = () => number;
const between = (rng: Rng, [from, to]: readonly number[]) => from! + rng() * (to! - from!);

export const startAngling = (tool: FishingTool, rng: Rng): Angling => ({
  tool, phase: tool === "spear" ? "aim" : "wait", time: 0, until: between(rng, FISHING.wait), progress: 0.15, tension: 0.25, tugging: false,
  mark: 0, field: 0.2 + rng() * 0.55, throws: FISHING.throws,
});

/** Kolejna chwila łowienia. `holding` mówi, czy gracz trzyma przycisk i ciągnie. */
export function fishOn(from: Angling, dt: number, holding: boolean, rng: Rng): Angling {
  const now = { ...from, time: from.time + dt };
  if (now.phase === "aim") {
    // Cień pływa tam i z powrotem.
    const way = (now.time * FISHING.drift) % 2;
    return { ...now, mark: way < 1 ? way : 2 - way };
  }
  if (now.phase === "wait" && now.time >= now.until) return { ...now, phase: "bite", time: 0, until: FISHING.bite };
  if (now.phase === "bite" && now.time >= now.until) return { ...now, phase: "wait", time: 0, until: between(rng, FISHING.wait) };
  if (now.phase !== "reel") return now;
  if (now.time >= now.until) Object.assign(now, { time: 0, tugging: !now.tugging, until: between(rng, now.tugging ? FISHING.calm : FISHING.tug) });
  now.tension = Math.max(0, now.tension + dt * (holding ? (now.tugging ? FISHING.pull.tug : FISHING.pull.calm) : -FISHING.pull.loose));
  now.progress = Math.max(0, now.progress + dt * (holding ? FISHING.reel : -FISHING.slip));
  if (now.tension >= 1) return { ...now, phase: "lost" };
  return now.progress >= 1 ? { ...now, phase: "caught" } : now;
}

/** Dotknięcie przycisku: zacięcie ryby albo rzut włócznią. Kto zatnie za wcześnie, ten płoszy rybę i czeka od nowa. */
export function strikeFish(from: Angling, rng: Rng): Angling {
  if (from.phase === "bite") return { ...from, phase: "reel", time: 0, until: between(rng, FISHING.calm) };
  if (from.phase === "wait") return from.time < 0.6 ? from : { ...from, time: 0, until: between(rng, FISHING.wait) };
  if (from.phase !== "aim") return from;
  if (Math.abs(from.mark - from.field) <= FISHING.field / 2) return { ...from, phase: "caught" };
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
  return takeTurn(state, { work: FISHING.work }, (turn) => {
    if (state.site !== null || (raft && (shoal.id !== SEA_SHOAL || (tool === "spear" && !walkable(raft))))) return "notHere";
    if (countItem(state, tool) === 0) return "missingTools";
    if (!hasFish(state, shoal)) return "alreadyGathered";
    useTool(turn, tool, tool === "spear" ? items.spear.wear!.hit! / 2 : items.fishingRod.wear!.gather!);
    if (!caught) return void turn.events.push({ type: "fishLost", tool });
    const key = keyOf(state, shoal), afloat = state.sailing !== null, regrowDays = afloat ? FISHING.seaRegrow : gatherNodes.fish.regrowDays!;
    // Na głębokiej wodzie trafia się czasem większa ryba.
    const quantity = Math.min(afloat && chance(turn, 25) ? 2 : 1, bagRoom(turn.state, "fish"));
    if (quantity <= 0 || !addItem(turn, "fish", quantity)) return "inventoryFull";
    turn.state.gathered[key] = [...(turn.state.gathered[key] ?? []), shoal.id];
    turn.state.regrowing.push({ zone: key, id: shoal.id, day: turn.state.day + regrowDays });
    turn.events.push({ type: "itemFound", itemId: "fish", quantity, regrowDays });
  });
}
