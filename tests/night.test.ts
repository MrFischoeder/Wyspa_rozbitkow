import { describe, expect, it } from "vitest";
import { weathers } from "../src/game/data/weather";
import { endDay } from "../src/game/night";
import { newGame } from "../src/game/state";
import { rollWeather } from "../src/game/weather";
import { eventsOf, game as morning, nearby, seeds } from "./helpers";

/** Noc sprawdzamy od zmroku, żeby nie mieszać jej z głodem z całego dnia. */
const game = (changes: Parameters<typeof morning>[0] = {}) => morning({ minute: 1200, ...changes });

const sheltered = [nearby("shelter")];
/** Nocna utrata z wydarzenia, bo nowy dzień może od razu przynieść deszcz. */
const night = (changes: Parameters<typeof game>[0]) => eventsOf(endDay(game(changes)), "nightPassed")[0];

describe("noc", () => {
  it("kończy się o świcie nowego dnia", () => {
    const result = endDay(game());
    expect(result.state).toMatchObject({ day: 2, minute: 360, hunger: 85 });
    expect(eventsOf(result, "dayStarted")[0]?.day).toBe(2);
  });
  it("wczesne pójście spać nie oszczędza jedzenia", () => {
    expect(endDay(game({ minute: 600 })).state.hunger).toBe(100 - 20 - 15);
  });
  it("schronienie działa tylko wtedy, gdy śpi się obok", () => {
    expect(night({ health: 50, buildings: sheltered, position: { x: 30, z: 0 } })).toMatchObject({ sheltered: false, health: 10 });
    expect(night({ health: 50, buildings: [nearby("shelter", 1)] })).toMatchObject({ sheltered: false, health: 10 });
  });
  it("bez schronienia i ze schronieniem", () => {
    expect(night({ health: 50 })).toMatchObject({ sleptWell: true, health: 10, hungerLost: 15, thirstLost: 20 });
    expect(night({ health: 50, buildings: sheltered })).toMatchObject({ health: 15, hungerLost: 10, thirstLost: 15 });
  });
  it("o dobrym śnie decyduje stan przed nocną utratą, powyżej 30", () => {
    expect(night({ health: 50, hunger: 31, thirst: 31 })).toMatchObject({ sleptWell: true, health: 10 });
    expect(night({ health: 50, hunger: 30 })).toMatchObject({ sleptWell: false, health: 5 });
    expect(night({ health: 50, thirst: 30, buildings: sheltered })).toMatchObject({ sleptWell: false, health: 5 });
  });
  it("głód zabiera 15, a pragnienie 20 zdrowia", () => {
    expect(endDay(game({ health: 50, hunger: 15 })).state.health).toBe(50 + 5 - 15);
    expect(endDay(game({ health: 50, thirst: 20 })).state.health).toBe(50 + 5 - 20);
    expect(endDay(game({ health: 50, hunger: 0, thirst: 0 })).state.health).toBe(50 + 5 - 35);
  });
  it("może zabić i wtedy nowy dzień się nie zaczyna", () => {
    const result = endDay(game({ health: 10, hunger: 0 }));
    expect(result.state).toMatchObject({ health: 0, status: "lost" });
    expect(result.events.at(-1)).toEqual({ type: "gameLost", cause: "hunger" });
    expect(eventsOf(result, "dayStarted")).toHaveLength(0);
  });
});

describe("pogoda (błąd 6)", () => {
  it.each([["sunny", 24, 18], ["cloudy", 20, 15], ["rain", 10, 8], ["storm", 6, 5]] as const)("%s zmienia nocną utratę pragnienia", (weather, open, inside) => {
    expect(night({ weather })?.thirstLost).toBe(open);
    expect(night({ weather, buildings: sheltered })?.thirstLost).toBe(inside);
  });
  it("burza nocą rani tylko bez schronienia", () => {
    expect(endDay(game({ weather: "storm", health: 50 })).state.health).toBe(50);
    expect(endDay(game({ weather: "storm", health: 50, buildings: sheltered })).state.health).toBe(65);
  });
  it("deszcz daje +15 pragnienia raz, na początku dnia", () => {
    let rainy = 0;
    for (const rng of seeds(300)) {
      const result = endDay(game({ rng, thirst: 60 }));
      const rain = result.state.weather === "rain";
      expect(result.state.thirst).toBe(rain ? 55 : 40);
      if (rain) rainy++;
    }
    expect(rainy).toBeGreaterThan(0);
    for (const seed of seeds(300)) expect(newGame(seed).thirst).toBe(100);
  });
  it("trafia się z szansami 60/25/10/5", () => {
    expect(Object.values(weathers).map((w) => w.chance)).toEqual([60, 25, 10, 5]);
    const count = { sunny: 0, cloudy: 0, rain: 0, storm: 0 };
    let rng = 1;
    for (let i = 0; i < 20_000; i++) {
      const roll = rollWeather(rng);
      rng = roll.rng;
      count[roll.weather]++;
    }
    for (const id of ["sunny", "cloudy", "rain", "storm"] as const) {
      expect(Math.abs(count[id] / 200 - weathers[id].chance)).toBeLessThan(1.5);
    }
  });
});
