import { createRng } from "../game/rng";

// Konary drzew. Każde drzewo ma własny, losowy układ, który zawsze wynika z jego numeru. Bez Three.js.

/** Wysokość pnia modelu drzewa z dżungli, przed skalowaniem. */
export const TRUNK = 2.7;

export interface Bough {
  /** Wysokość nad ziemią i długość, w miarach modelu drzewa. */
  height: number;
  length: number;
  /** Strona świata i odchylenie od pionu, w radianach. */
  angle: number;
  lean: number;
}

/** Od trzech do pięciu konarów, rozłożonych wokół pnia tak, żeby nie wyrastały jeden z drugiego. */
export function boughsOf(tree: number): Bough[] {
  const rng = createRng(tree * 31 + 17), count = 3 + Math.floor(rng() * 3), first = rng() * Math.PI * 2;
  return Array.from({ length: count }, (_, i) => ({
    height: TRUNK * (0.4 + (0.42 * (i + rng() * 0.9)) / count),
    length: 0.75 + rng() * 0.75,
    // Złoty kąt rozkłada konary nierówno, ale bez skupisk.
    angle: first + i * 2.4 + (rng() - 0.5) * 0.9,
    lean: 0.85 + rng() * 0.55,
  }));
}
/** Jedne drzewa są wysmukłe, a inne przysadziste. */
export const stretchOf = (tree: number) => 0.82 + createRng(tree * 13 + 5)() * 0.38;

/** Tyle metrów od środka pnia zwisa liana, przy skali 1. */
export const VINE_ARM = 1.7;
