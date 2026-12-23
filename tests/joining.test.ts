import { describe, expect, it } from "vitest";
import { zoneCenter } from "../src/game/data/zones";
import { buildHouse, changePlan, demolishHouse, missingPieces, placeHouse, refit } from "../src/game/house";
import { aligned, coverAt, ladderAt, overlaps, snap, touches, wallBeside } from "../src/game/joining";
import { cellAt, cellCenter, cellUnder, edgeKind, fromPlan, piecesOf, planProblem, ROOM, setRoom, STOREY, templates, tidy, toggleEdge, toggleRise, type Level } from "../src/game/plan";
import { loadGame, saveGame } from "../src/game/save";
import type { GameState, House, HousePlan, Position } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { createWalker, type Walker } from "../src/world/walker";
import { eventsOf, game, memoryStore, rejection, tools } from "./helpers";
import { worldOf } from "./world";

const [hut, home, tall, tower] = templates.map(({ plan }) => plan) as [HousePlan, HousePlan, HousePlan, HousePlan];
const finished = (plan: HousePlan, place = { zone: 0, x: 0, z: 0, turn: 0 }): House => ({ place, plan, built: piecesOf(plan).map(({ id }) => id) });
const materials = [...tools, { id: "plank" as const, quantity: 90 }, { id: "wood" as const, quantity: 9 }, { id: "stick" as const, quantity: 90 }, { id: "leaf" as const, quantity: 60 }, { id: "twine" as const, quantity: 20 }];
/** Buduje wszystko, czego brakuje przy danym domu. */
const complete = (state: GameState, index: number): GameState => {
  while (missingPieces(state.houses[index]!).length) {
    const { place, plan } = state.houses[index]!, result = buildHouse({ ...state, stamina: 100, hunger: 100, thirst: 100, inventory: materials, position: fromPlan(place, cellCenter(plan.rooms[0][0]!)) }, index);
    expect(rejection(result)).toBeUndefined();
    state = result.state;
  }
  return state;
};
const pair = (turn = 0.4, quarter = 0) => {
  const place = { zone: 0, x: 0, z: 0, turn }, spot = { ...fromPlan(place, { x: ROOM, z: 0 }), turn: turn + (quarter * Math.PI) / 2 };
  return complete(placeHouse(game({ houses: [finished(hut, place)], inventory: materials }), hut, spot).state, 1);
};

describe("wieże i drabiny", () => {
  it("wieża ma trzy poziomy na jednym polu, a każda drabina stoi przy innej ścianie", () => {
    expect(tower.rooms.map((cells) => cells.length)).toEqual([1, 1, 1, 0]);
    expect(planProblem(tower)).toBeNull();
    expect(piecesOf(tower).filter(({ kind }) => kind === "roof")).toHaveLength(1);
    expect(piecesOf(tower).filter(({ kind }) => kind === "ladder")).toHaveLength(2);
    // Bez drabiny na górę nie ma jak wejść, a drzwi w jej ścianie ją usuwają.
    expect(planProblem({ ...tower, stairs: [tower.stairs[0], null, null, null] })).toBe("noStairs");
    expect(toggleEdge(tower, 0, "h2,2", "window").stairs[0]).toBeNull();
  });
  it("da się wejść aż na czwarty poziom, a schody mogą stać na każdym piętrze", () => {
    let plan = tall;
    for (let c = 1; c <= 3; c++) for (let r = 1; r <= 3; r++) for (const level of [0, 1, 2] as const) plan = setRoom(plan, level, cellAt(c, r), true);
    plan = toggleEdge(plan, 0, "h2,4", "door");
    expect(planProblem(plan)).toBe("noStairs");
    const cell = cellAt(2, 3), stepped = toggleRise(plan, 1, cell);
    expect(stepped.stairs[1]).toEqual({ cell, way: 1 });
    expect(planProblem(stepped)).toBeNull();
    const top = toggleRise(setRoom(tower, 3, cellAt(2, 2), true), 2, cellAt(2, 2), true);
    expect(top.stairs[2]).toBeNull();
    expect(planProblem(toggleRise(toggleEdge(setRoom(tower, 3, cellAt(2, 2), true), 2, "h2,2", "window"), 2, cellAt(2, 2), true))).toBeNull();
  });
  it("po drabinie wchodzi się przyciskiem, gdy stoi już podłoga nad nią", () => {
    const house = finished(tower), foot = fromPlan(house.place, { x: 0, z: -0.9 }), side: Position = { ...fromPlan(house.place, { x: 0.9, z: 0 }), level: 1 };
    expect(ladderAt(house, foot)).toMatchObject({ level: 1, up: true });
    expect(ladderAt(house, { ...foot, level: 1 })).toMatchObject({ level: 0, up: false });
    expect(ladderAt(house, side)).toMatchObject({ level: 2, up: true });
    expect(ladderAt(house, { x: 9, z: 0 })).toBeNull();
    expect(ladderAt({ ...house, built: house.built.filter((id) => id !== `floor1:${cellAt(2, 2)}`) }, foot)).toBeNull();
    expect(coverAt(house, 2, cellAt(2, 2))).toBe("closed");
    expect(coverAt({ ...house, built: house.built.filter((id) => !id.startsWith("door")) }, 2, cellAt(2, 2))).toBe("roofed");
  });
});

