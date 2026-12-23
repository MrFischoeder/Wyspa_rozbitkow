import type { CreatureId } from "./data/creatures";
import type { NodeKind } from "./data/nodes";
import { HEART, pageHere, pageIds, pages, type PageId } from "./data/story";
import type { Rejection, TurnResult } from "./effects";
import type { GameState } from "./state";
import { takeTurn } from "./turn";

// Dziennik i Serce Góry. Znaleziska nie zajmują miejsca w plecaku i nie da się ich zgubić, a dziennik przechodzi na następnego rozbitka.

/** Zapisuje znalezioną stronę. Rzecz z mapy zdejmuje `gather`. */
export function takePage(turn: TurnResult, kind: NodeKind, zone: number): void {
  const page = pageHere(kind, { site: turn.state.site, zone }, turn.state.journal);
  if (!page) return;
  const before = canTranslate(turn.state);
  turn.state.journal = [...turn.state.journal, page];
  turn.events.push({ type: "pageFound", page });
  if (!before && canTranslate(turn.state)) turn.events.push({ type: "tabletsRead" });
}

const knows = ({ journal }: Pick<GameState, "journal">, id: PageId) => journal.includes(id);
/** Oba słowniki razem: tablice da się przeczytać po polsku. */
const canTranslate = (state: Pick<GameState, "journal">) => knows(state, "helenaBook") && knows(state, "friarBook");

/** Jak gracz widzi stronę: po polsku, po hiszpańsku albo tylko jako znaki. */
export function readPage(state: Pick<GameState, "journal">, id: PageId): { language: "polish" | "spanish" | "signs"; text: string } {
  const { text, spanish, carved } = pages[id];
  if (carved && !knows(state, "friarBook")) return { language: "signs", text: signs(text) };
  if (spanish && !knows(state, "helenaBook")) return { language: "spanish", text: spanish };
  return { language: "polish", text };
}
const SIGNS = [..."◬◉◐▽△◇◈☼≈∩∪◫▣◍◒⊕⊗◭"];
/** Każde słowo to zawsze ten sam znak, jak w słowniku brata Tomása. */
const signs = (text: string) => text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean).map((word) => SIGNS[[...word].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)!) % 9973, 7) % SIGNS.length]).join(" ");

/** Sejf otwiera tylko ten, kto zna szyfr. */
export const safeProblem = (state: GameState): Rejection | null => (knows(state, HEART.code) ? null : "needsCode");
export function takeHeart(turn: TurnResult): void {
  turn.state.heart = "carried";
  turn.events.push({ type: "heartFound" });
}

export const HEART_WORK = 30;
/** Oddaje Serce górze i kończy erupcje. Że gracz stoi na brzegu krateru, sprawdza `main.ts`, bo zasady nie znają kształtu terenu. */
export function returnHeart(state: GameState): TurnResult {
  return takeTurn(state, { work: HEART_WORK, effort: "light" }, (turn) => {
    if (state.heart !== "carried" || state.zone !== HEART.zone || state.site !== null || state.sailing !== null || state.swimming) return "notHere";
    turn.state.heart = "returned";
    delete turn.state.volcano;
    turn.events.push({ type: "heartReturned" });
  });
}

const undead: readonly CreatureId[] = ["skeleton", "zombie", "mummy"];
/** Po oddaniu Serca zmarli odpoczywają. */
export const isAtRest = (state: Pick<GameState, "heart">, kind: CreatureId) => state.heart === "returned" && undead.includes(kind);

/** Zdanie do napisu końcowego: ile z prawdy o wyspach poznał gracz. */
export function truth(state: GameState): string {
  if (state.heart === "returned") return "Serce wróciło do góry, a zmarli odpoczywają.";
  if (state.heart === "carried") return "Serce Góry płynie z tobą. Za plecami drży ziemia.";
  const known = state.journal.length;
  return known === pageIds.length ? "Znasz całą prawdę o wyspach, ale Serce Góry dalej leży w sejfie." : known > 0 ? `Tajemnica wysp: ${known} z ${pageIds.length} stron dziennika.` : "";
}
