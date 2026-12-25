import { describe, expect, it } from "vitest";
import { wait } from "../src/game/actions";
import { buildHouse, changePlan, demolishHouse, distanceToHouse, houseNearby, missingPieces, placeHouse } from "../src/game/house";
import { doze, nightRisk, sleepQuality } from "../src/game/night";
import { cellAt, cellCenter, cellUnder, costOf, edgeKind, edgeOf, emptyPlan, fromPlan, GRID, neighbour, piecesOf, planProblem, setRoom, STOREY, templates, tidy, toggleEdge, toggleRise, toPlan, type Level } from "../src/game/plan";
import type { GameState, House, HousePlan, Position } from "../src/game/state";
import { countItem } from "../src/game/turn";
import { siteProblem } from "../src/world/home";
import { createWalker, type Walker } from "../src/world/walker";
import { zoneCenter } from "../src/game/data/zones";
import { worldOf } from "./world";
import { eventsOf, game, rejection, seeds, sleep, tools } from "./helpers";

const [hut, home, tall] = templates.map(({ plan }) => plan) as [HousePlan, HousePlan, HousePlan];
const finished = (plan: HousePlan, place = { zone: 0, x: 0, z: 0, turn: 0 }): House => ({ place, plan, built: piecesOf(plan).map(({ id }) => id) });
const inCell = (house: House, cell: number, level?: 1): Position => ({ ...fromPlan(house.place, cellCenter(cell)), ...(level && { level }) });
const materials = [...tools, { id: "plank" as const, quantity: 90 }, { id: "wood" as const, quantity: 9 }, { id: "stick" as const, quantity: 40 }, { id: "leaf" as const, quantity: 40 }];

