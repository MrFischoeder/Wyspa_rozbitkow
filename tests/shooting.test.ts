import { canoePlan } from "../src/game/raftPlan";
import { LIGHT } from "../src/game/data/balance";
import { describe, expect, it } from "vitest";
import { hold, wait } from "../src/game/actions";
import type { ItemId } from "../src/game/data/items";
import { items } from "../src/game/data/items";
import { shooters, SHOOTING } from "../src/game/data/ranged";
import { hitCreature, hurtOf } from "../src/game/fight";
import { loadGame, SAVE_VERSION, saveGame } from "../src/game/save";
import { harpoonHazard, landShot, lyingNear, pickUp, pullOf, readyShooter, shoot } from "../src/game/shooting";
import type { GameState } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { aimedAt, fly, launch, lineOfSight, type Flight } from "../src/world/projectiles";
import { eventsOf, game, memoryStore, raftOf, rejection, seeds } from "./helpers";
import { worldOf } from "./world";

const armed = (hand: ItemId, ammo: number, changes: Partial<GameState> = {}) => {
  const { ammo: id } = shooters[hand]!;
  return game({ hand, inventory: [{ id: hand, quantity: items[hand].stack > 1 ? ammo : 1 }, ...(id === hand ? [] : [{ id, quantity: ammo }])].filter(({ quantity }) => quantity > 0), ...changes });
};
const boar = { id: 3, kind: "wildBoar" as const, zone: 0 };
const spot = { site: null, x: 1, y: 0, z: 0 };

