/** Głośność w krokach po 10%. Pamięta ją przeglądarka, wspólnie dla obu stron z grą. */
export const VOLUME = { key: "wyspa-glosnosc", start: 0.7, step: 0.1, /** Głośność przy 100%. */ loud: 1.6 };
const tidy = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 10) / 10;
export const readVolume = (): number => {
  try { const kept = localStorage.getItem(VOLUME.key); return kept === null || !Number.isFinite(Number(kept)) ? VOLUME.start : tidy(Number(kept)); } catch { return VOLUME.start; }
};
export const writeVolume = (value: number): number => {
  const volume = tidy(value);
  try { localStorage.setItem(VOLUME.key, String(volume)); } catch { /* Wybór przepadnie po zamknięciu gry. */ }
  return volume;
};
