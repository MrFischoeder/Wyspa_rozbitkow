import { items } from "../game/data/items";
import { needsList } from "../game/parts";
import { hasTool, holdsCrowbar } from "../game/effects";
import { CAMP_RANGE } from "../game/data/balance";
import { canDesign, houseNearby } from "../game/house";
import { wants } from "./homes";
import { duration } from "./hud";
import { boatName, builtTraits, canoePlan, isCanoe, raftCost, raftParts, raftPieces, seaworthy } from "../game/raftPlan";
import { boatNearby, missingRaftPieces, nextRaftPieces } from "../game/sailing";
import type { GameState, Raft } from "../game/state";
import { countOwned, type Rejection } from "../game/turn";
import { make, need, reason } from "./grid";

// Wiersze o łodziach w księdze i przy stole projektowym, te same w zwykłej grze i na wspólnej wyspie.

/** Czego brakuje do dokończenia łodzi obok. Przy domu ważniejszy jest dom. */
export function raftLack(state: GameState): string | null {
  const near = houseNearby(state) < 0 ? boatNearby(state) : null, rest = near && !near.boat.crew ? missingRaftPieces(near.boat) : [];
  if (!near || !rest.length || nextRaftPieces(state, near.boat).length) return null;
  const { boat } = near;
  return `🛶 ${boatName(boat)} ${boat.built.length}/${boat.built.length + rest.length}. ${wants(raftCost(rest).needs)}${[...new Set(rest.map(({ kind }) => raftParts[kind].tool))].flatMap((tool) => (tool && countOwned(state, tool) === 0 ? ` Brakuje: ${items[tool].icon} ${items[tool].name.toLowerCase()}.` : [])).join("")}`;
}
/** Co przycisk proponuje przy łodzi: następne części albo wypłynięcie. */
export function raftOffer(state: GameState): { do: "build" | "embark"; boat: Raft; index: number; detail: string } | null {
  const near = boatNearby(state);
  if (!near || Math.hypot(near.boat.x - state.position!.x, near.boat.z - state.position!.z) > CAMP_RANGE - 0.5) return null;
  const next = near.boat.crew ? [] : nextRaftPieces(state, near.boat);
  if (next.length) return { do: "build", ...near, detail: `${raftParts[next[0]!.kind].name}${next.length > 1 ? ` i ${next.length - 1} dalej` : ""} · ${duration(raftCost(next).work)}` };
  return seaworthy(near.boat) ? { do: "embark", ...near, detail: `${boatName(near.boat)} · kadłub ${Math.ceil(near.boat.hull)}` } : null;
}

export interface RaftRows {
  /** Dłubanka: jedyna łódź prosto z księgi, bez planu i bez stołu. */
  canoe(state: GameState): Node;
  /** Przy stole: nowa tratwa i przebudowa tych, które stoją w pobliżu. */
  table(state: GameState): Node[];
  /** Łódź obok gracza: stan, naprawa i rozbiórka. */
  beside(state: GameState): Node[];
}
export function createRaftRows({ button, careful, row, problem, canoe, plan, repair, dismantle }: {
  button(key: string, label: string, run: () => void, problem?: Rejection | null): HTMLElement;
  careful(key: string, label: string, question: string, run: () => void): HTMLElement;
  row(icon: string, title: string, text: string, needs: Node[], side: Node[], note?: string): Node;
  /** Dlaczego nie da się tu teraz zacząć łodzi. */
  problem(state: GameState): Rejection | null;
  /** Wybór miejsca na dłubankę. */
  canoe(): void;
  /** Otwiera plan tratwy o tym numerze, a null zaczyna nowy. */
  plan(index: number | null): void;
  repair(): void;
  dismantle(): void;
}): RaftRows {
  return {
    canoe(s) {
      const no = problem(s);
      return row("🛶", "Dłubanka z pływakiem", "Najprostsza i szybka łódka: wydłubany pień, drugi pień jako pływak na kijach i wiosło. Zabierasz tylko to, co masz przy sobie. W burzę łatwo z niej wypaść.", [...needsList(raftCost(raftPieces(canoePlan)).needs).map(([id, count]) => need(id, countOwned(s, id), count)), make("span", hasTool(s, "axe") ? "need ok" : "need", `${items.axe.icon} ${items.axe.name}`)], [button("canoe", "Wybierz miejsce", canoe, no)], reason(no) || "Miejsce musi być przy samej wodzie.");
    },
    table(s) {
      const no = problem(s);
      return [
        row("🛶", "Nowa tratwa", "Pokład, wiosła, żagle i kajuta. Miejsce musi być przy samej wodzie. Potrzebna siekiera i młotek.", [], [button("raft", "Narysuj plan", () => plan(null), no)], reason(no)),
        ...s.boats.flatMap((raft, index) => (!isCanoe(raft) && !raft.crew && canDesign(s, raft) ? [row("🛶", `Twoja tratwa ${raft.built.length}/${raftPieces(raft.plan).length}`, `Stoi ${Math.round(Math.hypot(raft.x - s.position!.x, raft.z - s.position!.z))} m stąd.`, [], [button(`raft-${index}`, "Przebuduj", () => plan(index), no)])] : [])),
      ];
    },
    beside(s) {
      const near = boatNearby(s);
      if (!near || near.boat.crew) return [];
      const { boat } = near, { hull } = builtTraits(boat), left = missingRaftPieces(boat).length, hurt = boat.hull < hull, wood = countOwned(s, "wood") > 0;
      return [row("🛶", `${boatName(boat)}${left ? ` ${boat.built.length}/${boat.built.length + left}` : ""}`, boat.built.length ? `Stoi obok. Kadłub ${Math.ceil(boat.hull)}/${hull}.` : "Stoi obok. Czeka na materiały.", [], [...(hurt ? [button("repair", "Napraw", repair, wood ? null : "missingItem")] : []), ...(holdsCrowbar(s) ? [careful("raze-raft", "Rozbierz", "Na pewno?", dismantle)] : [])], !hurt ? undefined : wood ? "Naprawa zużywa 1 kłodę." : "Do naprawy brakuje kłody.")];
    },
  };
}
