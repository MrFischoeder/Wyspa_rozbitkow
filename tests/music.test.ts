import { readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createConductor, restOf, songIds, songOf, type Mood, type SongId } from "../src/audio/songs";

const calm: Mood = { place: "land", fight: false, weather: "sunny", dark: false };

it("każdy utwór ma swój plik i żaden nie jest zbyt ciężki na telefon", () => {
  expect(readdirSync("src/assets/music").sort()).toEqual(songIds.map((id) => `${id}.mp3`).sort());
  for (const id of songIds) expect(statSync(`src/assets/music/${id}.mp3`).size, id).toBeLessThan(2_000_000);
});

it("utwór pasuje do tego, co się dzieje", () => {
  const cases: [Partial<Mood>, SongId | null][] = [
    [{}, "day"], [{ dark: true }, "night"], [{ sailing: true }, "sea"], [{ place: "site" }, "ruins"], [{ place: "dive" }, "depths"], [{ weather: "storm", sailing: true }, "disaster"], [{ volcano: true }, "disaster"],
    [{ fight: true, weather: "storm" }, "fight"], [{ place: "site", weather: "storm" }, "ruins"], [{ over: "won", fight: true }, "rescue"], [{ over: "lost" }, null], [{ menu: true, over: "lost" }, "theme"],
  ];
  for (const [mood, song] of cases) expect(songOf({ ...calm, ...mood }), JSON.stringify(mood)).toBe(song);
});

describe("zmiany utworów", () => {
  /** Ile sekund mija, zanim utwór się zmieni. */
  const waits = (from: SongId, to: SongId) => { const one = createConductor(); one.step(0.2, from); let secs = 0; while (one.step(0.2, to) !== to && secs < 60) secs += 0.2; return secs; };
  it("walka wchodzi od razu, a po niej muzyka uspokaja się powoli", () => {
    expect(waits("day", "fight")).toBeLessThan(1);
    expect(waits("fight", "day")).toBeGreaterThan(6);
  });
  it("krótkie wejście do jaskini niczego nie zmienia", () => {
    const one = createConductor();
    one.step(0.2, "day");
    for (let i = 0; i < 10; i++) expect(one.step(0.2, "ruins")).toBe("day");
    for (let i = 0; i < 40; i++) expect(one.step(0.2, "day")).toBe("day");
    expect(waits("day", "ruins")).toBeGreaterThan(2);
  });
  it("menu i ratunek nie czekają", () => { expect(waits("theme", "day")).toBe(0); expect(waits("fight", "rescue")).toBe(0); });
  it("po spokojnym utworze jest dłuższa cisza, a walka gra dalej", () => {
    expect(restOf("day", 0)).toBeGreaterThan(30);
    expect(restOf("fight", 1)).toBeLessThan(10);
  });
});
