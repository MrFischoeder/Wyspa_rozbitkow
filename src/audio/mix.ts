import type { BiomeId } from "../game/data/zones";
import type { CreatureId } from "../game/data/creatures";
import type { WeatherId } from "../game/data/weather";
import type { GameEvent } from "../game/effects";
import { isMedicine, items } from "../game/data/items";
import pack from "./pack.json";

/** Co i jak głośno słychać. Same liczby, bez przeglądarki, więc da się to sprawdzić w testach. */
export type SoundId = keyof typeof pack;
export const loops = ["waves", "storm", "wind", "rain", "night", "cave", "fire", "underwater", "leaves", "cicadas"] as const satisfies readonly SoundId[];
export type LoopId = (typeof loops)[number];
export type ShotId = Exclude<SoundId, LoopId>;
export interface Cue { id: ShotId; gain?: number; /** Szybkość odtwarzania: poniżej 1 niżej i wolniej. */ rate?: number; /** Opóźnienie w sekundach. */ after?: number }

/** Otoczenie gracza, z którego składa się tło. */
export interface Scene {
  place: "land" | "site" | "dive";
  /** Odległość od brzegu, na morzu ujemna. */
  shore: number;
  /** Wysokość nad morzem. */
  height: number;
  weather: WeatherId;
  dark: boolean;
  /** Rośnie tu dżungla. */
  lush: boolean;
  indoors: boolean;
  /** Metry do najbliższego płonącego ognia. */
  fire: number;
  /** Podmuch wiatru od 0 do 1, ten sam, który porusza liśćmi. */
  gust?: number;
  /** Owady raz grają głośniej, raz prawie milkną: od 0 do 1. */
  buzz?: number;
}
/** Tyle metrów w głąb lądu słychać fale. */
export const SEA_REACH = 50;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** Kto ma własną głośność w menu: kroki, postać i jej praca, przyroda. */
export type Bus = "steps" | "body" | "nature";
const natural: ReadonlySet<SoundId> = new Set<SoundId>([...loops, "gull", "birdcall", "thunder", "boar", "snake", "jaguar", "predator", "crocodile", "zombie"]);
export const busOf = (id: SoundId): Bus => (id.startsWith("step") ? "steps" : natural.has(id) ? "nature" : "body");
/** Co ile sekund odzywa się ptak: od, do. W dżungli częściej, ale i tak rzadko. */
export const birdPause = (lush: boolean): readonly [number, number] => (lush ? [16, 42] : [35, 80]);
/** Głośność każdej pętli, od 0 do 1. */
export function ambience(scene: Scene): Record<LoopId, number> {
  const { place, shore, height, weather, dark, lush, indoors, gust = 0.5, buzz = 0.5 } = scene, fire = clamp(1 - scene.fire / 14) ** 2 * 0.8;
  const quiet = { waves: 0, storm: 0, wind: 0, rain: 0, night: 0, cave: 0, fire: 0, underwater: 0, leaves: 0, cicadas: 0 };
  if (place === "dive") return { ...quiet, underwater: 0.9 };
  if (place === "site") return { ...quiet, cave: 0.75, fire };
  const wall = indoors ? 0.45 : 1, near = shore < 0 ? 1 : clamp(1 - shore / SEA_REACH) ** 2, bad = weather === "rain" || weather === "storm", gale = weather === "storm";
  return {
    ...quiet,
    waves: near * (gale ? 0.4 : 0.7) * wall,
    storm: gale ? clamp(1 - Math.max(0, shore) / 60) * 0.85 * wall : 0,
    wind: Math.min(0.9, (gale ? 0.75 : weather === "sunny" ? 0.05 : 0.16) + clamp((height - 8) / 26) * 0.45) * wall,
    rain: bad ? (gale ? 0.85 : 0.65) * (indoors ? 0.6 : 1) : 0,
    night: dark && !bad ? (0.32 + 0.2 * buzz) * (1 - near * 0.5) * wall : 0,
    leaves: shore > 0 ? (lush ? 0.34 : 0.17) * (weather === "sunny" ? 1 : weather === "storm" ? 1.7 : 1.3) * (0.45 + 0.9 * gust) * (1 - near * 0.5) * wall : 0,
    cicadas: !dark && !bad && shore > 0 ? (lush ? 0.16 : 0.06) * buzz * (1 - near * 0.7) * wall : 0,
    fire,
  };
}

