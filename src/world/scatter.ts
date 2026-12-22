import { zones, type BiomeId } from "../game/data/zones";
import { createRng } from "../game/rng";
import { landformOf, TILE, zoneCenter, zoneAtPoint, type Landform, type Point, type Terrain } from "./terrain";

export type DecorKind = "palm" | "tree" | "bamboo" | "mangrove" | "bush" | "grass" | "flowers" | "rock" | "spire";
export interface DecorItem extends Point { kind: DecorKind; zone: number; y: number; scale: number; turn: number; tint: number }

type Mix = Partial<Record<DecorKind, number>>;

/** Ile sztuk próbujemy postawić w strefie. */
const biomeMix: Record<BiomeId, Mix> = {
  beach: { palm: 4, rock: 3, grass: 3 },
  palm: { palm: 22, bush: 6, grass: 6 },
  jungle: { tree: 26, palm: 4, bush: 14 },
  rocks: { spire: 7, rock: 14 },
  waterfall: { tree: 8, palm: 4, bush: 8, rock: 7 },
  lake: { palm: 9, bush: 7, grass: 10, rock: 3 },
  hill: { tree: 5, bush: 7, rock: 9, grass: 6 },
  bamboo: { bamboo: 32, grass: 8 },
  mangrove: { mangrove: 20, grass: 3 },
  cave: { rock: 10, bush: 6, tree: 5, spire: 2 },
  meadow: { grass: 34, flowers: 10, bush: 3 },
  canyon: { rock: 12, bush: 5, spire: 2 },
  cliff: { grass: 10, rock: 10, bush: 3 },
};
const landformMix: Partial<Record<Landform, Mix>> = {
  corridor: { spire: 22, rock: 10 },
  flowers: { flowers: 60, grass: 14 },
  terrace: { grass: 8, rock: 5, bush: 5 },
};
const maxSlope: Record<DecorKind, number> = { palm: 0.8, tree: 0.9, bamboo: 0.8, mangrove: 1, bush: 1, grass: 0.8, flowers: 0.8, rock: 1.4, spire: 1.4 };
const spacing: Record<DecorKind, number> = { palm: 1.3, tree: 1.25, bamboo: 1.05, mangrove: 1.35, bush: 0.7, grass: 0.45, flowers: 0.6, rock: 0.8, spire: 1.2 };

/** Rozstawia rośliny i skały. Omija wodę, miejsca postoju i drogi, żeby postać nie wchodziła w drzewa. */
export function scatterDecor(terrain: Terrain, paths: Point[][]): DecorItem[] {
  const items: DecorItem[] = [];
  zones.forEach(({ biome }, zone) => {
    const rng = createRng(terrain.seed * 31 + zone * 977);
    const center = zoneCenter(zone), form = landformOf(zone);
    const near = (points: Point[]) => points.filter((p) => Math.abs(p.x - center.x) < TILE && Math.abs(p.z - center.z) < TILE);
    const trail = near(paths.flat());
    const stand = terrain.stand(zone);
    for (const [kind, count] of Object.entries(landformMix[form] ?? biomeMix[biome]) as [DecorKind, number][]) {
      for (let i = 0; i < count; i++) {
        for (let attempt = 0; attempt < 8; attempt++) {
          const x = center.x + (rng() - 0.5) * TILE * 1.1, z = center.z + (rng() - 0.5) * TILE * 1.1;
          const y = terrain.heightAt(x, z), clear = spacing[kind];
          const wading = kind === "mangrove" && y > -0.6;
          if (zoneAtPoint(x, z) === null || (!wading && (y < 0.4 || terrain.isWet(x, z)))) continue;
          if (terrain.slopeAt(x, z) > maxSlope[kind] || Math.hypot(x - stand.x, z - stand.z) < clear + 0.8) continue;
          // Wysokie rośliny tuż przed postacią zasłaniałyby ją przed kamerą.
          if (clear > 1 && Math.abs(x - stand.x) < 2 && z > stand.z && z < stand.z + 4.5) continue;
          if (trail.some((p) => Math.hypot(p.x - x, p.z - z) < clear * 0.75)) continue;
          if (items.some((o) => Math.hypot(o.x - x, o.z - z) < (clear + spacing[o.kind]) / 2)) continue;
          // Wejście do groty i wodospad mają być widoczne od południa.
          if ((form === "cave" || form === "waterfall") && Math.abs(x - center.x) < 2.6 && z > center.z - 1) continue;
          items.push({ kind, zone, x, y: y - 0.06, z, scale: 0.75 + rng() * 0.5, turn: rng() * Math.PI * 2, tint: rng() });
          break;
        }
      }
    }
  });
  return items;
}
