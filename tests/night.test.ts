import { describe, expect, it } from "vitest";
import { craft, drop, gather, hold, wait, walk } from "../src/game/actions";
import { animals, PROTECTION } from "../src/game/data/animals";
import { CLOCK, LIGHT, SLEEP } from "../src/game/data/balance";
import { gatherNodes } from "../src/game/data/nodes";
import { weathers } from "../src/game/data/weather";
import { berthOf, claimBed, doze, nightRisk, sleepQuality, sleepMinutes, sleepsPastDawn, wakesUp, canDoze } from "../src/game/night";
import { pickUp } from "../src/game/shooting";
import type { GameState, Store } from "../src/game/state";
import { freeBeds } from "../src/game/crew";
import { loadGame, saveGame } from "../src/game/save";
import { newGame } from "../src/game/state";
import { hasLight } from "../src/game/turn";
import { rollWeather } from "../src/game/weather";
import { eventsOf, game as morning, memoryStore, nearby, rejection, seeds, raftOf, sleep, tools } from "./helpers";

const evening = (changes: Partial<GameState> = {}) => morning({ minute: CLOCK.dusk, ...changes });
/** Losowość, przy której żadne zwierzę nie podchodzi, żeby atak nie mieszał się do pozostałych zasad. */
const quiet = seeds(100).find((rng) => sleep(evening({ rng, zone: 1 })).events.every((e) => e.type !== "attacked"))!;
const game = (changes: Partial<GameState> = {}) => evening({ rng: quiet, ...changes });

describe("sen", () => {
  const nap = (changes: Partial<GameState>, minutes = 60) => { const state = morning({ minute: 600, hunger: 80, thirst: 80, health: 50, ...changes }), after = doze(state, minutes).state; return { health: after.health - state.health }; };
  it("nocą trwa do świtu, a w dzień aż zagoją się rany", () => {
    expect(sleep(game()).state).toMatchObject({ day: 2, minute: 360 });
    const day = sleep(morning({ minute: 600, health: 90 }));
    expect(day.state).toMatchObject({ day: 1, health: 100, minute: 900 });
    expect(sleepMinutes(morning({ minute: 600, health: 90 }))).toBe(300);
    expect(sleepMinutes(game({ minute: 23 * 60 }))).toBe(7 * 60);
    // Kto zaśnie przed zmrokiem, ten śpi do rana.
    expect(sleepMinutes(morning({ minute: 19 * 60 }))).toBe(11 * 60);
    expect([canDoze(morning({ minute: 600 })), canDoze(morning({ minute: 600, health: 90 })), canDoze(morning({ minute: 19 * 60 }))]).toEqual([false, true, true]);
  });
  it("wraca po trochu, więc wstać można w każdej chwili", () => {
    let state = morning({ minute: 600, health: 10 });
    for (let i = 1; i <= 6; i++) {
      const result = doze(state);
      expect(result.state.health).toBeGreaterThan(state.health);
      expect(result.state.minute).toBe(600 + i * SLEEP.step);
      expect(wakesUp(result)).toBe(false);
      state = result.state;
    }
    expect(state.health).toBeCloseTo(10 + SLEEP.outside.health / 2);
    expect(rejection(gather({ ...state, hand: "axe", inventory: tools }, { id: 1, kind: "tree" }))).toBeUndefined();
  });
  it("przywraca zdrowie, w schronieniu lepiej, a na głodnego gorzej", () => {
    expect(nap({})).toEqual({ health: SLEEP.outside.health });
    expect(nap({ buildings: [nearby("shelter")] })).toEqual({ health: SLEEP.inShelter.health });
    expect(nap({ buildings: [nearby("shelter")], position: { x: 30, z: 0 } }).health).toBe(SLEEP.outside.health);
    expect(nap({ hunger: 30 }).health).toBe(SLEEP.hungry.health);
    expect(nap({ thirst: 30 }).health).toBe(SLEEP.hungry.health);
  });
  it("głód i pragnienie budzą, a z pustym żołądkiem można we śnie umrzeć", () => {
    const hungry = sleep(game({ hunger: 3 }));
    expect(eventsOf(hungry, "exhausted")).toEqual([{ type: "exhausted", stat: "hunger" }]);
    expect(hungry.state.minute).not.toBe(360);
    const dead = sleep(game({ health: 2, hunger: 0, thirst: 0 }));
    expect(dead.state).toMatchObject({ health: 0, status: "lost" });
  });
  it("po ataku zwierzę tej nocy już nie wraca do śpiącego, ale następnej może", () => {
    const bitten = seeds(100).map((rng) => sleep(evening({ rng, zone: 1 }))).filter((night) => eventsOf(night, "attacked").length > 0);
    for (const { state } of bitten) {
      expect(state.bitten).toBe(true);
      const rest = sleep({ ...state, health: 100 });
      expect([eventsOf(rest, "attacked").length, rest.state.day, rest.state.bitten]).toEqual([0, 2, false]);
    }
  });
  it("atak budzi", () => {
    const bitten = seeds(100).map((rng) => sleep(evening({ rng, zone: 1 }))).filter((night) => eventsOf(night, "attacked").length > 0);
    expect(bitten.length).toBeGreaterThan(40);
    for (const night of bitten) expect([eventsOf(night, "attacked").length, night.state.day]).toEqual([1, 1]);
  });
});

