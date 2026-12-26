import { BoxGeometry, type BufferGeometry, CylinderGeometry, TorusGeometry } from "three";
import { createDiveBag, createLaidPack, createSack } from "./packs";
import type { StoreKind } from "../game/data/stores";
import { palette as c } from "../world/palette";
import { createFirstAidBox } from "./armour";
import { createShipBox, createSuitcase, createToolbox } from "./hulks";
import { lidded } from "./lid";
import { merge, part } from "./mesh";
import { createChest } from "./objects";
import { createCrate, createStrongbox } from "./sites";

/** Skrzynia z desek z płaskim wiekiem. Przód jest od strony +z. */
export function createStoreChest(open = false): BufferGeometry {
  const parts = [part(new BoxGeometry(1, 0.52, 0.62), c.plank, { at: [0, 0.3, 0] })], lid = [part(new BoxGeometry(1.08, 0.1, 0.7), c.plankLight, { at: [0, 0.61, 0] })];
  for (const x of [-0.36, 0.36]) { parts.push(part(new BoxGeometry(0.1, 0.54, 0.68), c.plankDark, { at: [x, 0.28, 0] })); lid.push(part(new BoxGeometry(0.1, 0.05, 0.74), c.plankDark, { at: [x, 0.67, 0] })); }
  for (const side of [-1, 1]) parts.push(part(new TorusGeometry(0.1, 0.022, 4, 7), c.vine, { at: [side * 0.52, 0.36, 0], rotate: [0, Math.PI / 2, 0] }));
  lid.push(part(new BoxGeometry(0.14, 0.14, 0.05), c.trunkDark, { at: [0, 0.54, 0.36] }));
  return lidded(parts, lid, open, { y: 0.56, z: -0.33, wide: 0.9, deep: 0.52 });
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

/** Beczka z klepek, spięta linami, z czerpakiem na wieku. */
export function createWoodBarrel(): BufferGeometry {
  const staves = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [-1, 1].map((half) => part(new BoxGeometry(0.25, 0.5, 0.06), i % 2 ? c.plank : c.plankDark, { at: [Math.sin(a) * 0.36, 0.48 + half * 0.23, Math.cos(a) * 0.36], rotate: [half * -0.13, a, 0] })); }).flat();
  return merge([...staves, part(new CylinderGeometry(0.33, 0.33, 0.05, 10), c.plankLight, { at: [0, 0.9, 0] }), ...[0.2, 0.48, 0.76].map((y) => part(new CylinderGeometry(0.44, 0.44, 0.05, 10), c.palmLeaf, { at: [0, y, 0], rotate: [0, Math.PI / 10, 0] })),
    part(new CylinderGeometry(0.08, 0.06, 0.1, 7), c.trunk, { at: [0.08, 0.97, 0.05] }), part(new BoxGeometry(0.3, 0.03, 0.04), c.trunkDark, { at: [-0.1, 0.99, 0.05] })]);
}
/** Beczka z blachy z zakrętką i kranem. */
export function createMetalBarrel(): BufferGeometry {
  return merge([part(new CylinderGeometry(0.36, 0.36, 0.95, 11), c.army, { at: [0, 0.48, 0] }), ...[0.05, 0.34, 0.63, 0.93].map((y) => part(new CylinderGeometry(0.385, 0.385, 0.055, 11), c.armyDark, { at: [0, y, 0] })),
    part(new CylinderGeometry(0.07, 0.07, 0.06, 7), c.gold, { at: [0.18, 0.98, 0.05] }), part(new BoxGeometry(0.06, 0.06, 0.16), c.iron, { at: [0, 0.2, 0.42] }), part(new BoxGeometry(0.12, 0.03, 0.03), c.flag, { at: [0, 0.26, 0.47] }), part(new BoxGeometry(0.28, 0.24, 0.03), c.pond, { at: [0, 0.49, 0.355] })]);
}

