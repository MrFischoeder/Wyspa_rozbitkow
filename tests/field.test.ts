import { holds, isBeached } from "../src/world/beached";
import { fromHulk } from "../src/world/hulks";
import { gatherNodes, treeKinds } from "../src/game/data/nodes";
import { describe, expect, it } from "vitest";
import { biomes, hasFreshWater, HEX, isCoastal, neighborOf, sides, zoneCenter, zones, zoneUnder } from "../src/game/data/zones";
import { createLand, depthInZone, POND, WADE_DEPTH } from "../src/world/field";
import { idInZone, packItems, scatterField, unpackItems, worldId, zoneOf } from "../src/world/fieldItems";
import { APOTHEM, normals, type Point } from "../src/world/hex";
import { OLD_SITES, sites } from "../src/game/data/sites";
import { doorstep, isEntrance, isNode, WALK_SPEED } from "../src/world/walker";
import { worldOf } from "./world";

const maps = [...zones.map((_, zone) => [7, zone] as const), [42, 0], [42, 1], [1234, 0], [1234, 6]] as const;

describe.each([7, 42])("jedna mapa, seed %i", (seed) => {
  const { land, itemsOf, walkerOn } = worldOf(seed);
  const borders = zones.flatMap((_, zone) => sides.flatMap((_, side) => { const next = neighborOf(zone, side); return next !== null && next > zone ? [{ zone, next, n: normals[side]! }] : []; }));

  it("teren jest ciągły: na granicach heksów nie ma uskoków", () => {
    for (const { zone, n } of borders) {
      const c = zoneCenter(zone);
      for (let along = -170; along <= 170; along += 2) for (let out = APOTHEM - 45; out <= APOTHEM + 45; out++) {
        const x = c.x + n.x * out - n.z * along, z = c.z + n.z * out + n.x * along;
        expect(Math.abs(land.heightAt(x + n.x, z + n.z) - land.heightAt(x, z))).toBeLessThan(1.1);
      }
    }
  });
  it("między sąsiednimi heksami przechodzi się pieszo, bez zatrzymania", () => {
    for (const { zone, next, n } of borders) {
      const walker = walkerOn(zone), c = zoneCenter(zone);
      let best = 0;
      for (const along of [-120, -60, 0, 60, 120]) {
        let p = walker.arrival({ x: c.x + n.x * (APOTHEM - 40) - n.z * along, z: c.z + n.z * (APOTHEM - 40) + n.x * along });
        for (let i = 0; i < 700; i++) p = walker.step(p, n, 0.05);
        if (zoneUnder(p) === next) best = Math.max(best, depthInZone(next, p));
      }
      expect(best, `${zone} → ${next}`).toBeGreaterThan(30);
    }
  }, 20_000);
  it("na granicy las nie jest podwojony ani wycięty", () => {
    // Zagajniki rosną kępami, więc liczymy wszystkie granice razem: drzewa na jednostkę suchego lądu.
    const density = (from: number) => {
      let ground = 0, count = 0;
      for (const { zone, next, n } of borders) {
        const c = zoneCenter(zone);
        for (let out = from; out < from + 40; out += 4) for (let along = -120; along <= 120; along += 4) if (land.shoreAt(c.x + n.x * out - n.z * along, c.z + n.z * out + n.x * along) > 22) ground++;
        for (const o of [...itemsOf(zone), ...itemsOf(next)]) {
          if (!["palm", "tree", "mahogany"].includes(o.kind)) continue;
          const x = o.x - c.x, z = o.z - c.z, out = x * n.x + z * n.z;
          if (out > from && out < from + 40 && Math.abs(x * n.z - z * n.x) < 120) count++;
        }
      }
      return count / ground;
    };
    const ratio = density(APOTHEM - 20) / ((density(APOTHEM - 90) + density(APOTHEM + 50)) / 2);
    expect(ratio).toBeGreaterThan(0.7);
    expect(ratio).toBeLessThan(1.4);
  });
  it("wyspy dzieli głęboka woda", () => {
    zones.forEach((a, i) => zones.forEach((b, j) => {
      if (a.island >= b.island) return;
      const p = zoneCenter(i), q = zoneCenter(j), steps = 200;
      const deepest = Math.min(...Array.from({ length: steps }, (_, k) => land.shoreAt(p.x + ((q.x - p.x) * k) / steps, p.z + ((q.z - p.z) * k) / steps)));
      expect(deepest).toBeLessThan(-60);
    }));
  });
});

