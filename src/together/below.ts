import { airIn, tanksOn } from "../game/air";
import { isRunning, isUnbolted } from "../game/bunker";
import { DIVE, LIGHT } from "../game/data/balance";
import { locks, type LockId } from "../game/data/locks";
import { insideKey, siteAt } from "../game/data/sites";
import { countItem, hasLight, lampOn } from "../game/effects";
import { hasHint, hasKey, isUnlocked } from "../game/locks";
import { tells } from "../game/mode";
import type { GameState, Position } from "../game/state";
import { wears } from "../game/armour";
import { canLight } from "../ui/hud";
import type { Point } from "../world/hex";
import { treasuresOf } from "../world/interior";
import { SWIM_PACE, WALK_SPEED } from "../world/walker";
import type { Cellar, Cellars, Machine } from "./cellars";

// Co gracz czyta w podziemiach i przed ich drzwiami. Te same słowa co w zwykłej grze.

const directions = ["wschodzie", "południowym wschodzie", "południu", "południowym zachodzie", "zachodzie", "północnym zachodzie", "północy", "północnym wschodzie"] as const;
const away = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

const describeTunnel = (state: GameState, length: number) => `${Math.round(length)} m pod wodą${!tells(state) ? "." : `, ok. ${Math.ceil(length / (WALK_SPEED * SWIM_PACE * (wears(state, "fins") ? DIVE.fins : 1)))} s. Powietrza na ${DIVE.lungs + Math.floor(state.air + tanksOn(state).reduce((sum, one) => sum + airIn(one), 0))} s.`}`;

/** Dokąd prowadzi wskazówka z gniazda. */
function clue(state: GameState, { land, items, site }: Cellar, p: Position): string {
  if (!hasHint(state)) return "";
  const taken = state.gathered[insideKey(site)] ?? [], prize = treasuresOf(land, items).find(({ id }) => !taken.includes(id));
  if (!prize) return "";
  const down = Number(land.isLow(p)) + land.levelAt(p) - Number(land.isLow(prize)) - land.levelAt(prize), to = directions[(Math.round(Math.atan2(prize.z - p.z, prize.x - p.x) / (Math.PI / 4)) + 8) % 8]!;
  return ` · 📜 skarb ${down < 0 ? "poziom niżej" : down > 0 ? "poziom wyżej" : `na ${to}, ${Math.round(away(prize, p) / 5) * 5} m`}`;
}

/** Podpowiedź w podziemiach: zalany tunel, światło, droga do wyjścia, klucze i skarb. */
export function caveNote(state: GameState, cellar: Cellar, p: Position, swims: boolean): string {
  const inside = cellar.land, reach = (one: (typeof inside.siphons)[number]) => Math.min(away(one.mouth, p), away(one.chamber, p));
  const siphon = [...inside.siphons].sort((a, b) => reach(a) - reach(b))[0];
  if (siphon && swims) return state.tunnel?.under ? `🌊 Nad tobą jest skała. ${away(siphon.chamber, p) < away(siphon.mouth, p) ? "Bliżej jest na drugą stronę" : "Bliżej jest z powrotem"}.` : `🌊 Zalany tunel: ${describeTunnel(state, siphon.length)}`;
  if (siphon && away(siphon.mouth, p) < 7) return `🌊 ${inside.levels.length ? "Syfon, za nim niższy poziom" : "Zalany tunel"}: ${describeTunnel(state, siphon.length)}${state.offhand === "torch" ? " Pochodnia w wodzie zgaśnie." : ""}`;
  return `${(state.offhand === "flashlight" || lampOn(state)) && state.charge > 0 ? (tells(state) ? `🔦 Bateria: ${Math.ceil((state.charge / LIGHT.battery) * 100)}%` : "🔦 Latarka świeci") : hasLight(state) ? (tells(state) ? `🔥 Światło: ${Math.ceil(state.light)} min` : "🔥 Pochodnia się pali") : canLight(state) ? "🌑 Ciemno. Weź światło do ręki" : "🌑 Ciemno, łatwo się potknąć"} · ${inside.wayOut(p) < 5 ? "wyjście tuż obok" : `do wyjścia ${Math.round(inside.wayOut(p) / 5) * 5} m`}${locks.map(({ icon }, lock) => (hasKey(state, lock as LockId) && !isUnlocked(state, lock as LockId) ? ` · ${icon}` : "")).join("")}${clue(state, cellar, p)}`;
}

/** Nazwa miejsca, przed którego drzwiami stoi gracz. */
export function doorNote({ doors }: Cellars, p: Point): string | null {
  const door = doors.find((one) => away(one, p) < 9);
  return door ? `${siteAt(door.site).kind === "cave" ? "🕳️" : "🏛️"} ${siteAt(door.site).name} · wejdź do środka` : null;
}

/** Napis na przycisku przy bramie, generatorze, windzie i włazie. */
export function machineLabel(state: GameState, machine: Machine): { verb: string; detail: string } {
  if (machine.do === "gate") {
    const { lock, inside } = machine, { gate: name, with: tool, key, icon } = locks[lock]!;
    return { verb: "Otwórz", detail: inside ? `${name} · rygiel od środka` : hasKey(state, lock) ? `${name} · ${tool.toLowerCase()}` : `${name} · potrzebny ${icon} ${key.toLowerCase()}` };
  }
  const { below } = machine;
  if (machine.do === "generator") return { verb: "Uruchom", detail: `Generator · kanister ${countItem(state, "fuel")}/1` };
  if (machine.do === "lift") return { verb: "Winda", detail: !isRunning(state) ? "Nie ma prądu" : below ? "Jedź na górę" : "Jedź w dół" };
  return isUnbolted(state) ? { verb: below ? "Wejdź" : "Zejdź", detail: "Drabina" } : { verb: below ? "Odrygluj" : "Właz", detail: below ? "Właz nad drabiną" : "Zaryglowany od dołu" };
}
