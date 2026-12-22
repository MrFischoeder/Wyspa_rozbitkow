import { describe, expect, it } from "vitest";
import { weathers } from "../src/game/data/weather";
import { gather } from "../src/game/actions";
import { gatherNodes } from "../src/game/data/nodes";
import { animals } from "../src/game/data/animals";
import { endDay, nightRisk } from "../src/game/night";
import { newGame } from "../src/game/state";
import { rollWeather } from "../src/game/weather";
import { eventsOf, game as morning, nearby, seeds } from "./helpers";

/** Noc sprawdzamy od zmroku, żeby nie mieszać jej z głodem z całego dnia. */
const evening = (changes: Parameters<typeof morning>[0] = {}) => morning({ minute: 1200, ...changes });
/** Losowość, przy której żadne zwierzę nie podchodzi, żeby atak nie mieszał się do pozostałych zasad. */
const quiet = seeds(100).find((rng) => endDay(evening({ rng, zone: 1 })).events.every((e) => e.type !== "attacked"))!;
const game = (changes: Parameters<typeof morning>[0] = {}) => evening({ rng: quiet, ...changes });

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
    expect(endDay(game({ minute: 600 })).state.hunger).toBe(100 - 40 - 15);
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
  it("głód zabiera 25, a pragnienie 20 zdrowia", () => {
    expect(endDay(game({ health: 50, hunger: 15 })).state.health).toBe(50 + 5 - 25);
    expect(endDay(game({ health: 50, thirst: 20 })).state.health).toBe(50 + 5 - 20);
    expect(endDay(game({ health: 50, hunger: 0, thirst: 0 })).state.health).toBe(50 + 5 - 45);
  });
  it("może zabić i wtedy nowy dzień się nie zaczyna", () => {
    const result = endDay(game({ health: 10, hunger: 0 }));
    expect(result.state).toMatchObject({ health: 0, status: "lost" });
    expect(result.events.at(-1)).toEqual({ type: "gameLost", cause: "hunger" });
    expect(eventsOf(result, "dayStarted")).toHaveLength(0);
  });
});

describe("jedzenie po nocy", () => {
  it("świeże ryby i jagody się psują, a kokosy i gotowane ryby nie", () => {
    const result = endDay(game({ inventory: [{ id: "fish", quantity: 2 }, { id: "berries", quantity: 3 }, { id: "coconut", quantity: 1 }, { id: "cookedFish", quantity: 1 }] }));
    expect(result.state.inventory).toEqual([{ id: "coconut", quantity: 1 }, { id: "cookedFish", quantity: 1 }]);
    expect(eventsOf(result, "foodSpoiled").map((e) => [e.itemId, e.quantity])).toEqual([["fish", 2], ["berries", 3]]);
  });
  it("zebrane jedzenie odrasta w swoim dniu, a drewno nie", () => {
    const picked = gather(gather(morning({ rng: quiet }), { id: 4, kind: "coconut" }).state, { id: 7, kind: "driftwood" }).state;
    let state = { ...picked, hunger: 100, thirst: 100 };
    for (let day = 2; day <= 1 + gatherNodes.coconut.regrowDays!; day++) {
      expect(state.gathered[0]).toEqual([4, 7]);
      const result = endDay({ ...state, health: 100, hunger: 100, thirst: 100, zone: 1, rng: quiet });
      state = result.state;
      expect(eventsOf(result, "foodRegrown")).toEqual(day <= gatherNodes.coconut.regrowDays! ? [] : [{ type: "foodRegrown", zones: [0] }]);
    }
    expect(state.gathered[0]).toEqual([7]);
    expect(state.regrowing).toEqual([]);
  });
});

describe("nocne ataki", () => {
  const camp = { none: [], shelter: [nearby("shelter")], campfire: [nearby("campfire")], both: [nearby("shelter"), nearby("campfire")] };
  /** Udział nocy z atakiem w procentach oraz rany. */
  const measure = (zone: number, protection: keyof typeof camp) => {
    const nights = seeds(4000).map((rng) => endDay(evening({ rng, zone, buildings: camp[protection].map((b) => ({ ...b, zone })) })));
    const attacks = nights.flatMap((n) => eventsOf(n, "attacked"));
    return { percent: attacks.length / 40, wounds: attacks.map((a) => a.amount), animals: new Set(attacks.map((a) => a.animal)), avoided: nights.flatMap((n) => eventsOf(n, "attackAvoided")).length / 40 };
  };
  it.each([[0, "none"], [0, "shelter"], [0, "campfire"], [1, "none"], [1, "shelter"], [1, "campfire"]] as const)("na heksie %i z ochroną %s szansa zgadza się z ostrzeżeniem", (zone, protection) => {
    const { chance, animal } = nightRisk(evening({ zone, buildings: camp[protection].map((b) => ({ ...b, zone })) }));
    const { percent, wounds, animals: seen } = measure(zone, protection);
    expect(Math.abs(percent - chance)).toBeLessThan(3);
    expect([...seen]).toEqual([animal]);
    const half = protection === "shelter" ? 0.5 : 1;
    expect(Math.min(...wounds)).toBe(Math.round(animals[animal].minDamage * half));
    expect(Math.max(...wounds)).toBe(Math.round(animals[animal].maxDamage * half));
  });
  it("w dżungli jest groźniej niż na plaży, a każda część obozu pomaga", () => {
    const chance = (zone: number, protection: keyof typeof camp) => nightRisk(evening({ zone, buildings: camp[protection].map((b) => ({ ...b, zone })) })).chance;
    for (const zone of [0, 1]) {
      expect(chance(zone, "none")).toBeGreaterThan(chance(zone, "shelter"));
      expect(chance(zone, "shelter")).toBeGreaterThan(chance(zone, "campfire"));
      expect(chance(zone, "both")).toBe(0);
    }
    expect(chance(1, "none")).toBeGreaterThan(chance(0, "none"));
  });
  it("pełny obóz zatrzymuje każde zwierzę, ale tylko wtedy, gdy śpi się obok", () => {
    const { percent, avoided } = measure(1, "both");
    expect(percent).toBe(0);
    expect(avoided).toBeGreaterThan(60);
    expect(nightRisk(evening({ buildings: camp.both, position: { x: 60, z: 0 } })).chance).toBe(animals.boar.chance);
  });
  it("jedna noc nie zabija zdrowego gracza, ale rannego może", () => {
    for (const rng of seeds(300)) expect(endDay(evening({ rng, zone: 1 })).state.status).toBe("playing");
    const killed = seeds(50).map((rng) => endDay(evening({ rng, zone: 1, health: 5 }))).find((n) => n.state.status === "lost")!;
    expect(killed.events.at(-1)).toEqual({ type: "gameLost", cause: "animal" });
    expect(eventsOf(killed, "dayStarted")).toHaveLength(0);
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
