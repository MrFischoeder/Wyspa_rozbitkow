import { biomes, zones } from "../game/data/zones";
import { createRng } from "../game/rng";
import type { GameState } from "../game/state";
import { FINDS, NUTS, nutTurn } from "../game/tides";
import type { Land } from "./field";
import { worldId, type FieldItem, type ItemKind } from "./fieldItems";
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
];

/** Co leży teraz na heksie poza tym, co było tam od początku. `items` to stałe rzeczy z tego heksu, także ścięte, a `gone` to numery ściętych: spod ściętej palmy kokos znika. */
export function findsOn(land: Land, zone: number, items: readonly FieldItem[], { storms, day }: Pick<GameState, "storms" | "day">, gone: ReadonlySet<number> = new Set()): FieldItem[] {
  const { center, ruins, stations, pond, lava } = land.fields[zone]!, found: FieldItem[] = [];
  const solid = items.filter((o) => o.radius > 0 || o.kind === "water"), structures = [...ruins, ...stations];
  const free = (p: Point, room: number) => nearestSide({ x: p.x - center.x, z: p.z - center.z }).distance > 3 && land.heightAt(p.x, p.z) > 0.3 && !structures.some((o) => o.within(p, 2)) &&
    !(pond && Math.hypot(p.x - pond.x, p.z - pond.z) < 18) && !(lava && Math.hypot(p.x - lava.x, p.z - lava.z) < 36) &&
    !solid.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + room) && !found.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 2.5);
  const lay = (id: number, kind: ItemKind, { x, z }: Point, scale: number, rng: () => number) => found.push({ id: worldId(zone, id), kind, x, z, y: land.heightAt(x, z), scale, turn: rng() * Math.PI * 2, tint: rng(), radius: 0 });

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
  const palms = items.filter(({ kind }) => kind === "palm");
  // W dżungli i na wzgórzach rosną owoce, więc kokosów prawie tam nie ma.
  const { rich, biome } = zones[zone]!, nuts = rich === "food" ? NUTS.most : biomes[biome].lush ? 1 : NUTS.days;
  for (let slot = 0; slot < nuts; slot++) {
    const turn = nutTurn(day, slot);
    if (turn === 0 || palms.length === 0) continue;
    const rng = createRng(land.seed * 89 + zone * 6151 + turn * 15_485 + slot);
    for (let attempt = 0; attempt < 60; attempt++) {
      const palm = palms[Math.floor(rng() * palms.length)]!, angle = rng() * Math.PI * 2, away = palm.radius + 0.9 + rng() * 1.8, p = { x: palm.x + Math.sin(angle) * away, z: palm.z + Math.cos(angle) * away };
      if (land.shoreAt(p.x, p.z) > 60 || !free(p, 0.4)) continue;
      if (!gone.has(palm.id)) lay(FINDS.nuts + slot, "coconut", p, 1.45, rng);
      break;
    }
  }
  return found;
}
