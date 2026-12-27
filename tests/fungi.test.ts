import { describe, expect, it } from "vitest";
import { gather, wait } from "../src/game/actions";
import { insideKey, sites } from "../src/game/data/sites";
import { creatures } from "../src/game/data/creatures";
import { zones } from "../src/game/data/zones";
import { CAVE_BACK, NEVER, wound } from "../src/game/fight";
import { loadGame, SAVE_KEY } from "../src/game/save";
import type { GameState } from "../src/game/state";
import { takeTurn } from "../src/game/turn";
import { spawnInside } from "../src/world/creatures";
import { fungiOn, hostOf, idInZone, isDamp } from "../src/world/fieldItems";
import { findsOn } from "../src/world/finds";
import { createInterior, furnish } from "../src/world/interior";
import { FINDS } from "../src/game/tides";
import { eventsOf, game, memoryStore } from "./helpers";
import { countItem } from "../src/game/effects";
import { worldOf } from "./world";

const { land, itemsOf } = worldOf(7), JUNGLE = 1, SWAMP = zones.findIndex(({ biome }) => biome === "swamp");
const fresh = (state: GameState): GameState => ({ ...state, minute: 355, health: 100, hunger: 100, thirst: 100, stamina: 100, weather: "sunny" });
const dawn = (state: GameState, days = 1) => { for (let i = 0; i < days; i++) state = wait(fresh(state), 10).state; return state; };
const lands = () => ({ x: 0, y: 0, z: 0 });

describe("grzyby w wilgotnych miejscach", () => {
  it("jest ich dużo przy rozlewiskach bagien i w głębi dżungli, a nowe wyrastają w takich samych miejscach", () => {
    for (const [zone, kind, most] of [[JUNGLE, "boleteRing", 6], [SWAMP, "amanitaRing", 8], [SWAMP, "boleteRing", 6]] as const) {
      const biome = zones[zone]!.biome, all = itemsOf(zone), damp = all.filter((o) => o.kind === kind && isDamp(land, biome, o));
      expect(damp.length, `${biome} ${kind}`).toBeGreaterThanOrEqual(most);
      const grown = findsOn(land, zone, all, { storms: 0, day: 1, sprouts: [0, 1, 2, 3].map((n) => ({ zone, id: FINDS.sprouts + n, kind })) }).filter((o) => o.kind === kind);
      expect(grown.length).toBe(4);
      expect(grown.filter((o) => isDamp(land, biome, o)).length, `${biome} ${kind}`).toBeGreaterThanOrEqual(3);
    }
  });
  it("mięta, babka i grzyby po zerwaniu wyrastają stopniowo gdzie indziej", () => {
    for (const kind of ["mintPatch", "plantainPatch", "boleteRing", "amanitaRing"] as const) {
      const state = gather(fresh(game({ zone: JUNGLE })), { id: 5, kind, zone: JUNGLE }).state;
      expect(state.regrowing).toMatchObject([{ zone: JUNGLE, id: 5, kind }]);
      expect(dawn(state, 10).sprouts).toMatchObject([{ zone: JUNGLE, kind }]);
    }
  });
});

describe("lakownica na pniu", () => {
  const fixed = itemsOf(JUNGLE), found = fixed.filter((o) => o.kind === "treeFungus"), one = found[0]!, tree = hostOf(one, fixed)!;
  const fungus = { id: idInZone(one.id), kind: "treeFungus" as const, zone: JUNGLE }, trunk = { id: idInZone(tree.id), kind: "tree" as const, zone: JUNGLE, lands, fungi: fungiOn(tree, fixed).map(({ id }) => idInZone(id)) };
  const woodsman = () => fresh(game({ zone: JUNGLE, hand: "axe", inventory: [{ id: "axe", quantity: 1 }] }));
  it("rośnie przy samych pniach", () => {
    expect(found.length).toBeGreaterThanOrEqual(5);
    for (const o of found) { const host = hostOf(o, fixed)!; expect(Math.hypot(o.x - host.x, o.z - host.z)).toBeLessThan(host.radius * 1.4); expect(Math.hypot(o.x - host.x, o.z - host.z)).toBeGreaterThan(0.25); }
    expect(trunk.fungi).toEqual([fungus.id]);
  });
  it("odrasta na swoim drzewie, dopóki ono stoi", () => {
    const { state } = gather(woodsman(), fungus);
    expect(countItem(state, "reishi")).toBeGreaterThan(0);
    expect(state.gathered[JUNGLE]).toContain(fungus.id);
    expect(dawn(state, 8).gathered[JUNGLE]).not.toContain(fungus.id);
  });
  it("po ścięciu drzewa spada na ziemię i nigdy nie wraca, także zerwana wcześniej", () => {
    const whole = gather(woodsman(), trunk), bare = gather(fresh(gather(woodsman(), fungus).state), trunk);
    expect(whole.state.dropped.filter(({ itemId }) => itemId === "reishi")).toHaveLength(1);
    expect(eventsOf(whole, "spilled")[0]).toMatchObject({ items: { reishi: 1 } });
    expect(bare.state.dropped.filter(({ itemId }) => itemId === "reishi")).toHaveLength(0);
    for (const { state } of [whole, bare]) expect(dawn(state, 12).gathered[JUNGLE]!.filter((id) => id === fungus.id)).toHaveLength(1);
  });
});