describe("okna i drzwi w gotowej ścianie", () => {
  const state = game({ houses: [finished(hut)], inventory: materials, position: { x: 0, z: -1.1 } });
  it("najbliższą ścianę można wymienić od razu, a połowa materiałów wraca", () => {
    const wall = wallBeside(state.houses[0]!, state.position!)!;
    expect(wall).toEqual({ level: 0, edge: "h2,2", kind: "wall" });
    const result = refit(state, 0, 0, wall.edge, "door"), house = result.state.houses[0]!;
    expect(house.built).toContain("door0:h2,2");
    expect(house.built).not.toContain("wall0:h2,2");
    expect(missingPieces(house)).toEqual([]);
    expect(countItem(result.state, "plank")).toBe(90 - 4 + 2);
    expect(rejection(refit({ ...state, inventory: [] }, 0, 0, wall.edge, "door"))).toBe("missingMaterials");
  });
  it("nie da się zamurować jedynych drzwi ani wybić okna za drabiną", () => {
    expect(rejection(refit(state, 0, 0, "h2,3", "wall"))).toBe("badPlan");
    expect(rejection(refit({ ...state, houses: [finished(tower)] }, 0, 0, "h2,2", "window"))).toBe("badPlan");
    expect(rejection(refit(state, 0, 0, "h2,3", "door"))).toBe("badPlan");
  });
  it("także w ścianie między dwoma pokojami", () => {
    const split = toggleEdge(toggleEdge(home, 0, "v2,1", "wall"), 0, "v2,2", "door"), house = finished(split), done = refit({ ...state, houses: [house], position: fromPlan(house.place, cellCenter(cellAt(1, 1))) }, 0, 0, "v2,1", "door");
    expect(edgeKind(done.state.houses[0]!.plan, 0, "v2,1")).toBe("door");
  });
});

describe("łączenie domów", () => {
  it("nowy dom dosuwa się do stojącego i nigdy na niego nie zachodzi", () => {
    const house = finished(home, { zone: 0, x: 10, z: -4, turn: 0.7 });
    let joined = 0;
    for (let i = 0; i < 300; i++) {
      const a = i * 0.7, r = 2 + (i % 30) * 0.4, place = { x: 10 + Math.sin(a) * r, z: -4 + Math.cos(a) * r, turn: i * 0.31 }, at = snap([house], hut, place);
      if (!at) continue;
      joined++;
      const other = { place: { ...at, zone: 0 }, plan: hut };
      expect(aligned(at, house.place)).toBe(true);
      expect(overlaps(other, house)).toBe(false);
      expect(touches([house], other).length).toBeGreaterThan(0);
    }
    expect(joined).toBeGreaterThan(40);
    expect(snap([house], hut, { x: 40, z: 0, turn: 0 })).toBeNull();
  });
  it.each([0, 1, 2, 3])("wspólna ściana jest jedna i są w niej drzwi (obrót o %i ćwiartki)", (quarter) => {
    const place = { zone: 0, x: 0, z: 0, turn: 0.4 }, spot = { ...fromPlan(place, { x: ROOM, z: 0 }), turn: 0.4 + (quarter * Math.PI) / 2 };
    const planned = placeHouse(game({ houses: [finished(hut, place)], inventory: materials }), hut, spot).state, [old, added] = planned.houses as [House, House];
    // Dopóki nowe drzwi nie stoją, stary dom zostaje zamknięty.
    expect(coverAt(old, 0, cellAt(2, 2), planned.houses)).toBe("closed");
    expect(added.plan.joints).toHaveLength(1);
    const { houses } = complete(planned, 1), [first, second] = houses as [House, House], shared = touches(houses, second)[0]!;
    expect(edgeKind(second.plan, 0, shared.edge)).toBe("door");
    expect(edgeKind(first.plan, 0, shared.other.edge)).toBe("open");
    expect(first.built.some((id) => id.endsWith(shared.other.edge))).toBe(false);
    for (const house of [first, second]) {
      expect(missingPieces(house)).toEqual([]);
      expect(planProblem(house.plan)).toBeNull();
      expect(coverAt(house, 0, cellAt(2, 2), houses)).toBe("closed");
    }
    // Dziura w jednym domu otwiera drugi tylko wtedy, gdy nie dzielą ich drzwi.
    const holed = { ...first, built: first.built.filter((id) => id !== "wall0:h2,2") }, open = { ...second, built: second.built.filter((id) => id !== `door0:${shared.edge}`) };
    expect(coverAt(second, 0, cellAt(2, 2), [holed, second])).toBe("closed");
    expect(coverAt(open, 0, cellAt(2, 2), [holed, open])).toBe("roofed");
  });
  it("połączone domy przechodzą przez zapis, a po rozbiórce jednego drugi chce nowej ściany", () => {
    const state = { ...pair(), position: { x: 0, z: 0 }, inventory: [] }, disk = memoryStore();
    saveGame(disk, state);
    expect(loadGame(disk)?.houses).toEqual(state.houses);
    const left = demolishHouse(state, 1).state.houses[0]!;
    expect(left.plan.joints).toBeUndefined();
    expect(missingPieces(left).map(({ kind }) => kind)).toEqual(["wall"]);
  });
  it("także po przebudowie dom łączy się z sąsiadem", () => {
    const place = { zone: 0, x: 0, z: 0, turn: 0 }, state = game({ houses: [finished(hut, place), finished(hut, { ...place, x: 2 * ROOM })], inventory: materials });
    const result = changePlan(state, 0, setRoom(hut, 0, cellAt(3, 2), true));
    expect(result.state.houses.map(({ plan }) => plan.joints?.length)).toEqual([1, 1]);
    expect(eventsOf(result, "housePlanned")).toHaveLength(1);
    expect(planProblem(result.state.houses[0]!.plan)).toBeNull();
  });
  it("na piętrach też można przejść z domu do domu", () => {
    const place = { zone: 0, x: 0, z: 0, turn: 0 }, high = finished(tower, place), beside = { x: ROOM, z: 0, turn: 0 };
    const { houses } = placeHouse(game({ houses: [high], inventory: materials }), tidy({ ...tower, stairs: [tower.stairs[0], tower.stairs[1], null, null] }), beside).state;
    expect(houses[1]!.plan.joints).toHaveLength(3);
    expect(tidy(houses[1]!.plan)).toEqual(houses[1]!.plan);
  });
});