/** Większa skrzynia okuta blachą. */
export function createStrongChest(open = false): BufferGeometry {
  const parts = [part(new BoxGeometry(1.2, 0.62, 0.74), c.plankDark, { at: [0, 0.35, 0] })], lid = [part(new BoxGeometry(1.28, 0.12, 0.82), c.plank, { at: [0, 0.72, 0] }), part(new BoxGeometry(0.2, 0.2, 0.06), c.gold, { at: [0, 0.6, 0.43] })];
  for (const x of [-0.55, 0, 0.55]) { parts.push(part(new BoxGeometry(0.12, 0.65, 0.8), c.wreckSteel, { at: [x, 0.335, 0] })); lid.push(part(new BoxGeometry(0.12, 0.05, 0.86), c.wreckSteel, { at: [x, 0.79, 0] })); }
  parts.push(part(new BoxGeometry(1.24, 0.06, 0.78), c.wreckSteelDark, { at: [0, 0.07, 0] }));
  return lidded(parts, lid, open, { y: 0.67, z: -0.39, wide: 1.08, deep: 0.62 });
}

/** Plecak, który został po poprzednim rozbitku, z kapeluszem na wierzchu. */
export function createBundle(): BufferGeometry {
  return merge([
    part(new BoxGeometry(0.62, 0.5, 0.4), c.wreckWoodDark, { at: [0, 0.26, 0], rotate: [-0.12, 0, 0.05] }), part(new BoxGeometry(0.66, 0.16, 0.44), c.trunk, { at: [0, 0.52, 0], rotate: [-0.12, 0, 0.05] }), part(new BoxGeometry(0.34, 0.22, 0.1), c.trunkDark, { at: [0, 0.2, 0.24] }),
    part(new CylinderGeometry(0.1, 0.1, 0.72, 7), c.flag, { at: [0, 0.66, -0.04], rotate: [0, 0, Math.PI / 2] }),
    part(new CylinderGeometry(0.34, 0.38, 0.05, 9), c.thatch, { at: [0.5, 0.05, 0.28], rotate: [0.1, 0, 0.08] }), part(new CylinderGeometry(0.16, 0.2, 0.2, 9), c.thatch, { at: [0.5, 0.16, 0.28] }),
  ]);
}

/** Prycza z siennikiem i kocem. Głowa jest od strony -x. */
export function createBunk(): BufferGeometry {
  const parts = [part(new BoxGeometry(1.9, 0.1, 0.9), c.plank, { at: [0, 0.34, 0] }), part(new BoxGeometry(1.8, 0.14, 0.8), c.thatch, { at: [0, 0.45, 0] }), part(new BoxGeometry(1.15, 0.07, 0.86), c.flag, { at: [0.32, 0.54, 0] }), part(new BoxGeometry(0.34, 0.12, 0.6), c.sail, { at: [-0.68, 0.56, 0] })];
  for (const x of [-0.92, 0.92]) for (const z of [-0.42, 0.42]) parts.push(part(new BoxGeometry(0.1, x < 0 ? 0.85 : 0.6, 0.1), c.trunkDark, { at: [x, x < 0 ? 0.42 : 0.3, z] }));
  parts.push(part(new BoxGeometry(0.06, 0.3, 0.8), c.plankDark, { at: [-0.92, 0.66, 0] }));
  return merge(parts);
}

/** Posłanie: rama z patyków, plecionka i koc. */
export function createCot(): BufferGeometry {
  const parts = [part(new BoxGeometry(1.8, 0.06, 0.78), c.thatch, { at: [0, 0.27, 0] }), part(new BoxGeometry(1.1, 0.05, 0.82), c.sail, { at: [0.3, 0.31, 0] }), part(new BoxGeometry(0.34, 0.11, 0.56), c.thatchDark, { at: [-0.68, 0.34, 0] })];
  for (const z of [-0.4, 0.4]) parts.push(part(new CylinderGeometry(0.045, 0.045, 1.95, 5), c.trunk, { at: [0, 0.27, z], rotate: [0, 0, Math.PI / 2] }));
  for (const x of [-0.85, 0.85]) for (const z of [-0.4, 0.4]) parts.push(part(new CylinderGeometry(0.045, 0.05, 0.42, 5), c.trunkDark, { at: [x, 0.2, z] }));
  return merge(parts);
}

