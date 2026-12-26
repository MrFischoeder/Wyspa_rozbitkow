import type { BiomeId } from "../game/data/zones";
import type { CreatureId } from "../game/data/creatures";
import type { WeatherId } from "../game/data/weather";
import type { GameEvent } from "../game/effects";
import { isMedicine, items } from "../game/data/items";
import pack from "./pack.json";

/** Co i jak głośno słychać. Same liczby, bez przeglądarki, więc da się to sprawdzić w testach. */
export type SoundId = keyof typeof pack;
export const loops = ["waves", "storm", "wind", "rain", "night", "cave", "fire", "underwater", "birds"] as const satisfies readonly SoundId[];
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
}
const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** Głośność każdej pętli, od 0 do 1. */
export function ambience(scene: Scene): Record<LoopId, number> {
  const { place, shore, height, weather, dark, lush, indoors } = scene, fire = clamp(1 - scene.fire / 14) ** 2 * 0.8;
  const quiet = { waves: 0, storm: 0, wind: 0, rain: 0, night: 0, cave: 0, fire: 0, underwater: 0, birds: 0 };
  if (place === "dive") return { ...quiet, underwater: 0.9 };
  if (place === "site") return { ...quiet, cave: 0.75, fire };
  const wall = indoors ? 0.45 : 1, near = shore < 0 ? 1 : clamp(1 - shore / 85) ** 1.6, bad = weather === "rain" || weather === "storm", gale = weather === "storm";
  return {
    ...quiet,
    waves: near * (gale ? 0.4 : 0.7) * wall,
    storm: gale ? clamp(1 - Math.max(0, shore) / 60) * 0.85 * wall : 0,
    wind: Math.min(0.9, (gale ? 0.75 : weather === "sunny" ? 0.12 : 0.26) + clamp((height - 8) / 26) * 0.45) * wall,
    rain: bad ? (gale ? 0.85 : 0.65) * (indoors ? 0.6 : 1) : 0,
    night: dark && !bad ? 0.6 * (1 - near * 0.5) * wall : 0,
    birds: !dark && !bad && shore > 0 ? (lush ? 0.42 : 0.16) * (1 - near * 0.4) * wall : 0,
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
  shovel: { id: "stepSand", rate: 0.7 }, saw: { id: "stepWood", rate: 1.5, gain: 0.35 }, water: { id: "stepWater", gain: 0.7 },
};
export const jobCue = (job: string | null): Cue => (job && jobCues[job]) || { id: "stepGrass", rate: 0.9, gain: 0.4 };

const voices: Partial<Record<CreatureId, Cue>> = {
  wildBoar: { id: "boar" }, viper: { id: "snake" }, jaguar: { id: "jaguar" }, crocodile: { id: "predator", rate: 0.75 }, monitor: { id: "snake", rate: 0.8 }, zombie: { id: "predator", rate: 0.6 }, mummy: { id: "predator", rate: 0.68 }, giantSpider: { id: "snake", rate: 1.25 },
};
/** Głos stworzenia, które zauważyło gracza. */
export const voiceOf = (kind: CreatureId): Cue | null => voices[kind] ?? null;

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
