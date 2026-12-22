import { describe, expect, it } from "vitest";
import { createField, WADE_DEPTH } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";
import { startField } from "../src/world/fields";
import { APOTHEM, nearestSide, normals, type Point } from "../src/world/hex";
import { createWalker, isNode, WALK_SPEED } from "../src/world/walker";

describe.each([7, 42, 1234])("heks startowy z seedem %i", (seed) => {
  const field = createField(startField(seed));
  const items = scatterField(field);
  const walker = createWalker(field, items);

  it("ten sam seed daje te same rzeczy w tych samych miejscach", () => {
    expect(scatterField(createField(startField(seed)))).toEqual(items);
  });

  it("morze jest tylko tam, gdzie ma być", () => {
    normals.forEach((n, side) => {
      const y = field.heightAt(n.x * APOTHEM, n.z * APOTHEM);
      if (field.seaSides.includes(side)) expect(y).toBeLessThan(WADE_DEPTH);
      else expect(y).toBeGreaterThan(0);
    });
  });

  it("przejście od krawędzi do krawędzi trwa parę minut", () => {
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
      let p: Point = { x: 20, z: 20 };
      for (let i = 0; i < 4000; i++) p = walker.step(p, dir, 0.05);
      expect(nearestSide(p).distance).toBeGreaterThan(0.5);
      expect(field.heightAt(p.x, p.z)).toBeGreaterThan(WADE_DEPTH - 0.2);
    }
  });

  it("do każdej rzeczy w heksie da się dojść ze startu", () => {
    const cell = 1, key = (p: Point) => `${Math.round(p.x / cell)},${Math.round(p.z / cell)}`;
    const solid = new Set<string>();
    for (const o of items) if (o.radius > 0) for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) {
      const p = { x: Math.round(o.x) + x, z: Math.round(o.z) + z };
      if (Math.hypot(p.x - o.x, p.z - o.z) < o.radius + 0.35) solid.add(key(p));
    }
    const first = { x: Math.round(field.start.x), z: Math.round(field.start.z) }, seen = new Set([key(first)]), queue: Point[] = [first];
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
      if (!isNode(o) || nearestSide(o).distance < 0) continue;
      let ok = false;
      for (let x = -2; x <= 2 && !ok; x++) for (let z = -2; z <= 2 && !ok; z++) ok = seen.has(key({ x: Math.round(o.x) + x, z: Math.round(o.z) + z }));
      expect(ok, `${o.kind} ${o.id}`).toBe(true);
    }
  });

  it("kamera wie, gdzie są skały", () => {
    const rock = items.find((o) => o.kind === "rock")!;
    expect(walker.insideRock(rock.x, rock.y + 0.3, rock.z)).toBe(true);
    expect(walker.insideRock(rock.x, rock.y + 20, rock.z)).toBe(false);
  });

  it("na mapie jest co znaleźć", () => {
    const count = (kind: string) => items.filter((o) => o.kind === kind && nearestSide(o).distance > 0).length;
    expect(count("chest")).toBe(3);
    for (const kind of ["driftwood", "shell", "stone", "coconut"]) expect(count(kind), kind).toBeGreaterThan(40);
    expect(count("palm")).toBeGreaterThan(300);
  });
});