describe("chodzenie po połączonych domach", () => {
  const { land: field, itemsOf } = worldOf(7), items = itemsOf(0), center = zoneCenter(0);
  const go = (walker: Walker, from: Position, to: Position, seconds = 6): Position => {
    let p = from;
    for (let t = 0; t < seconds && Math.hypot(to.x - p.x, to.z - p.z) > 0.15; t += 0.05) p = walker.step(p, { x: to.x - p.x, z: to.z - p.z }, 0.05);
    return p;
  };
  /** Miejsce, w którym zmieszczą się dwa domy obok siebie. */
  const spots = (plan: HousePlan) => {
    const walker = createWalker(field, items);
    for (let x = center.x - 150; x < center.x + 150; x += 6) for (let z = center.z - 150; z < center.z + 150; z += 6) {
      const first = { zone: 0, x, z, turn: 0.6 }, second = { zone: 0, ...fromPlan(first, { x: ROOM, z: 0 }), turn: 0.6 };
      walker.setHouses([]);
      if (walker.siteProblem(plan, first)) continue;
      walker.setHouses([finished(plan, first)]);
      if (!walker.siteProblem(plan, second)) return [first, second] as const;
    }
    throw new Error("Brak miejsca");
  };
  it("podłogi są równe, a przez wspólne drzwi przechodzi się w obie strony", () => {
    const [first, second] = spots(hut), walker = createWalker(field, items), state = complete(placeHouse(game({ houses: [finished(hut, first)], inventory: materials }), hut, second).state, 1);
    walker.setHouses(state.houses);
    const [a, b] = walker.homes();
    expect(a!.base).toBe(b!.base);
    const there = go(walker, { x: first.x, z: first.z }, second);
    expect(cellUnder(second, there)).toBe(cellAt(2, 2));
    expect(cellUnder(first, go(walker, there, first))).toBe(cellAt(2, 2));
    expect(walker.siteProblem(hut, first)).toBe("building");
  });
  it("w wieży podłoga jest na każdym poziomie i z żadnego nie da się spaść", () => {
    const [first] = spots(tower), walker = createWalker(field, items), house = finished(tower, first);
    walker.setHouses([house]);
    const { base } = walker.homes()[0]!;
    for (const level of [0, 1, 2] as Level[]) for (let a = 0; a < 16; a++) {
      let p: Position = { x: first.x, z: first.z, ...(level && { level }) };
      expect(walker.footing(p)).toBeCloseTo(base + level * STOREY);
      // Na parterze są drzwi, więc tam sprawdzamy tylko wysokość.
      if (level === 0) continue;
      for (let i = 0; i < 80; i++) p = walker.step(p, { x: Math.sin(a * 0.4 + i / 30), z: Math.cos(a * 0.4 + i / 30) }, 0.05);
      expect(cellUnder(first, p)).toBe(cellAt(2, 2));
      expect(p.level).toBe(level);
    }
  });
});
