import { describe, expect, it } from "vitest";
import { CAMP_RANGE, HAUL } from "../src/game/data/balance";
import { isCoastal, zones, zoneCenter } from "../src/game/data/zones";
import { armsPace, canLift, haulPace, lug, setStore, shiftLoad, strain, weightOf } from "../src/game/hauling";
import { hauling } from "../src/models/moves";
import type { Store } from "../src/game/state";
import { beachRaft, boxFits, isAfloat, raftFits } from "../src/world/hauling";
import { besideBoat, createOcean, launchPoint } from "../src/world/ocean";
import { eventsOf, game, raftOf, rejection } from "./helpers";
import { worldOf } from "./world";

const chest: Store = { kind: "chest", zone: 0, x: 1, z: 0, turn: 0, items: [] }, load = { kind: "store" as const, index: 0 };

describe("pchanie", () => {
  it("ciężar rośnie z zawartością i wielkością tratwy, a cięższe idzie wolniej", () => {
    const empty = weightOf(game({ stores: [chest] }), load)!, full = weightOf(game({ stores: [{ ...chest, items: [{ id: "stone", quantity: 80 }] }] }), load)!;
    expect(full).toBeGreaterThan(empty);
    const small = weightOf(game({ boats: [raftOf("small")] }), { kind: "raft", index: 0 })!, big = weightOf(game({ boats: [raftOf("big")] }), { kind: "raft", index: 0 })!;
    expect(big).toBeGreaterThan(small);
    expect(haulPace(big)).toBeLessThan(haulPace(small));
    expect(haulPace(big)).toBeGreaterThan(0.15);
    expect(weightOf(game(), load)).toBeNull();
    expect(weightOf(game({ boats: [raftOf()], sailing: 0 }), { kind: "raft", index: 0 })).toBeNull();
  });
  it("metr pchania męczy, a bez sił się nie da", () => {
    const state = game({ stores: [chest] }), result = strain(state, load, { x: 2, z: 0 });
    expect(result.state.position).toEqual({ x: 2, z: 0 });
    expect(100 - result.state.stamina).toBeCloseTo(weightOf(state, load)! * HAUL.stamina, 1);
    expect(rejection(strain({ ...state, stamina: 0.5 }, load, { x: 2, z: 0 }))).toBe("tooTired");
    expect(eventsOf(result, "actionRejected")).toHaveLength(0);
  });
  it("zawartość jedzie razem ze skrzynią, a reszta stoi", () => {
    const state = game({ stores: [chest, { ...chest, x: 9, items: [{ id: "wood", quantity: 2 }] }] }), next = shiftLoad(state, { kind: "store", index: 1 }, { x: 12, z: 3 }, 0);
    expect(next.stores[1]).toMatchObject({ x: 12, z: 3, items: [{ id: "wood", quantity: 2 }] });
    expect(next.stores[0]).toBe(state.stores[0]);
  });
  it("na każdym brzegu tratwa osiada blisko wody i da się ją zepchnąć z powrotem", () => {
    const { land, walkerOn } = worldOf(7), ocean = createOcean(land), far: string[] = [];
    for (const zone of zones.keys()) {
      if (!isCoastal(zone)) continue;
      const walker = walkerOn(zone), from = launchPoint(ocean, land.landing(zoneCenter(zone))), spot = land.landing(from);
      for (const name of ["small", "big"] as const) {
        const place = beachRaft(land, walker, raftOf(name), from, spot);
        if (!place) { far.push(`${zone}/${name} bez miejsca`); continue; }
        const ashore = besideBoat(walker, place, place.turn), away = Math.hypot(ashore.x - place.x, ashore.z - place.z);
        if (away > CAMP_RANGE - 0.5) far.push(`${zone}/${name}: gracz ${away.toFixed(1)} m od tratwy`);
        // Szukamy najkrótszej drogi, bo gracz omija skały i drzewa.
        const start = raftOf(name, place), seen = new Set(["0,0"]);
        let edge = [{ i: 0, j: 0 }], steps = 0, afloat = false;
        for (; steps < 40 && edge.length && !afloat; steps++) edge = edge.flatMap(({ i, j }) => {
          const from = { ...start, x: place.x + i * 0.5, z: place.z + j * 0.5 };
          afloat ||= isAfloat(land, from);
          return [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([a, b]) => {
            const next = { i: i + a!, j: j + b! }, key = `${next.i},${next.j}`;
            if (afloat || seen.has(key) || !raftFits(land, walker, from, 0, { x: place.x + next.i * 0.5, z: place.z + next.j * 0.5 })) return [];
            seen.add(key);
            return [next];
          });
        });
        if (!afloat) far.push(`${zone}/${name} po ${steps / 2} m`);
      }
    }
    expect(far).toEqual([]);
  }, 90_000);
  it("skrzynia nie wjeżdża w drzewo ani do wody", () => {
    const { land, itemsOf, walkerOn } = worldOf(7), walker = walkerOn(0), palm = itemsOf(0).find((o) => o.kind === "palm")!;
    expect(boxFits(land, walker, { x: palm.x + 2, z: palm.z }, { x: palm.x + 0.3, z: palm.z }, 0.6)).toBe(false);
    const wet = { x: zoneCenter(0).x - 300, z: 0 };
    expect(boxFits(land, walker, { x: wet.x + 1, z: 0 }, wet, 0.6)).toBe(false);
  });
});

