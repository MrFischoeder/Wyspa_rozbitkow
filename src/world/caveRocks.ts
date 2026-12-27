import { hazards } from "../game/data/hazards";
import { createRng } from "../game/rng";
import type { FieldItem, ItemKind } from "./fieldItems";
import { TILE, vaultDrop, type Cell, type Interior } from "./interior";
import { hasWall, placeMurals, sides } from "./murals";

// Skały, które łamią proste korytarze jaskiń. Nic tu nie może zagrodzić drogi: środek korytarza zawsze zostaje wolny, a pilnuje tego test.

/** Szanse na kratkę: `floor` to głazy przy ścianie, `spikes` stalagmity, `wall` skały wtopione w ścianę, `roof` stalaktyty, a `corner` i `edge` skały pod sklepieniem: w narożnikach i wzdłuż ściany. */
const ODDS = { floor: 0.34, spikes: 0.26, wall: 0.62, roof: 0.55, corner: 0.85, edge: 0.45 };

/** Głazy, stalagmity i stalaktyty. Ściany liczymy we własnym układzie jaskini, a gotowe miejsca przekładamy na mapę. `items` to rzeczy, które już tam są. */
export function rocksIn(interior: Interior, items: readonly FieldItem[]): FieldItem[] {
  const { size, isMaze, center, bounds } = interior.local, lift = interior.spot.y, rng = createRng(interior.seed * 53 + 19), rocks: FieldItem[] = [], cells: Cell[] = [];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (isMaze(i, j) && (i !== interior.entry.i || j !== interior.entry.j)) cells.push({ i, j });
  for (const { cells: below, entry } of interior.levels) cells.push(...below.filter(({ i, j }) => i !== entry.i || j !== entry.j));
  const painted = new Set(placeMurals(interior).all.map(({ cell: { i, j }, side }) => `${i},${j},${side}`));
  // Przy pułapce i pająku musi zostać miejsce, żeby je obejść.
  const clear = (at: { x: number; z: number }, gap: number) => { const { x, z } = interior.toWorld(at.x, at.z); return items.every((o) => Math.hypot(o.x - x, o.z - z) > (Object.hasOwn(hazards, o.kind) ? 3.4 : gap + o.radius)); };
  const add = (kind: ItemKind, x: number, z: number, y: number, scale: number, radius: number) => {
    rocks.push({ id: items.length + rocks.length, kind, ...interior.toWorld(x, z), y: y + lift, scale, radius, turn: rng() * Math.PI * 2, tint: rng() });
  };
  for (const cell of cells) {
    const { x, z } = center(cell), { floor, ceiling } = bounds(cell, x, z), bare = sides.filter((side) => hasWall(interior.local, cell, side) && !painted.has(`${cell.i},${cell.j},${side}`));
    // Najwyżej jedna przeszkoda w kratce i zawsze przy ścianie, więc obok zostaje ponad dwa metry przejścia.
    const roll = rng(), side = bare[Math.floor(rng() * bare.length)], along = (rng() - 0.5) * 1.6;
    if (side && roll < ODDS.floor + ODDS.spikes) {
      const big = roll < ODDS.floor, scale = big ? 0.75 + rng() * 0.35 : 0.8 + rng() * 0.5, radius = (big ? 0.85 : 0.45) * scale, away = TILE / 2 - (big ? 0.35 : 0.5), at = { x: x + side[0] * away - side[1] * along, z: z + side[1] * away + side[0] * along };
      if (clear(at, 1.3)) add(big ? "caveRock" : "stalagmite", at.x, at.z, floor, scale, radius);
    }
    // Skały wtopione w ściany nie wystają tam, gdzie chodzi postać, więc nie zatrzymują.
    for (const wall of bare) if (rng() < ODDS.wall) {
      const shift = (rng() - 0.5) * (TILE - 1), scale = 0.45 + rng() * 0.45, away = TILE / 2 + 0.3;
      add("caveRock", x + wall[0] * away - wall[1] * shift, z + wall[1] * away + wall[0] * shift, floor + rng() * (ceiling - floor - 0.6), scale, 0);
    }
    // Górne krawędzie i narożniki zasłaniają skały, żeby nie było tam prostych kątów.
    const under = (at: number) => ceiling - at - rng() * 0.35;
    for (const [n, wall] of bare.entries()) {
      const next = bare[(n + 1) % bare.length]!;
      if (rng() < ODDS.edge) { const shift = (rng() - 0.5) * 2.4, away = TILE / 2 - 0.05; add("caveRock", x + wall[0] * away - wall[1] * shift, z + wall[1] * away + wall[0] * shift, under(1.35), 0.5 + rng() * 0.35, 0); }
      if (wall[0] * next[0] + wall[1] * next[1] === 0 && (n > 0 || bare.length !== 2) && rng() < ODDS.corner) { const away = TILE / 2 - 0.15; add("caveRock", x + (wall[0] + next[0]) * away, z + (wall[1] + next[1]) * away, under(1.5), 0.75 + rng() * 0.45, 0); }
    }
    const hang = { x: x + (rng() - 0.5) * 2.6, z: z + (rng() - 0.5) * 2.6 };
    if (rng() < ODDS.roof) add("stalactite", hang.x, hang.z, ceiling + 0.15 - vaultDrop(interior.local, hang.x, hang.z, ceiling - floor), 0.6 + rng() * 0.6, 0);
  }
  return rocks;
}
