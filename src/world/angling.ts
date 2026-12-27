import { FISHING, isPole, type FishingTool } from "../game/fishing";
import type { Land } from "./field";
import type { Point } from "./hex";

/** Miejsce na wodzie, na które gracz zarzuci: tam, gdzie patrzy, albo najbliżej tego kierunku. Null, gdy przed nim nie ma morza. `open` sprawdza jeszcze, czy nic tam nie pływa. */
export function castSpot(land: Pick<Land, "heightAt" | "shoreAt">, tool: FishingTool, from: Point, way: Point, open: (at: Point) => boolean = () => true): Point | null {
  const facing = Math.atan2(way.x, way.z), far = isPole(tool) ? FISHING.reach.pole : FISHING.reach[tool as "fishingRod" | "castNet"], deep = isPole(tool) ? FISHING.deep.pole : FISHING.deep.line;
  for (let i = 0; i < 24; i++) {
    const angle = facing + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 12);
    for (const d of far) {
      const at = { x: from.x + Math.sin(angle) * d, z: from.z + Math.cos(angle) * d };
      if (land.shoreAt(at.x, at.z) < 0 && land.heightAt(at.x, at.z) < -deep && open(at)) return at;
    }
  }
  return null;
}