describe("pojemnik w rękach", () => {
  it("bierze się kosz i skrzynię, ale nie mebel ani segment masztu", () => {
    expect((["basket", "chest", "strongChest", "woodBarrel"] as const).every(canLift)).toBe(true);
    expect((["bunk", "girder", "cellar", "granary", "woodshed"] as const).some(canLift)).toBe(false);
  });
  it("stawia się go z zawartością w nowym miejscu, także na piętrze", () => {
    const full = { ...chest, level: 1 as const, items: [{ id: "wood" as const, quantity: 7 }] }, other = { ...chest, x: 9 }, state = game({ stores: [full, other] });
    const moved = setStore(state, 0, { x: 5, z: 6, zone: 0, turn: 2 });
    expect(moved.stores).toEqual([{ ...chest, x: 5, z: 6, turn: 2, items: full.items }, other]);
    expect(setStore(moved, 0, { x: 1, z: 1, zone: 0, turn: 0, level: 2 }).stores[0]).toMatchObject({ level: 2, items: full.items });
    expect(state.stores[0]).toBe(full);
  });
  it("pełna skrzynia spowalnia bardziej niż pusty kosz, a niesienie męczy mniej niż pchanie", () => {
    const weigh = (one: Store) => weightOf(game({ stores: [one] }), load)!, basket = weigh({ ...chest, kind: "basket" }), full = weigh({ ...chest, items: [{ id: "stone", quantity: 200 }] });
    expect(armsPace(full)).toBeLessThan(armsPace(basket));
    expect(armsPace(100)).toBeGreaterThan(0.4);
    const state = game({ stores: [chest] }), tired = 100 - lug(state, 0).state.stamina;
    expect(tired).toBeGreaterThan(0);
    expect(tired).toBeLessThan((100 - strain(state, load, { x: 2, z: 0 }).state.stamina) * 3);
    // Bez sił dalej się idzie.
    expect(rejection(lug({ ...state, stamina: 0 }, 0))).toBeUndefined();
  });
});

describe("poza przy pchaniu", () => {
  const box = { height: 0.6, reach: [0.66, 0.66] as const };
  it("stopa na ziemi stoi w miejscu, gdy postać idzie w przód, wstecz i w bok", () => {
    for (const way of [[0, 1], [0, -1], [1, 0]] as const) {
      const a = hauling(box, 0.1, way, 1).feet![0], b = hauling(box, 0.2, way, 1).feet![0];
      expect(a[1]).toBeCloseTo(b[1], 1);
      expect(b[0] - a[0]).toBeCloseTo(-0.1 * way[0]);
      expect(b[2] - a[2]).toBeCloseTo(-0.1 * way[1]);
    }
  });
  it("do niskiego kosza trzeba się schylić bardziej niż do beczki", () => {
    const low = hauling({ ...box, height: 0.45 }, 0, [0, 1], 0), high = hauling({ ...box, height: 0.9 }, 0, [0, 1], 0);
    expect(low.drop!).toBeGreaterThan(high.drop!);
    expect(low.lean!).toBeGreaterThan(high.lean!);
    expect(low.grip![1]).toBeLessThan(high.grip![1]);
  });
});
