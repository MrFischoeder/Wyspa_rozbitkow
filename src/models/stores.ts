import { BoxGeometry, type BufferGeometry, CylinderGeometry, TorusGeometry } from "three";
import type { StoreKind } from "../game/data/stores";
import { palette as c } from "../world/palette";
import { merge, part } from "./mesh";

/** Skrzynia z desek z płaskim wiekiem. Przód jest od strony +z. */
export function createStoreChest(): BufferGeometry {
  const parts = [part(new BoxGeometry(1, 0.52, 0.62), c.plank, { at: [0, 0.3, 0] }), part(new BoxGeometry(1.08, 0.1, 0.7), c.plankLight, { at: [0, 0.61, 0] })];
  for (const x of [-0.36, 0.36]) parts.push(part(new BoxGeometry(0.1, 0.6, 0.68), c.plankDark, { at: [x, 0.31, 0] }), part(new BoxGeometry(0.1, 0.05, 0.74), c.plankDark, { at: [x, 0.67, 0] }));
  for (const side of [-1, 1]) parts.push(part(new TorusGeometry(0.1, 0.022, 4, 7), c.vine, { at: [side * 0.52, 0.36, 0], rotate: [0, Math.PI / 2, 0] }));
  parts.push(part(new BoxGeometry(0.14, 0.14, 0.05), c.trunkDark, { at: [0, 0.52, 0.34] }));
  return merge(parts);
}

/** Kosz pleciony z liści, z ciemniejszymi pasami. */
export function createBasket(): BufferGeometry {
  return merge([
    part(new CylinderGeometry(0.36, 0.28, 0.2, 9), c.thatch, { at: [0, 0.11, 0] }),
    part(new CylinderGeometry(0.39, 0.36, 0.14, 9), c.thatchDark, { at: [0, 0.28, 0] }),
    part(new CylinderGeometry(0.4, 0.39, 0.12, 9), c.thatch, { at: [0, 0.41, 0] }),
    part(new CylinderGeometry(0.42, 0.42, 0.05, 9), c.palmLeaf, { at: [0, 0.49, 0] }),
    part(new TorusGeometry(0.34, 0.028, 4, 8, Math.PI), c.vine, { at: [0, 0.48, 0] }),
  ]);
}

/** Większa skrzynia okuta blachą. */
export function createStrongChest(): BufferGeometry {
  const parts = [part(new BoxGeometry(1.2, 0.62, 0.74), c.plankDark, { at: [0, 0.35, 0] }), part(new BoxGeometry(1.28, 0.12, 0.82), c.plank, { at: [0, 0.72, 0] })];
  for (const x of [-0.55, 0, 0.55]) parts.push(part(new BoxGeometry(0.12, 0.72, 0.8), c.wreckSteel, { at: [x, 0.37, 0] }), part(new BoxGeometry(0.12, 0.05, 0.86), c.wreckSteel, { at: [x, 0.79, 0] }));
  parts.push(part(new BoxGeometry(0.2, 0.2, 0.06), c.gold, { at: [0, 0.6, 0.42] }), part(new BoxGeometry(1.24, 0.06, 0.78), c.wreckSteelDark, { at: [0, 0.07, 0] }));
  return merge(parts);
}

/** Prycza z siennikiem i kocem. Głowa jest od strony -x. */
export function createBunk(): BufferGeometry {
  const parts = [part(new BoxGeometry(1.9, 0.1, 0.9), c.plank, { at: [0, 0.34, 0] }), part(new BoxGeometry(1.8, 0.14, 0.8), c.thatch, { at: [0, 0.45, 0] }), part(new BoxGeometry(1.15, 0.07, 0.86), c.flag, { at: [0.32, 0.54, 0] }), part(new BoxGeometry(0.34, 0.12, 0.6), c.sail, { at: [-0.68, 0.56, 0] })];
  for (const x of [-0.92, 0.92]) for (const z of [-0.42, 0.42]) parts.push(part(new BoxGeometry(0.1, x < 0 ? 0.85 : 0.6, 0.1), c.trunkDark, { at: [x, x < 0 ? 0.42 : 0.3, z] }));
  parts.push(part(new BoxGeometry(0.06, 0.3, 0.8), c.plankDark, { at: [-0.92, 0.66, 0] }));
  return merge(parts);
}

export const storeModels: Record<StoreKind, () => BufferGeometry> = { basket: createBasket, chest: createStoreChest, strongChest: createStrongChest, bunk: createBunk };
