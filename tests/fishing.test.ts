import { describe, expect, it } from "vitest";
import { countItem } from "../src/game/turn";
import { gather } from "../src/game/actions";
import { SLOTS } from "../src/game/data/balance";
import { coast, endFishing, FISHING, fishingTool, fishOn, startAngling, strikeFish, tiredness, waterOf, type Angling, type FishingTool } from "../src/game/fishing";
import { createRng } from "../src/game/rng";
import { castSpot } from "../src/world/angling";
import { createLand } from "../src/world/field";
import { packItems, scatterField, unpackItems } from "../src/world/fieldItems";
import { eventsOf, game, raftOf, rejection } from "./helpers";

const rod = { id: "fishingRod" as const, quantity: 1 }, spear = { id: "spear" as const, quantity: 1 }, water = waterOf({ x: 900, z: 400 });
/** Gra z rybą, w której `pull` decyduje, kiedy ciągnąć. */
function play(seed: number, pull: (now: Angling) => boolean, tool: FishingTool = "fishingRod", tired = 0): { result: string; seconds: number; waited: number } {
  const rng = createRng(seed);
  let now = startAngling(tool, rng, { tired }), seconds = 0;
  while (!["caught", "lost", "none"].includes(now.phase) && seconds < 300) {
    if (now.phase === "bite" || (now.phase === "aim" && pull(now))) now = strikeFish(now, rng);
    now = fishOn(now, 0.05, pull(now), rng);
    seconds += 0.05;
  }
  return { result: now.phase, seconds, waited: now.waited };
}
const seeds = Array.from({ length: 300 }, (_, i) => i + 1), careful = (now: Angling) => !now.tugging && now.tension < 0.75, average = (list: readonly number[]) => list.reduce((sum, one) => sum + one, 0) / list.length;
const full = (tool: FishingTool): Angling => ({ ...startAngling(tool, createRng(1)), empty: null });

