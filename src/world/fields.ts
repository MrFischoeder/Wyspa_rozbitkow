import type { FieldOptions } from "./field";

/** Próbny heks: Plaża Rozbitków. Morze jest na zachodzie i po obu zachodnich skosach. */
export const startField = (seed: number): FieldOptions => ({ seed, seaSides: [2, 3, 4] });
