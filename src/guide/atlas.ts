import type { CreatureId } from "../game/data/creatures";
import { gatherNodes, type NodeKind } from "../game/data/nodes";
import { sites } from "../game/data/sites";
import { islands, placeIslands, zoneCenter, zones, type BiomeId } from "../game/data/zones";
import { rollLayout } from "../game/layout";
import { spawnInside, spawnLand } from "../world/creatures";
import { createLand } from "../world/field";
import { scatterField } from "../world/fieldItems";
import type { Point } from "../world/hex";
import { createInterior, furnish } from "../world/interior";
import { outlineIsland } from "../world/outline";

// Co naprawdę leży na mapie. Poradnik nie ma własnych list: liczy rzeczy w kilku wygenerowanych światach.

type Counts<Kind extends string> = Partial<Record<Kind, number>>;
export interface Atlas {
  /** Średnia liczba rzeczy i stworzeń na heksie oraz w podziemiach. */
  zones: { things: Counts<NodeKind>; animals: Counts<CreatureId> }[];
  sites: { things: Counts<NodeKind>; animals: Counts<CreatureId> }[];
  /** Zarysy wysp jako ścieżki SVG w metrach mapy. */
  islands: { coast: string; terrains: { biome: BiomeId; path: string }[] }[];
  view: { x: number; z: number; width: number; height: number };
}

/** Światy, z których bierzemy średnią. Pierwszy rysuje mapę. */
const SEEDS = [7, 101, 2024];

const trace = (lines: readonly (readonly Point[])[]) => lines.map((line) => `M${line.filter((_, i) => i % 2 === 0).map(({ x, z }) => `${Math.round(x)} ${Math.round(z)}`).join("L")}Z`).join("");

/** Układ wysp, który pokazuje mapa w poradniku. */
export const placeGuideIslands = () => placeIslands(rollLayout(SEEDS[0]!));

export function surveyArchipelago(): Atlas {
  // Mapa w poradniku pokazuje układ jednej z nowych gier.
  placeIslands(rollLayout(SEEDS[0]!));
  const lands = SEEDS.map(createLand);
  const average = <Kind extends string>(worlds: readonly (readonly { kind: string }[])[], wanted: (kind: string) => boolean = () => true): Counts<Kind> => {
    const counts: Record<string, number> = {};
    for (const { kind } of worlds.flat()) if (wanted(kind)) counts[kind] = (counts[kind] ?? 0) + 1 / worlds.length;
    return counts as Counts<Kind>;
  };
  const isNode = (kind: string) => Object.hasOwn(gatherNodes, kind), centers = zones.map((_, id) => zoneCenter(id));
  const x = Math.min(...centers.map((o) => o.x)) - 420, z = Math.min(...centers.map((o) => o.z)) - 420;
  return {
    zones: zones.map((_, zone) => ({ things: average(lands.map((land) => scatterField(land, zone)), isNode), animals: average(lands.map((land) => spawnLand(land, zone))) })),
    sites: sites.map((_, site) => { const insides = SEEDS.map((seed) => createInterior(seed, site)); return { things: average(insides.map(furnish), isNode), animals: average(insides.map(spawnInside)) }; }),
    islands: islands.map((_, island) => { const { coast, terrains } = outlineIsland(lands[0]!, island); return { coast: trace(coast), terrains: terrains.map(({ biome, areas }) => ({ biome, path: trace(areas) })) }; }),
    view: { x, z, width: Math.max(...centers.map((o) => o.x)) + 420 - x, height: Math.max(...centers.map((o) => o.z)) + 480 - z },
  };
}