describe("noc jest grywalna", () => {
  it("można chodzić, rąbać i tworzyć", () => {
    expect(rejection(walk(game(), 10))).toBeUndefined();
    expect(rejection(gather(game({ hand: "axe", inventory: tools }), { id: 1, kind: "tree" }))).toBeUndefined();
    expect(rejection(craft(game({ inventory: [{ id: "stick", quantity: 3 }, { id: "stone", quantity: 2 }, { id: "twine", quantity: 1 }] }), "knife"))).toBeUndefined();
  });
  it("zmrok i świt przychodzą same, a dzień zmienia się o świcie, nie o północy", () => {
    const dusk = wait(game({ minute: CLOCK.dusk - 1 }), 2);
    expect(eventsOf(dusk, "nightFell")).toHaveLength(1);
    const midnight = wait(game({ minute: 1439 }), 2);
    expect(midnight.state).toMatchObject({ day: 1, minute: 1 });
    const dawn = wait(game({ minute: 359 }), 2);
    expect(dawn.state).toMatchObject({ day: 2, minute: 1 + 360 });
    expect(eventsOf(dawn, "dayStarted")).toHaveLength(1);
  });
  it("ułamki minut nie gubią świtu ani nie liczą go dwa razy", () => {
    for (const rng of seeds(60)) {
      const minute = (CLOCK.dusk + rng * 6.2345678) % 1440, start = game({ minute });
      const woken = sleep(start).state;
      expect(sleepsPastDawn(start)).toBe(true);
      expect(woken.minute).toBeGreaterThanOrEqual(CLOCK.dawn);
      expect(wait(woken, 1.01).state.day).toBe(2);
      let state: GameState = start;
      for (let i = 0; i < 720; i++) state = { ...wait(state, 1.01 + rng / 1000).state, health: 100, hunger: 100, thirst: 100 };
      expect(state.day).toBe(2);
    }
  }, 30_000);
  it("pochodnia w ręce świeci nocą, a schowana się nie pali", () => {
    const torch = [{ id: "matches" as const, quantity: 1 }, { id: "torch" as const, quantity: 2 }];
    // W dzień można ją trzymać, ale się nie zapala.
    expect(hold(morning({ inventory: torch }), "torch").state).toMatchObject({ offhand: "torch", light: 0, inventory: torch });
    expect(rejection(hold(game({ inventory: [] }), "torch"))).toBe("missingItem");
    expect(rejection(hold(game({ inventory: [{ id: "trunk", quantity: 1 }] }), "trunk"))).toBe("cantHold");
    const lit = hold(game({ inventory: torch }), "torch");
    expect(lit.state).toMatchObject({ offhand: "torch", light: LIGHT.torch, inventory: [{ id: "torch", quantity: 1 }] });
    expect(hasLight(lit.state)).toBe(true);
    const burnt = wait(lit.state, 30).state, away = hold(burnt, null, "left").state;
    expect(burnt.light).toBe(LIGHT.torch - 30);
    expect(hasLight(away)).toBe(false);
    expect(wait(away, 30).state.light).toBe(LIGHT.torch - 30);
    // Po wypaleniu zapala się następna, a po ostatniej ręka jest pusta.
    const second = wait(burnt, LIGHT.torch - 30);
    expect(second.state).toMatchObject({ offhand: "torch", light: LIGHT.torch, inventory: [] });
    const out = wait(second.state, LIGHT.torch);
    expect(out.state).toMatchObject({ hand: null, light: 0 });
    expect(eventsOf(out, "lightOut")).toHaveLength(1);
  });
  it("wyrzucona albo schowana broń znika też z ręki", () => {
    const armed = hold(game({ inventory: [{ id: "spear", quantity: 1 }] }), "spear").state;
    expect(armed.hand).toBe("spear");
    expect(drop(armed, "spear").state.hand).toBeNull();
  });
});