describe("plan domu", () => {
  it("gotowe wzory da się zbudować i nie trzeba ich poprawiać", () => {
    for (const { name, plan } of templates) {
      expect(planProblem(plan), name).toBeNull();
      expect(tidy(plan)).toEqual(plan);
      expect(new Set(piecesOf(plan).map(({ id }) => id)).size).toBe(piecesOf(plan).length);
    }
    expect(costOf(piecesOf(hut)).needs).toEqual({ plank: 2 + 4 * 4, stick: 3, leaf: 3 });
    expect(costOf(piecesOf(home)).needs).toEqual({ plank: 4 * 2 + 8 * 4, stick: 12, leaf: 12 });
  });
  it("ściana ma jedną nazwę z obu stron", () => {
    for (let cell = 0; cell < GRID * GRID; cell++) for (let way = 0; way < 4; way++) {
      const next = neighbour(cell, way);
      if (next >= 0) expect(edgeOf(next, (way + 2) % 4)).toBe(edgeOf(cell, way));
    }
  });
  it("na zewnątrz ściany stają same, a między pokojami jest przejście", () => {
    const plan = setRoom(setRoom(emptyPlan(), 0, 12, true), 0, 13, true);
    expect(edgeKind(plan, 0, edgeOf(12, 0))).toBe("wall");
    expect(edgeKind(plan, 0, edgeOf(12, 1))).toBe("open");
    expect(edgeKind(plan, 0, edgeOf(0, 0))).toBeNull();
    expect(planProblem(emptyPlan())).toBe("noRooms");
    expect(planProblem(plan)).toBe("noDoor");
    const door = toggleEdge(plan, 0, edgeOf(12, 2), "door");
    expect(planProblem(door)).toBeNull();
    // Ściana w środku odcina drugi pokój, a drzwi w niej znów go otwierają.
    const split = toggleEdge(door, 0, edgeOf(12, 1), "wall");
    expect(planProblem(split)).toBe("noDoor");
    expect(planProblem(toggleEdge(split, 0, edgeOf(12, 1), "door"))).toBeNull();
    expect(toggleEdge(door, 0, edgeOf(12, 2), "door")).toEqual(plan);
  });
  it("piętro stoi tylko nad parterem i potrzebuje schodów", () => {
    expect(setRoom(home, 1, 0, true)).toEqual(home);
    const upper = setRoom(home, 1, cellAt(1, 1), true);
    expect(upper.rooms[1]).toEqual([cellAt(1, 1)]);
    expect(planProblem(upper)).toBe("noStairs");
    expect(setRoom(tall, 0, tall.stairs[0]!.cell, false).stairs[0]).toBeNull();
    // W powietrze nie prowadzą drzwi, ale można zrobić balkon z balustradą.
    const edge = edgeOf(cellAt(3, 2), 1);
    expect(edgeKind(toggleEdge(tall, 1, edge, "door"), 1, edge)).toBe("wall");
    expect(edgeKind(toggleEdge(tall, 1, edge, "wall"), 1, edge)).toBe("rail");
  });
  it("schody obracają się przy dotykaniu, a na końcu znikają", () => {
    let plan = { ...tall, stairs: [null, null, null, null] } as HousePlan;
    const cell = cellAt(2, 1), seen: (number | undefined)[] = [];
    for (let i = 0; i < 3; i++) { plan = toggleRise(plan, 0, cell); seen.push(plan.stairs[0]?.way); }
    expect(seen).toEqual([1, 3, undefined]);
    // W domu 2 na 2 nie ma miejsca przed schodami i za nimi.
    for (const at of home.rooms[0]) expect(toggleRise(home, 0, at).stairs[0]).toBeNull();
  });
  it("przypadkowe rysowanie zawsze zostawia porządny plan", () => {
    for (const seed of seeds(300)) {
      let plan = emptyPlan(), n = seed;
      const next = (max: number) => { n = (n * 16807) % 2147483647; return n % max; };
      for (let i = 0; i < 40; i++) {
        const level = next(4) as Level, cell = next(25), edge = edgeOf(cell, next(4));
        plan = [() => setRoom(plan, level, cell, next(4) > 0), () => setRoom(plan, 0, cell, true), () => toggleEdge(plan, level, edge, (["wall", "door", "window"] as const)[next(3)]!), () => toggleRise(plan, level, cell, next(2) > 0)][next(4)]!();
        expect(tidy(plan)).toEqual(plan);
        for (const up of [1, 2, 3] as const) expect(plan.rooms[up].every((one) => plan.rooms[(up - 1) as Level].includes(one))).toBe(true);
      }
      piecesOf(plan);
      planProblem(plan);
    }
  });
  it("zamiana współrzędnych działa w obie strony przy każdym obrocie", () => {
    for (let turn = -4; turn < 4; turn += 0.37) {
      const place = { x: 20, z: -7, turn }, p = { x: 23, z: -4 }, back = fromPlan(place, toPlan(place, p));
      expect(Math.hypot(back.x - p.x, back.z - p.z)).toBeLessThan(1e-9);
      for (const cell of [0, 7, 24]) expect(cellUnder(place, fromPlan(place, cellCenter(cell)))).toBe(cell);
    }
  });
});

