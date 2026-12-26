import { describe, expect, it } from "vitest";
import { itemModels } from "../src/world/itemMeshes";
import { PALMS } from "../src/world/finds";
import { bend, sways } from "../src/world/sway";
import type { ItemKind } from "../src/world/fieldItems";
import { treeKinds } from "../src/game/data/nodes";

/** Największe wychylenie rogów, które spełniają warunek. */
const most = (kind: "palm" | "tree" | "grass" | "bush", where: (x: number, y: number, z: number, top: number) => boolean, look = 0): number => {
  const shape = bend(itemModels[kind]()[look]!.near, kind, look), at = shape.getAttribute("position"), sway = shape.getAttribute("sway"), top = shape.boundingBox!.max.y;
  let found = 0;
  for (let i = 0; i < at.count; i++) if (where(at.getX(i), at.getY(i), at.getZ(i), top)) found = Math.max(found, sway.getX(i));
  return found;
};

describe("rośliny na wietrze", () => {
  it("trawa i krzaki gną się czubkami, a przy ziemi stoją", () => {
    for (const kind of ["grass", "bush"] as const) {
      expect(most(kind, (_x, y, _z, top) => y > top * 0.8)).toBeGreaterThan(0.1);
      expect(most(kind, (_x, y, _z, top) => y < top * 0.1)).toBeLessThan(0.02);
    }
  });
  it("w drzewie rusza się korona, a nie pień", () => {
    expect(most("tree", (_x, y, _z, top) => y > top * 0.9)).toBeGreaterThan(0.4);
    expect(most("tree", (_x, y, _z, top) => y < top * 0.4)).toBe(0);
  });
  it("palma macha liśćmi, a miejsce na kokosy prawie stoi", () => PALMS.forEach(({ height, bend: lean }, look) => {
    expect(most("palm", (x, _y, z) => Math.hypot(x - lean, z) > 1.5, look)).toBeGreaterThan(0.5);
    expect(most("palm", (x, y, z) => y > height - 0.4 && Math.hypot(x - lean, z) < 0.2, look)).toBeLessThan(0.02);
    expect(most("palm", (_x, y) => y < height * 0.3, look)).toBe(0);
  }));
  it("skały i skrzynie stoją, a każde drzewo z liśćmi się kołysze", () => {
    for (const kind of ["rock", "boulder", "chest", "stone"] as const) expect(sways(kind)).toBe(false);
    expect(([...treeKinds] as ItemKind[]).filter((kind) => !sways(kind)).sort()).toEqual(["deadTree", "giantMushroom"]);
  });
});
