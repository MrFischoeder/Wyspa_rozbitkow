import { ERUPTION } from "../game/data/balance";
import { biomes, yields, zones } from "../game/data/zones";
import { fromCrater } from "../game/eruption";
import { createRng } from "../game/rng";
import type { GameState } from "../game/state";
import { FINDS, FRONDS, frondTurn, NUTS, NUT_SLOTS, nutShare, nutState, nutTurn, ROCKS, type Roamer, bushSize, isBush, isMushroom } from "../game/tides";
import { VINE_ARM } from "./boughs";
import type { Land } from "./field";
import { isDamp, worldId, type FieldItem, type ItemKind } from "./fieldItems";
import { builtPlaces, CRATE, CRATE_IDS, cratesAshore } from "../game/crates";
import { crateParts, crateSpots, crateWalls, fromCrate, SEA_CRATE } from "./crates";
import { CORNER, nearestSide, type Point } from "./hex";

// Rzeczy, które przynosi burza, i kokosy pod palmami. Za każdym razem leżą gdzie indziej, a miejsce wynika z seeda, więc nie trzeba go zapisywać.

/** Ile czego zostawia burza: na plaży to, co wyrzuciło morze, a w głębi to, co nałamał i odsłonił wiatr. `odds` to szansa w procentach. */
const washed: readonly { kind: ItemKind; count: number; odds?: number; beach: boolean; scale: number }[] = [
  { kind: "driftwood", count: 5, beach: true, scale: 1.1 },
  { kind: "shell", count: 12, beach: true, scale: 1.1 },
  { kind: "washedCan", count: 1, odds: 40, beach: true, scale: 1 },
  { kind: "suitcase", count: 1, odds: 30, beach: true, scale: 1 },
  { kind: "stickPile", count: 4, beach: true, scale: 1.05 },
  { kind: "stone", count: 6, beach: true, scale: 1.1 },
  { kind: "stickPile", count: 12, beach: false, scale: 1.05 },
  { kind: "stone", count: 10, beach: false, scale: 1.1 },
  // Na końcu, bo od miejsca na liście zależą numery rzeczy.
  { kind: "washedPlank", count: 2, odds: 45, beach: true, scale: 1 },
  { kind: "stone", count: 6, beach: true, scale: 1.1 },
];

/** Ładunek, który leży w kontenerze luzem. */
const loosely: readonly ItemKind[] = ["scrapPile", "washedPlank", "fuelCan"];
/** Co bywa w kontenerze w skrzyniach. */
const cargo: readonly ItemKind[] = ["shipBox", "shipBox", "crate", "crate", "suitcase", "toolbox"];

/** Czy w tym miejscu heksu może coś leżeć: sucha, wolna ziemia z dala od ruin, stawu i lawy. */
function openOn(land: Land, zone: number, items: readonly FieldItem[]) {
  const { center, ruins, stations, pond, lava } = land.fields[zone]!, solid = items.filter((o) => o.radius > 0 || o.kind === "water"), structures = [...ruins, ...stations];
  // Setki liści pytają o miejsce na heksie z tysiącem drzew, więc drzewa są w kratkach, a najdroższe pytania idą na koniec.
  const CELL = 8, REACH = 4, key = (x: number, z: number) => Math.floor(x / CELL) * 65_536 + Math.floor(z / CELL), cells = new Map<number, FieldItem[]>(), big = solid.filter((o) => o.radius > REACH);
  for (const o of solid) if (o.radius <= REACH) { const at = key(o.x, o.z), list = cells.get(at); if (list) list.push(o); else cells.set(at, [o]); }
  const blocked = (list: readonly FieldItem[] | undefined, p: Point, room: number) => list !== undefined && list.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + room);
  const clear = (p: Point, room: number) => {
    if (blocked(big, p, room)) return false;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (blocked(cells.get(key(p.x + i * CELL, p.z + j * CELL)), p, room)) return false;
    return true;
  };
  return (p: Point, room: number) => nearestSide({ x: p.x - center.x, z: p.z - center.z }).distance > 3 && !(pond && Math.hypot(p.x - pond.x, p.z - pond.z) < 18) && !(lava && Math.hypot(p.x - lava.x, p.z - lava.z) < 36) &&
    clear(p, room) && land.heightAt(p.x, p.z) > 0.3 && !structures.some((o) => o.within(p, 2));
}
const freeUnder = (land: Land, zone: number, items: readonly FieldItem[]) => { const open = openOn(land, zone, items); return (p: Point) => open(p, 0.4); };

