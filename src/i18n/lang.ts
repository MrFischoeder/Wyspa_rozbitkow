// Język gry. Teksty w kodzie są po polsku, a tłumaczenia z `en.json` wstawia budowanie strony (`tools/i18n`). Język wybiera krótki skrypt na stronie, zanim wczyta się gra.
// W testach i na serwerze nikt go nie ustawia, więc zostaje polski.

export const isEnglish = (): boolean => Boolean((globalThis as { EN?: boolean }).EN);
/** Zapis liczb i dat w wybranym języku. */
export const locale = (): string => (isEnglish() ? "en-GB" : "pl-PL");
