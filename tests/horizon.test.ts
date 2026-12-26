import { Mesh, type BufferGeometry } from "three";
import { expect, it } from "vitest";
import { createLand } from "../src/world/field";
import { createLandView } from "../src/world/landMesh";

// Od wersji 0.128 do 0.169 wyspy widziane z daleka nie miały ziemi: drzewa i dym wulkanu wisiały w powietrzu.
it("wyspa na horyzoncie ma ziemię, a nie same drzewa", () => {
  const land = createLand(7), view = createLandView(land), player = { x: 0, z: 9000 }, soils: BufferGeometry[] = [];
  view.stream(player, true);
  view.update(player, { x: 0, y: 3, z: 9000 } as never, { x: 0, y: 0, z: -1 } as never, 0.6);
  view.object.traverse((one) => { if (one instanceof Mesh && one.visible && one.geometry.index && !one.geometry.getAttribute("depth") && !("isInstancedMesh" in one)) soils.push(one.geometry); });
  const ground = soils.filter((one) => one.drawRange.count > 0 && !one.getAttribute("sway"));
  expect(ground.length).toBeGreaterThan(10);
  for (const { index } of ground) expect(new Set([index!.getX(0), index!.getX(1), index!.getX(2)]).size).toBe(3);
});
