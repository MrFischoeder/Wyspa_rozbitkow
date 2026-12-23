import { items, type ItemId } from "../game/data/items";
import { needsList, type Needs } from "../game/parts";
import { duration } from "./hud";

/** Pole planu pod palcem. Ułamki mówią, w którym miejscu pola. */
export interface Touch { x: number; y: number }
/** Kształt na planie: nazwa elementu SVG, jego cechy i ewentualny napis. */
export type Draw = (tag: string, attributes: Record<string, string | number>, text?: string) => void;

/** Jeden plan: co na nim widać i co robi dotknięcie. Zasady trzyma `src/game`, a okno i palce ten plik. */
export interface Sheet {
  title: string;
  /** Klasa planszy, która zmienia jej kolory. */
  look: "house" | "raft";
  cols: number;
  rows: number;
  tools: readonly (readonly [id: string, icon: string, name: string])[];
  levels?: readonly string[];
  /** Wybór materiału na cały plan. */
  choices?(): readonly { name: string; icon: string; on: boolean; use(): void }[];
  templates: readonly { name: string; use(): void }[];
  hint(tool: string, level: number): string;
  draw(draw: Draw, level: number, tool: string): void;
  /** Dotknięcie. Zwraca true albo false, gdy palec ma dalej malować to samo na kolejnych polach. */
  press(tool: string, level: number, touch: Touch): boolean | void;
  paint(tool: string, level: number, touch: Touch, on: boolean): void;
  summary(): { needs: Needs; work: number; left: number; problem: string | null; note?: string };
  go: { label: string; run(): void };
  raze?: { label: string; run(): void };
}
export interface Planner {
  isOpen(): boolean;
  open(sheet: Sheet): void;
  close(): void;
}

/** Bok pola i margines w jednostkach rysunku. */
export const CELL = 60, PAD = 14;

/** Tryb planu: rysowanie domu albo tratwy palcem na siatce. */
export function createPlanner(find: (id: string) => HTMLElement, owned: (id: ItemId) => number): Planner {
  const root = find("planner"), board = find("plan-board"), go = find("plan-go") as HTMLButtonElement, raze = find("plan-raze");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("role", "img");
  board.append(svg);
  let sheet: Sheet | null = null, tool = "", level = 0, sure = false, painting: { id: number; on: boolean; last: string } | null = null;

  const choice = (label: string, icon: string, onClick: () => void, id = "") => {
    const made = document.createElement("button");
    made.type = "button";
    made.id = id;
    if (icon) { const mark = document.createElement("span"); mark.textContent = icon; mark.setAttribute("aria-hidden", "true"); made.append(mark); }
    made.append(label);
    made.addEventListener("click", () => { sure = false; onClick(); draw(); });
    return made;
  };
  const put: Draw = (tag, attributes, text) => {
    const made = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, String(value));
    if (text !== undefined) made.textContent = text;
    svg.append(made);
  };

  function draw(): void {
    if (!sheet) return;
    svg.replaceChildren();
    sheet.draw(put, level, tool);
    for (const [id] of sheet.tools) find(`tool-${id}`).setAttribute("aria-pressed", String(id === tool));
    find("plan-options").replaceChildren(...(sheet.choices?.() ?? []).map(({ name, icon, on, use }) => { const made = choice(name, icon, use); made.setAttribute("aria-pressed", String(on)); return made; }));
    sheet.levels?.forEach((_, i) => find(`level-${i}`).setAttribute("aria-pressed", String(i === level)));
    const { needs, work, left, problem, note } = sheet.summary();
    find("plan-hint").textContent = sheet.hint(tool, level);
    find("plan-cost").replaceChildren(...needsList(needs).map(([id, wanted]) => {
      const chip = document.createElement("span"), have = owned(id);
      chip.className = have >= wanted ? "need ok" : "need";
      chip.textContent = `${items[id].icon} ${items[id].name} ${Math.min(have, 999)}/${wanted}`;
      return chip;
    }));
    find("plan-note").textContent = problem ?? [note, left === 0 ? "Wszystko już stoi." : `Czas pracy: ${duration(work)}. Materiały możesz donosić po trochu.`].filter(Boolean).join(" ");
    find("plan-note").classList.toggle("bad", problem !== null);
    go.disabled = problem !== null;
    go.textContent = sheet.go.label;
    raze.hidden = !sheet.raze;
    raze.textContent = sure ? "Na pewno rozebrać?" : sheet.raze?.label ?? "";
    raze.classList.toggle("sure", sure);
  }

  /** Punkt planu pod palcem, w polach. */
  const locate = (e: PointerEvent): Touch => {
    const box = svg.getBoundingClientRect(), scale = (sheet!.cols * CELL + PAD * 2) / box.width;
    return { x: ((e.clientX - box.left) * scale - PAD) / CELL, y: ((e.clientY - box.top) * scale - PAD) / CELL };
  };
  const nameOf = ({ x, y }: Touch) => `${Math.floor(x)},${Math.floor(y)}`;
  svg.addEventListener("pointerdown", (e) => {
    if (painting || !sheet) return;
    sure = false;
    const touch = locate(e), on = sheet.press(tool, level, touch);
    if (typeof on === "boolean") {
      svg.setPointerCapture(e.pointerId);
      painting = { id: e.pointerId, on, last: nameOf(touch) };
    }
    draw();
  });
  svg.addEventListener("pointermove", (e) => {
    if (painting?.id !== e.pointerId || !sheet) return;
    const touch = locate(e), name = nameOf(touch);
    if (name === painting.last) return;
    painting.last = name;
    sheet.paint(tool, level, touch, painting.on);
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
  go.addEventListener("click", () => { close(); sheet?.go.run(); });
  raze.addEventListener("click", () => {
    if (!sure) { sure = true; return draw(); }
    close();
    sheet?.raze?.run();
  });
  return {
    isOpen: () => !root.hidden,
    open(next) {
      sheet = next;
      level = 0;
      tool = next.tools[0]![0];
      sure = false;
      root.className = next.look;
      find("plan-title").textContent = next.title;
      svg.setAttribute("aria-label", next.title);
      svg.setAttribute("viewBox", `0 0 ${next.cols * CELL + PAD * 2} ${next.rows * CELL + PAD * 2}`);
      find("plan-ready").replaceChildren(...next.templates.map(({ name, use }) => choice(name, "", () => { use(); level = 0; })));
      find("plan-tools").replaceChildren(...next.tools.map(([id, icon, name]) => choice(name, icon, () => { tool = id; if (id === "stairs") level = 0; }, `tool-${id}`)));
      find("plan-options").hidden = !next.choices;
      find("plan-levels").hidden = !next.levels;
      find("plan-levels").replaceChildren(...(next.levels ?? []).map((name, i) => choice(name, "", () => { level = i; if (tool === "stairs" && level === 1) tool = "room"; }, `level-${i}`)));
      root.hidden = false;
      root.scrollTop = 0;
      draw();
      find("plan-close").focus({ preventScroll: true });
    },
    close,
  };
}