it("z procesu w tle dociera każdy rodzaj rzeczy z każdego heksu", () => {
  for (const zone of zones.keys()) {
    const items = worldOf(7).itemsOf(zone);
    expect(new Set(unpackItems(zone, packItems(items)).map(({ kind }) => kind))).toEqual(new Set(items.map(({ kind }) => kind)));
  }
});
it("numer rzeczy na mapie zawiera numer heksu, a pakowanie niczego nie gubi", () => {
  const items = worldOf(7).itemsOf(3), copy = unpackItems(3, packItems(items));
  // Numery rosną, ale z lukami po dawnych ławicach, które zostają zajęte.
  const numbers = items.map((o) => idInZone(o.id));
  expect(items.every((o) => zoneOf(o.id) === 3)).toBe(true);
  expect(numbers.every((n, i) => i === 0 || n > numbers[i - 1]!)).toBe(true);
  expect(worldId(3, numbers[5]!)).toBe(items[5]!.id);
  expect(copy).toHaveLength(items.length);
  copy.forEach((o, i) => {
    const { x, z, y, site, ...rest } = items[i]!;
    expect({ id: o.id, kind: o.kind, site: o.site }).toEqual({ id: rest.id, kind: rest.kind, site });
    expect(Math.hypot(o.x - x, o.y - y, o.z - z)).toBeLessThan(0.001);
  });
});

