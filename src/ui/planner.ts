import type { ItemId } from "../game/data/items";
import { items } from "../game/data/items";
import { allEdges, cellAt, costOf, edgeKind, edgeOf, edgeParts, emptyPlan, GRID, piecesOf, planProblem, setRoom, templates, toggleEdge, toggleStairs, type Level, type PlanProblem } from "../game/plan";
import type { House, HousePlan } from "../game/state";
import { duration } from "./hud";

type Tool = "room" | "wall" | "door" | "window" | "stairs";
const tools: readonly [Tool, string, string][] = [["room", "⬛", "Pokój"], ["wall", "🧱", "Ściana"], ["door", "🚪", "Drzwi"], ["window", "🪟", "Okno"], ["stairs", "🪜", "Schody"]];
const hints: Record<Tool, string> = {
  room: "Dotknij pola albo przeciągnij palcem. Ściany na zewnątrz staną same.",
  wall: "Dotknij krawędzi pola. Drugie dotknięcie usuwa ścianę.",
  door: "Dotknij ściany, w której mają być drzwi.",
  window: "Dotknij ściany, w której ma być okno.",
  stairs: "Dotknij pola na parterze. Kolejne dotknięcia obracają schody. Potrzebują pokoju z przodu i z tyłu.",
};
const problems: Record<PlanProblem, string> = { noRooms: "Zaznacz pokoje albo wybierz gotowy plan.", noDoor: "Do któregoś pokoju nie da się wejść. Dodaj drzwi.", noStairs: "Na piętro nie da się wejść. Dodaj schody albo drzwi." };

export interface PlannerActions {
  owned(id: ItemId): number;
  /** Gotowy plan. Przy przebudowie `house` to stojący dom. */
  confirm(plan: HousePlan, house: House | null): void;
  demolish(): void;
}
export interface Planner {
  isOpen(): boolean;
  open(house: House | null): void;
  close(): void;
}

const CELL = 60, PAD = 14, SIZE = GRID * CELL + PAD * 2;
const svgNode = (tag: string, attributes: Record<string, string | number>) => {
  const made = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, String(value));
  return made;
};

