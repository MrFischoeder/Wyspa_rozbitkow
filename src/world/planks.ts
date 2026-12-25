import { BoxGeometry, type BufferGeometry, Color } from "three";
import { part } from "../models/mesh";
import { palette } from "./palette";
import type { Box } from "./underwater";

const looks: Record<Box["look"], { colors: [number, number]; along: number; up: number }> = {
  hull: { colors: [palette.wreckWood, palette.wreckWoodDark], along: 4, up: 0.55 },
  deck: { colors: [palette.plankDark, palette.wreckWoodDark], along: 0.6, up: 9 },
  steel: { colors: [palette.wreckSteel, palette.wreckSteelDark], along: 2.4, up: 1.5 },
  steelDeck: { colors: [palette.wreckSteelDark, palette.rust], along: 2.2, up: 9 },
  mast: { colors: [palette.wreckWoodDark, palette.wreckWoodDark], along: 99, up: 99 },
  // Drzwi, które zacięły się na dobre, są czerwone, żeby nie szukać przy nich drogi.
  door: { colors: [0x8e3b2c, 0x7c3527], along: 99, up: 0.7 },
  bunk: { colors: [palette.plankDark, palette.wreckWoodDark], along: 99, up: 99 },
};

/** Ściana wraku jako osobne deski albo blachy. */
export function planks({ min, max, look }: Box, rng: () => number): BufferGeometry[] {
  const { colors, along, up } = looks[look], size = { x: max.x - min.x, y: max.y - min.y, z: max.z - min.z };
  // Pokład dzielimy wzdłuż wraku, a burty na długie, poziome pasy.
  const nx = Math.max(1, Math.round(size.x / along)), ny = Math.max(1, Math.round(size.y / up)), nz = look === "hull" || look === "steel" ? Math.max(1, Math.round(size.z / 4)) : 1, parts: BufferGeometry[] = [];
  // Przez szpary w podłodze byłoby widać jasny piasek.
  const flat = ny === 1 && (look === "hull" || look === "steel");
  const color = new Color(), moss = new Color(palette.moss);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
    color.set(colors[Math.floor(rng() * 2)]!).multiplyScalar(0.86 + rng() * 0.3).lerp(moss, rng() < 0.22 ? 0.45 : 0.08);
    const thick = 1 + rng() * 0.12, w = size.x / nx, h = size.y / ny, d = size.z / nz;
    parts.push(part(new BoxGeometry(nx > 1 && !flat ? w - 0.05 : w * (w < 1 ? thick : 1), ny > 1 ? h - 0.04 : h * (h < 1 ? thick : 1), nz > 1 && !flat ? d - 0.05 : d * (d < 1 ? thick : 1)), color.getHex(), {
      at: [min.x + (i + 0.5) * w, min.y + (j + 0.5) * h, min.z + (k + 0.5) * d],
    }));
  }
  return parts;
}
