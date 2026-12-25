import { archipelago } from "../game/data/zones";
import { isDiveSpot, isOpenSea, openSeaAt, openSeaCenter, wreckKey } from "../game/data/wrecks";
import type { Land } from "./field";
import type { FieldItem, ItemKind } from "./fieldItems";
import type { Point } from "./hex";
import { createNoise, smoothstep } from "./noise";
import { createUnderwater, DIVE_RADIUS, floorAt, wreckMiddle, type Box, type Underwater, type Waters } from "./underwater";
import type { Pocket } from "./vessel";

// Dno całego morza na tej samej mapie co wyspy: wszystkie miejsca to metry mapy. Czysta matematyka, bez Three.js.

/** Rzeczy z dna mają numery od tego miejsca, żeby nie pomyliły się z rzeczami z wysp i skałami na morzu. */
const SEABED_IDS = 10_000_000, PER_SPOT = 1000;
export const isSeabedId = (id: number) => id >= SEABED_IDS;
export const seabedId = (spot: number, id: number) => SEABED_IDS + spot * PER_SPOT + id;
export const spotOf = (id: number) => Math.floor((id - SEABED_IDS) / PER_SPOT);
export const idInSpot = (id: number) => (id - SEABED_IDS) % PER_SPOT;
/** Rzecz z dna tak, jak znają ją zasady gry: numer we wraku albo w kwadracie dna i klucz tego miejsca. */
export const seabedThing = <Kind,>(id: number, kind: Kind) => ({ id: idInSpot(id), kind, zone: wreckKey(spotOf(id)) });

/** Kawałek dna: wrak z okolicą albo kwadrat otwartego morza, przeniesiony na mapę. */
export interface SeaPiece {
  spot: number;
  sea: Underwater;
  /** Środek kawałka na mapie i punkt, od którego liczą się miejsca w `sea`. */
  center: Point;
  origin: Point;
  items: readonly FieldItem[];
  boxes: readonly Box[];
  pockets: readonly Pocket[];
}

export interface Seabed {
  seed: number;
  /** Wysokość dna, wszędzie poniżej zera, a przy plaży taka jak grunt. */
  heightAt(x: number, z: number): number;
  /** Wrak albo kwadrat dna w tym miejscu. */
  spotAt(p: Point): number;
  pieceAt(spot: number): SeaPiece;
  /** Kawałki dna wokół miejsca. `key` zmienia się tylko wtedy, gdy zmienia się ich lista. */
  around(p: Point): { key: string; pieces: readonly SeaPiece[] };
  /** Wszystko, co jest pod wodą wokół miejsca, jako jedna całość dla nurka. */
  waters(p: Point): Waters;
  /** Skały, które sięgają od dna ponad wodę. */
  pillars(p: Point, reach: number): readonly (Point & { radius: number })[];
}

/** Dalej niż tyle od środka wraku jest już zwykłe dno, a bliżej niż `DIVE_RADIUS` tylko jego własne. */
const FADE = 62, KEPT = 60;
/** Rzeczy z dna zaczynają się dopiero tam, gdzie da się zanurkować. */
const SHALLOWEST = -3.4;
/** Co potrzebuje głębszej wody. */
const needs: Partial<Record<ItemKind, number>> = { kelp: 5.5, jellyfish: 5, barracuda: 6.5, shark: 9, moray: 4.5 };
const adrift = new Set<ItemKind>(["jellyfish", "shark", "barracuda"]);