const load = (version: number, value: unknown) => loadGame({ ...memoryStore(), getItem: () => JSON.stringify({ version, state: value }) });
describe("strzelanie i rzucanie", () => {
  it("łuk zużywa strzałę, trochę siebie i staminę, a bez strzał nie strzela", () => {
    const result = shoot(armed("bow", 2));
    expect(eventsOf(result, "shot")).toMatchObject([{ itemId: "arrow" }]);
    expect(countItem(result.state, "arrow")).toBe(1);
    expect(result.state.inventory.find(({ id }) => id === "bow")?.wear).toBe(shooters.bow!.wear);
    expect(result.state.stamina).toBeLessThan(100);
    expect(rejection(shoot(armed("bow", 0)))).toBe("noAmmo");
    expect(rejection(shoot(game({ hand: null })))).toBe("cantHold");
    expect(rejection(shoot(armed("bow", 2, { stamina: 1 })))).toBe("tooTired");
  });
  it("rzucona włócznia opuszcza rękę ze swoim zużyciem i wraca po podniesieniu", () => {
    const state = game({ hand: "spear", inventory: [{ id: "spear", quantity: 1, wear: 20 }] }), thrown = shoot(state);
    expect(thrown.state.hand).toBeNull();
    expect(countItem(thrown.state, "spear")).toBe(0);
    const [shot] = eventsOf(thrown, "shot"), down = landShot(thrown.state, { ...spot, itemId: "spear", wear: shot!.wear }, { struck: true });
    expect(down.state.dropped).toMatchObject([{ itemId: "spear", wear: 30 }]);
    const near = { ...down.state, position: { x: 0.5, z: 0 } };
    expect(lyingNear(near, 0)).toBe(0);
    expect(lyingNear({ ...near, position: { x: 9, z: 0 } }, 0)).toBe(-1);
    const back = pickUp(near, 0).state;
    expect(back).toMatchObject({ hand: "spear", dropped: [], inventory: [{ id: "spear", wear: 30 }] });
    expect(eventsOf(landShot(thrown.state, { ...spot, itemId: "spear", wear: 95 }, { struck: true }), "toolBroke")).toHaveLength(1);
  });
  it("harpun wraca na linie, działa pod wodą, a inna broń nie", () => {
    const diving = { swimming: true, dive: { wreck: 0, y: -4, breath: 20 } };
    const harpoon = shoot(armed("harpoon", 1, diving));
    expect(rejection(harpoon)).toBeUndefined();
    expect(harpoon.state.hand).toBe("harpoon");
    expect(landShot(harpoon.state, { ...spot, itemId: "harpoon" }).state.dropped).toEqual([]);
    expect(readyShooter(armed("bow", 3, diving))).toBeNull();
    expect(rejection(shoot(armed("bow", 3, diving)))).toBe("underwater");
    expect(readyShooter(armed("harpoon", 1, { sailing: 0, boats: [{ ...raftOf(), plan: canoePlan }] }))).toBeNull();
    const hunted = harpoonHazard(armed("harpoon", 1, diving), { id: 9, kind: "shark" });
    expect(countItem(hunted.state, "fish")).toBe(2);
    expect(rejection(harpoonHazard(hunted.state, { id: 9, kind: "shark" }))).toBe("alreadyGathered");
  });
  it("rzucona pochodnia pali się na ziemi i gaśnie z czasem", () => {
    const lit = shoot(armed("torch", 1, { light: 30 }));
    expect(eventsOf(lit, "shot")).toMatchObject([{ itemId: "torch", burns: 30 }]);
    // Następną gracz odpala od tej, którą rzuca, a zgaszoną nie da się rzucić.
    expect(lit.state.light).toBe(LIGHT.torch);
    expect(countItem(lit.state, "torch")).toBe(0);
    expect(shoot({ ...lit.state, light: 20 }).state.light).toBe(0);
    const down = landShot(lit.state, { ...spot, itemId: "torch", burns: 30 }).state;
    // Płonącą da się podnieść: wraca do ręki i pali się dalej. Kto ma już inną zapaloną, nie bierze takiej na wypaleniu.
    const by = { ...down, position: { x: 1, z: 0 } };
    expect(lyingNear(by, 0)).toBe(-1);
    const dark = { ...by, light: 0, offhand: null }, back = pickUp(dark, lyingNear(dark, 0)).state;
    expect([back.light, back.offhand, back.dropped.length, countItem(back, "torch")]).toEqual([30, "torch", 0, 0]);
    expect(pickUp({ ...dark, offhand: "woodShield", inventory: [{ id: "woodShield", quantity: 1 }] }, 0).state).toMatchObject({ light: 30, offhand: "woodShield", dropped: [] });
    const fresh = { ...by, dropped: [{ ...by.dropped[0]!, burns: 140 }] }, two = pickUp({ ...fresh, light: 100 }, lyingNear(fresh, 0)).state;
    expect([two.light, countItem(two, "torch"), two.dropped.length]).toEqual([140, 1, 0]);
    expect(wait(down, 10).state.dropped[0]!.burns).toBeCloseTo(20);
    expect(wait(down, 31).state.dropped).toEqual([]);
    expect(rejection(shoot(armed("torch", 2)))).toBe("noAmmo");
  });
  it("woda zabiera strzały, a na lądzie pęka dopiero co czwarta", () => {
    expect(eventsOf(landShot(game(), { ...spot, itemId: "arrow" }, { lost: true }), "shotLost")).toHaveLength(1);
    let quiver = game();
    const broke = Array.from({ length: 8 }, () => { const result = landShot(quiver, { ...spot, itemId: "arrow" }); quiver = result.state; return eventsOf(result, "shotBroke").length; });
    expect(broke).toEqual([0, 0, 0, 1, 0, 0, 0, 1]);
    expect(quiver.dropped).toHaveLength(6);
    expect(load(SAVE_VERSION, { ...quiver, shotWear: { arrow: 2 } })?.shotWear).toEqual({ arrow: 2 });
    for (const shotWear of [{ arrow: 9 }, { wood: 1 }]) expect(load(SAVE_VERSION, { ...quiver, shotWear })).toBeNull();
    let state = game();
    for (let i = 0; i < SHOOTING.lying + 5; i++) state = landShot(state, { ...spot, x: i, itemId: "stone" }).state;
    expect(state.dropped).toHaveLength(SHOOTING.lying);
    expect(state.dropped.at(-1)!.x).toBe(SHOOTING.lying + 4);
  });
  it("siła trafienia rośnie z naciągiem, a zaskoczenie ją podwaja", () => {
    const hurt = (pull: number, ambush = false) => Math.max(...seeds(30).map((rng) => hurtOf(hitCreature(game({ rng, hand: "bow", inventory: [{ id: "bow", quantity: 1 }] }), boar, { ambush, shot: { by: "bow", pull } }).state, boar)));
    expect(pullOf(0)).toBe(SHOOTING.weak);
    expect(pullOf(3)).toBe(1);
    expect(hurt(pullOf(0))).toBeLessThan(hurt(1));
    expect(hurt(1, true)).toBeGreaterThan(hurt(1) * 1.6);
    const quiet = hitCreature(game({ hand: "bow", stamina: 0 }), boar, { shot: { by: "bow", pull: 1 } });
    expect(rejection(quiet)).toBeUndefined();
  });
  it("kamień można wziąć do ręki, a cios nim nie zużywa całego stosu", () => {
    const held = hold(game({ inventory: [{ id: "stone", quantity: 3 }] }), "stone").state;
    expect(held.hand).toBe("stone");
    expect(hitCreature(held, boar).state.inventory).toEqual([{ id: "stone", quantity: 3 }]);
  });
  it("zapis pamięta leżące rzeczy, a stary zapis zaczyna bez nich", () => {
    const store = memoryStore(), state = game({ dropped: [{ ...spot, itemId: "spear", wear: 12 }, { ...spot, itemId: "torch", burns: 5 }] });
    saveGame(store, state);
    expect(loadGame(store)?.dropped).toEqual(state.dropped);
    const { dropped: _, ...old } = game();
    expect(load(32, old)?.dropped).toEqual([]);
    for (const broken of [{ itemId: "wood" }, { x: null }, { site: 99 }, { burns: 1e6 }]) expect(load(SAVE_VERSION, { ...state, dropped: [{ ...spot, itemId: "arrow", ...broken }] })).toBeNull();
  });
});