/** Piwniczka: krąg kamieni i uchylona klapa z desek. */
export function createCellar(): BufferGeometry {
  const parts = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return part(new BoxGeometry(0.44, 0.26 + (i % 3) * 0.05, 0.3), i % 2 ? c.rock : c.rockDark, { at: [Math.cos(a) * 0.68, 0.13, Math.sin(a) * 0.68], rotate: [0, -a + Math.PI / 2, 0] }); });
  parts.push(part(new CylinderGeometry(0.6, 0.6, 0.04, 10), c.trunkDark, { at: [0, 0.05, 0] }));
  for (const x of [-0.36, -0.12, 0.12, 0.36]) parts.push(part(new BoxGeometry(0.22, 0.05, 1.1), x < 0 === Math.abs(x) > 0.2 ? c.plank : c.plankLight, { at: [x, 0.34, -0.1], rotate: [0.22, 0, 0] }));
  parts.push(part(new BoxGeometry(0.9, 0.05, 0.12), c.plankDark, { at: [0, 0.4, -0.06], rotate: [0.22, 0, 0] }), part(new TorusGeometry(0.09, 0.02, 4, 7), c.vine, { at: [0, 0.44, 0.34] }));
  return merge(parts);
}
/** Stalowa kratownica: cztery kątowniki spięte zastrzałami. Leży wzdłuż osi x. */
export function createGirder(): BufferGeometry {
  const long = 3, half = 0.26, parts = [];
  const bar = (from: readonly [number, number, number], to: readonly [number, number, number], thick: number, color: number) => {
    const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]] as const, length = Math.hypot(...d);
    return part(new BoxGeometry(length, thick, thick), color, { at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], rotate: [0, -Math.atan2(d[2], d[0]), Math.asin(d[1] / length)], });
  };
  const y = (side: number) => 0.34 + side * half;
  for (const up of [-1, 1]) for (const side of [-1, 1]) parts.push(bar([-long / 2, y(up), side * half], [long / 2, y(up), side * half], 0.09, up > 0 ? c.wreckSteel : c.rust));
  for (let i = 0; i < 4; i++) {
    const a = -long / 2 + (i * long) / 4, b = a + long / 4, flip = i % 2 ? 1 : -1;
    for (const side of [-1, 1]) parts.push(bar([a, y(flip), side * half], [b, y(-flip), side * half], 0.05, c.wreckSteelDark), bar([a, y(side), flip * half], [b, y(side), -flip * half], 0.05, c.wreckSteelDark));
  }
  for (const x of [-long / 2, long / 2]) parts.push(part(new BoxGeometry(0.06, 0.66, 0.66), c.rust, { at: [x, 0.34, 0] }));
  return merge(parts);
}