describe("tryb łowienia", () => {
  it("wymaga wędki, sieci albo włóczni, a wygrywa to, co jest w ręce", () => {
    expect(fishingTool(game())).toBeNull();
    expect(fishingTool(game({ inventory: [rod, spear] }))).toBe("fishingRod");
    expect(fishingTool(game({ inventory: [rod, spear], hand: "spear" }))).toBe("spear");
    expect(fishingTool(game({ inventory: [{ id: "stickSpear", quantity: 1 }] }))).toBe("stickSpear");
    expect(rejection(endFishing(game(), water, "fishingRod", "caught"))).toBe("missingTools");
  });
  it("czekanie jest losowe: raz krótkie, raz długie, a czasem nic nie bierze", () => {
    const games = seeds.map((seed) => play(seed, careful)), waits = games.map(({ waited }) => waited), none = games.filter(({ result }) => result === "none").length;
    expect(games.every(({ result }) => result === "caught" || result === "none")).toBe(true);
    expect(none).toBeGreaterThan(300 * 0.1);
    expect(none).toBeLessThan(300 * 0.27);
    expect(waits.filter((one) => one < 6).length).toBeGreaterThan(30);
    expect(waits.filter((one) => one > 18).length).toBeGreaterThan(30);
    expect(average(waits)).toBeGreaterThan(8);
    expect(average(waits)).toBeLessThan(20);
    // Na przełowionym łowisku czeka się dłużej, ale dalej da się coś złowić.
    const tired = seeds.map((seed) => play(seed, careful, "fishingRod", 4));
    expect(average(tired.map(({ waited }) => waited))).toBeGreaterThan(average(waits) * 1.4);
    expect(tired.some(({ result }) => result === "caught")).toBe(true);
  });
  it("kto tylko ciągnie, zrywa żyłkę, a kto nie patrzy na spławik, nic nie łowi", () => {
    const greedy = seeds.map((seed) => play(seed, () => true)).filter(({ result }) => result !== "none");
    expect(greedy.filter(({ result }) => result === "lost").length).toBeGreaterThan(greedy.length * 0.8);
    const rng = createRng(3), seen = new Set<string>();
    let idle = { ...startAngling("fishingRod", rng), empty: null };
    for (let i = 0; i < 6000; i++) { idle = { ...fishOn(idle, 0.05, false, rng), empty: null }; seen.add(idle.phase); }
    expect([...seen].sort()).toEqual(["bite", "cast", "nibble", "wait"]);
  });
  it("za wczesne zacięcie, także przy samym skubnięciu, płoszy rybę", () => {
    const now = { ...full("fishingRod"), phase: "wait" as const, time: 2, until: 9 };
    expect(strikeFish(now, createRng(6))).toMatchObject({ phase: "wait", time: 0 });
    expect(strikeFish({ ...now, phase: "nibble" }, createRng(6))).toMatchObject({ phase: "wait", time: 0 });
    expect(strikeFish({ ...now, phase: "bite" }, createRng(6))).toMatchObject({ phase: "reel" });
    // Bez podpowiedzi jest na to mniej czasu.
    expect(startAngling("fishingRod", createRng(1), { told: false }).window).toBeLessThan(startAngling("fishingRod", createRng(1)).window);
  });
  it("włócznią trzeba najpierw wypatrzeć rybę, a potem trafić w zielone pole, zanim odpłynie", () => {
    const aimed = seeds.map((seed) => play(seed, (now) => now.phase === "aim" && Math.abs(now.mark - now.field) < 0.08, "spear"));
    expect(aimed.filter(({ result }) => result === "caught").length).toBeGreaterThan(200);
    expect(aimed.every(({ result }) => result !== "lost")).toBe(true);
    expect(new Set(aimed.map(({ seconds }) => Math.round(seconds))).size).toBeGreaterThan(10);
    let now: Angling = { ...full("stickSpear"), phase: "aim", field: 0.7 };
    for (let i = 0; i < FISHING.throws; i++) { now = strikeFish({ ...now, phase: "aim", mark: 0, field: 0.7 }, createRng(i)); expect(now.phase).toBe(i < FISHING.throws - 1 ? "look" : "lost"); }
    expect(fishOn({ ...full("spear"), phase: "aim", time: FISHING.stay }, 0.05, false, createRng(1)).phase).toBe("look");
  });
  it("sieć nakrywa ryby, a potem trzeba ją wciągnąć; pusta wraca sama i jest jeszcze jeden rzut", () => {
    const aim: Angling = { ...full("castNet"), phase: "aim", mark: 0.5, field: 0.5 };
    // Kto trafił, ale nie ciągnie, ten nic nie wyjmie.
    let held = strikeFish(aim, createRng(1));
    for (let i = 0; i < 200; i++) held = fishOn(held, 0.05, false, createRng(i));
    expect(held).toMatchObject({ phase: "haul", progress: 0 });
    for (let i = 0; i < 80 && held.phase === "haul"; i++) held = fishOn(held, 0.05, true, createRng(i));
    expect(held.phase).toBe("caught");
    let now = aim;
    for (let i = 0; i < FISHING.net.throws; i++) {
      now = strikeFish({ ...now, phase: "aim", mark: 0, field: 0.7 }, createRng(i));
      expect(now).toMatchObject({ phase: "cast", hit: false });
      for (let t = 0; t < 80 && (now.phase === "cast" || now.phase === "haul"); t++) now = fishOn(now, 0.05, false, createRng(t));
    }
    expect(now.phase).toBe("lost");
  });
  it("telefon na wspólnej wyspie rysuje ruch między wiadomościami, ale sam nie kończy łowienia", () => {
    const reel: Angling = { ...full("fishingRod"), phase: "reel", progress: 0.95, tension: 0.9 };
    expect(coast(reel, 3, true)).toMatchObject({ phase: "reel", progress: 0.99, tension: 0.99 });
    expect(coast({ ...reel, phase: "bite", until: 1 }, 5, false).phase).toBe("bite");
  });
  it("sieć łapie dwie albo trzy ryby", () => {
    const { state: after } = endFishing(game({ inventory: [rod, { id: "castNet", quantity: 1 }] }), water, "castNet", "caught");
    expect([2, 3]).toContain(countItem(after, "fish"));
    expect(after.inventory.find(({ id }) => id === "castNet")!.wear).toBeGreaterThan(0);
  });
  it("każda złowiona ryba na kilka dni męczy łowisko, ale go nie zamyka", () => {
    const state = game({ inventory: [rod] }), good = endFishing(state, water, "fishingRod", "caught"), again = endFishing(good.state, water, "fishingRod", "caught"), bad = endFishing(state, water, "fishingRod", "lost"), none = endFishing(state, water, "fishingRod", "nothing");
    expect([tiredness(state, water), tiredness(good.state, water), tiredness(again.state, water)]).toEqual([0, 1, 2]);
    expect(again.state.regrowing.map(({ day }) => day)).toEqual([1 + FISHING.regrow, 1 + FISHING.regrow]);
    expect(countItem(again.state, "fish")).toBe(2);
    expect(good.state.inventory[0]!.wear).toBeGreaterThan(0);
    expect(eventsOf(bad, "fishLost")[0]!.nothing).toBeUndefined();
    expect(eventsOf(none, "fishLost")[0]!.nothing).toBe(true);
    // Kto tylko czekał, ten nie zużywa wędki.
    expect(none.state.inventory[0]!.wear).toBeUndefined();
    const stuffed = game({ inventory: [rod, ...Array.from({ length: SLOTS.pockets - 1 }, () => ({ id: "stone" as const, quantity: 10 }))] });
    expect(rejection(endFishing(stuffed, water, "fishingRod", "caught"))).toBe("inventoryFull");
  });
  it("z tratwy łowi się wędką, a włócznią tylko z pokładu, po którym da się chodzić", () => {
    const state = game({ sailing: 0, boats: [raftOf()], position: { x: 900, z: 400 }, inventory: [rod, spear] });
    expect(countItem(endFishing(state, water, "fishingRod", "caught").state, "fish")).toBeGreaterThan(0);
    expect(rejection(endFishing(state, water, "spear", "caught"))).toBe("notHere");
    expect(countItem(endFishing({ ...state, boats: [raftOf("home")] }, water, "spear", "caught").state, "fish")).toBeGreaterThan(0);
  });
  it("ławic przy brzegu nie ma, a numery reszty rzeczy się nie zmieniły", () => {
    const land = createLand(7), items = scatterField(land, 0), packed = unpackItems(0, packItems(items));
    expect(items.some(({ kind }) => kind === "fish")).toBe(false);
    expect(packed.map(({ id, kind }) => [id, kind])).toEqual(items.map(({ id, kind }) => [id, kind]));
    // Zostają luki po dawnych ławicach.
    expect(Math.max(...items.map(({ id }) => id))).toBeGreaterThan(items.length - 1);
  });
  it("zarzuca się tylko tam, gdzie jest morze, najbliżej kierunku, w którym patrzy gracz", () => {
    const land = { shoreAt: (_: number, z: number) => -z, heightAt: (_: number, z: number) => -z * 0.2 }, from = { x: 0, z: -1 };
    expect(castSpot(land, "fishingRod", from, { x: 0, z: 1 })).toEqual({ x: 0, z: 5 });
    expect(castSpot(land, "spear", from, { x: 0, z: 1 })!.z).toBeLessThan(3);
    // Kto stoi tyłem do morza, ten się odwróci.
    expect(castSpot(land, "fishingRod", from, { x: 0, z: -1 })!.z).toBeGreaterThan(1);
    expect(castSpot(land, "fishingRod", { x: 0, z: -40 }, { x: 0, z: 1 })).toBeNull();
    expect(castSpot(land, "fishingRod", from, { x: 0, z: 1 }, ({ x }) => x !== 0)!.x).not.toBe(0);
  });
  it("granika pod wodą łapie się tylko włócznią", () => {
    const deep = game({ swimming: true, position: { x: 0, z: 0 }, dive: { wreck: 10_500, y: -6, breath: 30 } }), fish = { id: 5, kind: "grouper" as const };
    expect(rejection(gather(deep, fish))).toBe("needsSpear");
    expect(gather({ ...deep, inventory: [spear] }, fish).state.inventory).toContainEqual({ id: "fish", quantity: 1 });
  });
});
