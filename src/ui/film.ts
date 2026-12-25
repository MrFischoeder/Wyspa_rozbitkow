import tall from "../assets/film/intro-pion.mp4";
import wide from "../assets/film/intro-poziom.mp4";

/** Podpisy intra: od której sekundy filmu. Długości ujęć są w `tools/film/shots.cjs`. */
export const captions: readonly (readonly [number, string])[] = [
  [0.4, "Na tym morzu statki giną bez śladu."],
  [4.4, "Tylko ciebie oddały fale."],
  [8.5, "Wyspa oddycha dymem."],
  [12.6, "Ktoś mieszkał tu przed tobą."],
  [17.2, "Ktoś mieszka tu nadal."],
  [21.8, "Nie każdy jest przyjacielem."],
  [25.9, "Droga do domu leży na dnie morza."],
  [30.5, "A góra właśnie się budzi."],
];
const SEEN_KEY = "wyspa-rozbitkow-intro";

export interface Film {
  /** Film w tle menu. Za pierwszym razem najpierw całe intro z podpisami, bez menu. */
  start(): void;
  /** Całe intro od początku. */
  replay(): void;
  stop(): void;
  isPlaying(): boolean;
}

/** Intro nagrane z gry. Gdy przeglądarka nie chce go odtworzyć, menu po prostu stoi nad wyspą. */
export function createFilm(onEnd: () => void): Film {
  const root = document.getElementById("menu")!, video = document.getElementById("film") as HTMLVideoElement, line = document.getElementById("film-line")!, skip = document.getElementById("film-skip")!;
  const seen = () => { try { return localStorage.getItem(SEEN_KEY) !== null; } catch { return true; } };
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
  let full = false;
  const finish = () => {
    if (!full) return;
    full = false;
    root.classList.remove("film");
    line.textContent = "";
    skip.hidden = true;
    video.loop = true;
    if (video.ended) void video.play().catch(() => {});
    try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* Bez pamięci przeglądarki intro pokaże się znowu. */ }
    onEnd();
  };
  const play = (whole: boolean) => {
    const source = innerHeight > innerWidth ? tall : wide;
    if (!video.src.endsWith(source)) video.src = source;
    video.muted = true;
    video.hidden = false;
    full = whole;
    video.loop = !whole;
    root.classList.toggle("film", whole);
    skip.hidden = !whole;
    if (whole) video.currentTime = 0;
    // Bez zgody na odtwarzanie nie ma na co czekać.
    video.play().catch(() => { video.hidden = true; finish(); });
  };
  video.addEventListener("playing", () => { root.classList.add("moving"); });
  video.addEventListener("ended", finish);
  video.addEventListener("error", () => { video.hidden = true; root.classList.remove("moving"); finish(); });
  video.addEventListener("timeupdate", () => {
    if (!full) return;
    const now = video.currentTime, at = captions.filter(([since]) => now >= since).length - 1, said = at < 0 || now > (captions[at + 1]?.[0] ?? Infinity) - 0.5 ? "" : captions[at]![1];
    line.classList.toggle("on", said !== "");
    if (said) line.textContent = said;
  });
  skip.addEventListener("click", finish);
  return {
    start() { if (!calm()) play(!seen()); },
    replay() { play(true); },
    stop() { full = false; root.classList.remove("film", "moving"); video.pause(); video.removeAttribute("src"); video.load(); video.hidden = true; skip.hidden = true; line.textContent = ""; },
    isPlaying: () => full,
  };
}
