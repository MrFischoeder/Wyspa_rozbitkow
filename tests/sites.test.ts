import { describe, expect, it } from "vitest";
import { craft, drink, enterSite, gather, isRaftReady, leaveSite, move, packFood, raftFoodNeeded, stepOn, supplyRaft, walk } from "../src/game/actions";
import { CLOCK, DARK, LIGHT, RAFT } from "../src/game/data/balance";
import { gatherNodes } from "../src/game/data/nodes";
import { hazards, type HazardKind } from "../src/game/data/hazards";
import { sites, type SiteKind } from "../src/game/data/sites";
import { zones } from "../src/game/data/zones";
import { endDay } from "../src/game/night";
import { hasLight } from "../src/game/turn";
import type { Point } from "../src/world/hex";
import { createInterior, FLOOR, furnish, plans, TILE } from "../src/world/interior";
import { createWalker, HAZARD_REACH, isNode, WALK_SPEED } from "../src/world/walker";
import { eventsOf, game, nearby, rejection, seeds } from "./helpers";

const torches = (quantity: number) => [{ id: "torch" as const, quantity }];

describe("wchodzenie i światło", () => {
  it("wchodzi się tylko z właściwego heksu, a pochodnia zapala się sama", () => {
    const result = enterSite(game({ inventory: torches(2) }), 0);
    expect(result.state).toMatchObject({ zone: 0, site: 0, light: LIGHT.torch, inventory: torches(1), minute: 365 });
    expect(result.events).toEqual([{ type: "siteEntered", site: 0 }, { type: "torchLit", left: 1 }]);
    expect(rejection(enterSite(game(), 1))).toBe("notHere");
    expect(rejection(enterSite(game(), 99))).toBe("notHere");
    expect(rejection(enterSite(result.state, 0))).toBe("notHere");
    expect(rejection(leaveSite(game()))).toBe("notHere");
    expect(leaveSite(result.state).state.site).toBeNull();
  });
  it("bez pochodni można wejść, ale gra ostrzega i nic się nie znajdzie", () => {
    const dark = enterSite(game(), 0);
    expect(eventsOf(dark, "lightOut")).toHaveLength(1);
    expect(rejection(gather(dark.state, { id: 3, kind: "tar" }))).toBe("tooDark");
  });
  it("pochodnia pali się tylko w środku, a po niej od razu następna", () => {
    const outside = walk(game({ light: 40, inventory: torches(1) }), 30).state;
    expect(outside).toMatchObject({ light: 40, inventory: torches(1) });
    const next = walk(game({ site: 0, light: 10, inventory: torches(1) }), 15);
    expect(next.state).toMatchObject({ light: LIGHT.torch - 5, inventory: [] });
    expect(eventsOf(next, "torchLit")).toEqual([{ type: "torchLit", left: 0 }]);
    expect(eventsOf(walk(game({ site: 0, light: 15, inventory: [] }), 5), "lightLow")).toEqual([{ type: "lightLow", minutes: 10 }]);
    const out = walk(game({ site: 0, light: 3, inventory: [] }), 5);
    expect(out.state.light).toBe(0);
    expect(eventsOf(out, "lightOut")).toHaveLength(1);
  });
  it("latarka świeci bez końca i oszczędza pochodnie", () => {
    const state = walk(game({ site: 0, light: 20, inventory: [{ id: "flashlight", quantity: 1 }, ...torches(1)] }), 60).state;
    expect(state.light).toBe(20);
    expect(hasLight(state)).toBe(true);
  });
  it("po ciemku łatwo się potknąć, a ze światłem nie", () => {
    const falls = seeds(1000).map((rng) => eventsOf(walk(game({ site: 0, rng, inventory: [] }), 1), "damaged")).flat();
    expect(falls.length / 1000).toBeGreaterThan((DARK.chance - 4) / 100);
    expect(falls.length / 1000).toBeLessThan((DARK.chance + 4) / 100);
    expect(falls.every((f) => f.cause === "dark" && f.amount >= DARK.minDamage && f.amount <= DARK.maxDamage)).toBe(true);
    for (const rng of seeds(50)) expect(walk(game({ site: 0, light: 60, rng }), 1).state.health).toBe(100);
  });
});