describe("budowanie", () => {
  const start = (plan: HousePlan, changes: Partial<GameState> = {}) => placeHouse(game({ inventory: materials, ...changes }), plan, { x: 0, z: 0, turn: 0 }).state;
  it("wytyczenie nic nie kosztuje, a części powstają po kilka, od podłogi po dach", () => {
    let state = start(home);
    expect(state.houses).toHaveLength(1);
    expect(countItem(state, "plank")).toBe(90);
    const total = missingPieces(state.houses[0]!).length;
    let steps = 0;
    while (missingPieces(state.houses[0]!).length > 0) {
      const result = buildHouse({ ...state, stamina: 100, hunger: 100 }, 0);
      expect(rejection(result)).toBeUndefined();
      state = result.state;
      steps++;
    }
    expect(steps).toBe(Math.ceil(total / 4));
    expect(countItem(state, "plank")).toBe(90 - 40);
    expect(countItem(state, "leaf")).toBe(40 - 12);
    expect(state.houses[0]!.built[0]).toMatch(/^floor0/);
    expect(state.houses[0]!.built.at(-1)).toMatch(/^roof0/);
    expect(rejection(buildHouse(state, 0))).toBe("alreadyBuilt");
  });
  it("buduje tyle, na ile starczy materiałów", () => {
    const state = start(hut, { inventory: [...tools, { id: "plank", quantity: 7 }] }), result = buildHouse(state, 0);
    expect(eventsOf(result, "housePiecesBuilt")).toEqual([{ type: "housePiecesBuilt", count: 2, left: 4 }]);
    expect(countItem(result.state, "plank")).toBe(1);
    // Bez młotka nic nie powstanie.
    expect(rejection(buildHouse({ ...state, inventory: [{ id: "plank", quantity: 7 }] }, 0))).toBe("needsHammer");
    const stuck = buildHouse(result.state, 0);
    expect(rejection(stuck)).toBe("missingMaterials");
    expect(stuck.state).toBe(result.state);
  });
  it("buduje się tylko z bliska, a plan bez drzwi jest odrzucany", () => {
    const state = start(hut);
    expect(rejection(buildHouse({ ...state, position: { x: 30, z: 0 } }, 0))).toBe("farFromHouse");
    expect(houseNearby({ ...state, position: { x: 30, z: 0 } })).toBe(-1);
    expect(houseNearby({ ...state, position: { x: 600, z: 0 } })).toBe(-1);
    expect(distanceToHouse(state, state.houses[0]!)).toBe(0);
    expect(rejection(placeHouse(game(), setRoom(emptyPlan(), 0, 3, true), { x: 0, z: 0, turn: 0 }))).toBe("badPlan");
    expect(rejection(placeHouse(game({ site: 0 }), hut, { x: 0, z: 0, turn: 0 }))).toBe("insideSite");
  });
  it("przebudowa zostawia gotowe części, a z rozebranych wraca połowa materiałów", () => {
    const state = game({ houses: [finished(hut)], inventory: [] }), bigger = setRoom(hut, 0, cellAt(3, 2), true), result = changePlan(state, 0, bigger);
    // Ściana między pokojami to teraz przejście, a okno, które w niej było, zniknęło.
    expect(eventsOf(result, "housePiecesTaken")).toEqual([{ type: "housePiecesTaken", count: 1, returned: [{ id: "plank", quantity: 2 }] }]);
    expect(result.state.houses[0]!.built).toHaveLength(5);
    expect(missingPieces(result.state.houses[0]!).map(({ kind }) => kind)).toEqual(["floor", "wall", "wall", "wall", "roof"]);
    const razed = demolishHouse(state, 0);
    expect(razed.state.houses).toEqual([]);
    expect(razed.state.inventory).toEqual([{ id: "plank", quantity: 9 }, { id: "stick", quantity: 1 }, { id: "leaf", quantity: 1 }]);
  });
});