describe("nowy dzień", () => {
  it("wczorajsze ryby i jagody się psują, świeże wytrzymują jeszcze noc, a kokosy i gotowane ryby nie, także gdy gracz nie śpi", () => {
    const state = game({ minute: 350, inventory: [{ id: "fish", quantity: 2, old: 2 }, { id: "berries", quantity: 5, old: 3 }, { id: "coconut", quantity: 1 }, { id: "cookedFish", quantity: 1 }] });
    for (const result of [sleep(state), wait(state, 20)]) {
      expect(result.state.inventory).toEqual([{ id: "berries", quantity: 2, old: 2 }, { id: "coconut", quantity: 1 }, { id: "cookedFish", quantity: 1 }]);
      expect(eventsOf(result, "foodSpoiled").map((e) => [e.itemId, e.quantity])).toEqual([["fish", 2], ["berries", 3]]);
    }
  });
  it("złowiona ryba psuje się dopiero po drugiej nocy, a przekładanie i rzucanie na ziemię jej nie odmładza", () => {
    const fresh = game({ minute: 350, thirst: 100, hunger: 100, inventory: [{ id: "fish", quantity: 3 }] }), once = wait(fresh, 20).state;
    expect(once.inventory).toEqual([{ id: "fish", quantity: 3, old: 3 }]);
    const laid = drop(once, "fish", undefined, 2).state;
    expect([laid.inventory, laid.dropped[0]]).toMatchObject([[{ id: "fish", quantity: 1, old: 1 }], { quantity: 2, old: 2 }]);
    expect(pickUp(laid, 0).state.inventory).toEqual(once.inventory);
    const later = wait({ ...laid, minute: 350 }, 20);
    expect([later.state.inventory, later.state.dropped]).toEqual([[], []]);
  });
  it("zebrane jedzenie odrasta w swoim dniu, a drewno nie", () => {
    let state = gather(gather(morning({ rng: quiet }), { id: 4, kind: "wildPotato" }).state, { id: 7, kind: "driftwood" }).state;
    for (let day = 2; day <= 1 + gatherNodes.wildPotato.regrowDays!; day++) {
      expect(state.gathered[0]).toEqual([4, 7]);
      const result = sleep({ ...state, minute: CLOCK.dusk, health: 100, hunger: 100, thirst: 100, zone: 1, rng: quiet });
      state = result.state;
      expect(eventsOf(result, "foodRegrown")).toEqual(day <= gatherNodes.wildPotato.regrowDays! ? [] : [{ type: "foodRegrown", zones: [0] }]);
    }
    expect(state.gathered[0]).toEqual([7]);
    expect(state.regrowing).toEqual([]);
  });
  it("po odrośnięciu dalej pamięta się resztę zebranych rzeczy", () => {
    const state = wait(morning({ minute: 355, gathered: { 0: [4, 9] }, regrowing: [{ zone: 0, id: 4, day: 2 }] }), 10).state;
    expect(gather({ ...state, hand: "axe", inventory: tools }, { id: 7, kind: "tree" }).state.gathered[0]).toEqual([9, 7]);
  });
});

const camp = { none: [], shelter: [nearby("shelter")], campfire: [nearby("campfire")], both: [nearby("shelter"), nearby("campfire")] };
const placed = (zone: number, protection: keyof typeof camp) => camp[protection].map((b) => ({ ...b, zone }));

