import type { GameState } from "./state";

// Trzy tryby gry. Wybiera się je raz, przy nowej grze.

/** Łatwy: kolejny rozbitek i wszystkie podpowiedzi. Trudny: kolejny rozbitek bez podpowiedzi. Realistyczny: bez podpowiedzi i jedno życie. */
export const modes = ["easy", "hard", "real"] as const;
export type Mode = (typeof modes)[number];

export const isMode = (value: unknown): value is Mode => modes.includes(value as Mode);

/** Ustawia tryb nowej gry. Kolejnych rozbitków nie ma tylko w realistycznym. */
export function withMode(state: GameState, mode: Mode): GameState {
  const { heirs: _heirs, ...rest } = state;
  return { ...rest, mode, ...(mode === "real" ? {} : { heirs: 0 }) };
}

/** Czy gra podaje graczowi czasy, liczby i zastosowania rzeczy. Gry sprzed wyboru trybu podają je dalej. */
export const tells = ({ mode }: Pick<GameState, "mode">) => mode === undefined || mode === "easy";

export const modeNames: Record<Mode, { icon: string; name: string; about: string }> = {
  easy: { icon: "🏝️", name: "Łatwy", about: "Po śmierci budzi się kolejny rozbitek na tej samej wyspie. Gra podpowiada, do czego służą rzeczy i na ile wystarczą." },
  hard: { icon: "🌴", name: "Trudny", about: "Kolejny rozbitek na tej samej wyspie, ale bez podpowiedzi. Czasy i zastosowania rzeczy trzeba odkryć." },
  real: { icon: "💀", name: "Realistyczny", about: "Bez podpowiedzi i z jednym życiem. Śmierć kasuje ten świat, a następna gra zaczyna się w nowym." },
};