describe("życie we wnętrzu", () => {
  const inside = game({ zone: 1, site: 1, light: 60, inventory: [{ id: "wood", quantity: 30 }, { id: "leaf", quantity: 20 }, { id: "rope", quantity: 5 }, { id: "stone", quantity: 5 }] });
  it("rzeczy z wnętrza nie mylą się z rzeczami na heksie", () => {
    const state = gather(inside, { id: 4, kind: "altar" }).state;
    expect(state.gathered).toEqual({ 101: [4] });
    expect(rejection(gather(state, { id: 4, kind: "altar" }))).toBe("alreadyGathered");
    expect(gather(leaveSite(state).state, { id: 4, kind: "stone" }).state.gathered).toEqual({ 1: [4], 101: [4] });
  });
  it("w środku nie da się budować, pić ani przejść na inny heks", () => {
    expect(rejection(craft(inside, "shelter"))).toBe("insideSite");
    expect(rejection(move(inside, 0))).toBe("insideSite");
    expect(rejection(drink(inside))).toBe("noFreshWater");
    expect(rejection(supplyRaft(game({ site: 0, light: 9, inventory: [{ id: "wood", quantity: 1 }] }), "wood"))).toBe("notOnBeach");
  });
  it("obóz z heksu nie chroni w środku, za to burza nie sięga", () => {
    const camp = [nearby("shelter"), nearby("campfire")];
    const storms = seeds(200).map((rng) => endDay(game({ site: 0, rng, weather: "storm", buildings: camp })));
    expect(storms.some((r) => eventsOf(r, "attacked").length > 0)).toBe(true);
    expect(storms.every((r) => eventsOf(r, "damaged").every((d) => d.cause !== "storm"))).toBe(true);
    expect(eventsOf(storms[0]!, "nightPassed")[0]).toMatchObject({ sheltered: false, inside: true });
  });
  it.each(Object.keys(hazards) as HazardKind[])("%s rani raz, w swoich granicach", (kind) => {
    const { minDamage, maxDamage } = hazards[kind];
    const amounts = new Set(seeds(400).map((rng) => 100 - stepOn(game({ site: 0, rng }), { id: 9, kind }).state.health));
    expect([Math.min(...amounts), Math.max(...amounts)]).toEqual([minDamage, maxDamage]);
    expect(rejection(stepOn(stepOn(game({ site: 0 }), { id: 9, kind }).state, { id: 9, kind }))).toBe("alreadyGathered");
  });
});

describe("znaleziska zmieniają grę", () => {
  it("włócznia o połowę zmniejsza rany od nocnych zwierząt", () => {
    const wound = (rng: number, armed: boolean) => eventsOf(endDay(game({ rng, inventory: armed ? [{ id: "spear", quantity: 1 }] : [] })), "attacked")[0]?.amount ?? 0;
    const bitten = seeds(100).filter((rng) => wound(rng, false) > 0);
    expect(bitten.length).toBeGreaterThan(20);
    for (const rng of bitten) expect(wound(rng, true)).toBe(Math.round(wound(rng, false) * 0.5));
  });
  it("z kompasem wystarczy mniejszy zapas, a bez smoły tratwa nie odpłynie", () => {
    const place = { zone: 0, x: 0, z: 0, turn: 0 }, tools = RAFT.tools.map((id) => ({ id, quantity: 1 }));
    const raft = { ...RAFT.materials, food: RAFT.foodWithCompass, place };
    const without = game({ raft, inventory: [...tools, { id: "cannedFood", quantity: 1 }] }), withCompass = game({ raft, inventory: [...tools, { id: "compass", quantity: 1 }, { id: "cannedFood", quantity: 1 }] });
    expect([raftFoodNeeded(without), raftFoodNeeded(withCompass)]).toEqual([RAFT.food, RAFT.foodWithCompass]);
    expect([isRaftReady(without), isRaftReady(withCompass)]).toEqual([false, true]);
    expect(packFood(without, "cannedFood").state.raft.food).toBe(RAFT.foodWithCompass + 50);
    expect(rejection(packFood(withCompass, "cannedFood"))).toBe("raftHasEnough");
    expect(isRaftReady({ ...withCompass, raft: { ...raft, tar: RAFT.materials.tar - 1 } })).toBe(false);
  });
  it("każdy rodzaj miejsca jest na mapie, a jedna jaskinia nie daje całej smoły", () => {
    for (const kind of Object.keys(plans) as SiteKind[]) expect(sites.some((site) => site.kind === kind)).toBe(true);
    expect(sites.every((site) => zones[site.zone])).toBe(true);
    expect(plans.cave.loot.filter((kind) => kind === "tar").length).toBeLessThan(RAFT.materials.tar);
    expect(sites.filter((site) => site.kind === "cave").length * 3).toBeGreaterThanOrEqual(RAFT.materials.tar * 2);
  });
});

