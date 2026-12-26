import { locale } from "../i18n/lang";
import { type CanoePart, COLS, column, PAGE, deckAt, emptyRaft, fits, raftCost, raftParts, raftPieces, raftProblem, raftTemplates, rowOf, ROWS, setDeck, setStrong, toggleTop, topKinds, traitsOf, floorKind, type DeckKind, type RaftPart, type RaftProblem, type TopKind } from "../game/raftPlan";
import type { Raft, RaftPlan } from "../game/state";
import { CELL, PAD, type Sheet, type Touch } from "./planner";

const hints: Record<Exclude<RaftPart, CanoePart>, string> = {
  deck: "Dotknij pola albo przeciągnij palcem. Dziób jest na górze. Większa tratwa więcej wytrzyma, ale płynie wolniej.",
  bamboo: "Lekki pokład z bambusa. Tratwa płynie szybciej, ale mniej wytrzyma i nie da się jej wzmocnić.",
  shell: "Kadłub z desek i twardego drewna: lekki i najmocniejszy. Liczy się jak mocny pokład. Potrzebna piła.",
  strong: "Twarde drewno i smoła na pokładzie. Na drogę do domu potrzeba 6 takich pól.",
  oar: "Dotknij pola przy lewej albo prawej burcie. Wiosła są tanie, ale słabe.",
  sail: "Dotknij pola pokładu. Żagiel mocno przyspiesza.",
  palmSail: "Dotknij pola pokładu. Żagiel z plecionek jest słabszy od płóciennego i nie wytrzyma oceanu.",
  rudder: "Dotknij pola na rufie, czyli na dole. Ze sterem tratwa dużo lepiej skręca.",
  cabin: "Dotknij pola pokładu. W kajucie dobrze się śpi, na morzu i przy brzegu.",
  engine: "Dotknij pola na rufie. Silnik jest najmocniejszy, ale zużywa paliwo. Jest w bunkrach, a uszkodzony przy dużych wrakach. Potrzebny klucz.",
  chest: "Dotknij pola pokładu. Skrzynia ma 12 miejsc na rzeczy, ale tonie razem z tratwą.",
};
const problems: Record<RaftProblem, string> = {
  tooSmall: "Zaznacz co najmniej 4 pola pokładu albo wybierz gotowy plan.", apart: "Pokład musi być w jednym kawałku.",
  noDrive: "Dodaj wiosło, żagiel albo silnik, inaczej nie popłyniesz.", noHelm: "Zostaw jedno pole bez kajuty, żagla, silnika i skrzyni. Tam stanie sternik.",
};
/** Krótsze napisy na przyciskach. */
const short: Partial<Record<RaftPart, string>> = { deck: "Kłody", bamboo: "Bambus", shell: "Kadłub", strong: "Mocny", palmSail: "Plecionka" };
const parts = ["deck", "bamboo", "shell", "strong", ...topKinds] as const;

export interface RaftActions {
  /** Gotowy plan. Przy przebudowie `raft` to stojąca tratwa. */
  confirm(plan: RaftPlan, raft: Raft | null): void;
  dismantle(): void;
  /** Czy gracz stoi przy tratwie i trzyma łom. Bez niego nie ma przycisku rozbierania. */
  crowbar(): boolean;
}
/** Prędkość dla gracza, w metrach na sekundę. */
export const speedText = (speed: number) => speed.toLocaleString(locale(), { maximumFractionDigits: 1 });

