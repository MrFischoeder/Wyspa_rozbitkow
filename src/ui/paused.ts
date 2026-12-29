// Wiadomość właściciela przy otwarciu gry. Nie zasłania przycisków, bo dotyk przez nią przechodzi.

/** Tyle sekund wisi napis. */
const LASTS = 30, KEY = "wyspa-paused";
export function showPaused(): void {
  let since = Date.now();
  // „Nowa gra” ładuje stronę od nowa: napis dowisi wtedy resztę swojego czasu.
  try {
    const before = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - before < LASTS * 1000) since = before; else sessionStorage.setItem(KEY, String(since));
  } catch { /* Bez pamięci przeglądarki napis liczy czas od początku. */ }
  const note = document.getElementById("paused")!;
  note.hidden = false;
  setTimeout(() => { note.hidden = true; }, since + LASTS * 1000 - Date.now());
}