/** Rośliny i skały, które nie pojawiają się tuż przy budowlach. */
export const keepsOff = (kind: ItemKind) => kind === "bambooClump" || kind === "fallenObsidian" || isBush(kind);
/** Co leży teraz na heksie poza tym, co było tam od początku. `items` to stałe rzeczy z tego heksu, także ścięte, a `gone` to numery ściętych: spod ściętej palmy kokos znika. */
export function findsOn(land: Land, zone: number, items: readonly FieldItem[], now: Pick<GameState, "storms" | "day"> & Partial<Pick<GameState, "sprouts" | "eruptions" | "plenty" | "stormed" | "ashore" | "buildings" | "houses" | "stores" | "boats">>, gone: ReadonlySet<number> = new Set()): FieldItem[] {
  const { storms, day, sprouts = [], eruptions = [], plenty, stormed } = now, { center } = land.fields[zone]!, found: FieldItem[] = [];
  const open = openOn(land, zone, items), free = (p: Point, room: number) => open(p, room) && !found.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 2.5);
  const lay = (id: number, kind: ItemKind, { x, z }: Point, scale: number, rng: () => number, turn = rng() * Math.PI * 2, radius = 0) => found.push({ id: worldId(zone, id), kind, x, z, y: land.heightAt(x, z), scale, turn, tint: rng(), radius });

  if (cratesAshore({ seed: land.seed, storms, stormed, day }).some((one) => one.zone === zone)) {
    // Kontener stoi na równym piasku, z wolnym miejscem dookoła. Staje pierwszy, więc reszta rzeczy go omija.
    const rng = createRng(land.seed * 103 + zone * 6_029 + storms * 50_021), { long, wide, room } = SEA_CRATE;
    // Kontener, który już stoi, nie ucieka przed nową budowlą. Nowy szuka miejsca z dala od wszystkiego, co postawił gracz.
    const known = now.ashore?.find((one) => one.zone === zone && one.storm === storms), built = known ? [] : builtPlaces(now), [far, near] = CRATE.apart;
    const search = () => { for (let attempt = 0; attempt < 6000; attempt++) {
      const ease = attempt < 3000 ? 1 : 1.7, spot = { x: center.x + (rng() * 2 - 1) * CORNER, z: center.z + (rng() * 2 - 1) * CORNER, turn: rng() * Math.PI * 2 }, shore = land.shoreAt(spot.x, spot.z);
      if (shore < 5 || shore > 18 * ease || built.some((o) => Math.hypot(o.x - spot.x, o.z - spot.z) < (attempt < 4500 ? far : near)) || !open(spot, room)) continue;
      const y = land.heightAt(spot.x, spot.z);
      if (![[1, 1], [1, -1], [-1, 1], [-1, -1], [1.5, 0]].every(([i, j]) => { const p = fromCrate(spot, { x: (i! * long) / 2, z: (j! * wide) / 2 }); return Math.abs(land.heightAt(p.x, p.z) - y) < 0.32 * ease; })) continue;
      if (items.some((o) => Math.hypot(o.x - spot.x, o.z - spot.z) < 3.6)) continue;
      return spot;
    } return null; };
    const spot = known ? { x: known.x, z: known.z, turn: known.turn } : search();
    if (spot) {
      const rng = createRng(land.seed * 107 + zone * 6_029 + storms * 50_021), y = land.heightAt(spot.x, spot.z);
      const set = (id: number, kind: ItemKind, p: Point, turn: number, radius: number, high = y) => { const at = fromCrate(spot, p); lay(id, kind, at, 1, rng, spot.turn + turn, radius); found.at(-1)!.y = high; };
      const lost = (id: number) => gone.has(worldId(zone, id));
      set(CRATE_IDS.body, "seaCrate", { x: 0, z: 0 }, 0, 0);
      const first = Math.floor(rng() * crateSpots.length);
      for (let i = 0; i <= CRATE.inside; i++) {
        const p = crateSpots[(first + i) % crateSpots.length]!, on = fromCrate(spot, p), kind = i < CRATE.inside ? cargo[Math.floor(rng() * cargo.length)]! : loosely[Math.floor(rng() * loosely.length)]!;
        set(CRATE_IDS.loot + i, kind, p, Math.PI / 2 + (rng() - 0.5) * 0.7, 0, land.heightAt(on.x, on.z));
        found.at(-1)!.inside = spot;
      }
      for (const { id, kind, turn, ...p } of crateParts) set(id, kind, p, turn, 0);
      crateWalls(lost).forEach(({ radius, ...p }, i) => set(CRATE_IDS.walls + i, "crateWall", p, 0, radius));
    }
  }
  if (storms > 0) {
    let id: number = FINDS.storm;
    for (const { kind, count, odds = 100, beach, scale } of washed) for (let i = 0; i < count; i++, id++) {
      // Każda rzecz ma własne losowanie, więc brak miejsca na jedną nie przesuwa pozostałych.
      const rng = createRng(land.seed * 97 + zone * 7919 + storms * 104_729 + id);
      if (rng() * 100 >= odds) continue;
      for (let attempt = 0; attempt < 1500; attempt++) {
        const p = { x: center.x + (rng() * 2 - 1) * CORNER, z: center.z + (rng() * 2 - 1) * CORNER }, shore = land.shoreAt(p.x, p.z);
        if (!(beach ? shore > 1.5 && shore < 15 : shore > 20) || !free(p, 0.8)) continue;
        lay(id, kind, p, scale, rng);
        break;
      }
    }
  }
  for (let slot = 0; slot < (plenty ? NUT_SLOTS : nutsOn(zone)); slot++) {
    const turn = nutTurn(day, slot), nut = turn > 0 && slot < nutsOn(zone) * nutShare(plenty, day, slot, turn) ? nutFrom(land, zone, items, slot, turn, freeUnder(land, zone, items)) : null;
    if (nut && !gone.has(nut.palm.id)) lay(FINDS.nuts + slot, "coconut", nut.at, 1.45, nut.rng);
  }
  // Liście leżą pod palmami, które jeszcze stoją. Palmę losuje się ze wszystkich, żeby po ścięciu jednej reszta liści została na swoich miejscach.
  const palms = items.filter(({ kind }) => kind === "palm"), litter = Math.min(FRONDS.most, Math.round(palms.length * FRONDS.share));
  for (let slot = 0; slot < litter; slot++) {
    const rng = createRng(land.seed * 71 + zone * 3_917 + frondTurn(day, slot) * 12_289 + slot);
    for (let attempt = 0; attempt < 60; attempt++) {
      const palm = palms[Math.floor(rng() * palms.length)]!, angle = rng() * Math.PI * 2, away = palm.radius + 1.1 + rng() * 1.6, at = { x: palm.x + Math.sin(angle) * away, z: palm.z + Math.cos(angle) * away };
      if (!free(at, 0.5)) continue;
      if (!gone.has(palm.id)) lay(FINDS.fronds + slot, "fallenFrond", at, 1, rng);
      break;
    }
  }
  /** Liana zwisa z losowego drzewa, które jeszcze stoi, a bambus wyrasta na wolnej ziemi. Miejsce zależy tylko od numeru, więc nie zmienia się do ścięcia. */
  const sprout = (id: number, kind: Roamer, full = 0): void => {
    const rng = createRng(land.seed * 83 + zone * 5_471 + id * 131);
    if (kind === "vine") {
      const trees = items.filter((o) => o.kind === "tree");
      for (let attempt = 0; attempt < 200 && trees.length; attempt++) {
        const tree = trees[Math.floor(rng() * trees.length)]!, turn = rng() * Math.PI * 2, scale = 1 + rng() * 0.2, arm = VINE_ARM * scale, at = { x: tree.x + Math.sin(turn) * arm, z: tree.z + Math.cos(turn) * arm };
        if (gone.has(tree.id) || land.heightAt(at.x, at.z) < 0.3 || items.some((o) => o !== tree && (o.kind === "tree" || o.kind === "vine" || o.kind === "treeSnake" || o.radius > 0) && Math.hypot(o.x - at.x, o.z - at.z) < o.radius + 1.8)) continue;
        lay(id, kind, at, scale, rng, turn);
        return;
      }
      return;
    }
    for (let attempt = 0; attempt < 400; attempt++) {
      const p = { x: center.x + (rng() * 2 - 1) * CORNER, z: center.z + (rng() * 2 - 1) * CORNER };
      if (land.shoreAt(p.x, p.z) <= 24 || !open(p, 1.6)) continue;
      if (isMushroom(kind) && attempt < 300 && !isDamp(land, zones[zone]!.biome, p)) continue;
      if (isBush(kind)) return void lay(id, kind, p, (1.2 + rng() * (kind === "bush" ? 1 : 0.4)) * bushSize(full - day), rng);
      lay(id, kind, p, 1 + rng() * 0.3, rng, undefined, kind === "bambooClump" ? 0.55 : kind === "agavePlant" ? 0.3 : 0.15);
      return;
    }
  };
  // Obsydianowe skały po erupcjach: im bliżej wulkanu, tym więcej. Z czasem zapadają się w ziemię i zarastają (`tint`).
  const { boulders, sinks, gone: buried } = ERUPTION;
  for (const { id: turn, day: fell } of eruptions) {
    const age = day - fell;
    if (age >= buried || !yields("obsidian", zone)) continue;
    for (let i = 0; i < boulders.find(({ within }) => fromCrater(center) < within)!.count; i++) {
      const id = FINDS.rocks + turn * ROCKS.each + i, rng = createRng(land.seed * 79 + zone * 4_337 + fell * 90_001 + id);
      for (let attempt = 0; attempt < 400; attempt++) {
        const p = { x: center.x + (rng() * 2 - 1) * CORNER, z: center.z + (rng() * 2 - 1) * CORNER };
        if (land.shoreAt(p.x, p.z) <= 14 || !open(p, 2.2)) continue;
        const scale = 0.9 + rng() * 0.6;
        lay(id, "fallenObsidian", p, scale, rng, undefined, 0.9 * scale);
        const rock = found.at(-1)!;
        rock.y -= Math.max(0, (age - sinks) / (buried - sinks)) * 1.15 * scale;
        rock.tint = Math.min(1, age / buried);
        break;
      }
    }
  }
  for (const one of sprouts) if (one.zone === zone) sprout(one.id, one.kind, one.full);
  return found;
}