/** Plan tratwy. Zwraca funkcję, która otwiera nowy plan albo przebudowę stojącej tratwy. */
export function raftSheets(actions: RaftActions): (standing: Raft | null) => Sheet {
  let plan = emptyRaft(), raft: Raft | null = null;
  const cellOf = ({ x, y }: Touch, page = 0) => (x < 0 || x >= PAGE ? -1 : deckAt(Math.floor(x) + page * PAGE, Math.floor(y))), at = (n: number) => PAD + n * CELL;
  const set = (tool: string, cell: number, on: boolean) => { if (cell >= 0) plan = tool === "strong" ? setStrong(plan, cell, on) : setDeck(plan, cell, on, tool as DeckKind); };
  return (standing) => {
    if (standing || raft) plan = standing?.plan ?? emptyRaft();
    raft = standing;
    return {
      title: raft ? "Przebudowa tratwy" : "Plan tratwy",
      look: "raft",
      cols: PAGE,
      rows: ROWS,
      // Połączone tratwy są szersze niż ekran, więc plan ma dwie połowy.
      ...(plan.deck.some((cell) => column(cell) >= PAGE) && { levels: ["Lewa połowa", "Prawa połowa"] }),
      tools: parts.map((kind) => [kind, raftParts[kind].icon, short[kind] ?? raftParts[kind].name] as const),
      templates: [...Object.values(raftTemplates).map(({ name, plan: ready }) => ({ name, use: () => { plan = ready; } })), { name: "Wyczyść", use: () => { plan = emptyRaft(); } }],
      hint: (tool) => hints[tool as keyof typeof hints],
      draw(put, page, tool) {
        for (let cell = 0; cell < COLS * ROWS; cell++) {
          if (Math.floor(column(cell) / PAGE) !== page) continue;
          const x = at(column(cell) - page * PAGE), y = at(rowOf(cell)), used = plan.deck.includes(cell), kind = plan.tops[cell];
          put("rect", { x: x + 1, y: y + 1, width: CELL - 2, height: CELL - 2, rx: 4, class: plan.strong.includes(cell) ? "strong" : plan.bamboo?.includes(cell) ? "bamboo" : plan.shell?.includes(cell) ? "shell" : used ? "room" : "empty", "data-cell": cell });
          if (used) for (const i of [1, 2, 3]) put("path", { d: `M${x + i * 15} ${y + 5}V${y + CELL - 5}`, class: "log" });
          // Jasna ramka pokazuje, gdzie wybrana rzecz się zmieści.
          if (used && !kind && topKinds.includes(tool as TopKind) && fits(plan.deck, cell, tool as TopKind)) put("rect", { x: x + 5, y: y + 5, width: CELL - 10, height: CELL - 10, rx: 4, class: "free" });
          if (kind) put("text", { x: x + CELL / 2, y: y + CELL / 2 + 1, class: "top" }, raftParts[kind].icon);
        }
        if (plan.deck.length === 0) put("text", { x: at(PAGE / 2), y: at(0) + CELL / 2, class: "bow" }, "▲ dziób");
      },
      press(now, page, touch) {
        const cell = cellOf(touch, page);
        if (cell < 0) return;
        if (now === "deck" || now === "bamboo" || now === "shell" || now === "strong") {
          if (now === "strong" && !plan.deck.includes(cell)) return;
          // Dotknięcie pola z innego materiału go zmienia, a z tego samego zdejmuje pokład.
          const on = now === "strong" ? !plan.strong.includes(cell) : !plan.deck.includes(cell) || floorKind(plan, cell) !== now;
          set(now, cell, on);
          return on;
        }
        plan = toggleTop(plan, cell, now as TopKind);
      },
      paint: (now, page, touch, on) => set(now, cellOf(touch, page), on),
      summary() {
        const problem = raftProblem(plan), pieces = raftPieces(plan).filter(({ id }) => !raft?.built.includes(id)), { hull, speed, turning } = traitsOf(plan);
        return { ...raftCost(pieces), left: pieces.length, problem: problem && problems[problem], note: `Kadłub ${hull}, prędkość ${speedText(speed)} m/s, ${turning > 1.2 ? "zwrotna" : turning > 0.75 ? "średnio zwrotna" : "skręca powoli"}.` };
      },
      go: { label: raft ? "Zapisz zmiany" : "Wybierz miejsce", run: () => actions.confirm(plan, raft) },
      ...(raft && actions.crowbar() && { raze: { label: "Rozbierz tratwę", run: () => actions.dismantle() } }),
    };
  };
}