/** Tryb planu: rysowanie domu palcem na siatce. Zasady i poprawność trzyma `plan.ts`. */
export function createPlanner(find: (id: string) => HTMLElement, actions: PlannerActions): Planner {
  const root = find("planner"), board = find("plan-board"), go = find("plan-go") as HTMLButtonElement, raze = find("plan-raze");
  let plan = emptyPlan(), house: House | null = null, tool: Tool = "room", level: Level = 0, sure = false;
  const svg = svgNode("svg", { viewBox: `0 0 ${SIZE} ${SIZE}`, role: "img", "aria-label": "Plan domu" }) as SVGSVGElement;
  board.append(svg);

  const choice = (label: string, icon: string, onClick: () => void) => {
    const made = document.createElement("button");
    made.type = "button";
    if (icon) { const mark = document.createElement("span"); mark.textContent = icon; mark.setAttribute("aria-hidden", "true"); made.append(mark); }
    made.append(label);
    made.addEventListener("click", () => { sure = false; onClick(); draw(); });
    return made;
  };
  const toolButtons = tools.map(([id, icon, name]) => { const made = choice(name, icon, () => { tool = id; if (id === "stairs") level = 0; }); made.id = `tool-${id}`; return made; });
  find("plan-tools").append(...toolButtons);
  const levelButtons = (["Parter", "Piętro"] as const).map((name, i) => { const made = choice(name, "", () => { level = i as Level; if (tool === "stairs" && level === 1) tool = "room"; }); made.id = `level-${i}`; return made; });
  find("plan-levels").append(...levelButtons);
  find("plan-ready").append(...templates.map(({ name, plan: ready }) => choice(name, "", () => { plan = ready; level = 0; })), choice("Wyczyść", "", () => { plan = emptyPlan(); level = 0; }));

  function draw(): void {
    svg.replaceChildren();
    const at = (n: number) => PAD + n * CELL;
    for (let cell = 0; cell < GRID * GRID; cell++) {
      const c = cell % GRID, r = Math.floor(cell / GRID), used = plan.rooms[level].includes(cell), below = level === 1 && plan.rooms[0].includes(cell);
      svg.append(svgNode("rect", { x: at(c) + 1, y: at(r) + 1, width: CELL - 2, height: CELL - 2, rx: 4, class: used ? "room" : below ? "below" : "empty", "data-cell": cell }));
    }
    if (plan.stairs && plan.rooms[level].includes(plan.stairs.cell)) {
      const { cell, way } = plan.stairs, group = svgNode("g", { class: "stairs", transform: `translate(${at(cell % GRID) + CELL / 2} ${at(Math.floor(cell / GRID)) + CELL / 2}) rotate(${way * 90})` });
      for (let i = -2; i <= 2; i++) group.append(svgNode("path", { d: `M-20 ${i * 10}H20` }));
      group.append(svgNode("path", { d: "M0 24V-24M-9 -14L0 -24L9 -14", class: "arrow" }));
      svg.append(group);
    }
    for (const edge of allEdges) {
      const kind = edgeKind(plan, level, edge);
      if (!kind || kind === "open") continue;
      const { across, c, r } = edgeParts(edge), x = at(c), y = at(r), line = (from: number, to: number, className: string) => svg.append(svgNode("path", { d: across ? `M${x + from} ${y}H${x + to}` : `M${x} ${y + from}V${y + to}`, class: className }));
      if (kind === "wall") line(0, CELL, "wall");
      else if (kind === "rail") line(0, CELL, "rail");
      else { line(0, 14, "wall"); line(CELL - 14, CELL, "wall"); line(14, CELL - 14, kind); }
    }
    toolButtons.forEach((made, i) => made.setAttribute("aria-pressed", String(tools[i]![0] === tool)));
    levelButtons.forEach((made, i) => made.setAttribute("aria-pressed", String(i === level)));
    const problem = planProblem(plan), pieces = piecesOf(plan).filter(({ id }) => !house?.built.includes(id)), { needs, minutes } = costOf(pieces);
    find("plan-title").textContent = house ? "Przebudowa domu" : "Plan domu";
    find("plan-hint").textContent = level === 1 && tool === "room" ? "Piętro może stać tylko nad parterem. Zaznacz pola nad jasnym obrysem." : hints[tool];
    find("plan-cost").replaceChildren(...(Object.entries(needs) as [ItemId, number][]).map(([id, wanted]) => {
      const chip = document.createElement("span"), have = actions.owned(id);
      chip.className = have >= wanted ? "need ok" : "need";
      chip.textContent = `${items[id].icon} ${items[id].name} ${Math.min(have, 999)}/${wanted}`;
      return chip;
    }));
    find("plan-note").textContent = problem ? problems[problem] : pieces.length === 0 ? "Wszystko już stoi." : `Czas pracy: ${duration(minutes).replace(/\.$/, "")}. Materiały możesz donosić po trochu.`;
    find("plan-note").classList.toggle("bad", problem !== null);
    go.disabled = problem !== null;
    go.textContent = house ? "Zapisz zmiany" : "Wybierz miejsce";
    raze.hidden = !house;
    raze.textContent = sure ? "Na pewno rozebrać?" : "Rozbierz dom";
    raze.classList.toggle("sure", sure);
  }

  /** Punkt planu pod palcem, w polach. */
  const locate = (e: PointerEvent) => { const box = svg.getBoundingClientRect(), scale = SIZE / box.width; return { x: ((e.clientX - box.left) * scale - PAD) / CELL, y: ((e.clientY - box.top) * scale - PAD) / CELL }; };
  const cellOf = ({ x, y }: { x: number; y: number }) => cellAt(Math.floor(x), Math.floor(y));
  let painting: { id: number; on: boolean; last: number } | null = null;
  svg.addEventListener("pointerdown", (e) => {
    if (painting) return;
    sure = false;
    const p = locate(e), cell = cellOf(p);
    if (tool === "room") {
      if (cell < 0) return;
      svg.setPointerCapture(e.pointerId);
      painting = { id: e.pointerId, on: !plan.rooms[level].includes(cell), last: cell };
      plan = setRoom(plan, level, cell, painting.on);
    } else if (tool === "stairs") {
      if (cell >= 0) plan = toggleStairs(plan, cell);
    } else {
      // Najbliższa krawędź, także gdy palec trafi trochę poza siatkę.
      const x = Math.min(GRID - 0.001, Math.max(0, p.x)), y = Math.min(GRID - 0.001, Math.max(0, p.y)), dx = x % 1, dy = y % 1, near = [dy, 1 - dx, 1 - dy, dx];
      plan = toggleEdge(plan, level, edgeOf(cellAt(Math.floor(x), Math.floor(y)), near.indexOf(Math.min(...near))), tool);
    }
    draw();
  });
  svg.addEventListener("pointermove", (e) => {
    if (painting?.id !== e.pointerId) return;
    const cell = cellOf(locate(e));
    if (cell < 0 || cell === painting.last) return;
    painting.last = cell;
    plan = setRoom(plan, level, cell, painting.on);
    draw();
  });
  for (const type of ["pointerup", "pointercancel"] as const) svg.addEventListener(type, (e) => { if (painting?.id === e.pointerId) painting = null; });

  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    painting = null;
    find("craft-open").focus({ preventScroll: true });
  };
  find("plan-close").addEventListener("click", close);
  window.addEventListener("keydown", (e) => { if (e.code === "Escape") close(); });
  go.addEventListener("click", () => { close(); actions.confirm(plan, house); });
  raze.addEventListener("click", () => {
    if (!sure) { sure = true; return draw(); }
    close();
    actions.demolish();
  });
  return {
    isOpen: () => !root.hidden,
    open(standing) {
      // Niedokończony szkic nowego domu zostaje do następnego otwarcia.
      if (standing || house) plan = standing?.plan ?? emptyPlan();
      house = standing;
      level = 0;
      sure = false;
      root.hidden = false;
      draw();
      find("plan-close").focus({ preventScroll: true });
    },
    close,
  };
}
