import type { WeatherId } from "../game/data/weather";

/** Który utwór gra i kiedy się zmienia. Same zasady, bez przeglądarki. */
export const songIds = ["theme", "day", "night", "ruins", "sea", "depths", "fight", "raid", "disaster", "rescue"] as const;
export type SongId = (typeof songIds)[number];
/** Ile jest wersji utworu, jeśli więcej niż jedna. Pliki to `fight.mp3`, `fight-2.mp3` i tak dalej. */
const takes: Partial<Record<SongId, number>> = { day: 3, fight: 3, raid: 2 };
export const filesOf = (song: SongId): string[] => Array.from({ length: takes[song] ?? 1 }, (_, i) => (i ? `${song}-${i + 1}` : song));
/** Losuje wersję utworu, ale nie tę, która grała ostatnio. */
export function nextTake(song: SongId, last: string | undefined, random: number): string {
  const all = filesOf(song), fresh = all.length > 1 ? all.filter((file) => file !== last) : all;
  return fresh[Math.min(fresh.length - 1, Math.floor(random * fresh.length))]!;
}

/** Co dzieje się wokół gracza. */
export interface Mood {
  place: "land" | "site" | "dive";
  menu?: boolean;
  /** Rozbitek zginął albo wraca do domu. */
  over?: "won" | "lost" | null;
  /** Ktoś groźny widzi gracza. */
  fight: boolean;
  /** Kanibale są na brzegu i gracz ich widzi. */
  raid?: boolean;
  weather: WeatherId;
  /** Wulkan się trzęsie albo wybucha. */
  volcano?: boolean;
  sailing?: boolean;
  dark: boolean;
}
export function songOf({ place, menu, over, fight, raid, weather, volcano, sailing, dark }: Mood): SongId | null {
  if (menu) return "theme";
  if (over) return over === "won" ? "rescue" : null;
  if (raid) return "raid";
  if (fight) return "fight";
  if (place !== "land") return place === "site" ? "ruins" : "depths";
  if (volcano || weather === "storm") return "disaster";
  return sailing ? "sea" : dark ? "night" : "day";
}

/** Walka albo najazd. */
export const isBattle = (song: SongId | null): boolean => song === "fight" || song === "raid";
/** Walka wchodzi od razu i chwilę po niej jeszcze trwa. Inne zmiany czekają, żeby muzyka nie skakała, gdy ktoś chodzi tam i z powrotem przez próg jaskini. */
const PATIENCE = { fight: 0.4, after: 9, calm: 4 };
/** Po spokojnym utworze jest cisza, w której słychać wyspę. Tyle sekund. */
export const REST = { calm: [50, 110], tense: [2, 5] } as const;
export const restOf = (song: SongId, random: number): number => { const [least, most] = isBattle(song) || song === "disaster" || song === "theme" ? REST.tense : REST.calm; return least + (most - least) * random; };
/** Sekundy, przez które jeden utwór przechodzi w drugi. */
export const fadeOf = (to: SongId | null): number => (isBattle(to) ? 1 : 3);

export interface Conductor { step(dt: number, wish: SongId | null): SongId | null }
export function createConductor(): Conductor {
  let playing: SongId | null = null, next: SongId | null = null, waited = 0, began = false;
  return {
    step(dt, wish) {
      if (wish === playing) { waited = 0; next = wish; began = true; return playing; }
      if (wish !== next) { next = wish; waited = 0; }
      waited += dt;
      const wait = !began || playing === "theme" || wish === "theme" || wish === "rescue" || wish === null ? 0 : isBattle(wish) && !(playing === "raid") ? PATIENCE.fight : isBattle(playing) ? PATIENCE.after : PATIENCE.calm;
      if (waited >= wait) { playing = wish; waited = 0; }
      began = true;
      return playing;
    },
  };
}
