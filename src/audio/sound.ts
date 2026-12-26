import { VOLUME, readVolume, writeVolume } from "./volume";
import { loops, type Cue, type LoopId, type SoundId } from "./mix";
import pack from "./pack.json";

const files = import.meta.glob<string>("../assets/sounds/*.mp3", { eager: true, query: "?url", import: "default" });
const urlOf = (id: SoundId) => files[`../assets/sounds/${id}.mp3`]!;
/** Tyle dźwięków naraz wystarcza. Kolejne się pomija, żeby telefon nie miał za dużo pracy. */
const CROWD = 14;

export interface Sound {
  /** Puszcza jeden dźwięk. `pan` od -1 (lewo) do 1 (prawo), a `skip` to sekundy, od których zacząć. */
  play(cue: Cue, where?: { gain?: number; pan?: number; skip?: number }): void;
  /** Ustawia głośność tła. Zmiany są płynne. */
  ambient(levels: Record<LoopId, number>): void;
  volume(): number;
  setVolume(to: number): void;
}

/** Dźwięki gry. Przeglądarka pozwala grać dopiero po pierwszym dotknięciu albo klawiszu, więc do tego czasu nic się nie pobiera. */
export function createSound(): Sound {
  let volume = readVolume(), context: AudioContext | null = null, master: GainNode | null = null, playing = 0;
  const buffers = new Map<SoundId, Promise<AudioBuffer | null>>(), ready = new Map<SoundId, AudioBuffer>(), running = new Map<LoopId, { source: AudioBufferSourceNode; gain: GainNode; level: number }>(), last = new Map<SoundId, number>(), since = new Map<SoundId, number>();
  let recent: string[] = [];
  const load = (id: SoundId) => {
    const at = context!;
    if (!buffers.has(id)) buffers.set(id, fetch(urlOf(id)).then((file) => file.arrayBuffer()).then((data) => at.decodeAudioData(data)).then((buffer) => { ready.set(id, buffer); return buffer; }, () => {
      // Bez sieci dźwięku nie ma, ale za jakiś czas warto spróbować jeszcze raz.
      setTimeout(() => buffers.delete(id), 20_000);
      return null;
    }));
  };
  const silence = () => { for (const { source } of running.values()) source.stop(); running.clear(); };
  const wake = () => {
    if (volume === 0) return;
    if (!context) {
      const Context = window.AudioContext as typeof AudioContext | undefined;
      if (!Context) return;
      context = new Context();
      master = context.createGain();
      master.gain.value = VOLUME.loud * volume ** 2;
      // Kilka głośnych dźwięków naraz nie trzeszczy.
      const press = context.createDynamicsCompressor();
      master.connect(press).connect(context.destination);
      for (const id of Object.keys(pack) as SoundId[]) if (!(loops as readonly string[]).includes(id)) load(id);
    }
    if (context.state !== "running" && !document.hidden) void context.resume().catch(() => { /* Uda się przy następnym dotknięciu. */ });
  };
  for (const type of ["pointerup", "touchend", "click", "keydown"]) window.addEventListener(type, wake, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden) void context?.suspend(); else if (context) wake(); });

  return {
    play({ id, gain = 1, rate = 1, after = 0 }, { gain: near = 1, pan = 0, skip = 0 } = {}) {
      const loud = gain * near;
      if (loud < 0.02) return;
      recent = [...recent, id].slice(-8);
      document.body.dataset.sounds = recent.join(" ");
      if (!context || context.state !== "running" || volume === 0 || playing >= CROWD) return;
      const buffer = ready.get(id);
      // Kilka rzeczy zebranych jednym ruchem szeleści raz.
      if (!buffer || context.currentTime - (since.get(id) ?? -1) < 0.08) return;
      since.set(id, context.currentTime);
      const { at, len } = pack[id], before = last.get(id) ?? -1;
      // Nigdy dwa razy z rzędu to samo nagranie, a każde brzmi odrobinę inaczej.
      const pick = at.length === 1 ? 0 : (before + 1 + Math.floor(Math.random() * (at.length - 1))) % at.length, source = context.createBufferSource(), level = context.createGain();
      last.set(id, pick);
      source.buffer = buffer;
      source.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
      level.gain.value = loud;
      if (pan && context.createStereoPanner) { const side = context.createStereoPanner(); side.pan.value = Math.max(-0.8, Math.min(0.8, pan)); source.connect(level).connect(side).connect(master!); } else source.connect(level).connect(master!);
      playing++;
      source.addEventListener("ended", () => { playing--; level.disconnect(); });
      source.start(context.currentTime + after, at[pick]! + skip, len[pick]! - skip);
    },
    ambient(levels) {
      if (!context || context.state !== "running" || volume === 0) return;
      for (const id of loops) {
        const level = levels[id], now = running.get(id);
        if (now) {
          if (level < 0.01 && now.level < 0.01) { now.source.stop(context.currentTime + 3); running.delete(id); continue; }
          if (Math.abs(now.level - level) > 0.004) now.gain.gain.setTargetAtTime(level, context.currentTime, 0.7);
          now.level = level;
          continue;
        }
        if (level < 0.01) continue;
        const buffer = ready.get(id);
        if (!buffer) { load(id); continue; }
        const source = context.createBufferSource(), gain = context.createGain(), { at, len } = pack[id];
        source.buffer = buffer;
        source.loop = true;
        source.loopStart = at[0]!;
        source.loopEnd = at[0]! + len[0]!;
        gain.gain.value = 0;
        gain.gain.setTargetAtTime(level, context.currentTime, 1.2);
        source.connect(gain).connect(master!);
        source.start(0, at[0]! + Math.random() * len[0]!);
        running.set(id, { source, gain, level });
      }
      document.body.dataset.ambient = [...running.keys()].join(" ");
    },
    volume: () => volume,
    setVolume(to) {
      volume = writeVolume(to);
      if (volume === 0) { silence(); void context?.suspend(); return; }
      wake();
      if (context) master!.gain.setTargetAtTime(VOLUME.loud * volume ** 2, context.currentTime, 0.05);
    },
  };
}
