import { describe, expect, it } from "vitest";
import { craft } from "../src/game/actions";
import { isCoastal, zoneCenter, zones } from "../src/game/data/zones";
import { baseWorth } from "../src/game/raid";
import { embark, land as goAshore } from "../src/game/sailing";
import type { Building } from "../src/game/state";
import { createLand } from "../src/world/field";
import { isAfloat } from "../src/world/hauling";
import { crossesPier, mooring, offEdge, ontoPier, PIER, pierBlocks, pierEnds, pierSpot, pierUnder } from "../src/world/pier";
import { steer } from "../src/world/ocean";
import { createWalker } from "../src/world/walker";
import { game, raftOf, rejection } from "./helpers";

const land = createLand(7), shores = zones.map((_, id) => id).filter(isCoastal), beachOf = (zone: number) => land.landing(zoneCenter(zone));
/** Najdłuższy pomost z tej plaży. */
function pierFrom(zone: number, most = 20): Building[] {
  const built: Building[] = [];
  for (let from = beachOf(zone); built.length < most;) {
    const spot = pierSpot(land, built, from, [], built.length === 0);
    if (!spot) break;
    built.push({ id: "pier", zone, ...spot });
    from = pierEnds(built)[0]!.at;
  }
  return built;
}
const long = pierFrom(shores[0]!);