describe("dom chroni", () => {
  const night = (house: House, position: Position, changes: Partial<GameState> = {}) => game({ minute: 1260, zone: 1, houses: [{ ...house, place: { ...house.place, zone: 1 } }], position, ...changes });
  it("zamknięty pokój z dachem jest całkowicie bezpieczny, nawet bez ogniska", () => {
    for (const plan of [hut, home, tall]) for (const cell of plan.rooms[0]) {
      const house = finished(plan), state = night(house, inCell(house, cell));
      expect(nightRisk(state)).toMatchObject({ chance: 0, indoors: true, shelter: true });
      expect(sleepQuality(state).sheltered).toBe(true);
    }
    const house = finished(home), at = inCell(house, home.rooms[0][0]!);
    for (const rng of seeds(200)) {
      expect(eventsOf(sleep(night(house, at, { rng })), "attacked")).toEqual([]);
      expect(eventsOf(wait(night(house, at, { rng }), 300), "attacked")).toEqual([]);
    }
  });
  it("brak jednej ściany albo drzwi wpuszcza zwierzęta, a brak dachu odbiera schronienie", () => {
    const full = finished(hut), at = inCell(full, cellAt(2, 2));
    for (const id of full.built.filter((one) => /^(wall|door|window)/.test(one))) {
      const risk = nightRisk(night({ ...full, built: full.built.filter((one) => one !== id) }, at));
      expect(risk, id).toMatchObject({ indoors: false, shelter: true });
      expect(risk.chance).toBeGreaterThan(0);
    }
    expect(nightRisk(night({ ...full, built: full.built.filter((one) => !one.startsWith("roof")) }, at))).toMatchObject({ indoors: false, shelter: false });
    expect(nightRisk(night(full, { x: 5, z: 0 }))).toMatchObject({ indoors: false, shelter: false });
  });
  it("w burzy dach chroni, a sen w domu jest lepszy", () => {
    const house = finished(hut), indoors = game({ houses: [house], health: 50, weather: "storm", minute: 355 }), outside = { ...indoors, position: { x: 20, z: 0 } };
    expect(eventsOf(wait(indoors, 10), "damaged")).toEqual([]);
    expect(eventsOf(wait(outside, 10), "damaged").filter(({ cause }) => cause === "storm")).toHaveLength(1);
    expect(doze({ ...indoors, minute: 600 }).state.health).toBeGreaterThan(doze({ ...outside, minute: 600 }).state.health);
  });
  it("na piętrze liczy się też parter i schody", () => {
    const house = finished(tall), up = inCell(house, cellAt(3, 2), 1);
    expect(nightRisk(night(house, up)).indoors).toBe(true);
    const door = house.built.find((id) => id.startsWith("door"))!;
    expect(nightRisk(night({ ...house, built: house.built.filter((id) => id !== door) }, up)).indoors).toBe(false);
  });
});