/** Ile kokosów rośnie naraz na heksie. W dżungli i na wzgórzach rosną owoce, więc kokosów prawie tam nie ma. */
const nutsOn = (zone: number) => { const { rich, biome } = zones[zone]!; return rich === "food" ? NUTS.most : biomes[biome].lush ? 1 : NUTS.usual; };
/** Z której palmy pochodzi kokos i gdzie pod nią spadnie. */
function nutFrom(land: Land, zone: number, items: readonly FieldItem[], slot: number, turn: number, free: (p: Point) => boolean) {
  const palms = items.filter(({ kind }) => kind === "palm"), rng = createRng(land.seed * 89 + zone * 6151 + turn * 15_485 + slot);
  for (let attempt = 0; attempt < 60 && palms.length; attempt++) {
    const palm = palms[Math.floor(rng() * palms.length)]!, angle = rng() * Math.PI * 2, away = palm.radius + 0.9 + rng() * 1.8, at = { x: palm.x + Math.sin(angle) * away, z: palm.z + Math.cos(angle) * away };
    if (land.shoreAt(at.x, at.z) <= 60 && free(at)) return { palm, at, rng };
  }
  return null;
}

/** Odmiany palmy: wysokość i wygięcie pnia przed przeskalowaniem. */
export const PALMS = [{ height: 3.4, bend: 0.9, seed: 1 }, { height: 4.1, bend: 0.45, seed: 2 }] as const;
/** Środek korony palmy. */
export function crownOf({ id, x, y, z, turn, scale }: FieldItem): { x: number; y: number; z: number } {
  const { height, bend } = PALMS[id % PALMS.length]!;
  return { x: x + Math.cos(turn) * bend * scale, y: y + height * scale - 0.05, z: z - Math.sin(turn) * bend * scale };
}
/** Kokos wiszący na palmie. `id` to numer w grze, liczony razem z heksem. */
export interface HangingNut { id: number; palm: FieldItem; ripe: boolean; x: number; y: number; z: number }
/** Kokosy, które widać teraz na palmach: zielone się trzymają, a brązowe można strącić. */
export function hangingOn(land: Land, zone: number, items: readonly FieldItem[], day: number, gone: ReadonlySet<number> = new Set(), plenty?: readonly number[]): HangingNut[] {
  return Array.from({ length: plenty ? NUT_SLOTS : nutsOn(zone) }, (_, slot) => slot).filter((slot) => slot < nutsOn(zone) * nutShare(plenty, day, slot, nutTurn(day, slot) + 1)).flatMap((slot) => {
    const look = nutState(day, slot), id = worldId(zone, FINDS.hung + slot);
    // Miejsce pod palmą sprawdza dopiero spadający kokos, więc tu wystarczy sama palma.
    const nut = look && !gone.has(id) ? nutFrom(land, zone, items, slot, nutTurn(day, slot) + 1, freeUnder(land, zone, items)) : null;
    if (!nut || gone.has(nut.palm.id)) return [];
    const crown = crownOf(nut.palm), angle = slot * 2.4, out = 0.17 * nut.palm.scale;
    return [{ id, palm: nut.palm, ripe: look === "ripe", x: crown.x + Math.sin(angle) * out, y: crown.y - 0.16 * nut.palm.scale, z: crown.z + Math.cos(angle) * out }];
  });
}
