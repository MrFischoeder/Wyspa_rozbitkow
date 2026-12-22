/** Generator liczb losowych z ziarnem. Stan to zwykła liczba, więc da się go zapisać razem z grą. */
export interface RngResult {
  /** Wartość z przedziału [0, 1). */
  value: number;
  /** Stan do przekazania w następnym wywołaniu. */
  state: number;
}

/** Jeden krok algorytmu mulberry32. Czysta funkcja: ten sam stan daje ten sam wynik. */
export function nextRandom(state: number): RngResult {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state: next };
}

/** Wygodna wersja dla generatorów świata i modeli, które nie zapisują stanu. */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    const result = nextRandom(state);
    state = result.state;
    return result.value;
  };
}
