import type { Bus } from "./mix";

/** Głośność w krokach po 10%. Pamięta ją przeglądarka, wspólnie dla obu stron z grą. */
export interface Loudness { key: string; /** Klucz, z którego bierze się głośność, dopóki gracz jej nie zmieni. */ before?: string; start: number; /** Głośność przy 100%. */ loud: number }
export const STEP = 0.1;
/** Kroki, postać i przyroda mają osobne głośności. Kto wcześniej ustawił wspólną, zaczyna z nią wszędzie (`before`). */
export const VOLUMES: Record<Bus, Loudness> = {
  steps: { key: "wyspa-kroki", before: "wyspa-glosnosc", start: 0.7, loud: 1.6 },
  body: { key: "wyspa-glosnosc", start: 0.7, loud: 1.6 },
  nature: { key: "wyspa-natura", before: "wyspa-glosnosc", start: 0.7, loud: 1.6 },
};
/** Muzyka jest osobno i na początku ciszej, żeby nie zagłuszała wyspy. */
export const MUSIC: Loudness = { key: "wyspa-muzyka", start: 0.5, loud: 1.4 };
const tidy = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 10) / 10;
export const readVolume = ({ key, before, start }: Loudness): number => {
  try { const kept = localStorage.getItem(key) ?? (before ? localStorage.getItem(before) : null); return kept === null || !Number.isFinite(Number(kept)) ? start : tidy(Number(kept)); } catch { return start; }
};
export const writeVolume = (value: number, { key }: Loudness): number => {
  const volume = tidy(value);
  try { localStorage.setItem(key, String(volume)); } catch { /* Wybór przepadnie po zamknięciu gry. */ }
  return volume;
};