describe("lot pocisku", () => {
  const start = { x: 0, y: 1.5, z: 0 }, ground = (_x: number, y: number) => y <= 0;
  const shot = (to: { x: number; y: number; z: number }, speed: number, gravity: number, range = 200, straight = 0): Flight => ({ ...start, ...launch(start, to, speed, gravity, straight), itemId: "arrow", gravity, straight, draw: 1, gone: 0, range });
  it("trafia w cel mimo opadania, przy każdej broni i krótkich albo długich klatkach", () => {
    for (const [id, { speed, gravity, rope, straight, aim }] of Object.entries(shooters)) for (const away of [4, 9, aim - 1]) for (const dt of [0.016, 0.2]) {
      const mark = { x: away, y: 0.8, z: 2, r: 0.6 }, one = shot(mark, speed, gravity, rope && rope + 1, straight);
      let struck = null;
      for (let t = 0; t < 4 && !struck; t += dt) struck = fly(one, dt, ground, [mark]);
      expect(struck, `${id} ${away} ${dt}`).toBe(mark);
    }
  });
  it("kamień leci najpierw prosto, a dopiero potem opada, i to krócej niż włócznia", () => {
    const far = (id: "stone" | "spear") => { const { speed, gravity, straight } = shooters[id]!, one = shot({ x: 60, y: 1.5, z: 0 }, speed, 0, 200, straight); one.gravity = gravity; const path = [one.y]; while (!fly(one, 0.02, ground, [])) path.push(one.gone < straight ? one.y : -1); return { path: path.filter((y) => y >= 0), end: one.gone }; };
    const stone = far("stone"), spear = far("spear");
    for (const y of [...stone.path, ...spear.path]) expect(y).toBeCloseTo(1.5);
    expect(stone.end).toBeGreaterThan(18);
    expect(spear.end).toBeGreaterThan(stone.end + 3);
  });
  it("zatrzymuje się na przeszkodzie i na końcu liny", () => {
    const wall = shot({ x: 20, y: 1.5, z: 0 }, 30, 0);
    expect(fly(wall, 1, (x) => x > 5, [])).toBe("stop");
    expect(wall.x).toBeGreaterThan(4.5);
    expect(wall.x).toBeLessThanOrEqual(5);
    const rope = shot({ x: 20, y: 1.5, z: 0 }, 17, 0, 14);
    expect(fly(rope, 2, () => false, [])).toBe("stop");
    expect(rope.gone).toBeLessThan(14.5);
  });
  it("celownik łapie cel tuż obok, a nie daleki od niego", () => {
    const way = { x: 0, y: 0, z: 1 }, near = { x: 0.9, y: 0, z: 15, r: 0.7 }, off = { x: 6, y: 0, z: 15, r: 0.7 };
    expect(aimedAt({ x: 0, y: 0, z: 0 }, way, [off, near], 40)).toBe(near);
    expect(aimedAt({ x: 0, y: 0, z: 0 }, way, [off], 40)).toBeNull();
    expect(aimedAt({ x: 0, y: 0, z: 0 }, way, [near], 10)).toBeNull();
    expect(lineOfSight({ x: 0, y: 0, z: 0 }, way, 1, 40, (_x, _y, z) => z > 12).z).toBeCloseTo(12, 0);
  });
  it("pnie drzew i skały zatrzymują strzały, a powietrze nad nimi nie", () => {
    const { land, itemsOf, walkerOn } = worldOf(7), walker = walkerOn(0), items = itemsOf(0), tree = land.fields[0]!;
    const palm = items.find((o) => o.kind === "palm")!;
    expect(walker.stopsShot(palm.x, palm.y + 1.5, palm.z)).toBe(true);
    expect(walker.stopsShot(palm.x, palm.y + 40, palm.z)).toBe(false);
    expect(walker.stopsShot(tree.center.x, land.heightAt(tree.center.x, tree.center.z) - 0.1, tree.center.z)).toBe(true);
  });
});
