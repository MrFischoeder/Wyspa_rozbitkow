import { describe, expect, it } from "vitest";
import { drop, gather } from "../src/game/actions";
import { isOpenSea, openSeaAt, wreckKey } from "../src/game/data/wrecks";
import { harpoonHazard, laidNear, landShot, lyingNear, pickUp, readyShooter, shoot } from "../src/game/shooting";
import { countItem } from "../src/game/effects";
import { createLand } from "../src/world/field";
import { createOcean } from "../src/world/ocean";
import { fly, launch, WATER_DRAG, type Flight } from "../src/world/projectiles";
import { createSeabed, isSeabedId, seabedId, seabedThing } from "../src/world/seabed";
import { createDiver, floorAt, wreckMiddle, type Point3 } from "../src/world/underwater";
import { eventsOf, game, raftOf, rejection } from "./helpers";

const land = createLand(7), sea = createOcean(land), bed = createSeabed(7, land, sea.wrecks, sea.items);

describe("jedno morze", () => {
  it("dno jest ciągłe na całej mapie, a przy brzegu przechodzi w plażę", () => {
    for (const spot of sea.wrecks.slice(0, 6)) {
      const middle = wreckMiddle(spot);
      for (let a = 0; a < 6; a++) {
        let before = bed.heightAt(middle.x, middle.z);
        for (let d = 0.5; d < 110; d += 0.5) {
          const x = middle.x + Math.sin(a) * d, z = middle.z + Math.cos(a) * d, y = bed.heightAt(x, z);
          // Przy brzegu to dalej zwykły grunt wyspy, z klifami i skałami.
          if (floorAt(land, x, z) < -1) expect(Math.abs(y - before)).toBeLessThan(1.7);
          before = y;
        }
      }
    }
    const { x, z } = sea.wrecks[0]!;
    for (let d = 0; d < 400; d += 3) { const shelf = floorAt(land, x - d, z); if (shelf > -3) expect(bed.heightAt(x - d, z)).toBe(shelf); }
  });
  it("wrak leży tam, gdzie znak na powierzchni, a jego rzeczy mają własne numery i klucze", () => {
    sea.wrecks.forEach((spot, id) => {
      const middle = wreckMiddle(spot), piece = bed.pieceAt(id);
      expect(bed.spotAt(middle)).toBe(id);
      expect(piece.boxes.length).toBeGreaterThan(5);
      for (const { min, max } of piece.boxes) expect(Math.hypot((min.x + max.x) / 2 - middle.x, (min.z + max.z) / 2 - middle.z)).toBeLessThan(45);
      // Nic z ładunku nie ginie po przeniesieniu na mapę.
      const loot = (list: readonly { kind: string }[]) => list.filter(({ kind }) => /^(sunken|safe|medicine|toolbox|fuel)/i.test(kind)).length;
      expect(loot(piece.items)).toBe(loot(piece.sea.items));
    });
    expect(isSeabedId(seabedId(0, 0))).toBe(true);
    expect(seabedThing(seabedId(10_123, 45), "clam")).toEqual({ id: 45, kind: "clam", zone: wreckKey(10_123) });
  });
  it("rzeczy leżą na dnie, a nie nad nim, i nie wystają z wody", () => {
    const { x, z } = wreckMiddle(sea.wrecks[2]!), { pieces } = bed.around({ x: x + 80, z });
    const ids = new Set<number>();
    for (const { items, spot } of pieces) for (const one of items) {
      expect(ids.has(one.id)).toBe(false);
      ids.add(one.id);
      expect(one.y).toBeLessThan(-0.9);
      if (one.kind === "kelp") expect(Math.abs(one.y - bed.heightAt(one.x, one.z))).toBeLessThan(0.6);
      // Kwadrat dna nie rozkłada niczego we wraku, który na nim leży.
      if (isOpenSea(spot)) expect(bed.spotAt(one)).toBeGreaterThanOrEqual(10_000);
    }
    expect(ids.size).toBeGreaterThan(200);
  });
  it("nurek płynie od wraku do wraku i na otwarte morze bez żadnej granicy", () => {
    const from = wreckMiddle(sea.wrecks[1]!), out = Math.atan2(from.x, from.z);
    let at: Point3 = { x: from.x + Math.cos(out) * 9, y: -1.2, z: from.z - Math.sin(out) * 9 }, diver = createDiver(bed.waters(at));
    const spots = new Set<number>();
    for (let i = 0; i < 1200; i++) {
      if (i % 40 === 0) diver = createDiver(bed.waters(at));
      at = diver.step(at, { x: Math.sin(out), z: Math.cos(out) }, 0, 0.1, false);
      spots.add(bed.spotAt(at));
    }
    expect(Math.hypot(at.x - from.x, at.z - from.z)).toBeGreaterThan(70);
    expect(spots.has(1) && [...spots].some(isOpenSea)).toBe(true);
    expect(spots.has(openSeaAt(at)) || !isOpenSea(bed.spotAt(at))).toBe(true);
  });
  it("skały na morzu stoją na dnie i nie da się przez nie przepłynąć", () => {
    const rock = sea.items.find((o) => o.radius > 1 && bed.heightAt(o.x, o.z) < -6)!, diver = createDiver(bed.waters(rock));
    expect(diver.solid({ x: rock.x, y: -3, z: rock.z })).toBe(true);
  });
});

