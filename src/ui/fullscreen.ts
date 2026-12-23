/** Pełny ekran na telefonie. Przeglądarka pozwala na niego dopiero po dotknięciu, więc włącza go pierwsze dotknięcie gry. */
export function goFullscreen(hint: (text: string) => void): void {
  const root = document.documentElement;
  if (!document.fullscreenEnabled || !root.requestFullscreen) {
    // iPhone nie daje stronom pełnego ekranu. Ma go tylko gra dodana do ekranu początkowego.
    if (/iPhone/.test(navigator.userAgent) && !window.matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches) hint("📱 Pełny ekran na iPhonie: Udostępnij, a potem „Do ekranu początkowego”.");
    return;
  }
  /** Gracz sam wyszedł z pełnego ekranu. Wraca on dopiero, gdy gracz wróci do gry z innej aplikacji. */
  let left = false;
  document.addEventListener("fullscreenchange", () => { left = !document.fullscreenElement; });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) left = false; });
  window.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "touch" || left || document.fullscreenElement) return;
    root.requestFullscreen({ navigationUI: "hide" }).catch(() => { /* Przeglądarka odmówiła, więc gra działa dalej w zwykłym oknie. */ });
  }, true);
}
