import type { BufferGeometry } from "three";
import { carcasses, type CarcassId } from "../game/data/carcasses";
import { creatureModels } from "./creatures";

/** Upolowane zwierzę leżące na boku, głową w stronę dodatniego z. To ten sam model co żywe, tylko bez ruchu. */
export function createCarcass(id: CarcassId): BufferGeometry {
  const shape = creatureModels[carcasses[id].kind]();
  for (const name of Object.keys(shape.attributes)) if (name !== "position" && name !== "normal" && name !== "color") shape.deleteAttribute(name);
  // Krokodyl, waran i żółw padają na brzuch, bo na boku nie widać, co to jest.
  shape.rotateZ(id === "crocodileCarcass" || id === "monitorCarcass" || id === "turtleCarcass" ? 0.12 : Math.PI / 2 - 0.12).computeBoundingBox();
  const { min, max } = shape.boundingBox!;
  return shape.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
}
/** Tusza niesiona w obu rękach, w poprzek. Zero jest w jej środku. */
export function createLoad(id: CarcassId): BufferGeometry {
  const shape = createCarcass(id).rotateY(Math.PI / 2);
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!, size = Math.min(1, 1.7 / (max.x - min.x));
  return shape.translate(0, -(max.y + min.y) / 2, 0).scale(size, size, size);
}
