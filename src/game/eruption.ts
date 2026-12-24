import { ERUPTION } from "./data/balance";
import { liveCenter, zones } from "./data/zones";
import { chance, randomInt, type TurnResult } from "./effects";
import { cellCenter, fromPlan, LEVELS, neighbour, piecesOf, type Piece } from "./plan";
import { createRng } from "./rng";
import type { GameState, House, Position } from "./state";
import { coolRocks } from "./tides";

// Wulkan: kiedy wybucha i co robi z domem gracza. Kamienie wokół gracza są w `rockfall.ts`.

const DAY = 24 * 60;
/** Heks z kraterem i jego środek. */
export const CRATER_ZONE = zones.findIndex(({ biome }) => biome === "volcano");
export const crater = liveCenter(CRATER_ZONE);

/** Za ile minut będzie pierwsza erupcja. Zależy tylko od świata. */
export const firstEruption = (seed: number) => Math.round((ERUPTION.first[0] + createRng(seed + 1783)() * (ERUPTION.first[1] - ERUPTION.first[0])) * DAY);

export type VolcanoPhase = "asleep" | "calm" | "warning" | "erupting";
/** Po oddaniu Serca wulkan śpi na zawsze. */
export function volcanoPhase({ volcano }: Pick<GameState, "volcano">): VolcanoPhase {
  if (volcano === undefined) return "asleep";
  return volcano <= 0 ? "erupting" : volcano <= ERUPTION.warning ? "warning" : "calm";
}

/** Odległość od krateru w metrach. */
export const fromCrater = (p: Position) => Math.hypot(p.x - crater.x, p.z - crater.z);
/** Szansa w procentach, że erupcja trafi w dom w tym miejscu. Im dalej od wulkanu, tym mniejsza. */
export const houseRisk = (p: Position) => ERUPTION.house.find(({ within }) => fromCrater(p) < within)!.chance;
/** Co ile sekund spada kamień w okolicy gracza. */
export const rockPause = (p: Position) => ERUPTION.rocks.find(({ within }) => fromCrater(p) < within)!.pause;

/** Przesuwa odliczanie. Ostrzeżenia i trafienie w dom przychodzą dokładnie raz, także gdy mija dużo minut naraz. */
export function stirVolcano(turn: TurnResult, minutes: number): void {
  const { state } = turn, before = state.volcano;
  if (before === undefined) return;
  const after = before - minutes, crossed = (at: number) => before > at && after <= at;
  state.volcano = after;
  if (crossed(0)) turn.events.push({ type: "eruptionStarted" });
  else if (crossed(ERUPTION.warning) || crossed(ERUPTION.last)) turn.events.push({ type: "tremor", minutes: Math.max(1, Math.round(after)) });
  if (crossed(-ERUPTION.strikeAt)) strikeHouse(turn);
  if (after > -ERUPTION.lasts) return;
  state.volcano = randomInt(turn, ERUPTION.pause[0] * DAY, ERUPTION.pause[1] * DAY);
  coolRocks(turn);
  turn.events.push({ type: "eruptionOver" });
}

const roofOf = (house: House): Piece[] => piecesOf(house.plan).filter(({ id, kind }) => kind === "roof" && house.built.includes(id));
/** Jedna erupcja trafia najwyżej w jeden dom i zrywa kawałek dachu. Resztę domu zostawia, więc gracz tylko dobudowuje dach. */
function strikeHouse(turn: TurnResult): void {
  const { state } = turn, exposed = state.houses.map((house, index) => ({ index, roof: roofOf(house) })).filter(({ roof }) => roof.length > 0);
  if (exposed.length === 0) return;
  const { index, roof } = exposed[randomInt(turn, 0, exposed.length - 1)]!, house = state.houses[index]!;
  if (!chance(turn, houseRisk(house.place))) return;
  const top = Math.max(...roof.map(({ level }) => level)), high = roof.filter(({ level }) => level === top), hit = high[randomInt(turn, 0, high.length - 1)]!;
  const beside = high.filter(({ cell }) => [0, 1, 2, 3].some((way) => neighbour(hit.cell, way) === cell)).slice(0, randomInt(turn, 0, ERUPTION.roof - 1));
  const lost = new Set([hit, ...beside].map(({ id }) => id));
  house.built = house.built.filter((id) => !lost.has(id));
  const { x, z } = fromPlan(house.place, cellCenter(hit.cell));
  turn.events.push({ type: "houseStruck", count: lost.size, at: { x, z }, level: LEVELS[top]! });
}

/** Co pokazuje sejsmograf w stacji: ile dni i godzin do następnej erupcji. */
export function seismograph(state: Pick<GameState, "volcano">): string {
  const { volcano } = state, phase = volcanoPhase(state);
  if (volcano === undefined) return "Linia jest zupełnie prosta. Góra śpi.";
  if (phase === "erupting") return "Igła skacze poza papier. Wulkan właśnie wybucha!";
  const hours = Math.max(1, Math.round(volcano / 60)), days = Math.floor(hours / 24), rest = hours % 24;
  const parts = [days ? `${days} ${days === 1 ? "dzień" : "dni"}` : "", rest ? `${rest} godz` : ""].filter(Boolean);
  return `Następna erupcja za około ${parts.join(" i ")}.`;
}
