import { allEdges, cellAt, costOf, edgeKind, edgeOf, edgeParts, emptyPlan, GRID, holeAt, houseMaterials, levelNames, isWeaker, materialIds, materialOf, piecesOf, planProblem, setRoom, templates, toggleEdge, toggleRise, withMaterial, type Level, type PlanProblem } from "../game/plan";
import type { House, HousePlan } from "../game/state";
import { CELL, PAD, type Sheet, type Touch } from "./planner";

const hints: Record<string, string> = {
  room: "Dotknij pola albo przeciągnij palcem. Ściany na zewnątrz staną same.",
  wall: "Dotknij krawędzi pola. Drugie dotknięcie usuwa ścianę.",
  door: "Dotknij ściany, w której mają być drzwi.",
  window: "Dotknij ściany, w której ma być okno.",
  stairs: "Dotknij pola. Kolejne dotknięcia obracają schody. Potrzebują pokoju z przodu i z tyłu.",
  ladder: "Dotknij pola przy pełnej ścianie. Drabina zmieści się nawet w najmniejszej wieży.",
};
const problems: Record<PlanProblem, string> = { noRooms: "Zaznacz pokoje albo wybierz gotowy plan.", noDoor: "Do któregoś pokoju nie da się wejść. Dodaj drzwi.", noStairs: "Na piętro nie da się wejść. Dodaj schody, drabinę albo drzwi." };

export interface HouseActions {
  /** Gotowy plan. Przy przebudowie `house` to stojący dom. */
  confirm(plan: HousePlan, house: House | null): void;
  demolish(): void;
  /** Czy gracz stoi przy domu i trzyma łom. Bez niego nie ma przycisku rozbierania. */
  crowbar(): boolean;
}

/** Plan domu. Zwraca funkcję, która otwiera nowy plan albo przebudowę stojącego domu. */
export function houseSheets(actions: HouseActions): (standing: House | null) => Sheet {
  let plan = emptyPlan(), house: House | null = null;
  const cellOf = ({ x, y }: Touch) => cellAt(Math.floor(x), Math.floor(y)), at = (n: number) => PAD + n * CELL;
  return (standing) => {
    // Niedokończony szkic nowego domu zostaje do następnego otwarcia.
    if (standing || house) plan = standing?.plan ?? emptyPlan();
    house = standing;
    return {
      title: house ? "Przebudowa domu" : "Plan domu",
      look: "house",
      cols: GRID,
      rows: GRID,
      tools: [["room", "⬛", "Pokój"], ["wall", "🧱", "Ściana"], ["door", "🚪", "Drzwi"], ["window", "🪟", "Okno"], ["stairs", "📶", "Schody"], ["ladder", "🪜", "Drabina"]],
      levels: levelNames,
      choices: () => materialIds.map((id) => ({ ...houseMaterials[id], on: materialOf(plan) === id, use: () => { plan = withMaterial(plan, id); } })),
      templates: [...templates.map(({ name, plan: ready }) => ({ name, use: () => { plan = withMaterial(ready, materialOf(plan)); } })), { name: "Wyczyść", use: () => { plan = withMaterial(emptyPlan(), materialOf(plan)); } }],
      hint: (tool, level) => (level > 0 && tool === "room" ? "Piętro może stać tylko nad niższym poziomem. Zaznacz pola nad jasnym obrysem." : hints[tool]!),
      draw(put, floor) {
        const level = floor as Level;
        for (let cell = 0; cell < GRID * GRID; cell++) {
          const c = cell % GRID, r = Math.floor(cell / GRID), used = plan.rooms[level].includes(cell), below = level > 0 && plan.rooms[(level - 1) as Level].includes(cell);
          put("rect", { x: at(c) + 1, y: at(r) + 1, width: CELL - 2, height: CELL - 2, rx: 4, class: used ? "room" : below ? "below" : "empty", "data-cell": cell });
        }
        const mark = (cell: number, way: number) => `translate(${at(cell % GRID) + CELL / 2} ${at(Math.floor(cell / GRID)) + CELL / 2}) rotate(${way * 90})`;
        for (const rise of [plan.stairs[level], holeAt(plan, level)]) if (rise && !rise.ladder) {
          const transform = mark(rise.cell, rise.way);
          for (let i = -2; i <= 2; i++) put("path", { d: `M-20 ${i * 10}H20`, transform, class: "step" });
          put("path", { d: "M0 24V-24M-9 -14L0 -24L9 -14", transform, class: "arrow" });
        }
        const up = plan.stairs[level], down = level > 0 ? plan.stairs[(level - 1) as Level] : null;
        if (down?.ladder) put("path", { d: "M-11 -24H11V-10H-11Z", transform: mark(down.cell, down.way), class: "step" });
        if (up?.ladder) put("path", { d: "M-9 -25V-7M9 -25V-7M-9 -21H9M-9 -16H9M-9 -11H9", transform: mark(up.cell, up.way), class: "arrow" });
        for (const edge of allEdges) {
          const kind = edgeKind(plan, level, edge);
          if (!kind || kind === "open") continue;
          const { across, c, r } = edgeParts(edge), x = at(c), y = at(r), line = (from: number, to: number, className: string) => put("path", { d: across ? `M${x + from} ${y}H${x + to}` : `M${x} ${y + from}V${y + to}`, class: className });
          if (kind === "wall") line(0, CELL, "wall");
          else if (kind === "rail") line(0, CELL, "rail");
          else { line(0, 14, "wall"); line(CELL - 14, CELL, "wall"); line(14, CELL - 14, kind); }
        }
      },
      press(tool, floor, touch) {
        const level = floor as Level, cell = cellOf(touch);
        if (tool === "room") {
          if (cell < 0) return;
          const on = !plan.rooms[level].includes(cell);
          plan = setRoom(plan, level, cell, on);
          return on;
        }
        if (tool === "stairs" || tool === "ladder") {
          if (cell >= 0) plan = toggleRise(plan, level, cell, tool === "ladder");
          return;
        }
        // Najbliższa krawędź, także gdy palec trafi trochę poza siatkę.
        const x = Math.min(GRID - 0.001, Math.max(0, touch.x)), y = Math.min(GRID - 0.001, Math.max(0, touch.y)), dx = x % 1, dy = y % 1, near = [dy, 1 - dx, 1 - dy, dx];
        plan = toggleEdge(plan, level, edgeOf(cellAt(Math.floor(x), Math.floor(y)), near.indexOf(Math.min(...near))), tool as "wall" | "door" | "window");
      },
      paint(_, level, touch, on) { const cell = cellOf(touch); if (cell >= 0) plan = setRoom(plan, level as Level, cell, on); },
      summary() {
        const problem = planProblem(plan), material = materialOf(plan);
        // Do wymiany idzie też to, co stoi ze słabszego materiału.
        const pieces = piecesOf(plan).filter((piece) => !house?.built.includes(piece.id) || isWeaker({ ...house, plan }, piece));
        return { ...costOf(pieces, material), note: houseMaterials[material].about, left: pieces.length, problem: problem && problems[problem] };
      },
      go: { label: house ? "Zapisz zmiany" : "Wybierz miejsce", run: () => actions.confirm(plan, house) },
      ...(house && actions.crowbar() && { raze: { label: "Rozbierz dom", run: () => actions.demolish() } }),
    };
  };
}