const mazes = [1, 7, 42, 1234].flatMap((seed) => sites.map((_, site) => [seed, site] as const));
describe.each(mazes)("labirynt: seed %i, miejsce %i", (seed, site) => {
  const interior = createInterior(seed, site), items = furnish(interior), walker = createWalker(interior, items), plan = plans[interior.kind];

  it("jest stały, zamknięty i ma wszystko, co trzeba", () => {
    expect(furnish(createInterior(seed, site))).toEqual(items);
    for (let i = 0; i < interior.size; i++) for (const [a, b] of [[i, 0], [i, interior.size - 1], [0, i], [interior.size - 1, i]] as const) expect(interior.isOpen(a, b)).toBe(false);
    expect(items.filter((o) => o.kind === "exit")).toHaveLength(1);
    expect(items.filter((o) => o.kind === plan.treasure)).toHaveLength(1);
    expect(items.filter((o) => plan.loot.includes(o.kind as never)).length).toBe(plan.loot.length);
    expect(items.filter((o) => o.kind === plan.hazard).length).toBeGreaterThan(plan.hazards / 2);
    // Skarb leży daleko, ale jedna pochodnia wystarcza na drogę tam.
    const far = interior.wayOut(items.find((o) => o.kind === plan.treasure)!);
    expect(far).toBeGreaterThan(40);
    expect(far).toBeLessThan((LIGHT.torch / CLOCK.perWalkedSecond) * WALK_SPEED);
  });

  it("do każdej rzeczy da się dojść, nie nadeptując na pułapkę", () => {
    const step = 0.4, key = (p: Point) => `${Math.round(p.x / step)},${Math.round(p.z / step)}`;
    const free = (p: Point) => interior.margin(p) >= 0.35 && !items.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < (Object.hasOwn(hazards, o.kind) ? HAZARD_REACH : o.radius > 0 ? o.radius + 0.35 : 0));
    const start = { x: Math.round(interior.start.x / step) * step, z: Math.round(interior.start.z / step) * step };
    const seen = new Set([key(start)]), queue = [start], reached = new Set<number>();
    expect(free(start)).toBe(true);
    for (const p of queue) {
      const target = walker.nearest(p);
      if (target) reached.add(target.id);
      for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]] as const) {
        const q = { x: p.x + dx, z: p.z + dz };
        if (seen.has(key(q)) || !free(q)) continue;
        seen.add(key(q));
        queue.push(q);
      }
    }
    for (const o of items) if (isNode(o) || o.kind === "exit") expect(reached.has(o.id), `${o.kind} ${o.id}`).toBe(true);
  });

  it("nie da się przejść przez ścianę, a kamera wie, gdzie one są", () => {
    for (let a = 0; a < 10; a++) {
      let p: Point = interior.start;
      for (let i = 0; i < 1500; i++) p = walker.step(p, { x: Math.cos(a * 0.63 + Math.floor(i / 150)), z: Math.sin(a * 0.63 + Math.floor(i / 150)) }, 0.05);
      expect(interior.margin(p)).toBeGreaterThan(0.3);
    }
    expect(walker.insideRock(interior.start.x, FLOOR + 1, interior.start.z)).toBe(false);
    expect(walker.insideRock(interior.start.x, FLOOR + interior.height, interior.start.z)).toBe(true);
    expect(walker.insideRock(interior.start.x, FLOOR + 1, interior.start.z + TILE * 2)).toBe(true);
  });
});

it("w labiryncie nie ma rzeczy z heksu bez opisu", () => {
  for (const { treasure, loot } of Object.values(plans)) for (const kind of [treasure, ...loot]) expect(gatherNodes[kind].regrowDays).toBeUndefined();
});