describe("chodzenie po domu", () => {
  const { land: field, itemsOf } = worldOf(7), items = itemsOf(0), center = zoneCenter(0);
  /** Pierwsze miejsce na heksie, w którym mieści się dany plan. */
  const spotFor = (plan: HousePlan, turn: number) => {
    const walker = createWalker(field, items);
    for (let x = center.x - 150; x < center.x + 150; x += 6) for (let z = center.z - 150; z < center.z + 150; z += 6) if (!walker.siteProblem(plan, { x, z, turn })) return { zone: 0, x, z, turn };
    throw new Error("Brak miejsca na dom");
  };
  const go = (walker: Walker, from: Position, to: Position, seconds = 6): Position => {
    let p = from;
    for (let t = 0; t < seconds && Math.hypot(to.x - p.x, to.z - p.z) > 0.15; t += 0.05) p = walker.step(p, { x: to.x - p.x, z: to.z - p.z }, 0.05);
    return p;
  };
  it.each([0, 0.7, 2.4, -1.9])("wchodzi się drzwiami, a nie przez ścianę (obrót %f)", (turn) => {
    const house = finished(home, spotFor(home, turn)), walker = createWalker(field, items), local = (x: number, z: number) => fromPlan(house.place, { x, z });
    walker.setHouses([house]);
    const base = walker.homes()[0]!.base, room = cellCenter(cellAt(1, 2));
    // Drzwi są w dolnej ścianie lewego pola.
    const inside = go(walker, local(room.x, room.z + 4), local(room.x, room.z));
    expect(cellUnder(house.place, inside)).toBe(cellAt(1, 2));
    expect(walker.footing(inside)).toBe(base);
    const refused = go(walker, local(room.x + 3, room.z + 4), local(room.x + 3, room.z), 4);
    expect(cellUnder(house.place, refused)).toBe(cellAt(2, 3));
    // Ze środka też nie da się wyjść przez ścianę, w żadną stronę.
    for (let a = 0; a < 40; a++) {
      let p = inside;
      for (let i = 0; i < 160; i++) p = walker.step(p, { x: Math.sin(a * 0.157 + (i > 80 ? 1.3 : 0)), z: Math.cos(a * 0.157 + (i > 80 ? 1.3 : 0)) }, 0.05);
      const at = toPlan(house.place, p);
      if (!home.rooms[0].includes(cellUnder(house.place, p))) expect(Math.abs(at.z - 3.0), `wyjście w ${at.x}, ${at.z}`).toBeGreaterThan(-1);
    }
  });
  it("skrzynia staje na tej samej podłodze co gracz, nie zastawia drzwi i nie przenika na inne piętro", () => {
    const house = finished(tall, spotFor(tall, 0.4)), walker = createWalker(field, items);
    walker.setHouses([house]);
    for (const level of [0, 1] as const) {
      const cell = tall.rooms[level].find((one) => one !== tall.stairs[0]!.cell)!, from: Position = { ...fromPlan(house.place, cellCenter(cell)), ...(level && { level }) }, floor = walker.footing(from);
      for (let a = 0; a < 8; a++) {
        walker.setBlocks([]);
        const spot = walker.storeSpot(from, { x: Math.sin(a), z: Math.cos(a) }, 0.6)!;
        expect(spot).not.toBeNull();
        expect(spot.level ?? 0).toBe(level);
        expect(walker.footing(spot)).toBeCloseTo(floor);
        expect(cellUnder(house.place, spot)).not.toBe(tall.stairs[0]!.cell);
        walker.setBlocks([{ x: spot.x, z: spot.z, radius: 0.6, store: true, ...(level && { level }) }]);
        // Skrzynia nie wypycha gracza, który ją postawił, a druga stanie obok.
        expect(walker.step(from, { x: 0, z: 0 }, 0.05)).toEqual(from);
        const next = walker.storeSpot(from, { x: Math.sin(a), z: Math.cos(a) }, 0.45);
        if (next) expect(Math.hypot(next.x - spot.x, next.z - spot.z)).toBeGreaterThan(1);
        const pushed = go(walker, from, spot, 3);
        expect(Math.hypot(pushed.x - spot.x, pushed.z - spot.z)).toBeGreaterThan(0.6);
      }
    }
  });
  it("po schodach wchodzi się na piętro i schodzi, a z piętra nie da się spaść", () => {
    const house = finished(tall, spotFor(tall, 0.4)), walker = createWalker(field, items), at = (cell: number) => fromPlan(house.place, cellCenter(cell));
    walker.setHouses([house]);
    const { base } = walker.homes()[0]!, foot = walker.arrival(at(cellAt(1, 1)));
    let last = walker.footing(foot), p = foot;
    for (let i = 0; i < 60; i++) {
      const goal = at(cellAt(3, 1));
      p = walker.step(p, { x: goal.x - p.x, z: goal.z - p.z }, 0.05);
      expect(Math.abs(walker.footing(p) - last)).toBeLessThan(0.3);
      last = walker.footing(p);
    }
    expect(p.level).toBe(1);
    expect(walker.footing(p)).toBeCloseTo(base + STOREY);
    for (let a = 0; a < 24; a++) {
      let q = p;
      for (let i = 0; i < 200; i++) {
        q = walker.step(q, { x: Math.sin(a * 0.26 + i / 40), z: Math.cos(a * 0.26 + i / 40) }, 0.05);
        expect(house.plan.rooms[1]).toContain(cellUnder(house.place, q));
        if (!q.level) expect(walker.footing(q)).toBeGreaterThanOrEqual(base);
        if (!q.level && cellUnder(house.place, q) !== tall.stairs[0]!.cell) break;
      }
    }
    const down = go(walker, p, at(cellAt(1, 1)));
    expect(down.level).toBeUndefined();
    expect(walker.footing(down)).toBeCloseTo(base);
    // Wczytany zapis zostawia gracza na piętrze.
    expect(walker.arrival(p)).toEqual(p);
  });
  it("dopóki nie ma podłogi, chodzi się po ziemi, a zmiana domu nie więzi gracza", () => {
    const house: House = { ...finished(home, spotFor(home, 0)), built: [] }, walker = createWalker(field, items), middle = fromPlan(house.place, cellCenter(cellAt(1, 1)));
    walker.setHouses([house]);
    expect(walker.footing(middle)).toBe(field.heightAt(middle.x, middle.z));
    const across = go(walker, fromPlan(house.place, { x: 7, z: 0 }), fromPlan(house.place, { x: -7, z: 0 }));
    expect(toPlan(house.place, across).x).toBeLessThan(-6);
  });
  it("gra mówi, co przeszkadza", () => {
    const flat = { ...field, heightAt: () => 2, margin: () => 100 }, place = { x: 0, z: 0, turn: 0 };
    expect(siteProblem(flat, home, place, [])).toBeNull();
    expect(siteProblem(flat, home, place, [{ x: 0, z: 0, radius: 0.4, tree: true }])).toBe("tree");
    expect(siteProblem(flat, home, place, [{ x: 9, z: 0, radius: 0.4, tree: true }])).toBeNull();
    expect(siteProblem(flat, home, place, [{ x: 1, z: 1, radius: 1, building: true }])).toBe("building");
    expect(siteProblem({ ...flat, heightAt: () => 0 }, home, place, [])).toBe("water");
    expect(siteProblem({ ...flat, heightAt: (x: number) => 9 + x }, home, place, [])).toBe("steep");
    expect(siteProblem({ ...flat, margin: () => 0 }, home, place, [])).toBe("edge");
    const walker = createWalker(field, items), spot = spotFor(home, 0), house = finished(home, spot);
    walker.setHouses([house]);
    expect(walker.siteProblem(home, spot)).toBe("building");
    expect(walker.siteProblem(home, spot, house)).toBeNull();
    expect(walker.clearSpot(spot, { x: 0, z: 1 }, 1.8)).not.toBeNull();
  });
  it("na każdym heksie jest gdzie postawić dom i dość drewna na taki z piętrem", () => {
    for (let zone = 0; zone < 17; zone++) {
      const things = itemsOf(zone), walker = createWalker(field, things), { x: cx, z: cz } = zoneCenter(zone);
      let free = 0;
      for (let x = -200; x < 200; x += 25) for (let z = -200; z < 200; z += 25) if (!walker.siteProblem(home, { x: cx + x, z: cz + z, turn: 0.3 })) free++;
      const wood = things.filter((o) => o.kind === "palm" || o.kind === "tree" || o.kind === "driftwood").length;
      if (process.env.BALANCE) console.log(`heks ${zone}: miejsc na dom ${free} z 256, drewna co najmniej ${wood}, dom z piętrem ${costOf(piecesOf(tall)).needs.wood}`);
      expect(free, `heks ${zone}`).toBeGreaterThan(5);
      expect(wood).toBeGreaterThan(costOf(piecesOf(tall)).needs.wood!);
    }
  }, 20_000);
});

describe("drzwi", () => {
  it("wpuszczają domownika, a obcego zatrzymują", () => {
    const { land: field } = worldOf(7), walker = createWalker(field, []), spot = walker.arrival(zoneCenter(0));
    let house: House | null = null;
    for (let i = 0; i < 400 && !house; i++) { const p = { x: spot.x + (i % 20) * 6 - 60, z: spot.z + Math.floor(i / 20) * 6 - 60 }; if (!siteProblem(field, hut, { ...p, turn: 0 }, [])) house = finished(hut, { zone: 0, ...p, turn: 0 }); }
    walker.setHouses([house!]);
    const [door] = walker.homes()[0]!.leaves, enter = (stranger: boolean) => {
      let at: Position = { x: door!.middle.x, z: door!.middle.z + 1.6 };
      for (let i = 0; i < 60; i++) at = walker.step(at, { x: 0, z: -1 }, 0.02, stranger);
      return walker.homes()[0]!.cellAt(at) >= 0 && at.z < door!.middle.z - 0.3;
    };
    expect(walker.homes()[0]!.leaves).toHaveLength(1);
    expect([enter(false), enter(true)]).toEqual([true, false]);
  });
});