export type Surface = "stepSand" | "stepGrass" | "stepStone" | "stepWood" | "stepWater";
/** Po czym idzie postać. `deck` to deski pod nogami, `above` to metry nad gruntem (mur albo ruiny), a `deep` głębokość wody. */
export function surfaceOf({ place, deck, above, deep, shore, biome }: { place: Scene["place"]; deck: boolean; above: number; deep: number; shore: number; biome: BiomeId }): Surface {
  if (deck) return "stepWood";
  if (deep > 0.06) return "stepWater";
  if (place === "site" || above > 0.15) return "stepStone";
  if (biome === "beach" ? shore < 45 : shore < 14) return "stepSand";
  return biome === "mountains" || biome === "volcano" ? "stepStone" : "stepGrass";
}

/** Dźwięk jednego ruchu przy pracy. Praca samymi rękami szeleści. */
const jobCues: Record<string, Cue> = {
  axe: { id: "axe" }, split: { id: "axe", rate: 0.92 }, hammer: { id: "hammer", gain: 0.8 }, pickaxe: { id: "pick" }, sledge: { id: "pick", rate: 0.85 }, crowbar: { id: "pick", rate: 1.2, gain: 0.5 },
  shovel: { id: "shovel", gain: 0.8 }, saw: { id: "saw", gain: 0.6 }, anvil: { id: "anvil", gain: 0.6 }, water: { id: "stepWater", gain: 0.7 },
};
export const jobCue = (job: string | null): Cue => (job && jobCues[job]) || { id: "stepGrass", rate: 0.9, gain: 0.4 };

const voices: Partial<Record<CreatureId, Cue>> = {
  wildBoar: { id: "boar" }, viper: { id: "snake" }, jaguar: { id: "jaguar" }, crocodile: { id: "crocodile" }, monitor: { id: "snake", rate: 0.8 }, zombie: { id: "zombie" }, mummy: { id: "zombie", rate: 0.82 }, giantSpider: { id: "snake", rate: 1.25 },
};
/** Głos stworzenia, które zauważyło gracza. */
export const voiceOf = (kind: CreatureId): Cue | null => voices[kind] ?? null;

/** Skrzydło drzwi albo bramy: otwiera się lekko, a zamyka mocnym stukiem. */
export const doorCue = (kind: "house" | "gate" | "hatch", opens: boolean): Cue => ({ id: "door", gain: opens ? 0.35 : 0.7, rate: (kind === "gate" ? 0.8 : kind === "hatch" ? 0.7 : 1) * (opens ? 1.15 : 1) });

/** Co słychać przy zdarzeniu. `armed`: gracz ma broń w ręce, `shielded`: tarczę. */
export function cueOf(event: GameEvent, { armed, shielded }: { armed: boolean; shielded: boolean }): Cue | null {
  switch (event.type) {
    case "creatureHit": case "creatureSlain": return armed ? { id: "blade", after: 0.12 } : { id: "punch", after: 0.12 };
    case "damaged": return event.cause in voices || event.cause === "skeleton" || event.cause === "warrior" || event.cause === "cannibal" || event.cause === "cannibalBrute" ? (shielded ? { id: "shield" } : { id: "punch", rate: 0.85 }) : event.cause === "eruption" ? { id: "rock" } : null;
    case "shot": return event.itemId === "spear" || !/arrow|bolt|harpoon/i.test(event.itemId) ? { id: "swing" } : { id: "bow" };
    case "boxOpened": return { id: "chest" };
    case "attacked": case "attackAvoided": return { id: event.animal === "panther" ? "jaguar" : "boar", gain: event.type === "attacked" ? 1 : 0.4 };
    case "tremor": case "eruptionStarted": return { id: "thunder", rate: 0.5 };
    case "houseStruck": return { id: "rock" };
    case "capsized": return { id: "splash" };
    case "buildingBuilt": case "storeBuilt": case "housePiecesBuilt": case "raftPiecesBuilt": return { id: "hammer" };
    // Woda i sok z drzewa nie szeleszczą w plecaku.
    case "itemFound": return event.itemId === "water" || event.itemId === "dirtyWater" || event.itemId === "latex" ? null : { id: "pickup", gain: 0.45 };
    case "consumed": return items[event.itemId].restores?.hunger && !isMedicine(event.itemId) ? { id: "eat", gain: 0.7 } : null;
    case "raidLanded": return { id: "warcry", gain: 0.55 };
    case "buildingFolded": return { id: "chest", rate: 0.9 };
    default: return null;
  }
}
