import { isEnglish } from "../i18n/lang";
import { key } from "../i18n/language.json";

/** Przełącza język i wczytuje stronę od nowa, bo teksty wybiera się przy starcie. */
export function switchLanguage(): void {
  try { localStorage.setItem(key, isEnglish() ? "pl" : "en"); } catch { /* Bez pamięci przeglądarki zostaje angielski. */ }
  location.reload();
}

/** Przycisk z nazwą drugiego języka, zapisaną w tym języku. */
export const otherLanguage = (): string => (isEnglish() ? "Polski" : "English");
