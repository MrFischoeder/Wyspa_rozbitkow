import { createConductor, fadeOf, isBattle, nextTake, restOf, type SongId } from "./songs";
import { MUSIC, readVolume, writeVolume } from "./volume";

const files = import.meta.glob<string>("../assets/music/*.mp3", { eager: true, query: "?url", import: "default" });
const urlOf = (file: string) => files[`../assets/music/${file}.mp3`]!;
/** Pusty plik dźwiękowy. iPhone pozwala grać tylko odtwarzaczom włączonym w czasie dotknięcia, więc oba dostają go przy pierwszym. */
const HUSH = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";

export interface Music {
  /** Mówi, co powinno teraz grać. Można wołać w każdej klatce. */
  wish(song: SongId | null): void;
  volume(): number;
  setVolume(to: number): void;
}

/** Muzyka gry. Utwór pobiera się dopiero, gdy ma zagrać, i gra w czasie pobierania. Przy głośności 0 nic się nie pobiera. */
export function createMusic(): Music {
  const conductor = createConductor(), /** Sekundy, na których przerwano utwór: po walce gra dalej od tego miejsca. */ left = new Map<SongId, number>(), /** Która wersja utworu gra albo grała ostatnio. */ take = new Map<SongId, string>();
  let volume = readVolume(MUSIC), context: AudioContext | null = null, master: GainNode | null = null, wanted: SongId | null = null, song: SongId | null = null, deck = 0, rest = 0;
  let decks: { player: HTMLAudioElement; gain: GainNode; song: SongId | null; until: number }[] = [];
  const level = () => MUSIC.loud * volume ** 2, silent = () => volume === 0 || document.hidden || !context;
  const start = (id: SongId) => {
    const one = decks[deck]!, now = context!.currentTime;
    if (one.song !== id) { 
      one.song = id;
      // Przerwany utwór gra dalej tą samą wersją, a każdy nowy dostaje inną.
      if (!left.has(id) || !take.has(id)) take.set(id, nextTake(id, take.get(id), Math.random()));
      one.player.src = urlOf(take.get(id)!);
      one.player.currentTime = left.get(id) ?? 0;
    }
    one.until = Infinity;
    one.gain.gain.cancelScheduledValues(now);
    one.gain.gain.setTargetAtTime(1, now, fadeOf(id) / 3);
    void one.player.play().catch(() => { /* Bez sieci albo przed dotknięciem: `tend` spróbuje jeszcze raz. */ });
  };
  const leave = (to: SongId | null) => {
    const one = decks[deck]!, now = context!.currentTime, fade = fadeOf(to);
    if (one.song) {
      // Każda walka zaczyna się od nowa, inną wersją.
      if (one.player.ended || isBattle(one.song)) left.delete(one.song); else left.set(one.song, one.player.currentTime);
      one.until = now + fade * 1.7; one.gain.gain.cancelScheduledValues(now); one.gain.gain.setTargetAtTime(0, now, fade / 3);
    }
  };
  const tend = (dt: number) => {
    const next = conductor.step(dt, wanted);
    document.body.dataset.music = volume === 0 ? "" : next ?? "";
    if (silent() || context!.state !== "running") return;
    const now = context!.currentTime;
    for (const one of decks) if (one.until <= now) { one.player.pause(); one.song = null; one.until = Infinity; }
    if (next !== song) {
      leave(next);
      song = next;
      rest = 0;
      deck = 1 - deck;
      // Drugi odtwarzacz może jeszcze cichnąć. Skoro jest potrzebny, urywa się od razu.
      const other = decks[deck]!;
      if (other.song && other.song !== song) { other.player.pause(); other.song = null; other.gain.gain.cancelScheduledValues(now); other.gain.gain.value = 0; }
    }
    if (!song) return;
    if (rest > 0) { rest -= dt; return; }
    const one = decks[deck]!;
    if (one.song === song && one.player.ended) { left.delete(song); one.song = null; one.gain.gain.value = 0; rest = restOf(song, Math.random()); return; }
    if (one.song !== song || one.player.paused) start(song);
  };
  const wake = () => {
    if (volume === 0) return;
    if (!context) {
      const Context = window.AudioContext as typeof AudioContext | undefined;
      if (!Context) return;
      const made = context = new Context();
      master = made.createGain();
      master.gain.value = level();
      master.connect(made.destination);
      decks = [0, 1].map(() => {
        const player = new Audio(HUSH), gain = made.createGain();
        gain.gain.value = 0;
        made.createMediaElementSource(player).connect(gain).connect(master!);
        void player.play().catch(() => { /* Uda się przy właściwym utworze. */ });
        return { player, gain, song: null, until: Infinity };
      });
    }
    if (context.state !== "running" && !document.hidden) void context.resume().catch(() => { /* Uda się przy następnym dotknięciu. */ });
  };
  const hush = () => { for (const { player } of decks) player.pause(); void context?.suspend(); };
  for (const type of ["pointerup", "touchend", "click", "keydown"]) window.addEventListener(type, wake, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden) hush(); else if (context) wake(); });
  let last = performance.now();
  setInterval(() => { const now = performance.now(); tend(Math.min(1, (now - last) / 1000)); last = now; }, 200);

  return {
    wish(to) { wanted = to; },
    volume: () => volume,
    setVolume(to) {
      volume = writeVolume(to, MUSIC);
      if (volume === 0) return hush();
      wake();
      master?.gain.setTargetAtTime(level(), context!.currentTime, 0.05);
    },
  };
}
