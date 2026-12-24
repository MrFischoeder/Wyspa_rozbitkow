import { afterEach, describe, expect, it } from "vitest";
import { craft } from "../src/game/actions";
import { amends, gifts, lines, people, TRIBE, VILLAGE_ZONE } from "../src/game/data/tribe";
import { items, type ItemId } from "../src/game/data/items";
import { creatures } from "../src/game/data/creatures";
import { hitCreature, hurtOf } from "../src/game/fight";
import { placeHouse } from "../src/game/house";
import { placeIslands } from "../src/game/data/zones";
import { rollLayout } from "../src/game/layout";
import { emptyPlan, setRoom } from "../src/game/plan";
import { countItem } from "../src/game/turn";
import { apologize, feast, giftsOf, give, greet, isFriend } from "../src/game/tribe";
import { loadGame, SAVE_KEY, saveGame } from "../src/game/save";
import { createLand } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";
import { createFolk, GUARDED, shoreSpot, taskOf, type Scene } from "../src/world/folk";
import { spawnLand, wake, type Animal } from "../src/world/creatures";
import { captives } from "../src/game/data/captives";
import { GIFT_STONE, huts, PEN } from "../src/world/ruins";
import { game, memoryStore, rejection } from "./helpers";

const bag = (...list: [ItemId, number][]) => list.map(([id, quantity]) => ({ id, quantity }));
const visit = (changes = {}) => game({ zone: VILLAGE_ZONE, ...changes });
const plan = setRoom(setRoom(emptyPlan(), 0, 12, true), 0, 13, true);
const reload = (state: Parameters<typeof saveGame>[1]) => { const store = memoryStore(); saveGame(store, state); return loadGame(store); };
const known = { trust: 10, met: true, angry: false };

describe("zaufanie osady", () => {
  it("wita tego, kto schował broń, i tylko raz", () => {
    expect(rejection(greet(visit({ hand: "spear", inventory: bag(["spear", 1]) })))).toBe("weaponOut");
    const { state, events } = greet(visit());
    expect(state.tribe).toMatchObject({ met: true, trust: TRIBE.greeting });
    expect(events).toContainEqual({ type: "tribeTrust", why: "greeting", gained: TRIBE.greeting });
    expect(rejection(greet(state))).toBe("notHere");
    expect(rejection(greet(game()))).toBe("notHere");
  });
  it("przyjmuje jeden dar dziennie, a po kilku gracz jest przyjacielem", () => {
    let state = visit({ tribe: known, inventory: bag(["pearl", 3], ["stone", 2]) });
    expect(giftsOf(state)).toEqual(["pearl"]);
    expect(rejection(give(state, "stone"))).toBe("notHere");
    ({ state } = give(state, "pearl"));
    expect([state.tribe.trust, countItem(state, "pearl")]).toEqual([10 + gifts.pearl!, 2]);
    expect(rejection(give(state, "pearl"))).toBe("giftToday");
    const { state: next, events } = give({ ...state, day: state.day + 1 }, "pearl");
    expect(isFriend(next)).toBe(true);
    expect(events).toContainEqual({ type: "tribeFriend" });
  });
  it("karmi przyjaciela raz dziennie", () => {
    expect(rejection(feast(visit({ tribe: known })))).toBe("notHere");
    const { state } = feast(visit({ tribe: { ...known, trust: TRIBE.friend }, hunger: 20, thirst: 20 }));
    expect(state.hunger).toBeGreaterThan(70);
    expect(rejection(feast(state))).toBe("fedToday");
  });
  it("cała złości się po napaści na kogokolwiek, a bezbronnemu nic się nie dzieje", () => {
    const before = visit({ tribe: { ...known, trust: 80 } }), beast = { id: 40, kind: "villager" as const, zone: VILLAGE_ZONE }, { state, events } = hitCreature(before, beast);
    expect(state.tribe).toMatchObject({ trust: 0, angry: true });
    expect(events).toContainEqual({ type: "tribeAngered" });
    expect(hurtOf(state, beast)).toBe(0);
    expect(rejection(give({ ...state, inventory: bag(["pearl", 1]) }, "pearl"))).toBe("tribeAngry");
    const guard = { ...beast, kind: "warrior" as const };
    expect(hurtOf(hitCreature(before, guard).state, guard)).toBeGreaterThan(0);
  });
  it("ma dzieci, których nie da się uderzyć ani trafić", () => {
    const before = visit({ tribe: known }), child = { id: 60, kind: "villageChild" as const, zone: VILLAGE_ZONE };
    expect(creatures.villageChild.threat).toBeUndefined();
    expect(rejection(hitCreature(before, child))).toBe("alreadyGathered");
  });
  it("godzi się dopiero za drogie dary i od zera", () => {
    const angry = { trust: 0, met: true, angry: true };
    expect(rejection(apologize(visit({ tribe: angry, inventory: bag(["pearl", 3]) })))).toBe("missingItem");
    for (const price of amends) {
      const { state } = apologize(visit({ tribe: angry, inventory: bag(...(Object.entries(price) as [ItemId, number][])) }));
      expect(state.tribe).toEqual({ trust: 0, met: true, angry: false });
      expect(state.inventory).toEqual([]);
    }
  });
  it("nie pozwala budować na całej wyspie", () => {
    for (const zone of [17, 18, VILLAGE_ZONE]) {
      expect(rejection(craft(visit({ zone, inventory: bag(["stick", 20], ["stone", 20]) }), "campfire"))).toBe("tribalLand");
      expect(rejection(placeHouse(visit({ zone }), plan, { x: 0, z: 0, turn: 0 }))).toBe("tribalLand");
    }
    expect(rejection(placeHouse(game(), plan, { x: 0, z: 0, turn: 0 }))).not.toBe("tribalLand");
  });
  it("zostaje w zapisie, a stary zapis dostaje nową osadę", () => {
    const state = visit({ tribe: { ...known, gave: 3, fed: 2 } });
    expect(reload(state)?.tribe).toEqual(state.tribe);
    const { tribe: _, ...old } = state, raw = JSON.stringify({ version: 45, state: { ...old, gathered: { 0: [1], [VILLAGE_ZONE]: [5] } } });
    const store = memoryStore();
    store.setItem(SAVE_KEY, raw);
    expect(loadGame(store)).toMatchObject({ tribe: { trust: 0, met: false, angry: false }, gathered: { 0: [1] } });
    expect(reload({ ...state, tribe: { ...known, trust: 200 } })).toBeNull();
  });
  it("ma dary i słowa, które istnieją", () => {
    for (const id of Object.keys(gifts)) expect(items[id as ItemId]).toBeDefined();
    for (const { role } of people) expect(lines[role].length).toBeGreaterThan(1);
    for (const [hut] of huts.entries()) expect(people.filter((one) => one.hut === hut).length).toBeLessThanOrEqual(2);
  });
});

