import { expect, it } from "vitest";
import { sites } from "../src/game/data/sites";
import { roundOff } from "../src/world/caveShape";
import { createInterior, TILE } from "../src/world/interior";
import { hasWall, sides, wallPoint } from "../src/world/murals";

const caves = sites.map(({ kind }, site) => ({ kind, site })).filter(({ kind }) => kind === "cave").map(({ site }) => createInterior(7, site));

it("wejście do jaskini jest owalne, a środkiem dalej da się przejść", () => {
  for (const cave of caves) {
    const { door, stairs, bounds } = cave;
    for (const cell of stairs) for (let inward = (stairs.length - 1 - stairs.indexOf(cell)) * TILE; inward < (stairs.length - stairs.indexOf(cell)) * TILE - 1; inward++) {
      if (inward > stairs.length * TILE - 3) continue;
      const z = door.z - inward, at = (side: 0 | 1, up: number) => { const [x, y, v] = wallPoint(cave, cell, side ? [1, 0] : [-1, 0], side ? z - cave.center(cell).z : cave.center(cell).z - z, up); return roundOff(cave, x, y, v).at; };
      const wide = (up: number) => at(1, up)[0] - at(0, up)[0], { floor, ceiling } = bounds(cell, door.x, z);
      // Najszerzej jest w połowie wysokości, a u góry i przy ziemi ściany się schodzą.
      expect(wide(0.5)).toBeGreaterThan(wide(0) + 0.3);
      expect(wide(0.5)).toBeGreaterThan(wide(1) + 0.3);
      expect(wide(0)).toBeGreaterThan(2.4);
      // Nad głową postaci, która idzie skrajem otworu, zostaje miejsce.
      expect(at(1, 1)[1] - floor).toBeGreaterThan(2);
      expect(roundOff(cave, door.x, ceiling, z).at[1] - floor).toBeGreaterThan(2.9);
    }
  }
});
it("w labiryncie zaokrąglone ściany nie zwężają przejścia i schodzą się u góry", () => {
  for (const cave of caves) for (const [j, i] of Array.from({ length: cave.size ** 2 }, (_, n) => [Math.floor(n / cave.size), n % cave.size] as const)) {
    if (!cave.isMaze(i, j)) continue;
    const { x, z } = cave.center({ i, j });
    for (const side of sides) if (hasWall(cave, { i, j }, side)) for (let along = -2; along <= 2; along++) {
      const away = (up: number) => { const [u, y, v] = wallPoint(cave, { i, j }, side, along, up), [a, , b] = roundOff(cave, u, y, v).at; return (a - x) * side[0] + (b - z) * side[1]; };
      expect(away(0)).toBeGreaterThan(1.25);
      // Gdzie dwa korytarze stykają się samym rogiem, skała zostaje na miejscu.
      if (Math.abs(along) < 2) expect(away(0.5)).toBeGreaterThan(away(1) + 0.25);
    }
  }
});