/** Spichlerz na palach, z drabinką i strzechą, żeby nie dostały się do niego gryzonie. */
export function createGranary(): BufferGeometry {
  const parts = [part(new BoxGeometry(1.9, 0.12, 1.6), c.plankDark, { at: [0, 0.72, 0] }), part(new BoxGeometry(1.6, 1.05, 1.3), c.plank, { at: [0, 1.28, 0] }), part(new BoxGeometry(0.56, 0.7, 0.06), c.trunkDark, { at: [0, 1.18, 0.66] }), part(new BoxGeometry(0.46, 0.6, 0.08), c.plankLight, { at: [0, 1.18, 0.67] })];
  for (const x of [-0.75, 0.75]) for (const z of [-0.6, 0.6]) parts.push(part(new CylinderGeometry(0.08, 0.1, 0.72, 6), c.trunk, { at: [x, 0.36, z] }), part(new CylinderGeometry(0.2, 0.2, 0.05, 7), c.rock, { at: [x, 0.6, z] }));
  for (const y of [0.95, 1.25, 1.55]) for (const z of [-0.66, 0.66]) if (z < 0 || y > 1.5) parts.push(part(new BoxGeometry(1.64, 0.04, 0.05), c.plankDark, { at: [0, y, z] }));
  for (const side of [-1, 1]) parts.push(part(new BoxGeometry(1.3, 0.12, 2), side > 0 ? c.thatch : c.thatchDark, { at: [side * 0.5, 2.08, 0], rotate: [0, 0, side * -0.62] }), part(new BoxGeometry(0.05, 0.8, 0.06), c.trunkDark, { at: [side * 0.2, 0.36, 0.98], rotate: [-0.35, 0, 0] }));
  for (const y of [0.18, 0.4, 0.62]) parts.push(part(new BoxGeometry(0.42, 0.05, 0.05), c.trunk, { at: [0, y, 1.06 - y * 0.36] }));
  parts.push(part(new CylinderGeometry(0.09, 0.09, 2.1, 6), c.thatchDark, { at: [0, 2.42, 0], rotate: [Math.PI / 2, 0, 0] }));
  return merge(parts);
}
/** Składzik: daszek na słupach, a pod nim ułożone kłody i skrzynka. */
export function createWoodshed(): BufferGeometry {
  const parts = [part(new BoxGeometry(2, 0.09, 1.5), c.thatch, { at: [0, 1.72, 0], rotate: [0.2, 0, 0] }), part(new BoxGeometry(1.8, 0.08, 1.1), c.plankDark, { at: [0, 0.1, -0.05] })];
  for (const x of [-0.85, 0.85]) parts.push(part(new CylinderGeometry(0.06, 0.07, 1.85, 6), c.trunk, { at: [x, 0.92, -0.6] }), part(new CylinderGeometry(0.06, 0.07, 1.55, 6), c.trunk, { at: [x, 0.78, 0.6] }));
  for (let row = 0; row < 4; row++) for (let i = 0; i < 5 - (row % 2); i++) parts.push(part(new CylinderGeometry(0.12, 0.12, 0.95, 7), (i + row) % 3 ? c.trunk : c.trunkDark, { at: [-0.62 + i * 0.25 + (row % 2) * 0.12, 0.27 + row * 0.21, -0.05], rotate: [Math.PI / 2, 0, 0] }), part(new CylinderGeometry(0.085, 0.085, 0.97, 7), c.plankLight, { at: [-0.62 + i * 0.25 + (row % 2) * 0.12, 0.27 + row * 0.21, -0.05], rotate: [Math.PI / 2, 0, 0] }));
  parts.push(part(new BoxGeometry(0.4, 0.34, 0.6), c.plank, { at: [0.66, 0.31, 0] }), part(new BoxGeometry(0.44, 0.05, 0.64), c.plankLight, { at: [0.66, 0.5, 0] }));
  return merge(parts);
}

export const storeModels: Record<StoreKind, () => BufferGeometry> = { basket: createBasket, chest: () => createStoreChest(), strongChest: () => createStrongChest(), bunk: createBunk, cot: createCot, girder: createGirder, cellar: createCellar, bundle: createBundle, woodBarrel: createWoodBarrel, metalBarrel: createMetalBarrel, granary: createGranary, woodshed: createWoodshed,
  oldChest: () => createChest(), suitcase: () => createSuitcase(), shipBox: () => createShipBox(), crate: () => createCrate(), strongbox: () => createStrongbox(), toolbox: () => createToolbox(), firstAidBox: createFirstAidBox,
  sack: createSack, palmBasket: () => createLaidPack("palmBasket"), backpack: () => createLaidPack("backpack"), bigSack: () => createLaidPack("bigSack"), hidePack: () => createLaidPack("hidePack"), diveBag: () => createDiveBag() };
/** Pojemniki z wiekiem, otwarte i zamknięte. Zamknięte to te same modele co w `storeModels`. */
export const openModels: Partial<Record<StoreKind, () => BufferGeometry>> = { chest: () => createStoreChest(true), strongChest: () => createStrongChest(true), oldChest: () => createChest(true), suitcase: () => createSuitcase(true), shipBox: () => createShipBox(true), crate: () => createCrate(true),
  strongbox: () => createStrongbox(true), toolbox: () => createToolbox(true) };
export const closedModels: Partial<Record<StoreKind, () => BufferGeometry>> = Object.fromEntries(Object.keys(openModels).map((kind) => [kind, storeModels[kind as StoreKind]]));