describe("osada na wyspie", () => {
  afterEach(() => placeIslands(null));
  const settle = (seed: number) => {
    placeIslands(rollLayout(seed));
    const land = createLand(seed), village = land.stations.find(({ kind }) => kind === "village")!;
    return { land, village, folk: createFolk(village, land) };
  };
  const scene = (land: ReturnType<typeof settle>, more: Partial<Scene> = {}): Scene => ({ minute: 600, day: 2, angry: false, alarm: false, player: { ...land.village.toWorld(0, 200) }, prey: true, beasts: [], scare: () => {}, captive: () => "held", ...more });

  it.each([1, 2, 7, 23, 104])("mieści się na suchym, równym gruncie i ma drogę do morza (świat %i)", (seed) => {
    const { land, village } = settle(seed), sea = shoreSpot(village, land);
    for (const [x, z] of [[-20, -33], [20, -33], [-20, 30], [20, 30], [0, 0]] as const) { const p = village.toWorld(x, z); expect(land.shoreAt(p.x, p.z)).toBeGreaterThan(2); expect(Math.abs(land.heightAt(p.x, p.z) - village.y)).toBeLessThan(0.6); }
    expect(land.shoreAt(sea.x, sea.z)).toBeLessThan(3);
    const things = scatterField(land, VILLAGE_ZONE).filter(({ kind, radius }) => radius > 0 && kind !== "village"), gate = village.toWorld(0, 34), length = Math.hypot(sea.x - gate.x, sea.z - gate.z);
    for (const o of things) {
      expect(village.within(o, 0), o.kind).toBe(false);
      for (let d = 0; d < length; d += 0.5) expect(Math.hypot(o.x - gate.x - ((sea.x - gate.x) * d) / length, o.z - gate.z - ((sea.z - gate.z) * d) / length), o.kind).toBeGreaterThan(o.radius);
    }
  });

  it("dzieci są na końcu listy, żeby nikt nie zmienił numeru", () => {
    // Doszły później, więc w starych zapisach nikt inny nie zmienił numeru.
    const born = spawnLand(settle(7).land, VILLAGE_ZONE);
    expect(born.slice(-2).map(({ kind }) => kind)).toEqual(["villageChild", "villageChild"]);
    expect(born.map(({ id }) => id)).toEqual(born.map((_, i) => i));
  });
  it("prowadzi wszystkich przez cały dzień, a nikt nie przechodzi przez ściany", () => {
    const home = settle(7), { land, village, folk } = home, all = spawnLand(land, VILLAGE_ZONE).filter(({ person }) => person !== undefined).map(wake);
    expect(all).toHaveLength(people.length);
    const guests = spawnLand(land, VILLAGE_ZONE).filter(({ captive }) => captive !== undefined).map(wake);
    expect(guests).toHaveLength(captives.length);
    for (const [minute, place] of [[600, "held"], [600, "guest"], [1400, "guest"], [600, "guest"]] as const) for (let t = 0; t < 90; t += 0.2) for (const one of guests) {
      const jumped = { x: one.x, z: one.z };
      folk.guide(one, 0.2, scene(home, { minute, captive: () => place }));
      const out = village.push(one, 0.2, village.topAt(one) ?? village.y), leaving = Math.hypot(one.x - village.toWorld(PEN.x, PEN.z).x, one.z - village.toWorld(PEN.x, PEN.z).z) < 4.5;
      if (t > 1) expect(Math.hypot(one.x - jumped.x, one.z - jumped.z)).toBeLessThan(0.5);
      if (!leaving) expect(Math.hypot(out.x - one.x, out.z - one.z), captives[one.spawn.captive!]!.name).toBeLessThan(0.06);
    }
    for (const day of [2, 7]) for (let minute = 300; minute < 1430; minute += 15) for (let t = 0; t < 40; t++) for (const one of all) {
      folk.guide(one, 0.4, scene(home, { minute: minute + t * 0.4, day }));
      const y = village.topAt(one) ?? village.y, out = village.push(one, 0.25, y);
      expect(Math.hypot(out.x - one.x, out.z - one.z), `${people[one.spawn.person!]!.name} ${minute}`).toBeLessThan(0.02);
      expect(y - village.y).toBeLessThan(0.5);
    }
    // Po 23:00 śpią wszyscy poza strażą.
    expect(all.filter(({ asleep }) => asleep)).toHaveLength(people.length - 2);
  });
  it("chowa bezbronnych, gdy drży ziemia albo ktoś napadnie", () => {
    const home = settle(7), all = spawnLand(home.land, VILLAGE_ZONE).filter(({ person }) => person !== undefined).map(wake), run = (more: Partial<Scene>, seconds: number) => { for (let t = 0; t < seconds; t += 0.2) for (const one of all) home.folk.guide(one, 0.2, scene(home, more)); };
    run({}, 60);
    expect(all.filter((one) => home.village.covers(one)).length).toBeLessThan(5);
    run({ alarm: true }, 40);
    expect(all.every((one) => home.village.covers(one))).toBe(true);
    run({}, 60);
    run({ angry: true }, 40);
    expect(all.filter((one) => home.village.covers(one)).map(({ spawn }) => people[spawn.person!]!.role)).not.toContain("warrior");
    expect(all.filter((one) => home.village.covers(one))).toHaveLength(people.length - 4);
  });
  it("wojownicy dobiegają do napastnika, ale nie za kamień darów", () => {
    const home = settle(7), { village, folk } = home, stone = village.toWorld(GIFT_STONE.x, GIFT_STONE.z), guards = spawnLand(home.land, VILLAGE_ZONE).filter(({ kind }) => kind === "warrior").map(wake);
    expect(folk.away(stone)).toBeGreaterThan(GUARDED);
    const chasing = (player: { x: number; z: number }, seconds: number) => { const mad = new Set<Animal>(); for (let t = 0; t < seconds; t += 0.2) for (const one of guards) if (!folk.guide(one, 0.2, scene(home, { angry: true, player }))) mad.add(one); return mad.size; };
    expect(chasing(stone, 20)).toBe(0);
    expect(chasing(village.toWorld(-18, 4), 25)).toBe(4);
  });
  it("wojownicy odpędzają drapieżnika", () => {
    const home = settle(7), scared: Animal[] = [], beast = wake({ id: 0, kind: "jaguar", ...home.village.toWorld(9, -6) }), guards = spawnLand(home.land, VILLAGE_ZONE).filter(({ kind }) => kind === "warrior").map(wake);
    for (let t = 0; t < 30 && !scared.length; t += 0.2) for (const one of guards) home.folk.guide(one, 0.2, scene(home, { beasts: [beast], scare: (o) => scared.push(o) }));
    expect(scared).toContain(beast);
  });
  it("co siódmy dzień rano zbiera się w kościele", () => {
    const there = people.map((_, i) => taskOf(i, 9 * 60, 7)).filter((task) => task !== "sea" && task.z < -17);
    expect(there).toHaveLength(people.length - 4);
  });
});
