import { describe, expect, it } from "vitest";
import { countItem } from "../src/game/turn";
import { gather } from "../src/game/actions";
import { SLOTS } from "../src/game/data/balance";
import { openSeaAt, wreckKey } from "../src/game/data/wrecks";
import { endFishing, FISHING, fishingTool, fishOn, SEA_SHOAL, startAngling, strikeFish, type Angling } from "../src/game/fishing";
import { createRng } from "../src/game/rng";
import { eventsOf, game, raftOf, rejection } from "./helpers";

const rod = { id: "fishingRod" as const, quantity: 1 }, spear = { id: "spear" as const, quantity: 1 }, shoal = { id: 12, zone: 0 };
/** Gra z rybą, w której `pull` decyduje, kiedy ciągnąć. */
function play(seed: number, pull: (now: Angling) => boolean, tool: "fishingRod" | "spear" = "fishingRod"): { result: string; seconds: number } {
  const rng = createRng(seed);
  let now = startAngling(tool, rng), seconds = 0;
  while (now.phase !== "caught" && now.phase !== "lost" && seconds < 120) {
    if (now.phase === "bite" || (now.phase === "aim" && pull(now))) now = strikeFish(now, rng);
    now = fishOn(now, 0.05, pull(now), rng);
    seconds += 0.05;
  }
  return { result: now.phase, seconds };
}
const seeds = Array.from({ length: 100 }, (_, i) => i + 1);

describe("tryb łowienia", () => {
  it("wymaga wędki albo włóczni", () => {
    expect(fishingTool(game())).toBeNull();
    expect(fishingTool(game({ inventory: [rod, spear] }))).toBe("fishingRod");
    expect(fishingTool(game({ inventory: [rod, spear], hand: "spear" }))).toBe("spear");
    expect(rejection(endFishing(game(), shoal, "fishingRod", true))).toBe("missingTools");
  });
  it("uważny gracz wyciąga rybę w kilkanaście sekund, a ten, kto tylko ciągnie, zrywa żyłkę", () => {
    const careful = seeds.map((seed) => play(seed, (now) => !now.tugging && now.tension < 0.75)), greedy = seeds.map((seed) => play(seed, () => true));
    expect(careful.every(({ result }) => result === "caught")).toBe(true);
    expect(careful.reduce((sum, { seconds }) => sum + seconds, 0) / 100).toBeLessThan(22);
    expect(greedy.filter(({ result }) => result === "lost").length).toBeGreaterThan(80);
    // Kto nie zatnie, nic nie łowi, ale też nic nie traci.
    let idle = startAngling("fishingRod", createRng(3));
    for (let i = 0; i < 900; i++) idle = fishOn(idle, 0.05, false, createRng(i));
    expect(["wait", "bite"]).toContain(idle.phase);
  });
  it("włócznia trafia tylko na zielonym polu, a rzuty są trzy", () => {
    const aimed = seeds.map((seed) => play(seed, (now) => Math.abs(now.mark - now.field) < 0.08, "spear"));
    expect(aimed.every(({ result, seconds }) => result === "caught" && seconds < 5)).toBe(true);
    let now: Angling = { ...startAngling("spear", createRng(1)), mark: 0, field: 0.7 };
    for (let i = 0; i < FISHING.throws; i++) { expect(now.phase).toBe("aim"); now = strikeFish({ ...now, mark: 0 }, createRng(i)); }
    expect(now.phase).toBe("lost");
  });
  it("za wczesne zacięcie płoszy rybę i trzeba czekać od nowa", () => {
    const now = fishOn(startAngling("fishingRod", createRng(5)), 2, false, createRng(5));
    expect(strikeFish(now, createRng(6))).toMatchObject({ phase: "wait", time: 0 });
  });
  it("złowiona ryba znika z łowiska na kilka dni, a zerwana zostaje", () => {
    const state = game({ inventory: [rod] }), good = endFishing(state, shoal, "fishingRod", true), bad = endFishing(state, shoal, "fishingRod", false);
    expect(good.state.gathered[0]).toEqual([12]);
    expect(good.state.regrowing).toEqual([{ zone: 0, id: 12, day: 7 }]);
    expect(good.state.inventory).toContainEqual({ id: "fish", quantity: 1 });
    expect(good.state.inventory[0]!.wear).toBeGreaterThan(0);
    expect(rejection(endFishing(good.state, shoal, "fishingRod", true))).toBe("alreadyGathered");
    expect(rejection(gather(good.state, { id: 12, kind: "fish" }))).toBe("alreadyGathered");
    expect(eventsOf(bad, "fishLost")).toHaveLength(1);
    expect(bad.state.gathered[0]).toBeUndefined();
    const full = game({ inventory: [rod, ...Array.from({ length: SLOTS.pockets - 1 }, () => ({ id: "stone" as const, quantity: 10 }))] });
    expect(rejection(endFishing(full, shoal, "fishingRod", true))).toBe("inventoryFull");
  });
  it("z tratwy łowi się wędką, z każdego łowiska raz na tydzień", () => {
    const zone = wreckKey(openSeaAt({ x: 900, z: 400 })), sea = { id: SEA_SHOAL, zone }, state = game({ sailing: 0, boats: [raftOf()], position: { x: 900, z: 400 }, inventory: [rod, spear] });
    const good = endFishing(state, sea, "fishingRod", true);
    expect(good.state.gathered[zone]).toEqual([SEA_SHOAL]);
    expect(good.state.regrowing[0]!.day).toBe(1 + FISHING.seaRegrow);
    expect(rejection(endFishing(good.state, sea, "fishingRod", true))).toBe("alreadyGathered");
    expect(rejection(endFishing(state, sea, "spear", true))).toBe("notHere");
    // Z dużej tratwy sięga się do wody także włócznią.
    expect(countItem(endFishing({ ...state, boats: [raftOf("home")] }, sea, "spear", true).state, "fish")).toBeGreaterThan(0);
    expect(rejection(endFishing(state, shoal, "fishingRod", true))).toBe("notHere");
  });
  it("granika pod wodą łapie się tylko włócznią", () => {
    const deep = game({ swimming: true, position: { x: 0, z: 0 }, dive: { wreck: 10_500, y: -6, breath: 30, from: { x: 0, z: 0 } } }), fish = { id: 5, kind: "grouper" as const };
    expect(rejection(gather(deep, fish))).toBe("needsSpear");
    expect(gather({ ...deep, inventory: [spear] }, fish).state.inventory).toContainEqual({ id: "fish", quantity: 1 });
  });
});
