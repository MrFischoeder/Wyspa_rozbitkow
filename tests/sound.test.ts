import { existsSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ambience, birdPause, busOf, SEA_REACH, cueOf, doorCue, jobCue, loops, surfaceOf, voiceOf, type Scene, type SoundId } from "../src/audio/mix";
import pack from "../src/audio/pack.json";

const beach: Scene = { place: "land", shore: 8, height: 2, weather: "sunny", dark: false, lush: false, indoors: false, fire: Infinity };
const bare = { armed: false, shielded: false };

describe("pliki dźwięków", () => {
  const ids = Object.keys(pack) as SoundId[];
  it("każdy dźwięk ma plik, a każdy plik swój opis", () => {
    for (const id of ids) expect(existsSync(`src/assets/sounds/${id}.mp3`), id).toBe(true);
    expect(readdirSync("src/assets/sounds").length).toBe(ids.length);
  });
  it("razem ważą mało, żeby telefon szybko je pobrał", () => {
    expect(ids.reduce((sum, id) => sum + statSync(`src/assets/sounds/${id}.mp3`).size, 0)).toBeLessThan(1_700_000);
  });
  it("w pętli grają tylko te z listy tła", () => {
    expect(ids.filter((id) => "loop" in pack[id]).sort()).toEqual([...loops].sort());
    for (const id of ids) expect(pack[id].at.length, id).toBe(pack[id].len.length);
  });
});

describe("tło", () => {
  it("nad morzem słychać fale, a w głębi wyspy cichną", () => {
    expect(ambience(beach).waves).toBeGreaterThan(0.45);
    expect(ambience({ ...beach, shore: SEA_REACH }).waves).toBe(0);
    expect(ambience({ ...beach, shore: 30 }).waves).toBeLessThan(0.15);
  });
  it("w dzień cicho grają cykady, a w nocy grają świerszcze", () => {
    const jungle = { ...beach, shore: 120, lush: true }, day = ambience(jungle), night = ambience({ ...jungle, dark: true });
    expect([day.cicadas > 0, day.night > 0, night.cicadas > 0, night.night > 0]).toEqual([true, false, false, true]);
  });
  it("w liściach szumi zawsze, mocniej przy podmuchu, a cykady są cichsze od liści", () => {
    const jungle = { ...beach, shore: 120, lush: true }, calm = ambience({ ...jungle, gust: 0 }), gusty = ambience({ ...jungle, gust: 1 });
    expect(calm.leaves).toBeGreaterThan(0.1);
    expect(gusty.leaves).toBeGreaterThan(calm.leaves * 2);
    expect(ambience({ ...jungle, buzz: 1 }).cicadas).toBeLessThan(ambience(jungle).leaves);
    expect(birdPause(true)[0]).toBeGreaterThan(10);
  });
  it("w burzę słychać deszcz i sztorm, a pod dachem ciszej", () => {
    const out = ambience({ ...beach, weather: "storm" }), inside = ambience({ ...beach, weather: "storm", indoors: true });
    expect(out.storm).toBeGreaterThan(out.waves);
    expect(inside.rain).toBeLessThan(out.rain);
    expect(inside.storm).toBeLessThan(out.storm);
  });
  it("pod wodą i pod ziemią nie słychać wyspy", () => {
    for (const place of ["dive", "site"] as const) { const { waves, rain, leaves, wind } = ambience({ ...beach, place, weather: "storm" }); expect([waves, rain, leaves, wind]).toEqual([0, 0, 0, 0]); }
  });
  it("ogień słychać tylko z bliska", () => {
    expect(ambience({ ...beach, fire: 1 }).fire).toBeGreaterThan(0.4);
    expect(ambience({ ...beach, fire: 20 }).fire).toBe(0);
  });
  it("żadna głośność nie wychodzi poza zakres", () => {
    for (const weather of ["sunny", "cloudy", "rain", "storm"] as const) for (const shore of [-300, -5, 0, 30, 400]) for (const dark of [true, false]) for (const height of [0, 60])
      for (const level of Object.values(ambience({ ...beach, weather, shore, dark, height, lush: true, fire: 0 }))) { expect(level).toBeGreaterThanOrEqual(0); expect(level).toBeLessThanOrEqual(1); }
  });
});

