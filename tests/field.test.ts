import { gatherNodes } from "../src/game/data/nodes";
import { describe, expect, it } from "vitest";
import { neighborOf, sides, zones } from "../src/game/data/zones";
import { createField, fieldOptions, POND, WADE_DEPTH } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";
import { APOTHEM, nearestSide, normals, type Point } from "../src/world/hex";
import { sites } from "../src/game/data/sites";
import { createWalker, doorstep, isEntrance, isNode, WALK_SPEED } from "../src/world/walker";

const maps = [...zones.map((_, zone) => [7, zone] as const), [42, 0], [42, 1], [1234, 0], [1234, 6]] as const;

describe.each(maps)("seed %i, heks %i", (seed, zone) => {
  const options = fieldOptions(seed, zone), field = createField(options);
  const items = scatterField(field);
  const walker = createWalker(field, items);

  it("ten sam seed daje te same rzeczy w tych samych miejscach", () => {
    expect(scatterField(createField(options))).toEqual(items);
  });

  it("morze jest tylko tam, gdzie ma być", () => {
    normals.forEach((n, side) => {
      const y = field.heightAt(n.x * APOTHEM, n.z * APOTHEM);
      if (field.seaSides.includes(side)) expect(y).toBeLessThan(WADE_DEPTH);
      else expect(y).toBeGreaterThan(0);
    });
  });

  it("po przejściu z sąsiedniego heksu staje się na suchym, wolnym miejscu przy właściwym boku", () => {
    sides.forEach((_, side) => {
      if (neighborOf(zone, side) === null) return;
      const n = normals[side]!;
      for (let along = -170; along <= 170; along += 34) {
        const p = walker.arrival({ x: n.x * (APOTHEM + 3) - n.z * along, z: n.z * (APOTHEM + 3) + n.x * along });
        expect(field.heightAt(p.x, p.z)).toBeGreaterThan(0);
        expect(nearestSide(p).distance).toBeGreaterThanOrEqual(5);
        expect(p.x * n.x + p.z * n.z).toBeGreaterThan(APOTHEM * 0.6);
        expect(walker.hazardAt(p)).toBeNull();
      }
    });
  });

  it.runIf(zone === 0)("przejście od krawędzi do krawędzi trwa parę minut", () => {
    // Między krawędziami południowo-wschodnią a północno-wschodnią i od morza na wschód.
    const cross = (p: Point, goal: Point) => {
      let time = 0;
      while (Math.hypot(goal.x - p.x, goal.z - p.z) > 4 && time < 600) {
        const d = Math.hypot(goal.x - p.x, goal.z - p.z);
        p = walker.step(p, { x: (goal.x - p.x) / d, z: (goal.z - p.z) / d }, 0.05);
        time += 0.05;
      }
      return time;
    };
    const time = cross(field.start, { x: APOTHEM - 4, z: 0 });
    expect(time).toBeGreaterThan(100);
    expect(time).toBeLessThan(200);
    expect((APOTHEM * 2) / WALK_SPEED).toBeCloseTo(150);
  });

  it("nie da się wyjść z heksu ani odpłynąć", () => {
    for (let a = 0; a < 12; a++) {
      const dir = { x: Math.cos((a * Math.PI) / 6), z: Math.sin((a * Math.PI) / 6) };
      let p: Point = walker.arrival({ x: 20, z: 20 });
      for (let i = 0; i < 4000; i++) p = walker.step(p, dir, 0.05);
      expect(nearestSide(p).distance).toBeGreaterThan(0.5);
      expect(field.heightAt(p.x, p.z)).toBeGreaterThan(WADE_DEPTH - 0.2);
    }
  });

  it("do każdej rzeczy w heksie da się dojść ze startu", () => {
    const entry = normals[sides.findIndex((_, side) => neighborOf(zone, side) !== null)];
    // Na wyspę z jednego heksu można tylko przypłynąć.
    const from = options.wrecked ? field.start : entry ? walker.arrival({ x: entry.x * APOTHEM, z: entry.z * APOTHEM }) : walker.arrival(field.landingAt(0));
    const start = { x: Math.round(from.x), z: Math.round(from.z) };
    const cell = 1, key = (p: Point) => `${Math.round(p.x / cell)},${Math.round(p.z / cell)}`;
    const solid = new Set<string>();
    for (const o of items) if (o.radius > 0) for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) {
      const p = { x: Math.round(o.x) + x, z: Math.round(o.z) + z };
      if (Math.hypot(p.x - o.x, p.z - o.z) < o.radius + 0.35) solid.add(key(p));
    }
    const first = start, seen = new Set([key(first)]), queue: Point[] = [first];
    for (let head = 0; head < queue.length; head++) {
      const p = queue[head]!;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const q = { x: p.x + dx, z: p.z + dz }, k = key(q);
        if (seen.has(k) || solid.has(k) || nearestSide(q).distance < 1.5) continue;
        const y = field.heightAt(q.x, q.z);
        if (y < WADE_DEPTH || y - field.heightAt(p.x, p.z) > 1.1) continue;
        seen.add(k);
        queue.push(q);
      }
    }
    for (const o of items) {
      if ((!isNode(o) && !isEntrance(o)) || nearestSide(o).distance < 0) continue;
      const { x: ox, z: oz } = isEntrance(o) ? doorstep(o, 0.5) : o;
      let ok = false;
      for (let x = -2; x <= 2 && !ok; x++) for (let z = -2; z <= 2 && !ok; z++) ok = seen.has(key({ x: Math.round(ox) + x, z: Math.round(oz) + z }));
      expect(ok, `${o.kind} ${o.id}`).toBe(true);
    }
  });

  it("stoją tu wszystkie wejścia do jaskiń i ruin, na równym i wolnym terenie", () => {
    const entrances = items.filter(isEntrance);
    expect(entrances.map((o) => o.site)).toEqual(sites.flatMap((site, id) => (site.zone === zone ? [id] : [])));
    for (const o of entrances) {
      const front = doorstep(o, 1.6);
      expect(walker.nearest(front)?.id).toBe(o.id);
      expect(walker.arrival(front)).toEqual(front);
      // Z tyłu nie ma drzwi.
      expect(walker.nearest({ x: o.x - Math.sin(o.turn) * 5.5, z: o.z - Math.cos(o.turn) * 5.5 })?.id).not.toBe(o.id);
      for (let i = 0; i < 8; i++) expect(Math.abs(field.heightAt(o.x + Math.cos(i) * 5, o.z + Math.sin(i) * 5) - o.y)).toBeLessThan(0.6);
      for (const p of [field.start, field.pond, field.stoneRing, field.hill]) if (p && (p.x || p.z)) expect(Math.hypot(p.x - o.x, p.z - o.z)).toBeGreaterThan(20);
    }
  });

  it("kamera wie, gdzie są skały", () => {
    const rock = items.find((o) => o.kind === "rock")!;
    expect(walker.insideRock(rock.x, rock.y + 0.3, rock.z)).toBe(true);
    expect(walker.insideRock(rock.x, rock.y + 20, rock.z)).toBe(false);
  });

  it("znajduje się miejsce na obóz, a na plaży na tratwę przy wodzie", () => {
    let tried = 0, camp = 0, shoreline = 0, raft = 0;
    for (let x = -240; x <= 240; x += 30) for (let z = -240; z <= 240; z += 30) {
      if (nearestSide({ x, z }).distance < 12 || field.heightAt(x, z) < 0.3) continue;
      const shore = field.shoreAt(x, z), spot = walker.clearSpot({ x, z }, { x: 0, z: -1 }, 1.8);
      tried++;
      if (spot) {
        camp++;
        // Budowla nie może stanąć na graczu ani na czymś, co da się zebrać.
        expect(Math.hypot(spot.x - x, spot.z - z)).toBeGreaterThan(1.8 + 0.35);
        expect(items.some((o) => (o.radius > 0 || Object.hasOwn(gatherNodes, o.kind)) && Math.hypot(o.x - spot.x, o.z - spot.z) < o.radius + 1.8)).toBe(false);
      }
      if (options.biome === "beach" && shore < 16) { shoreline++; if (walker.clearSpot({ x, z }, { x: -1, z: 0 }, 2.1)) raft++; }
    }
    expect(camp / tried).toBeGreaterThan(0.6);
    if (shoreline > 0) expect(raft / shoreline).toBeGreaterThan(0.7);
  });

  it("na mapie jest co znaleźć", () => {
    const count = (kind: string) => items.filter((o) => o.kind === kind && nearestSide(o).distance > 0).length;
    expect(count("chest")).toBe(field.cape ? 3 : 2);
    expect(count("stone")).toBeGreaterThan(15);
    if (options.biome === "beach") {
      expect(count("driftwood")).toBe(6);
      expect(count("coconut")).toBeGreaterThanOrEqual(5);
      expect(count("fish")).toBeGreaterThanOrEqual(2);
      expect(count("palm")).toBeGreaterThan(250);
      expect(count("snake")).toBe(0);
    } else {
      expect(count("berryBush")).toBeGreaterThanOrEqual(6);
      expect(count("vine")).toBeGreaterThan(6);
      expect(count("snake")).toBeGreaterThan(14);
      expect(count("tree")).toBeGreaterThan(700);
      // Jeziorko: na środku woda, na brzegu sucho.
      const { x, z } = field.pond!;
      expect(field.heightAt(x, z)).toBeLessThan(POND.level - 0.5);
      for (let a = 0; a < 6; a++) expect(field.heightAt(x + Math.cos(a) * 22, z + Math.sin(a) * 22)).toBeGreaterThan(POND.level);
    }
  });
});
