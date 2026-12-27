import { canDesign, houseCost, houseNearby, missingPieces, nextPieces, refit, type Opening } from "../game/house";
import { ownedNow } from "../game/crafting";
import { buildings } from "../game/data/recipes";
import { items } from "../game/data/items";
import { atStation, holdsCrowbar } from "../game/effects";
import { ladderAt, wallBeside } from "../game/joining";
import { needsList, type Needs } from "../game/parts";
import { levelNames, materialOf, piecesOf, pieceType, type Level } from "../game/plan";
import type { GameState, House } from "../game/state";
import type { Rejection } from "../game/turn";
import type { ShoreProblem } from "../world/shore";
import type { SiteProblem } from "../world/home";
import { make, need, reason } from "./grid";
import { duration } from "./hud";

// Domy na ekranie: co proponuje duży przycisk i co widać w księdze. To samo w zwykłej grze i na wspólnej wyspie.

export type SpotProblem = SiteProblem | ShoreProblem | "salty" | "apart";
/** Dlaczego nie da się tu czegoś postawić. */
export const siteProblems: Record<SpotProblem, string> = { thing: "Coś tu leży albo rośnie. Zbierz to albo przejdź dalej.", indoors: "Tu się nie zmieści. Ustaw to na wolnej podłodze.", doorway: "Za blisko drzwi.", salty: "Za blisko morza, woda byłaby słona. Odejdź w głąb wyspy.", apart: "Za daleko od rzeczy albo stanowiska, których do tego potrzebujesz.", farFromSea: "Za daleko od wody.", deep: "Za głęboko.", steep: "Za stromo.", water: "Za blisko wody.", edge: "Za blisko skraju mapy.", tree: "Drzewo przeszkadza. Zetnij je albo przejdź dalej.", rock: "Skała przeszkadza.", building: "Coś już tu stoi." };
/** Następne części domu, przy którym stoi gracz. Null, gdy nie ma czego albo z czego budować. */
export function houseOffer(state: GameState): { index: number; house: House; effort: number; detail: string } | null {
  const index = houseNearby(state), house = state.houses[index], pieces = house ? nextPieces(state, house) : [];
  if (!house || !pieces.length) return null;
  const { work: effort } = houseCost(house, pieces), { name } = pieceType(pieces[0]!.kind, materialOf(house.plan));
  return { index, house, effort, detail: `${name}${pieces.length > 1 ? ` i ${pieces.length - 1} dalej` : ""} · ${duration(effort)}` };
}
export const wants = (needs: Needs) => `Potrzeba: ${needsList(needs).map(([id, count]) => `${items[id].icon} ${items[id].name.toLowerCase()} ${count}`).join(", ")}.`;
/** Czego brakuje do dokończenia domu obok. */
export function houseLack(state: GameState): string | null {
  const house = state.houses[houseNearby(state)], left = house ? missingPieces(house) : [];
  return !house || left.length === 0 || nextPieces(state, house).length ? null : `🏠 Dom ${house.built.length}/${house.built.length + left.length}. ${wants(houseCost(house, left).needs)}`;
}
/** Drabina przy graczu w gotowym domu i napis na przycisku. */
export function ladderOffer(state: GameState): { level: Level; away: number; verb: string; detail: string } | null {
  const { position } = state, ladder = position ? state.houses.flatMap((house) => ladderAt(house, position) ?? [])[0] : undefined;
  return ladder ? { level: ladder.level, away: ladder.away, verb: ladder.up ? "Wejdź" : "Zejdź", detail: `Na ${levelNames[ladder.level].toLowerCase()}` } : null;
}