it("kroki brzmią tak jak podłoże", () => {
  const on = { place: "land", deck: false, above: 0, deep: -2, shore: 100, biome: "jungle" } as const;
  expect(surfaceOf(on)).toBe("stepGrass");
  expect(surfaceOf({ ...on, shore: 5 })).toBe("stepSand");
  expect(surfaceOf({ ...on, deep: 0.3 })).toBe("stepWater");
  expect(surfaceOf({ ...on, deck: true, deep: 0.3 })).toBe("stepWood");
  expect(surfaceOf({ ...on, above: 3 })).toBe("stepStone");
  expect(surfaceOf({ ...on, place: "site" })).toBe("stepStone");
});
it("cios bronią brzmi inaczej niż pięścią, a tarcza zagłusza ranę", () => {
  const hit = { type: "creatureHit", kind: "wildBoar", left: 50 } as const, hurt = { type: "damaged", cause: "wildBoar", amount: 5 } as const;
  expect(cueOf(hit, bare)?.id).toBe("punch");
  expect(cueOf(hit, { ...bare, armed: true })?.id).toBe("blade");
  expect(cueOf(hurt, { ...bare, shielded: true })?.id).toBe("shield");
  expect(cueOf({ ...hurt, cause: "hunger" }, bare)).toBeNull();
});
it("strzał z łuku i rzut włócznią to dwa różne dźwięki", () => {
  expect(cueOf({ type: "shot", itemId: "arrow" }, bare)?.id).toBe("bow");
  expect(cueOf({ type: "shot", itemId: "spear" }, bare)?.id).toBe("swing");
});
it("zwierzęta mają własne głosy, a praca własne odgłosy", () => {
  expect([voiceOf("wildBoar")?.id, voiceOf("viper")?.id, voiceOf("jaguar")?.id, voiceOf("crocodile")?.id, voiceOf("zombie")?.id, voiceOf("crab")]).toEqual(["boar", "snake", "jaguar", "crocodile", "zombie", null]);
  expect([jobCue("axe").id, jobCue("hammer").id, jobCue("pickaxe").id, jobCue("saw").id, jobCue("shovel").id, jobCue("anvil").id, jobCue(null).id]).toEqual(["axe", "hammer", "pick", "saw", "shovel", "anvil", "stepGrass"]);
});
it("zebrana rzecz szeleści, jedzenie chrupie, a woda i leki nie", () => {
  const found = (itemId: "stick" | "water") => cueOf({ type: "itemFound", itemId, quantity: 1 }, bare)?.id, ate = (itemId: "coconut" | "bandage") => cueOf({ type: "consumed", itemId }, bare)?.id;
  expect([found("stick"), found("water"), ate("coconut"), ate("bandage")]).toEqual(["pickup", undefined, "eat", undefined]);
});
it("kanibale krzyczą, gdy wysiądą na brzeg", () => { expect(cueOf({ type: "raidLanded", size: 4 }, bare)?.id).toBe("warcry"); });
it("kroki, postać i przyroda mają osobne głośności", () => {
  expect([busOf("stepSand"), busOf("hammer"), busOf("swing"), busOf("waves"), busOf("birdcall"), busOf("jaguar")]).toEqual(["steps", "body", "body", "nature", "nature", "nature"]);
});
it("drzwi zamykają się głośniej, niż się otwierają, a brama brzmi niżej", () => {
  expect(doorCue("house", false).gain!).toBeGreaterThan(doorCue("house", true).gain!);
  expect(doorCue("gate", false).rate!).toBeLessThan(doorCue("house", false).rate!);
});