describe("ataki na śpiącego", { timeout: 20_000 }, () => {
  /** Udział nocy z atakiem w procentach oraz rany. */
  const measure = (zone: number, protection: keyof typeof camp, minute: number = CLOCK.dusk) => {
    const nights = seeds(4000).map((rng) => sleep(evening({ rng, zone, minute, thirst: 100, buildings: placed(zone, protection) }), 30));
    const attacks = nights.flatMap((n) => eventsOf(n, "attacked"));
    return { percent: attacks.length / 40, wounds: attacks.map((a) => a.amount), animals: new Set(attacks.map((a) => a.animal)), avoided: nights.flatMap((n) => eventsOf(n, "attackAvoided")).length / 40 };
  };
  it.each([[0, "none"], [0, "shelter"], [0, "campfire"], [1, "none"], [1, "shelter"], [1, "campfire"]] as const)("na heksie %i z ochroną %s szansa zgadza się z ostrzeżeniem", (zone, protection) => {
    const { chance, animal } = nightRisk(evening({ zone, buildings: placed(zone, protection) }));
    const { percent, wounds, animals: seen } = measure(zone, protection);
    expect(Math.abs(percent - chance)).toBeLessThan(3);
    expect([...seen]).toEqual([animal]);
    const half = protection === "shelter" ? 0.5 : 1;
    expect(Math.min(...wounds)).toBe(Math.round(animals[animal].minDamage * half));
    expect(Math.max(...wounds)).toBe(Math.round(animals[animal].maxDamage * half));
  });
  it("w dżungli jest groźniej niż na plaży, a każda część obozu pomaga", () => {
    const chance = (zone: number, protection: keyof typeof camp) => nightRisk(evening({ zone, buildings: placed(zone, protection) })).chance;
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
  it("pół nocy to mniejsze ryzyko, a drzemka w dzień jest bezpieczna", () => {
    expect(Math.abs(measure(1, "none", 60).percent - 100 * (1 - (1 - animals.panther.chance / 100) ** 0.5))).toBeLessThan(3);
    for (const rng of seeds(300)) expect(eventsOf(sleep(morning({ rng, zone: 1 })), "attacked")).toEqual([]);
  });
  it("jedna noc nie zabija zdrowego gracza, ale rannego może", () => {
    for (const rng of seeds(300)) expect(sleep(evening({ rng, zone: 1 })).state.status).toBe("playing");
    const killed = seeds(50).map((rng) => sleep(evening({ rng, zone: 1, health: 5 }))).find((n) => n.state.status === "lost")!;
    expect(killed.events.at(-1)).toEqual({ type: "gameLost", cause: "animal" });
    expect(eventsOf(killed, "dayStarted")).toHaveLength(0);
  });
});

describe("nocny łowca przy czuwającym", () => {
  const tent = { hunger: 100, thirst: 100, stamina: 100, health: 100 };
  /** Ilu graczy choć raz spotka łowcę przez całą noc na nogach. */
  const awake = (changes: Partial<GameState>, step = 5) => seeds(400).filter((rng) => {
    let state: GameState = evening({ rng, zone: 1, ...changes });
    for (let left = 600; left > 0; left -= step) {
      const next = wait({ ...state, ...tent }, step);
      if (eventsOf(next, "stalked").length > 0) return true;
      state = next.state;
    }
    return false;
  }).length / 4;
  const expected = (chance: number) => 100 * (1 - (1 - chance / 100) ** PROTECTION.awakeFactor);
  it("ryzyko jest większe niż we śnie i nie zależy od długości kroku", () => {
    const { chance } = animals.panther;
    expect(expected(chance)).toBeGreaterThan(chance);
    for (const step of [1, 5, 60]) expect(Math.abs(awake({}, step) - expected(chance))).toBeLessThan(7);
  });
  it("zwierzę samo nie rani: o wyniku decyduje walka na mapie", () => {
    for (const rng of seeds(100)) {
      const night = wait(evening({ rng, zone: 1 }), 300);
      expect([eventsOf(night, "attacked"), eventsOf(night, "damaged"), night.state.health]).toEqual([[], [], 100]);
    }
  });
  it("światło w ręce pomaga, a pełny obóz chroni całkowicie", () => {
    expect(Math.abs(awake({ offhand: "flashlight", charge: 600, inventory: [{ id: "flashlight", quantity: 1 }] }) - expected(animals.panther.chance * PROTECTION.lightChance))).toBeLessThan(7);
    // Latarka w plecaku nie pomaga.
    expect(Math.abs(awake({ inventory: [{ id: "flashlight", quantity: 1 }] }) - expected(animals.panther.chance))).toBeLessThan(7);
    // Samo ognisko z patyków zgasłoby przed świtem, a w kamieniach pali się całą noc.
    expect(awake({ buildings: placed(1, "both").map((one) => (one.id === "campfire" ? { ...one, id: "fireRing" as const } : one)) })).toBe(0);
  });
  it("w dzień, we wnętrzach i na morzu nikt nie atakuje", () => {
    for (const rng of seeds(200)) {
      expect(eventsOf(wait(morning({ rng, zone: 1 }), 700), "stalked")).toEqual([]);
      expect(eventsOf(walk(evening({ rng, zone: 0, site: 0, light: 900 }), 400), "stalked")).toEqual([]);
      expect(eventsOf(wait(evening({ rng, sailing: 0, boats: [raftOf()] }), 400), "stalked")).toEqual([]);
    }
  });
});

describe("pogoda (błąd 6)", () => {
  it.each([["sunny", 1.2], ["cloudy", 1], ["rain", 0.5], ["storm", 0.3]] as const)("%s zmienia utratę pragnienia", (weather, factor) => {
    expect(wait(morning({ weather }), 60).state.thirst).toBeCloseTo(100 - 2.6 * factor);
  });
  it("burza rani o świcie tylko bez schronienia", () => {
    const storm = (changes: Partial<GameState>) => eventsOf(wait(game({ minute: 355, weather: "storm", ...changes }), 10), "damaged").map((e) => e.amount);
    expect(storm({})).toEqual([10]);
    expect(storm({ buildings: [nearby("shelter")] })).toEqual([]);
  });
  it("deszcz daje +15 pragnienia raz, na początku dnia", () => {
    let rainy = 0;
    for (const rng of seeds(300)) {
      const result = sleep(game({ rng, thirst: 60, buildings: camp.both })), rain = result.state.weather === "rain";
      expect(result.state.thirst).toBeCloseTo(rain ? 60 : 45);
      if (rain) rainy++;
    }
    expect(rainy).toBeGreaterThan(0);
    for (const seed of seeds(300)) expect(newGame(seed).thirst).toBe(100);
  });
  it("w zwykły dzień trafia się z szansami 62/26/12, bez burzy", () => {
    expect(Object.values(weathers).map((w) => w.chance)).toEqual([62, 26, 12, 0]);
    const count = { sunny: 0, cloudy: 0, rain: 0, storm: 0 };
    let rng = 1;
    for (let i = 0; i < 20_000; i++) {
      const roll = rollWeather(rng);
      rng = roll.rng;
      count[roll.weather]++;
    }
    for (const id of ["sunny", "cloudy", "rain", "storm"] as const) expect(Math.abs(count[id] / 200 - weathers[id].chance)).toBeLessThan(1.5);
  });
});

describe("własne łóżko", () => {
  const bed = (kind: "cot" | "bunk", x: number, more: Partial<Store> = {}): Store => ({ kind, items: [], zone: 0, x, z: 0, turn: 0, ...more }), at = (changes: Partial<GameState>) => morning({ position: { x: 0, z: 0 }, ...changes });
  it("kładzie się na łóżku obok albo w szałasie, a z daleka nie", () => {
    const shelter = { id: "shelter" as const, zone: 0, x: 2, z: 0, turn: 0 };
    expect(berthOf(at({}))).toBeNull();
    expect(berthOf(at({ stores: [bed("cot", 5)] }))).toBeNull();
    expect(berthOf(at({ buildings: [shelter] }))?.kind).toBe("shelter");
    expect(berthOf(at({ buildings: [shelter], stores: [bed("cot", 1.5)] }))).toMatchObject({ kind: "cot", bed: 0, mine: false });
    expect(berthOf(at({ stores: [bed("cot", 1.5, { level: 1 })] }))).toBeNull();
    expect(berthOf(at({ stores: [bed("cot", 1.5)], sailing: 0 }))).toBeNull();
  });
  it("nie zajmuje łóżka pracownika, a swoje ma tylko jedno", () => {
    const worker = { who: 2, job: null, from: 1, sulk: 0, made: [] };
    expect(berthOf(at({ crew: [worker], stores: [bed("cot", 1, { owner: 2 })] }))).toBeNull();
    const state = claimBed(at({ stores: [bed("cot", 1, { mine: true }), bed("bunk", -1, { owner: 7 })] }), 1);
    expect(state.stores.map(({ mine, owner }) => [mine, owner])).toEqual([[undefined, undefined], [true, undefined]]);
    const store = memoryStore();
    saveGame(store, state);
    expect(loadGame(store)!.stores[1]!.mine).toBe(true);
  });
  it("łóżka gracza nie dostanie żaden pracownik", () => {
    const base = at({ buildings: [{ id: "shelter", zone: 0, x: 1, z: 0, turn: 0 }], stores: [bed("cot", 1), { kind: "granary", items: [], zone: 0, x: 3, z: 0, turn: 0 }] });
    expect(freeBeds(base)).toHaveLength(1);
    expect(freeBeds(claimBed(base, 0))).toHaveLength(0);
  });
  it("na posłaniu pod dachem śpi się lepiej niż na ziemi, a na łóżku najlepiej", () => {
    const rest = (stores: Store[]) => sleepQuality(at({ buildings: [{ id: "shelter", zone: 0, x: 1, z: 0, turn: 0 }], stores })).health;
    expect(rest([bed("cot", 1)])).toBeGreaterThan(rest([]));
    expect(rest([bed("bunk", 1)])).toBeGreaterThan(rest([bed("cot", 1)]));
  });
  it("zdrowy może się zdrzemnąć w dzień i nie budzi go samo zdrowie", () => {
    const turn = doze(at({ minute: 600 }));
    expect([wakesUp(turn), wakesUp(turn, true)]).toEqual([true, false]);
  });
});