describe("rzeczy w morzu", () => {
  const at = { x: 300, z: 100 }, down = { x: 301, y: -9, z: 100 };
  it("rzecz wyrzucona z tratwy leży na dnie, a nurek może ją podnieść", () => {
    const thrown = drop(game({ sailing: 0, boats: [raftOf()], position: at, inventory: [{ id: "stone", quantity: 4 }] }), "stone", down, 3);
    expect(thrown.state.dropped).toMatchObject([{ itemId: "stone", quantity: 3, ...down }]);
    expect(eventsOf(thrown, "itemDropped")[0]).not.toHaveProperty("lost");
    expect(laidNear(thrown.state, -9)).toBe(-1);
    const diver = { ...thrown.state, sailing: null, swimming: true, dive: { wreck: 10_500, y: -8.6, breath: 20 } };
    expect(laidNear({ ...diver, dive: { ...diver.dive, y: -2 } }, -2)).toBe(-1);
    expect(laidNear(diver, -8.6)).toBe(0);
    const taken = pickUp(diver, 0);
    expect(rejection(taken)).toBeUndefined();
    expect(countItem(taken.state, "stone")).toBe(4);
    expect(taken.state.dropped).toEqual([]);
  });
  it("bełt, który chybił, leży na dnie, dopóki ktoś po niego nie zanurkuje", () => {
    const missed = landShot(game({ sailing: 0, boats: [raftOf()], position: at }), { itemId: "bolt", site: null, ...down }).state;
    expect(missed.dropped).toMatchObject([{ itemId: "bolt", ...down }]);
    const diver = { ...missed, sailing: null, swimming: true, dive: { wreck: 10_500, y: -8.8, breath: 20 }, position: { x: down.x, z: down.z } };
    expect(lyingNear(diver, -8.8)).toBe(0);
    expect(countItem(pickUp(diver, 0).state, "bolt")).toBe(1);
  });
  it("z każdej tratwy da się strzelać z kuszy i rzucać włócznią w rekina pod wodą", () => {
    const deck = (hand: "crossbow" | "spear") => game({ sailing: 0, boats: [raftOf("small")], position: at, hand, inventory: [{ id: hand, quantity: 1 }, { id: "bolt", quantity: 5 }] });
    for (const hand of ["crossbow", "spear"] as const) { expect(readyShooter(deck(hand))).not.toBeNull(); expect(rejection(shoot(deck(hand)))).toBeUndefined(); }
    const hit = harpoonHazard(deck("crossbow"), seabedThing(seabedId(3, 12), "shark"));
    expect(rejection(hit)).toBeUndefined();
    expect(hit.state.gathered[wreckKey(3)]).toContain(12);
  });
  it("woda hamuje pocisk, ale rekin kilka metrów pod powierzchnią jest w zasięgu", () => {
    const from = { x: 0, y: 1.6, z: 0 }, shot = (to: Point3, speed: number): Flight => ({ ...from, ...launch(from, to, speed, 0), itemId: "bolt", gravity: 9.8, straight: 25, draw: 1, gone: 0, range: 200, drag: WATER_DRAG });
    const run = (one: Flight, marks: { x: number; y: number; z: number; r: number }[]) => { for (let i = 0; i < 400; i++) { const end = fly(one, 1 / 60, (_x, y) => y < -40, marks); if (end) return end; } return null; };
    for (const y of [-2, -5, -8]) { const shark = { x: 10, y, z: 0, r: 1.2 }; expect(run(shot(shark, 40), [shark])).toBe(shark); }
    const miss = shot({ x: 10, y: -8, z: 0 }, 40);
    expect(run(miss, [])).toBe("stop");
    expect(miss.y).toBeGreaterThan(-40);
  });
  it("rzecz zabrana z dna otwartego morza zapisuje się przy swoim kwadracie, choć nurek jest już w następnym", () => {
    const diver = game({ swimming: true, position: at, dive: { wreck: 10_500, y: -6, breath: 20 } });
    expect(gather(diver, seabedThing(seabedId(10_501, 7), "shell")).state.gathered[wreckKey(10_501)]).toEqual([7]);
  });
});
