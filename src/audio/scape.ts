import type { CreatureId } from "../game/data/creatures";
import type { WeatherId } from "../game/data/weather";
import { windAt } from "../world/wind";
import { ambience, birdPause, jobCue, voiceOf, type Scene, type Surface } from "./mix";
import type { Sound } from "./sound";

interface Point { x: number; z: number }
export interface Moment {
  dt: number;
  player: Point;
  /** Kierunek „w prawo” na ekranie: z której strony coś słychać. */
  right: Point;
  /** Metry przebyte w tej klatce po ziemi. */
  moved: number;
  running: boolean;
  sneaking: boolean;
  /** Postać jest w powietrzu. */
  leaping: boolean;
  swimming: boolean;
  diving: boolean;
  /** Jasność błyskawicy w tej chwili. */
  flash: number;
  weather: WeatherId;
  /** Praca, którą widać: narzędzie, sekundy od początku i czas jednego ruchu. */
  work: { job: string | null; time: number; beat: number } | null;
  surface(): Surface;
  scene(): Scene;
}
/** Jak daleko niesie się dźwięk, w metrach. */
const EARSHOT = 32, STRIDE = { walk: 1.05, run: 1.5 };

/** Łączy to, co dzieje się na mapie, z dźwiękami: kroki, tło, pracę, zwierzęta i grzmoty. Ten sam dla zwykłej gry i wspólnej wyspy. */
export function createScape(sound: Sound) {
  let gone = 0, look = 0, strokes = 0, task = 0, flashed = false, gull = 9, bird = 6, lush = false, wet: boolean | null = null, under = false, /** Ile sekund temu postać była w powietrzu. */ landed = 9, levels: ReturnType<typeof ambience> | null = null, here: Moment | null = null;
  const moods = new WeakMap<object, boolean>();
  const from = (at: Point, reach = EARSHOT) => {
    if (!here) return { gain: 1, pan: 0 };
    const x = at.x - here.player.x, z = at.z - here.player.z, away = Math.hypot(x, z);
    return { gain: Math.max(0, 1 - away / reach) ** 1.5, pan: away < 1 ? 0 : (x * here.right.x + z * here.right.z) / away * Math.min(1, away / 8) };
  };
  return {
    play: sound.play,
    /** Dźwięk z miejsca na mapie. */
    at: (at: Point, cue: Parameters<Sound["play"]>[0], reach?: number, skip?: number) => sound.play(cue, { ...from(at, reach), ...(skip && { skip }) }),
    frame(now: Moment) {
      here = now;
      look -= now.dt;
      if (look <= 0 || !levels) {
        look = 0.4;
        const clock = performance.now() / 1000, scene = { ...now.scene(), gust: windAt(clock, 0).gust, buzz: 0.55 + 0.45 * Math.sin(clock * 0.09) * Math.sin(clock * 0.031 + 1) };
        lush = scene.lush;
        levels = ambience(scene);
        sound.ambient(levels);
        // Mewa odzywa się co jakiś czas nad brzegiem, tylko w dzień i przy ładnej pogodzie.
        if (scene.place === "land" && !scene.dark && scene.shore < 30 && now.weather !== "storm" && now.weather !== "rain" && (gull -= 0.4) < 0) { gull = 14 + Math.random() * 26; sound.play({ id: "gull", gain: 0.3 }, { pan: Math.random() * 1.4 - 0.7 }); }
      }
      // Pojedynczy ptak gdzieś w koronach: za każdym razem inny, z innej strony i z innej odległości. Czasem drugi mu odpowiada.
      if (levels.cicadas > 0 && (bird -= now.dt) < 0) {
        const [least, most] = birdPause(lush), side = Math.random() * 1.6 - 0.8, gain = 0.1 + Math.random() * 0.2;
        bird = least + Math.random() * (most - least);
        sound.play({ id: "birdcall", gain, rate: 0.9 + Math.random() * 0.2 }, { pan: side });
        if (Math.random() < 0.3) sound.play({ id: "birdcall", gain: gain * 0.5, after: 1.8 + Math.random() * 1.5 }, { pan: -side });
      }
      landed = now.leaping ? 0 : landed + now.dt;
      const soaked = now.swimming || now.diving;
      // Skok do wody słychać głośno, a samo wejście i zanurzenie cicho.
      if (wet !== null && soaked && !wet) sound.play({ id: "splash", gain: landed < 0.4 ? 1 : 0.35 });
      else if (wet && soaked && now.diving !== under) sound.play({ id: "splash", gain: 0.3, rate: 0.85 });
      wet = soaked;
      under = now.diving;
      if (!now.leaping && !now.swimming) gone += now.moved;
      if (gone >= (now.running ? STRIDE.run : STRIDE.walk)) { gone = 0; sound.play({ id: now.surface(), gain: now.sneaking ? 0.1 : now.running ? 0.34 : 0.22 }); }
      if (now.work) {
        if (now.work.time < task) strokes = 0;
        task = now.work.time;
        const done = Math.floor(task / now.work.beat);
        if (done > strokes) { strokes = done; sound.play(jobCue(now.work.job)); }
      } else strokes = task = 0;
      // Najpierw błysk, a grzmot dochodzi chwilę później.
      if (now.flash > 0.5 && !flashed) sound.play({ id: "thunder", gain: 0.9, after: 0.7 + Math.random() * 1.6 });
      flashed = now.flash > 0;
    },
    /** Zwierzę warczy raz, gdy zauważy gracza. */
    beasts(list: readonly (Point & { spawn: { kind: CreatureId }; mood: string })[]) {
      for (const one of list) {
        const angry = one.mood === "alert" || one.mood === "chase" || one.mood === "lunge", voice = angry && !moods.get(one) ? voiceOf(one.spawn.kind) : null;
        moods.set(one, angry);
        if (voice) sound.play(voice, from(one));
      }
    },
  };
}
export type Scape = ReturnType<typeof createScape>;
