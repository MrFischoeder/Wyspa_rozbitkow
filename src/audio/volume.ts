/** Głośność w krokach po 10%. Pamięta ją przeglądarka, wspólnie dla obu stron z grą. */
export interface Loudness { key: string; start: number; /** Głośność przy 100%. */ loud: number }
export const STEP = 0.1;
export const VOLUME: Loudness = { key: "wyspa-glosnosc", start: 0.7, loud: 1.6 };
/** Muzyka jest osobno i na początku ciszej, żeby nie zagłuszała wyspy. */
export const MUSIC: Loudness = { key: "wyspa-muzyka", start: 0.5, loud: 1.4 };
const tidy = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 10) / 10;
export const readVolume = ({ key, start }: Loudness = VOLUME): number => {
  try { const kept = localStorage.getItem(key); return kept === null || !Number.isFinite(Number(kept)) ? start : tidy(Number(kept)); } catch { return start; }
};
export const writeVolume = (value: number, { key }: Loudness = VOLUME): number => {
  const volume = tidy(value);
  try { localStorage.setItem(key, String(volume)); } catch { /* Wybór przepadnie po zamknięciu gry. */ }
  return volume;
};
