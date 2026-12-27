import { createRng } from "../game/rng";

// Konary drzew. Każde drzewo ma własny, losowy układ, który zawsze wynika z jego numeru. Bez Three.js.

/** Wysokość pnia modelu drzewa z dżungli, przed skalowaniem. Korona zaczyna się nad kamerą zza pleców, żeby nie zasłaniała widoku. */
export const TRUNK = 3.6;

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
    height: TRUNK * (0.6 + (0.25 * (i + rng() * 0.9)) / count),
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

export interface Lump {
  /** Miejsce względem środka skały, obrót i wielkość, w miarach modelu. */
  x: number;
  y: number;
  z: number;
  turn: number;
  tilt: number;
  size: number;
}
/** Od jednego do trzech kawałków dokładanych do skały. Nie wystają poza koło, o które opiera się postać. */
export function lumpsOf(rock: number): Lump[] {
  const rng = createRng(rock * 37 + 23), count = 1 + Math.floor(rng() * 3), first = rng() * Math.PI * 2;
  return Array.from({ length: count }, (_, i) => {
    const angle = first + i * 2.4, away = 0.25 + rng() * 0.25;
    return { x: Math.cos(angle) * away, z: Math.sin(angle) * away, y: i === 0 ? 0.12 + rng() * 0.14 : 0, turn: rng() * Math.PI * 2, tilt: (rng() - 0.5) * 0.5, size: 0.6 + rng() * 0.35 };
  });
}

/** Tyle metrów od środka kępy rosną dołożone do niej źdźbła. */
export const MEADOW = 2.1;
/** Płat trawy wokół kępy: od pięciu do jedenastu małych kępek, gęściej przy środku. Miejsca w metrach. */
export function sprigsOf(grass: number): { x: number; z: number; turn: number; size: number }[] {
  const rng = createRng(grass * 41 + 29), count = 5 + Math.floor(rng() * 7);
  return Array.from({ length: count }, () => {
    const angle = rng() * Math.PI * 2, away = MEADOW * rng() ** 0.7;
    return { x: Math.cos(angle) * away, z: Math.sin(angle) * away, turn: rng() * Math.PI * 2, size: 0.5 + rng() * 0.6 };
  });
}

/** Grubość pnia na wysokości piersi w 16 kierunkach, osobno dla kapoka i figowca, w jednostkach modelu. Zero to szczelina między korzeniami. */
const BARK: readonly (readonly number[])[] = [
  [0.26, 0.14, 0.13, 0.15, 0.27, 0.17, 0.16, 0.2, 0.25, 0.23, 0.25, 0.23, 0.22, 0.3, 0.22, 0.22],
  [0, 0, 0.33, 0.33, 0.24, 0.3, 0.49, 0.24, 0.2, 0.2, 0.24, 0.33, 0.36, 0.21, 0.37, 0.3],
];
/** Miejsce na korze drzewa w jednym z 16 kierunków, gdzie może wyrosnąć grzyb. Null, gdy jest tam szczelina. */
export function barkOf(tree: { id: number; x: number; z: number; turn: number; scale: number }, way: number): { x: number; z: number; turn: number } | null {
  const thick = BARK[tree.id % BARK.length]![way]!, turn = tree.turn + (way * Math.PI) / 8, away = thick * tree.scale + 0.05;
  return thick ? { x: tree.x + Math.sin(turn) * away, z: tree.z + Math.cos(turn) * away, turn } : null;
}