describe("pomost", () => {
  it("z każdej plaży zaczyna się równo z piaskiem i sięga wody, w której pływa tratwa", () => {
    for (const zone of shores) {
      const built = pierFrom(zone), first = built[0]!, last = built.at(-1)!;
      expect(built.length, `heks ${zone}`).toBeGreaterThan(4);
      const back = { x: first.x - Math.sin(first.turn) * PIER.span * 0.5, z: first.z - Math.cos(first.turn) * PIER.span * 0.5 };
      expect(Math.abs(land.heightAt(back.x, back.z) - PIER.deck), `heks ${zone}`).toBeLessThan(0.3);
      expect(land.heightAt(last.x, last.z), `heks ${zone}`).toBeLessThan(-0.3);
      const berth = mooring(land, built, [], raftOf(), last);
      expect(berth, `heks ${zone}`).not.toBeNull();
      expect(isAfloat(land, { ...raftOf(), ...berth!.place })).toBe(true);
      expect(pierUnder(built, berth!.ashore)).not.toBeNull();
    }
  });
  it("chodzi się po nim nad wodą, z pokładu nie da się spaść, a skokiem można zeskoczyć", () => {
    const walker = createWalker(land, []), first = long[0]!, last = long.at(-1)!, way = { x: Math.sin(first.turn), z: Math.cos(first.turn) };
    walker.setPiers(long);
    let at: { x: number; z: number } = { x: first.x - way.x * 5, z: first.z - way.z * 5 };
    for (let i = 0; i < 400; i++) at = walker.step(at, way, 0.05);
    expect(pierUnder([last], at)).toBe(last);
    expect(walker.footing(at)).toBe(PIER.deck);
    const side = { x: way.z, z: -way.x };
    let edge = at;
    for (let i = 0; i < 60; i++) edge = walker.step(edge, side, 0.05);
    expect(pierUnder(long, edge)).not.toBeNull();
    for (let i = 0; i < 20; i++) edge = walker.step(edge, side, 0.05, false, 0.5);
    expect(pierUnder(long, edge)).toBeNull();
    // Z wody pokład jest za wysoko, więc pływak wchodzi przyciskiem.
    const back = { x: -side.x, z: -side.z };
    for (let i = 0; i < 60; i++) edge = walker.step(edge, back, 0.05);
    expect(pierUnder(long, edge)).toBeNull();
    expect(pierUnder(long, ontoPier(long, edge, 3)!)).not.toBeNull();
    expect(crossesPier(long, { x: 0, z: 0 }, { x: 1, z: 0 }, () => 0, 0)).toBeNull();
  });
  it("skręca w bok, gdy gracz patrzy w bok, a odcinki na siebie nie nachodzą", () => {
    const built = long.slice(0, 7), last = built.at(-1)!, end = { x: last.x + Math.sin(last.turn), z: last.z + Math.cos(last.turn) };
    for (const side of [1, -1]) {
      const way = { x: Math.cos(last.turn) * side, z: -Math.sin(last.turn) * side }, spot = pierSpot(land, built, end, [], false, way)!;
      expect(Math.sin(spot.turn) * way.x + Math.cos(spot.turn) * way.z).toBeCloseTo(1);
      const all = [...built, { ...last, ...spot }], walker = createWalker(land, []);
      walker.setPiers(all);
      let at: { x: number; z: number } = end;
      for (let i = 0; i < 60; i++) at = walker.step(at, way, 0.05);
      expect(pierUnder([spot], at)).toBe(spot);
      expect(pierEnds(all).length).toBe(2);
      // Drugi raz w tym samym miejscu już się nie zmieści.
      const again = pierSpot(land, all, end, [], false, way);
      if (again) expect(Math.hypot(again.x - spot.x, again.z - spot.z)).toBeGreaterThan(2);
    }
    const ahead = pierSpot(land, built, end, [], false, { x: Math.sin(last.turn), z: Math.cos(last.turn) })!;
    expect(ahead.turn).toBe(last.turn);
  });
  it("z krawędzi schodzi się do wody, a ze środka i na płyciźnie nie", () => {
    const last = long.at(-1)!, side = { x: Math.cos(last.turn), z: -Math.sin(last.turn) }, spot = offEdge(land, long, last, side)!;
    expect(pierUnder(long, spot)).toBeNull();
    expect(land.heightAt(spot.x, spot.z)).toBeLessThan(0);
    expect(offEdge(land, long, long[2]!, { x: Math.sin(last.turn), z: Math.cos(last.turn) })).toBeNull();
  });
  it("dwie tratwy cumują w różnych miejscach, a o pomost tratwa się opiera bez szkody", () => {
    const last = long.at(-1)!, first = mooring(land, long, [], raftOf(), last)!, second = mooring(land, long, [{ ...raftOf(), ...first.place }], raftOf(), last)!;
    expect(Math.hypot(first.place.x - second.place.x, first.place.z - second.place.z)).toBeGreaterThan(2);
    const way = { x: Math.sin(last.turn), z: Math.cos(last.turn) }, wish = { x: -way.x, z: -way.z };
    let boat = { x: last.x + way.x * 14, z: last.z + way.z * 14, heading: last.turn + Math.PI, speed: 3 }, hurt = 0;
    for (let i = 0; i < 400; i++) { const step = steer(boat, wish, 0.05, { speed: 5, turning: 1, radius: 2 }, { shoreAt: land.shoreAt, items: [], wrecks: [] }, null, long.flatMap(pierBlocks)); boat = step.boat; hurt += step.hit; }
    expect(hurt).toBe(0);
    expect(pierUnder(long, boat)).toBeNull();
  });
  it("odcinek kosztuje drewno, deski i linę, wymaga siekiery i młotka i nie przyciąga najazdów", () => {
    const zone = shores[0]!, spot = beachOf(zone), tools = [{ id: "axe" as const, quantity: 1 }, { id: "hammer" as const, quantity: 1 }];
    const inventory = [{ id: "wood" as const, quantity: 2 }, { id: "plank" as const, quantity: 2 }, { id: "rope" as const, quantity: 1 }];
    const built = craft(game({ zone, position: spot, inventory: [...inventory, ...tools] }), "pier", { ...spot, turn: 1 });
    expect(built.state.buildings).toEqual([{ id: "pier", zone, ...spot, turn: 1 }]);
    expect(built.state.inventory.map(({ id }) => id)).toEqual(["axe", "hammer"]);
    expect(rejection(craft(game({ zone, position: spot, inventory }), "pier", { ...spot, turn: 1 }))).toBe("missingTools");
    const camp = { stores: [{ kind: "granary" as const, items: [], zone, turn: 0, ...spot }] };
    expect(baseWorth(game({ ...camp, buildings: long }))).toBe(baseWorth(game(camp)));
  });
  it("tratwę cumuje się i odbija nią bez spychania", () => {
    const { place, ashore } = mooring(land, long, [], raftOf(), long.at(-1)!)!, tied = goAshore(game({ sailing: 0, boats: [raftOf()], position: place, buildings: long }), shores[0]!, place);
    expect(tied.state).toMatchObject({ sailing: null, boats: [place] });
    expect(embark({ ...tied.state, position: ashore }, place).state).toMatchObject({ sailing: 0, position: { x: place.x, z: place.z } });
  });
});