export interface HouseRows {
  /** Dom w księdze receptur: gdzie rysuje się plan, a przy domu wymiana ściany i rozbiórka. */
  book(state: GameState): Node[];
  /** Domy w oknie stołu projektowego. */
  table(state: GameState): Node[];
}
export function createHouseRows({ button, careful, row, problem, plan, refit: change, demolish, toTable, rafts }: {
  button(key: string, label: string, run: () => void, problem?: Rejection | null): HTMLElement;
  /** Przycisk, który czeka na drugie dotknięcie. */
  careful(key: string, label: string, question: string, run: () => void): HTMLElement;
  row(icon: string, title: string, text: string, needs: Node[], side: Node[], note?: string): Node;
  /** Dlaczego nie wolno tu planować domu. */
  problem(state: GameState): Rejection | null;
  /** Otwiera plan domu o tym numerze, a null zaczyna nowy. */
  plan(index: number | null): void;
  refit(kind: Opening): void;
  demolish(): void;
  toTable(): void;
  /** Czy przy stole projektuje się też tratwy. */
  rafts: boolean;
}): HouseRows {
  return {
    book(s) {
      const house = s.houses[houseNearby(s)], blocked = problem(s), table = atStation(s, "drafting"), all = house ? piecesOf(house.plan).length : 0;
      const side = [...(table ? [button("plans", "Do stołu", toTable)] : []), ...(house && holdsCrowbar(s) ? [careful("raze-house", "Rozbierz", "Na pewno?", demolish)] : [])];
      const about = house ? (house.built.length < all ? "Stań obok i buduj dużym przyciskiem." : "Pokoje, piętra i schody dodasz przy stole projektowym.") : rafts ? "Plan domu i tratwy rysuje się przy stole projektowym: jest w dziale „Warsztaty”." : "Plan domu rysuje się przy stole projektowym. Najpierw go zbuduj.";
      const rows = [row(house ? "🏠" : "📐", house ? `Twój dom ${house.built.length}/${all}` : rafts ? "Dom i tratwa według planu" : "Dom według planu", about, house ? [] : [make("span", table ? "need ok" : "need", `${buildings.drafting.icon} ${buildings.drafting.name}`)], side)];
      const wall = blocked || !house || !s.position ? null : wallBeside(house, s.position);
      if (!house || !wall) return rows;
      const names: Record<Opening, string> = { door: "Wstaw drzwi", window: "Wstaw okno", wall: "Zabuduj" }, choices = (["door", "window", "wall"] as const).filter((kind) => kind !== wall.kind);
      const why = choices.map((kind) => { const no = refit(s, houseNearby(s), wall.level, wall.edge, kind).events.find((e) => e.type === "actionRejected"); return no?.type === "actionRejected" ? no.reason : null; });
      const chips = needsList(pieceType(choices[0]!, materialOf(house.plan)).needs).map(([id, count]) => need(id, ownedNow(s, id), count));
      return [...rows, row("🚪", wall.kind === "wall" ? "Ściana obok ciebie" : wall.kind === "door" ? "Drzwi obok ciebie" : "Okno obok ciebie", "Wymienisz tylko ten kawałek. Wraca połowa materiałów.", chips, choices.map((kind, i) => button(`refit-${kind}`, names[kind], () => change(kind), why[i])), why.every((one) => one === "badPlan") ? "Tego kawałka nie da się zmienić: do domu trzeba mieć którędy wejść, a drabina stoi przy ścianie." : undefined)];
    },
    table(s) {
      const blocked = problem(s);
      return [
        row("🏠", "Nowy dom", "Do czterech poziomów. Postawiony obok innego domu połączy się z nim. W zamkniętym domu śpisz bezpiecznie.", [], [button("house", "Narysuj plan", () => plan(null), blocked)], reason(blocked)),
        ...s.houses.flatMap((house, index) => (canDesign(s, house.place) ? [row("🏠", `Twój dom ${house.built.length}/${piecesOf(house.plan).length}`, `Stoi ${Math.round(Math.hypot(house.place.x - s.position!.x, house.place.z - s.position!.z))} m stąd.`, [], [button(`house-${index}`, "Przebuduj", () => plan(index), blocked)])] : [])),
      ];
    },
  };
}