describe("jaskinie", () => {
  const cave = 0, fort = sites.findIndex(({ kind }) => kind === "fort"), inside = (site: number) => fresh(game({ site, hand: null, offhand: "torch", light: 500, inventory: [{ id: "torch", quantity: 3 }] }));
  const slay = (site: number) => { const { id, kind } = spawnInside(createInterior(7, site))[0]!; return takeTurn(inside(site), {}, (turn) => { wound(turn, { id, kind }, creatures[kind].threat!.health); }).state; };
  it("świecące grzyby rosną tylko w nich, na każdym poziomie", () => {
    sites.forEach(({ kind, deeper = [] }, site) => {
      const count = furnish(createInterior(7, site)).filter((o) => o.kind === "mooncapRing").length;
      if (kind === "cave") expect(count, `jaskinia ${site}`).toBeGreaterThanOrEqual(3 + deeper.length * 2); else expect(count).toBe(0);
    });
  });
  it("potwory wracają po kilku dniach tylko w jaskiniach i nigdy przy graczu w środku", () => {
    const key = insideKey(cave), beaten = slay(cave), day = beaten.hunted[key]![0]!.day - beaten.day;
    expect(day).toBeGreaterThanOrEqual(CAVE_BACK[0]);
    expect(day).toBeLessThanOrEqual(CAVE_BACK[1]);
    expect(dawn({ ...beaten, site: null }, CAVE_BACK[1]).hunted[key]).toBeUndefined();
    expect(dawn(beaten, CAVE_BACK[1]).hunted[key]).toHaveLength(1);
    expect(slay(fort).hunted[insideKey(fort)]![0]!.day).toBe(NEVER);
  });
  it("grzyby też odrastają", () => {
    const { state } = gather(inside(cave), { id: 400, kind: "mooncapRing" });
    expect(countItem(state, "mooncap")).toBeGreaterThan(0);
    expect(dawn(state, 6).gathered[insideKey(cave)] ?? []).not.toContain(400);
  });
  it("stary zapis: pokonane potwory z jaskiń wrócą, a z fortów nie", () => {
    const store = memoryStore(), slain = [{ id: 1, hurt: 99, day: NEVER }];
    store.setItem(SAVE_KEY, JSON.stringify({ version: 73, state: game({ day: 20, hunted: { [insideKey(cave)]: slain, [insideKey(fort)]: slain } }) }));
    const { hunted } = loadGame(store)!;
    expect([hunted[insideKey(cave)]![0]!.day, hunted[insideKey(fort)]![0]!.day]).toEqual([20 + CAVE_BACK[0], NEVER]);
  });
  it("skały urozmaicają korytarze, ale nie zagradzają drogi do niczego", () => {
    const STEP = 0.25, BODY = 0.35;
    sites.forEach(({ kind, name }, site) => {
      if (kind !== "cave") return;
      for (const seed of [7, 21, 99]) {
        const interior = createInterior(seed, site), items = furnish(interior), solid = items.filter((o) => o.radius > 0), rocks = items.filter((o) => ["caveRock", "stalagmite", "stalactite"].includes(o.kind));
        expect(rocks.length, name).toBeGreaterThan(60);
        for (const o of rocks) if (o.kind === "stalactite") { const gap = interior.ceilingAt(o.x, o.z) - o.y; expect(gap).toBeGreaterThan(-0.2); expect(gap).toBeLessThan(0.6); }
        // Kratki co ćwierć metra zalewamy od wejścia, z miejscem na całą postać.
        const near = new Map<string, typeof solid>(), key = (x: number, z: number) => `${Math.round(x / STEP)},${Math.round(z / STEP)}`;
        for (const o of solid) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const at = `${Math.floor(o.x) + i},${Math.floor(o.z) + j}`; near.set(at, [...(near.get(at) ?? []), o]); }
        const free = (x: number, z: number) => interior.margin({ x, z }) >= BODY && (near.get(`${Math.floor(x)},${Math.floor(z)}`) ?? []).every((o) => Math.hypot(o.x - x, o.z - z) >= o.radius + BODY);
        const seen = new Set<string>(), line = [interior.center(interior.entry)];
        for (const { x, z } of line) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const p = { x: x + i * STEP, z: z + j * STEP };
          if (interior.fromDoor(p) < 8 || seen.has(key(p.x, p.z)) || !free(p.x, p.z)) continue;
          seen.add(key(p.x, p.z)); line.push(p);
        }
        const open = [...interior.levels.flatMap(({ cells }) => cells)];
        for (let j = 0; j < interior.size; j++) for (let i = 0; i < interior.size; i++) if (interior.isMaze(i, j)) open.push({ i, j });
        const reached = (x: number, z: number, far: number) => line.some((p) => Math.abs(p.x - x) < far && Math.abs(p.z - z) < far);
        for (const cell of open) { const { x, z } = interior.center(cell); expect(reached(x, z, 1.4), `${name}, świat ${seed}, kratka ${cell.i},${cell.j}`).toBe(true); }
      }
    });
  }, 30_000);
});
