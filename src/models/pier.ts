import { BoxGeometry, type BufferGeometry, CylinderGeometry, TorusGeometry } from "three";
import { palette as c } from "../world/palette";
import { PIER } from "../world/pier";
import { merge, part } from "./mesh";

/** Odcinek pomostu: pokład z desek na wysokości 0, belki pod spodem, cztery pale w dnie i pachołek z liną. Biegnie wzdłuż osi z. */
export function createPier(): BufferGeometry {
  const { span, wide } = PIER, planks = 9, each = span / planks;
  return merge([
    ...Array.from({ length: planks }, (_, i) => part(new BoxGeometry(wide + ((i * 7) % 3) * 0.05 - 0.05, 0.07, each - 0.035), [c.plank, c.plankLight, c.driftwood, c.plankDark][(i * 5) % 4]!, { at: [((i % 3) - 1) * 0.02, -0.035, -span / 2 + each * (i + 0.5)], rotate: [0, ((i % 2) - 0.5) * 0.02, 0] })),
    ...[-0.7, 0.7].map((x) => part(new BoxGeometry(0.13, 0.14, span), c.trunkDark, { at: [x, -0.14, 0] })),
    ...[-1, 1].flatMap((side) => [-0.95, 0.95].map((z) => part(new CylinderGeometry(0.1, 0.12, 4.2, 6), c.trunkDark, { at: [side * (wide / 2 - 0.06), -2.1 + (z > 0 && side > 0 ? 0.5 : 0.09), z] }))),
    ...[-0.95, 0.95].map((z) => part(new CylinderGeometry(0.06, 0.06, wide, 5), c.trunk, { at: [0, -0.27, z], rotate: [0, 0, Math.PI / 2] })),
    // Lina owinięta wokół pachołka.
    ...[0.16, 0.24].map((y) => part(new TorusGeometry(0.115, 0.035, 4, 8), c.straw, { at: [wide / 2 - 0.06, y, 0.95], rotate: [Math.PI / 2, 0, 0] })),
  ]);
}