export function createSeabed(seed: number, land: Pick<Land, "heightAt" | "shoreAt">, wrecks: readonly Point[], rocks: readonly FieldItem[]): Seabed {
  const rough = createNoise(seed + 90_000), middles = wrecks.map(wreckMiddle);
  const raws = new Map<number, { sea: Underwater; origin: Point; center: Point }>(), pieces = new Map<number, SeaPiece>();
  const keep = <T,>(map: Map<number, T>, spot: number, make: () => T): T => {
    const known = map.get(spot);
    if (known) return known;
    if (map.size >= KEPT) map.delete(map.keys().next().value!);
    const made = make();
    map.set(spot, made);
    return made;
  };
  const raw = (spot: number) => keep(raws, spot, () => {
    const center = isOpenSea(spot) ? openSeaCenter(spot) : null, sea = createUnderwater(seed, spot, center ? land.shoreAt(center.x, center.z) : 0);
    const origin = center ? { x: center.x - sea.center.x, z: center.z - sea.center.z } : { x: wrecks[spot]!.x, z: wrecks[spot]!.z };
    return { sea, origin, center: { x: origin.x + sea.center.x, z: origin.z + sea.center.z } };
  });
  const wreckNear = (x: number, z: number, reach: number) => middles.findIndex((one) => Math.abs(one.x - x) < reach && Math.abs(one.z - z) < reach && Math.hypot(one.x - x, one.z - z) < reach);
  const own = (spot: number, x: number, z: number) => { const { sea, origin } = raw(spot); return sea.heightAt(x - origin.x, z - origin.z); };
  const heightAt = (x: number, z: number) => {
    const shelf = floorAt(land, x, z), wild = smoothstep(4.5, 8, -shelf);
    let y = shelf + (wild > 0 ? wild * (rough(x / 11, z / 11) * 1.3 + rough(x / 3.5 + 40, z / 3.5) * 0.3) : 0);
    const cell = wild > 0 ? openSeaAt({ x, z }) : -1;
    if (cell >= 0) {
      // Mały ukryty wrak leży na równym dnie, a kawałek dalej jest już zwykłe.
      const { sea, center } = raw(cell);
      if (sea.kind) { const away = Math.hypot(x - center.x, z - center.z) - sea.length / 2, near = 1 - smoothstep(3, 14, away); if (near > 0) y += (own(cell, x, z) - y) * near; }
    }
    for (let i = 0; i < middles.length; i++) {
      const { x: mx, z: mz } = middles[i]!;
      if (Math.abs(mx - x) > FADE || Math.abs(mz - z) > FADE) continue;
      const near = 1 - smoothstep(DIVE_RADIUS, FADE, Math.hypot(mx - x, mz - z));
      if (near > 0) y += (own(i, x, z) - y) * near;
    }
    return y;
  };
  const pieceAt = (spot: number): SeaPiece => keep(pieces, spot, () => {
    if (!isDiveSpot(spot)) throw new Error(`Nie ma dna ${spot}`);
    const { sea, origin, center } = raw(spot), open = isOpenSea(spot), items: FieldItem[] = [];
    let shift = 0, carried = 0, kept = true;
    for (const one of sea.items) {
      const x = one.x + origin.x, z = one.z + origin.z, bed = heightAt(x, z);
      // Koralowce i wachlarze porastają bryłę rafy, więc przesuwają się razem z nią.
      if (carried > 0) carried--;
      else {
        shift = bed - sea.heightAt(one.x, one.z);
        const top = one.radius > 0 ? one.y + shift + one.scale : -9;
        kept = bed < SHALLOWEST && -bed >= (needs[one.kind] ?? 0) && top < -1 && !(open && wreckNear(x, z, DIVE_RADIUS + 1) >= 0) && !rocks.some((o) => o.radius > 0 && Math.abs(o.x - x) < 14 && Math.hypot(o.x - x, o.z - z) < o.radius * 1.6 + 0.6);
        if (one.kind === "reefRock") carried = 6;
      }
      if (!kept) continue;
      items.push({ ...one, id: seabedId(spot, one.id), x, z, y: adrift.has(one.kind) ? Math.min(-2.2, one.y + shift) : one.y + shift });
    }
    const moved = <T extends { x: number; z: number }>(p: T): T => ({ ...p, x: p.x + origin.x, z: p.z + origin.z });
    return {
      spot, sea, origin, center, items,
      boxes: sea.boxes.map((box) => ({ ...box, min: moved(box.min), max: moved(box.max) })),
      pockets: sea.pockets.map((one) => ({ ...one, min: moved(one.min), max: moved(one.max), dry: one.dry && { ...one.dry, hatch: moved(one.dry.hatch) } })),
    };
  });
  const spotAt = (p: Point) => { const wreck = wreckNear(p.x, p.z, DIVE_RADIUS + 1); return wreck >= 0 ? wreck : openSeaAt(p); };
  const spotsBy = ({ x, z }: Point) => {
    const spots = new Set<number>();
    for (let i = 0; i < middles.length; i++) if (Math.hypot(middles[i]!.x - x, middles[i]!.z - z) < 110) spots.add(i);
    // Od środka kwadratu zależą tylko te, które da się stąd zobaczyć.
    for (const dx of [-46, 0, 46]) for (const dz of [-46, 0, 46]) if (land.shoreAt(x + dx, z + dz) < 0) spots.add(openSeaAt({ x: x + dx, z: z + dz }));
    return [...spots];
  };
  const around = (p: Point) => { const spots = spotsBy(p); return { key: spots.join(), get pieces() { return spots.map(pieceAt); } }; };
  const pillars = ({ x, z }: Point, reach: number) => rocks.filter((o) => o.radius > 0 && Math.abs(o.x - x) < reach && Math.abs(o.z - z) < reach).map((o) => ({ x: o.x, z: o.z, radius: o.radius * 1.05 }));
  return {
    seed, heightAt, spotAt, pieceAt, around, pillars,
    waters(p) {
      const { pieces: near } = around(p), ring = new Map<number, { length: number; width: number }>();
      for (const { items, sea } of near) for (const one of items) if (one.kind === "shark") ring.set(one.id, sea);
      return {
        heightAt, ring, length: 0, width: 0, pillars: pillars(p, 130),
        items: near.flatMap(({ items }) => items), boxes: near.flatMap(({ boxes }) => boxes), pockets: near.flatMap(({ pockets }) => pockets),
        keep: (at) => {
          const { center, radius } = archipelago, out = Math.hypot(at.x - center.x, at.z - center.z);
          return out <= radius ? at : { x: center.x + ((at.x - center.x) * radius) / out, z: center.z + ((at.z - center.z) * radius) / out };
        },
      };
    },
  };
}