describe.each(maps)("seed %i, heks %i", (seed, zone) => {
  const { land, itemsOf, walkerOn } = worldOf(seed), field = land.fields[zone]!, options = field, { center } = field;
  const items = itemsOf(zone), walker = walkerOn(zone), depth = (p: Point) => depthInZone(zone, p);
  /** Miejsce na heksie, liczone od jego środka. */
  const spot = (x: number, z: number): Point => ({ x: center.x + x, z: center.z + z });

  it("ten sam seed daje te same rzeczy w tych samych miejscach", () => {
    expect(scatterField(createLand(seed), zone)).toEqual(items);
  });

  it("morze jest tylko tam, gdzie ma być", () => {
    normals.forEach((n, side) => {
      const y = land.heightAt(center.x + n.x * APOTHEM, center.z + n.z * APOTHEM);
      if (field.seaSides.includes(side)) expect(y).toBeLessThan(WADE_DEPTH);
      else expect(y).toBeGreaterThan(0);
    });
    expect(isCoastal(zone)).toBe(field.seaSides.length > 0);
  });

  it.runIf(zone === 0)("przejście przez heks trwa parę minut", () => {
    let p: Point = field.start, time = 0;
    const goal = spot(APOTHEM + 40, 0);
    while (Math.hypot(goal.x - p.x, goal.z - p.z) > 4 && time < 600) {
      const d = Math.hypot(goal.x - p.x, goal.z - p.z);
      p = walker.step(p, { x: (goal.x - p.x) / d, z: (goal.z - p.z) / d }, 0.05);
      time += 0.05;
    }
    expect(time).toBeGreaterThan(100);
    expect(time).toBeLessThan(220);
    expect(zoneUnder(p)).toBe(1);
    expect(HEX / WALK_SPEED).toBeCloseTo(150);
  });

  it("do każdej rzeczy w heksie da się dojść ze startu", () => {
    const from = options.wrecked ? field.start : walker.arrival(isCoastal(zone) ? land.landing(center) : center);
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
        if (seen.has(k) || solid.has(k) || depth(q) < -30) continue;
        const y = land.heightAt(q.x, q.z);
        if (y < WADE_DEPTH || y - land.heightAt(p.x, p.z) > 1.1) continue;
        seen.add(k);
        queue.push(q);
      }
    }
    for (const o of items) {
      if ((!isNode(o) && !isEntrance(o)) || depth(o) < 0) continue;
      // Ładunek w statkach sprawdza `hulks.test.ts`, bo tu koła kadłuba są nie do przejścia.
      if (o.kind === "hangingWire") continue;
      if (items.some((ship) => isBeached(ship.kind) && holds[ship.kind].berths.some((berth) => { const p = fromHulk(ship, berth); return Math.hypot(p.x - o.x, p.z - o.z) < 0.01; }))) continue;
      const { x: ox, z: oz } = isEntrance(o) ? doorstep(o, 0.5) : o;
      let ok = false;
      for (let x = -2; x <= 2 && !ok; x++) for (let z = -2; z <= 2 && !ok; z++) ok = seen.has(key({ x: Math.round(ox) + x, z: Math.round(oz) + z }));
      expect(ok, `${o.kind} ${o.id}`).toBe(true);
    }
  });

  it("stoją tu wszystkie wejścia do jaskiń i ruin, na równym i wolnym terenie", () => {
    const entrances = items.filter(isEntrance);
    expect(entrances.map((o) => o.site)).toEqual(sites.flatMap((site, id) => (site.zone === zone && id < OLD_SITES ? [id] : [])));
    for (const o of entrances) {
      const front = doorstep(o, 1.6);
      expect(walker.arrival(front)).toEqual(front);
      // Przez drzwi się przechodzi, więc nie ma tu czego naciskać.
      expect(walker.nearest(doorstep(o))).toBeNull();
      for (let i = 0; i < 8; i++) expect(Math.abs(land.heightAt(o.x + Math.cos(i) * 5, o.z + Math.sin(i) * 5) - o.y)).toBeLessThan(0.6);
      for (const p of [field.start, field.pond, field.stoneRing, field.hill]) if (p && Math.hypot(p.x - center.x, p.z - center.z) > 1) expect(Math.hypot(p.x - o.x, p.z - o.z)).toBeGreaterThan(20);
    }
  });

  it("kamera wie, gdzie są skały", () => {
    const rock = items.find((o) => o.kind === "rock")!;
    expect(walker.insideRock(rock.x, rock.y + 0.3, rock.z)).toBe(true);
    expect(walker.insideRock(rock.x, rock.y + 20, rock.z)).toBe(false);
  });

  it("znajduje się miejsce na obóz, a na plaży na tratwę przy wodzie", () => {
    let tried = 0, camp = 0, shoreline = 0, raft = 0;
    for (let i = -240; i <= 240; i += 30) for (let j = -240; j <= 240; j += 30) {
      const { x, z } = spot(i, j);
      if (depth({ x, z }) < 12 || land.heightAt(x, z) < 0.3) continue;
      const shore = land.shoreAt(x, z), place = walker.clearSpot({ x, z }, { x: 0, z: -1 }, 1.8);
      tried++;
      if (place) {
        camp++;
        // Budowla nie może stanąć na graczu ani na czymś, co da się zebrać.
        expect(Math.hypot(place.x - x, place.z - z)).toBeGreaterThan(1.8 + 0.35);
        expect(items.some((o) => o.kind !== "bush" && (o.radius > 0 || Object.hasOwn(gatherNodes, o.kind)) && Math.hypot(o.x - place.x, o.z - place.z) < o.radius + 1.8)).toBe(false);
      }
      if (!biomes[options.biome].lush && shore < 16) { shoreline++; if (walker.clearSpot({ x, z }, { x: -1, z: 0 }, 2.1)) raft++; }
    }
    expect(camp / tried).toBeGreaterThan(options.biome === "volcano" || options.biome === "mountains" ? 0.4 : 0.6);
    if (shoreline > 0) expect(raft / shoreline).toBeGreaterThan(0.7);
  });

  it("na mapie jest co znaleźć", () => {
    const count = (kind: string) => items.filter((o) => o.kind === kind && depth(o) > 0).length;
    expect(count("chest")).toBe((field.cape ? 3 : 2) + field.ruins.filter((ruin) => ruin.kind === "fort").length);
    expect(count("stone")).toBeGreaterThan(15);
    if (!biomes[options.biome].lush) {
      expect(count("driftwood")).toBe(6);
      expect(count("coconut")).toBeGreaterThanOrEqual(5);
      // Ryby pływają po całym morzu, więc przy brzegu nie ma ławic.
      expect(count("fish")).toBe(0);
      expect(count("palm") + count("acacia")).toBeGreaterThan(250);
      expect(count("snake")).toBe(0);
    } else {
      expect(count("berryBush")).toBeGreaterThanOrEqual(6);
      expect(count("vine")).toBeGreaterThan(6);
      expect(count("snake")).toBeGreaterThan(14);
      const trees = [...treeKinds].reduce((sum, kind) => sum + count(kind), 0);
      expect(trees).toBeGreaterThan(options.biome === "jungle" ? 700 : 350);
      // Kłody i patyki muszą być wszędzie.
      expect(count("tree")).toBeGreaterThan(120);
      expect(hasFreshWater(zone)).toBe(options.biome !== "volcano");
      // Jeziorko: na środku woda, na brzegu sucho.
      if (!field.pond) return expect(options.biome).toBe("volcano");
      const { x, z } = field.pond;
      expect(land.heightAt(x, z)).toBeLessThan(POND.level - 0.5);
      for (let a = 0; a < 6; a++) expect(land.heightAt(x + Math.cos(a) * 22, z + Math.sin(a) * 22)).toBeGreaterThan(POND.level);
    }
  });
});
