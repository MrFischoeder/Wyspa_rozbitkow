import { BoxGeometry, type BufferGeometry, CylinderGeometry } from "three";
import { palette as c } from "../world/palette";
import { merge, part } from "./mesh";

/** Skrzynia z wiekiem na zawiasach z tyłu: zamknięta albo otwarta, z ciemnym wnętrzem i tym, co wystaje znad brzegu. */
export function lidded(body: BufferGeometry[], lid: BufferGeometry[], open: boolean, { y, z, wide, deep }: { y: number; z: number; wide: number; deep: number }): BufferGeometry {
  if (!open) return merge([...body, ...lid]);
  const things = [part(new BoxGeometry(wide, 0.02, deep), c.darkness, { at: [0, y + 0.012, 0] }), part(new BoxGeometry(wide * 0.36, 0.08, deep * 0.5), c.sail, { at: [-wide * 0.24, y + 0.05, 0], rotate: [0, 0.3, 0] }), part(new CylinderGeometry(0.05, 0.05, wide * 0.42, 6), c.vine, { at: [wide * 0.22, y + 0.05, deep * 0.12], rotate: [0, 0.4, Math.PI / 2] })];
  return merge([...body, ...things, merge(lid).translate(0, -y, -z).rotateX(-1.85).translate(0, y, z)]);
}
