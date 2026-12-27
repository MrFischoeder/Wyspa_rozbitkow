import { DIVE } from "../game/data/balance";
import { hazards, type HazardKind } from "../game/data/hazards";
import type { NodeKind } from "../game/data/nodes";
import { isOpenSea, wreckAt, type WreckKind } from "../game/data/wrecks";
import { createRng } from "../game/rng";
import { isAttached } from "./crates";
import type { Ground } from "./field";
import type { FieldItem, ItemKind } from "./fieldItems";
import type { Point } from "./hex";
import { createNoise, smoothstep } from "./noise";
import { createVessel, isVessel, type Pocket } from "./vessel";
import { isNode } from "./walker";

// Dno morza z wrakiem i pływanie w trzech wymiarach. Czysta matematyka, bez Three.js.

export interface Point3 extends Point { y: number }

/** Prostopadłościan, z którego zbudowany jest wrak. Jest jednocześnie modelem i ścianą. */
export interface Box {
  min: Point3;
  max: Point3;
  look: "hull" | "deck" | "steel" | "steelDeck" | "mast" | "door" | "bunk";
}

/** Tak daleko od środka mapy można odpłynąć. */
export const DIVE_RADIUS = 42;
/** Łódź czeka w punkcie zero. Z tylu metrów można na nią wejść. */
export const BOARDING = 6.5;
/** Najwyżej tak blisko powierzchni jest środek ciała. */
const TOP = -0.55;
const BODY = 0.42;
/** Środek ciała nad podłogą, gdy ktoś stoi, i jak głęboko może być, żeby głowa wystawała nad wodę. */
const STAND = 0.95, BREATH = 0.45;
export const SWIM_SPEED = 3.2;
const CLIMB_SPEED = SWIM_SPEED;
const GRASP = 2.6;
/** Zasięg ręki nurka. */
export const REACHES = GRASP;
/** Z tak bliska parzy meduza i gryzie rekin. */
const STING: Partial<Record<HazardKind, number>> = { jellyfish: 1.15, shark: 1.9, barracuda: 1.3, moray: 1.5 };

export interface Underwater extends Ground {
  place: "dive";
  /** Numer wraku albo kwadratu dna. */
  wreck: number;
  /** Null, gdy na tym dnie nie leży żaden wrak. */
  kind: WreckKind | null;
  floor: FloorKind;
  depth: number;
  /** Środek wraku. */
  center: Point;
  length: number;
  width: number;
  boxes: readonly Box[];
  /** Miejsca z powietrzem we wraku. */
  pockets: readonly Pocket[];
  items: FieldItem[];
}

/** To, czego potrzebuje nurek: jeden wrak albo całe morze wokół niego. */
export interface Waters extends Pick<Underwater, "boxes" | "pockets" | "length" | "width" | "heightAt"> {
  items: readonly FieldItem[];
  keep(p: Point, margin: number): Point;
  /** Wokół czego krąży dany rekin, gdy wraków jest więcej. */
  ring?: ReadonlyMap<number, { length: number; width: number }>;
  /** Skały od dna aż nad wodę. */
  pillars?: readonly (Point & { radius: number })[];
}

/** Rodzaje dna: rafa koralowa, głazy, las wodorostów i piaszczysta łacha. */
export type FloorKind = "reef" | "boulders" | "forest" | "sand";
const floors: Record<FloorKind, { rough: number; mounds: number; boulders: number; kelp: number; coral: number; fans: number; grass: number; stars: number }> = {
  reef: { rough: 1.6, mounds: 24, boulders: 5, kelp: 16, coral: 90, fans: 40, grass: 16, stars: 14 },
  boulders: { rough: 2.6, mounds: 5, boulders: 24, kelp: 26, coral: 24, fans: 8, grass: 14, stars: 12 },
  forest: { rough: 1.5, mounds: 2, boulders: 6, kelp: 210, coral: 16, fans: 4, grass: 60, stars: 8 },
  sand: { rough: 0.8, mounds: 1, boulders: 3, kelp: 8, coral: 10, fans: 2, grass: 110, stars: 26 },
};

/** `out` to kierunek od ściany, na której wisi rzecz. */
interface Slot { x: number; y: number; z: number; out?: Point }
interface Plan { boxes: Box[]; treasure: Slot; slots: Slot[]; walls?: Slot[]; pockets?: Pocket[]; length: number; width: number }

/** Wrak w swoim układzie: x w poprzek, z wzdłuż, dno na wysokości 0. */
function planOf(kind: WreckKind, depth: number, seed: number): Plan {
  if (isVessel(kind)) { const { slots, ...ship } = createVessel(kind, depth, seed); return { ...ship, treasure: slots[0]!, slots: slots.slice(1) }; }
  const boxes: Box[] = [];
  const box = (look: Box["look"], [x0, x1]: [number, number], [y0, y1]: [number, number], [z0, z1]: [number, number]) => boxes.push({ look, min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } });
  const at = (x: number, y: number, z: number): Slot => ({ x, y, z });
  if (kind === "sailer") {
    box("hull", [-3.5, 3.5], [-0.6, 0.35], [-12, 12]);
    box("hull", [3.15, 3.5], [0.35, 4.4], [-12, 12]);
    // Dziura w burcie od strony łodzi.
    box("hull", [-3.5, -3.15], [0.35, 4.4], [-12, 1]);
    box("hull", [-3.5, -3.15], [0.35, 4.4], [4.2, 12]);
    box("hull", [-3.5, 3.5], [0.35, 4.4], [-12.35, -12]);
    box("hull", [-3.5, 3.5], [0.35, 4.4], [12, 12.35]);
    box("deck", [-3.5, 3.5], [4.1, 4.4], [-12, 5]);
    box("deck", [-3.5, 3.5], [4.1, 4.4], [8.6, 12]);
    // Luk w pokładzie.
    box("deck", [-3.5, -1.6], [4.1, 4.4], [5, 8.6]);
    box("deck", [1.6, 3.5], [4.1, 4.4], [5, 8.6]);
    // Kajuta na rufie z przejściem w ścianie.
    box("hull", [-3.15, -1], [0.35, 4.1], [-5.3, -5]);
    box("hull", [1, 3.15], [0.35, 4.1], [-5.3, -5]);
    box("hull", [-1, 1], [2.7, 4.1], [-5.3, -5]);
    box("hull", [-3, 3], [4.4, 6.3], [-12, -7.6]);
    box("hull", [-2.5, 2.5], [-0.6, 4.9], [12.35, 14.2]);
    box("hull", [-1.3, 1.3], [0, 5.4], [14.2, 16]);
    box("mast", [-0.25, 0.25], [4.4, depth + 5], [-1.6, -1.1]);
    box("mast", [-3.6, 3.6], [depth - 2.2, depth - 1.95], [-1.45, -1.2]);
    return { boxes, treasure: at(0, 0.35, -10.6), slots: [at(1.9, 0.35, -2.4), at(-2, 0.35, 9.8), at(2, 0.35, 2.6), at(1.8, 0.35, 10.6), at(-2, 0.35, -3.6), at(2.2, 0.35, -8)], length: 32, width: 7 };
  }
  if (kind === "steamer") {
    // Kadłub przełamany na pół: do obu części wpływa się przez szczelinę.
    for (const [from, to] of [[-17, -2.5], [2.5, 17]] as const) {
      box("steel", [-4.5, 4.5], [-0.6, 0.35], [from, to]);
      for (const side of [-1, 1]) box("steel", side < 0 ? [-4.5, -4.15] : [4.15, 4.5], [0.35, 6.3], [from, to]);
    }
    box("steel", [-4.5, 4.5], [0.35, 6.3], [-17.35, -17]);
    box("steel", [-4.5, 4.5], [0.35, 6.3], [17, 17.35]);
    box("steelDeck", [-4.5, 4.5], [6, 6.3], [-17, -2.5]);
    box("steelDeck", [-4.5, 4.5], [6, 6.3], [2.5, 8]);
    box("steelDeck", [-4.5, 4.5], [6, 6.3], [12, 17]);
    box("steelDeck", [-4.5, -2], [6, 6.3], [8, 12]);
    box("steelDeck", [2, 4.5], [6, 6.3], [8, 12]);
    box("steel", [-4.15, 1.2], [0.35, 6], [-10.3, -10]);
    box("steel", [3.2, 4.15], [0.35, 6], [-10.3, -10]);
    box("steel", [1.2, 3.2], [3, 6], [-10.3, -10]);
    box("steel", [-3, 3], [6.3, 9.2], [-14.5, -8.5]);
    box("mast", [-0.9, 0.9], [9.2, depth + 3.4], [-12.6, -10.8]);
    box("steel", [-3, 3], [0, 7], [17.35, 19.6]);
    box("steel", [-1.4, 1.4], [0.5, 7.4], [19.6, 21.6]);
    // Dźwig, który spadł na dno.
    box("mast", [5.4, 15], [0, 0.6], [-1.1, -0.5]);
    return { boxes, treasure: at(-2.6, 0.35, -15.6), slots: [at(2.6, 0.35, -14.6), at(3, 0.35, 6), at(-3, 0.35, -5), at(-2.8, 0.35, 10), at(2.8, 0.35, 15.2), at(3, 0.35, -8), at(-2.4, 0.35, 15.4)], length: 40, width: 9 };
  }
  if (kind === "cutter") {
    box("hull", [-2.2, 2.2], [-0.4, 0.3], [-7, 7]);
    for (const side of [-1, 1]) box("hull", side < 0 ? [-2.2, -1.9] : [1.9, 2.2], [0.3, 2.2], [-7, 7]);
    box("hull", [-2.2, 2.2], [0.3, 2.2], [-7.3, -7]);
    box("hull", [-1.4, 1.4], [-0.4, 2.6], [7, 8.6]);
    // Sterówka z wejściem od strony ładowni.
    for (const side of [-1, 1]) box("hull", side < 0 ? [-1.9, -1.7] : [1.7, 1.9], [0.3, 3.7], [-6.2, -2.8]);
    box("hull", [-1.9, 1.9], [0.3, 3.7], [-6.4, -6.2]);
    box("hull", [-1.9, -0.75], [0.3, 3.7], [-2.8, -2.6]);
    box("hull", [0.75, 1.9], [0.3, 3.7], [-2.8, -2.6]);
    box("hull", [-0.75, 0.75], [2.6, 3.7], [-2.8, -2.6]);
    box("deck", [-2.1, 2.1], [3.7, 3.95], [-6.6, -2.3]);
    box("mast", [-0.14, 0.14], [0.3, Math.min(depth - 1.4, 8)], [2, 2.28]);
    return { boxes, treasure: at(0, 0.3, -5.2), slots: [at(-1.1, 0.3, 0.4), at(1.1, 0.3, 3.6), at(-0.9, 0.3, 5.8), at(1.1, 0.3, -1.4)], length: 17, width: 4.4 };
  }
  if (kind === "plane") {
    // Kadłub bez ogona: wpływa się od tyłu albo przez dziurę w grzbiecie.
    box("steel", [-1.4, 1.4], [0, 0.3], [-7, 6]);
    for (const side of [-1, 1]) box("steel", side < 0 ? [-1.4, -1.2] : [1.2, 1.4], [0.3, 2.4], [-7, 6]);
    box("steelDeck", [-1.4, 1.4], [2.4, 2.6], [-7, 0.6]);
    box("steelDeck", [-1.4, 1.4], [2.4, 2.6], [2.8, 6]);
    box("steel", [-1.1, 1.1], [0.2, 2.2], [6, 7.8]);
    box("steelDeck", [1.4, 8.6], [1.6, 1.9], [0, 2.8]);
    box("steelDeck", [-6.4, -1.4], [1.6, 1.9], [0, 2.8]);
    for (const x of [3.6, -4.4]) box("steel", [x, x + 0.9], [0.9, 2.1], [1.4, 4]);
    // Urwany ogon leży kawałek dalej.
    box("steel", [-0.6, 0.6], [0, 1.4], [-13, -9.8]);
    box("steelDeck", [-0.1, 0.1], [1.4, 3.6], [-13, -11.4]);
    box("steelDeck", [-2.4, 2.4], [1.1, 1.25], [-12.9, -11.7]);
    return { boxes, treasure: at(0, 0.3, 4.9), slots: [at(0.5, 0.3, -0.8), at(-0.5, 0.3, -3.4), at(0.4, 0.3, -5.8), at(-0.4, 0.3, 2.6)], length: 21, width: 6 };
  }
  // Jedyne wejście to urwany dziób, a skarb leży na samym końcu trzydziestometrowego tunelu.
  box("steel", [-2.5, 2.5], [0, 0.5], [-17, 15]);
  for (const side of [-1, 1]) {
    box("steel", side < 0 ? [-2.5, -2.1] : [2.1, 2.5], [0.5, 3.7], [-17, 15]);
    box("steel", side < 0 ? [-3.3, -2.5] : [2.5, 3.3], [0.5, 2.6], [-14, 11]);
  }
  box("steelDeck", [-2.5, 2.5], [3.7, 4.1], [-17, 15]);
  box("steel", [-2.5, 2.5], [0, 4.1], [-17.4, -17]);
  box("steel", [-1.3, 1.3], [0.6, 3.4], [-20, -17.4]);
  for (const [z, x0, x1] of [[8, -1.8, -0.2], [0, 0.2, 1.8], [-9, -0.8, 0.8]] as const) {
    box("steel", [-2.1, x0], [0.5, 3.7], [z, z + 0.25]);
    box("steel", [x1, 2.1], [0.5, 3.7], [z, z + 0.25]);
    box("steel", [x0, x1], [2.7, 3.7], [z, z + 0.25]);
  }
  box("steel", [-1.3, 1.3], [4.1, 7.2], [-4, 1]);
  box("mast", [-0.12, 0.12], [7.2, 9.6], [-1.6, -1.36]);
  box("steel", [-2, 2], [-0.4, 2.8], [18.5, 24]);
  // Łańcuch boi, która zdradza wrak na powierzchni.
  box("mast", [-0.07, 0.07], [9.6, depth], [-1.55, -1.41]);
  return { boxes, treasure: at(0, 0.5, -15.8), slots: [at(1.4, 0.5, 5.4), at(-1.4, 0.5, -3.4), at(1.4, 0.5, 11.6), at(-1.4, 0.5, -6.8), at(1.4, 0.5, -11.4)], length: 44, width: 7 };
}

/** Dno, nad którym da się już zanurkować, i płytsze, nad którym nurkowi wystaje głowa. */
export const DUCK = -2, SHOAL = -1.5;
/** Do tej głębokości maszt albo komin zatopionego statku wystaje nad wodę. Głębsze wraki znaczy boja na łańcuchu. */
export const SHALLOW = 13;
/** Wrak opisany na mapie: co z niego sięga powierzchni, zależy od głębokości. */
function markedPlan(kind: WreckKind, depth: number, seed: number): Plan {
  const plan = planOf(kind, depth, seed);
  if (kind === "submarine") return plan;
  const { boxes } = plan, highest = boxes.filter(({ look }) => look === "mast").sort((a, b) => b.max.y - a.max.y)[0];
  if (depth <= SHALLOW && highest && kind !== "plane") {
    highest.max.y = Math.max(highest.max.y, depth + 3.2);
    return plan;
  }
  const under = boxes.flatMap((one) => (one.max.y <= depth - 2.5 ? [one] : one.min.y < depth - 2.5 ? [{ ...one, max: { ...one.max, y: depth - 2.5 } }] : [])), [x, z] = highest ? [(highest.min.x + highest.max.x) / 2, (highest.min.z + highest.max.z) / 2] : [0, -1.48];
  const top = Math.max(0, ...under.filter(({ min, max }) => min.x <= x && max.x >= x && min.z <= z && max.z >= z).map(({ max }) => max.y));
  return { ...plan, boxes: [...under, { look: "mast", min: { x: x - 0.07, y: top, z: z - 0.07 }, max: { x: x + 0.07, y: depth, z: z + 0.07 } }] };
}
const middleOf = (width: number): Point => ({ x: 0, z: -9 - width / 2 });
const sceneSeed = (seed: number, wreck: number) => seed + 90_001 + wreck * 6151;
/** Co widać nad wrakiem na powierzchni i gdzie, licząc od punktu zero. Stoi dokładnie nad masztem, kominem albo łańcuchem wraku. */
export function wreckMark(seed: number, wreck: number): Point & { kind: "mast" | "funnel" | "buoy"; size: number } {
  const { kind, depth } = wreckAt(wreck), { boxes, width } = markedPlan(kind, depth, sceneSeed(seed, wreck)), center = middleOf(width);
  const { min, max } = boxes.filter(({ look }) => look === "mast").sort((a, b) => b.max.y - a.max.y)[0]!, high = max.y > depth + 1;
  return { x: center.x + (min.z + max.z) / 2, z: center.z - (min.x + max.x) / 2, kind: !high ? "buoy" : kind === "steamer" ? "funnel" : "mast", size: high && max.x - min.x < 0.4 ? 0.62 : 1 };
}
/** Środek wraku na mapie, gdy punkt zero jest w `spot`. */
export const wreckMiddle = (spot: Point): Point => ({ x: spot.x, z: spot.z - 12.5 });

/** Co leży w kolejnych wrakach. Skarb jest w najdalszym miejscu. */
export const cargo: readonly { treasure: NodeKind; loot: readonly NodeKind[]; jellyfish: number; sharks: number; barracudas: number; morays: number }[] = [
  { treasure: "goldChest", loot: ["sailRoll", "barrel", "timber", "crate", "barrel"], jellyfish: 3, sharks: 0, barracudas: 0, morays: 1 },
  { treasure: "goldChest", loot: ["timber", "timber", "sailRoll", "crate", "barrel"], jellyfish: 5, sharks: 0, barracudas: 1, morays: 1 },
  { treasure: "airRack", loot: ["airRack", "crate", "airRack", "crate", "barrel", "crate"], jellyfish: 6, sharks: 0, barracudas: 2, morays: 2 },
  { treasure: "divingGear", loot: ["airRack", "crate", "airRack", "barrel", "goldChest", "crate"], jellyfish: 5, sharks: 1, barracudas: 2, morays: 2 },
  { treasure: "goldChest", loot: ["goldChest", "timber", "strongbox", "sailRoll", "airRack", "timber"], jellyfish: 6, sharks: 1, barracudas: 3, morays: 2 },
  { treasure: "goldChest", loot: ["airRack", "goldChest", "crate", "airRack", "crate"], jellyfish: 6, sharks: 2, barracudas: 3, morays: 3 },
  { treasure: "airRack", loot: ["scrapPile", "suitcase", "airRack"], jellyfish: 3, sharks: 0, barracudas: 1, morays: 1 },
  { treasure: "goldChest", loot: ["barrel", "sailRoll", "timber"], jellyfish: 3, sharks: 0, barracudas: 1, morays: 1 },
  { treasure: "goldChest", loot: ["airRack", "barrel", "timber", "crate"], jellyfish: 4, sharks: 1, barracudas: 1, morays: 2 },
  { treasure: "strongbox", loot: ["airRack", "scrapPile", "crate", "goldChest"], jellyfish: 5, sharks: 1, barracudas: 2, morays: 2 },
  { treasure: "goldChest", loot: ["airRack", "goldChest", "timber", "sailRoll", "barrel", "timber"], jellyfish: 5, sharks: 1, barracudas: 2, morays: 2 },
  { treasure: "strongbox", loot: ["airRack", "goldChest", "barrel"], jellyfish: 5, sharks: 0, barracudas: 1, morays: 2 },
  { treasure: "goldChest", loot: ["airRack", "scrapPile", "crate", "goldChest", "airRack", "barrel"], jellyfish: 6, sharks: 2, barracudas: 2, morays: 2 },
  { treasure: "tankChest", loot: ["sledgeChest", "barrel", "hangingWire", "crate", "sailRoll"], jellyfish: 3, sharks: 0, barracudas: 1, morays: 1 },
  { treasure: "tankChest", loot: ["goldChest", "scrapPile", "hangingWire", "tornPlate", "crate"], jellyfish: 4, sharks: 1, barracudas: 1, morays: 1 },
  { treasure: "sledgeChest", loot: ["tankChest", "hangingWire", "crate", "tornPlate", "goldChest", "airRack", "barrel", "timber"], jellyfish: 5, sharks: 1, barracudas: 2, morays: 2 },
  { treasure: "tankChest", loot: ["harpoonChest", "hangingWire", "goldChest", "tornPlate", "crate", "airRack", "scrapPile", "barrel"], jellyfish: 5, sharks: 1, barracudas: 2, morays: 2 },
  { treasure: "navyChest", loot: ["harpoonChest", "sledgeChest", "tankChest", "hangingWire", "hangingWire", "tornPlate", "tornPlate", "goldChest", "airRack", "strongbox", "crate", "scrapPile"], jellyfish: 6, sharks: 2, barracudas: 2, morays: 2 },
  { treasure: "navyChest", loot: ["tankChest", "goldChest", "airRack", "hangingWire", "hangingWire", "tornPlate", "tornPlate", "crate", "crate", "scrapPile", "goldChest"], jellyfish: 6, sharks: 2, barracudas: 3, morays: 2 },
];

/** Głębokość na otwartym morzu: od brzegu dno schodzi coraz niżej. `shore` jak w `shoreAt`. */
export const bedDepth = (shore: number) => Math.min(20, Math.max(5, 4.5 + (-shore - 14) * 0.065));

/** Głębokość morza w tym miejscu, jako ujemna wysokość dna. Przy plaży to zwykły teren, a dalej dno, na które się nurkuje. */
export const floorAt = (land: Pick<Ground, "heightAt" | "shoreAt">, x: number, z: number): number => { const ground = land.heightAt(x, z), deep = smoothstep(4, 8.5, -ground); return (ground - 0.2) * (1 - deep) - bedDepth(land.shoreAt(x, z)) * deep; };

/** Co leży na kwadracie dna bez opisanego wraku. Co szósty kryje mały wrak, o którym nie mówi żadna boja. */
function openSea(inner: number, depth: number) {
  const roll = createRng(inner + 7), pick = roll(), floor: FloorKind = pick < 0.34 ? "reef" : pick < 0.6 ? "boulders" : pick < 0.8 ? "forest" : "sand";
  const kind: WreckKind | null = depth >= 8.5 && roll() < 0.17 ? (roll() < 0.6 ? "cutter" : "plane") : null, finds: readonly NodeKind[] = kind === "plane" ? ["scrapPile", "suitcase", "scrapPile", "airRack"] : ["barrel", "timber", "sailRoll", "scrapPile"];
  const loot = kind ? [0, 1, 2].map(() => finds[Math.floor(roll() * finds.length)]!) : [], treasure: NodeKind = roll() < 0.35 ? "goldChest" : finds[Math.floor(roll() * finds.length)]!;
  const some = (most: number) => Math.floor(roll() * (most + 1));
  return { floor, kind, cargo: { treasure, loot, jellyfish: 1 + some(3), sharks: depth > 12 && roll() < 0.35 ? 1 : 0, barracudas: depth > 8 ? some(2) : 0, morays: floor === "sand" ? 0 : some(2) } };
}

/** `shore` to odległość od brzegu, z której na otwartym morzu wynika głębokość. */
export function createUnderwater(seed: number, wreck: number, shore = -120): Underwater {
  const inner = sceneSeed(seed, wreck), rng = createRng(inner), rough = createNoise(inner + 1), wild = isOpenSea(wreck);
  const depth = wild ? bedDepth(shore) : wreckAt(wreck).depth, found = wild ? openSea(inner, depth) : { floor: (["reef", "boulders", "forest"] as const)[wreck % 3]!, kind: wreckAt(wreck).kind, cargo: cargo[wreck]! };
  const { kind, floor } = found, plan: Omit<Plan, "treasure"> & { treasure: Slot | null } = kind ? (wild ? planOf : markedPlan)(kind, depth, inner) : { boxes: [], treasure: null, slots: [], length: 0, width: 0 }, { length, width } = plan, ground = floors[floor];
  const center = middleOf(width);
  // Wrak leży burtą do łodzi: jego długość biegnie wzdłuż osi x.
  const place = ({ x, y, z }: Slot): Point3 => ({ x: center.x + z, y: y - depth, z: center.z - x });
  const boxes = plan.boxes.map(({ min, max, look }): Box => {
    const a = place(min), b = place(max);
    return { look, min: { x: a.x, y: a.y, z: b.z }, max: { x: b.x, y: b.y, z: a.z } };
  });
  const pockets = (plan.pockets ?? []).map(({ min, max, water, dry }): Pocket => {
    const a = place(min), b = place(max);
    return { min: { x: a.x, y: a.y, z: b.z }, max: { x: b.x, y: b.y, z: a.z }, water: water - depth, dry: dry && { floor: dry.floor - depth, hatch: { x: center.x + dry.hatch.z, z: center.z - dry.hatch.x } } };
  });
  /** Odległość od obrysu wraku. */
  const away = (x: number, z: number) => Math.hypot(Math.max(0, Math.abs(x - center.x) - length / 2), Math.max(0, Math.abs(z - center.z) - width / 2));
  const heightAt = (x: number, z: number) => -depth + (rough(x / 11, z / 11) * (wild ? ground.rough : 1.5) + rough(x / 3.5 + 40, z / 3.5) * 0.3) * smoothstep(0.5, 7, away(x, z));
  const inBox = (x: number, y: number, z: number, gap: number) => boxes.some(({ min, max }) => x > min.x - gap && x < max.x + gap && y > min.y - gap && y < max.y + gap && z > min.z - gap && z < max.z + gap);

  const items: FieldItem[] = [];
  const add = (item: ItemKind, p: Point3, scale: number, radius: number, turn = rng() * Math.PI * 2) => { items.push({ id: items.length, kind: item, x: p.x, y: p.y, z: p.z, scale, turn, tint: rng(), radius: radius * scale }); };
  const { treasure, loot, jellyfish, sharks, barracudas, morays } = found.cargo;
  if (plan.treasure) add(treasure, place(plan.treasure), 1, 0, Math.PI / 2);
  // Kable i blachy wiszą na ścianach, a reszta stoi na podłodze.
  let hung = 0, laid = 0;
  loot.forEach((one) => {
    const wall = plan.walls && isAttached(one) ? plan.walls[hung++] : undefined, spot = wall ?? plan.slots[laid++];
    if (spot) add(one, place(spot), 1, 0, spot.out && Math.atan2(spot.out.z, -spot.out.x));
  });
  /** Wolne miejsce na dnie obok wraku. */
  const bottom = (gap: number): Point3 => {
    for (;;) {
      const angle = rng() * Math.PI * 2, r = Math.sqrt(rng()) * (DIVE_RADIUS - 2), x = center.x + Math.cos(angle) * r, z = center.z + Math.sin(angle) * r;
      if (away(x, z) > gap && !inBox(x, heightAt(x, z) + 0.5, z, 1) && !items.some((o) => o.radius > 0 && Math.hypot(o.x - x, o.z - z) < o.radius + gap)) return { x, y: heightAt(x, z), z };
    }
  };
  for (let i = 0; i < (wild ? 8 : 16); i++) add("rock", bottom(2.5), 1 + rng() * 2, 0.72);
  for (let i = 0; i < (wild ? 3 : 6); i++) add("shell", bottom(1), 1, 0);
  for (let i = 0; i < (wild ? 1 : 2); i++) add("driftwood", bottom(1.5), 1, 0);
  for (let i = 0; i < jellyfish; i++) {
    // Co trzecia meduza pilnuje wnętrza wraku, reszta unosi się nad nim i obok.
    const inside = kind && i % 3 === 2 ? plan.slots[((i - 2) / 3) * 2 + 1]! : null, p = inside ? place(inside) : { ...bottom(1.5), y: -depth };
    add("jellyfish", inside ? { ...p, y: p.y + 1.7 } : { ...p, y: Math.min(-2.5, p.y + 1.6 + rng() * (depth - 5)) }, 1, 0);
  }
  for (let i = 0; i < sharks; i++) add("shark", { x: center.x, y: -depth + 2.6 + i * 2.2, z: center.z }, 1, 0, i * Math.PI);
  for (let i = 0; i < (wild ? ground.kelp : 70); i++) add("kelp", bottom(0.8), 0.7 + rng() * 0.9, 0);
  for (let i = 0; i < (wild ? ground.coral : 60); i++) add("coral", bottom(0.6), 0.6 + rng() * 0.8, 0);
  // Na końcu, żeby wcześniejsze rzeczy zachowały numery z zapisów. Barakudy krążą w toni, a mureny siedzą w norach na dnie.
  for (let i = 0; i < barracudas; i++) { const p = bottom(8); add("barracuda", { ...p, y: Math.min(-3.5, p.y + 2.5 + rng() * (depth - 7)) }, 1, 0); }
  for (let i = 0; i < morays; i++) add("moray", bottom(1.8), 1, 0);
  // Wielkie głazy i bryły rafy. Pod łodzią zostaje wolna woda, a szczyt nie sięga powierzchni.
  const clear = (gap: number): Point3 => { for (;;) { const p = bottom(gap); if (Math.hypot(p.x, p.z) > 5 + gap && Math.hypot(p.x - center.x, p.z - center.z) < DIVE_RADIUS - 5) return p; } };
  const tallest = (depth - 2 - (wild ? ground.rough : 1.5)) / 0.95;
  for (let i = 0; i < ground.boulders; i++) { const scale = Math.min(tallest, 2.6 + rng() * 3.6), p = clear(scale * 0.8 + 0.6); add("seaBoulder", { ...p, y: p.y - 0.12 * scale }, scale, 0.82); }
  for (let i = 0; i < ground.mounds; i++) {
    const scale = Math.min(tallest, 1.7 + rng() * 2.3), p = clear(scale * 0.8 + 0.6), turn = rng() * Math.PI * 2;
    add("reefRock", { ...p, y: p.y - 0.1 * scale }, scale, 0.85);
    // Koralowce i wachlarze porastają szczyt i boki bryły.
    for (let j = 0; j < 6; j++) {
      const out = j === 0 ? 0 : 0.5 + rng() * 0.25, a = turn + j * 1.26, up = Math.sqrt(1 - out * out) * 0.82 - 0.16;
      add(j % 3 === 1 ? "seaFan" : "coral", { x: p.x + Math.cos(a) * out * scale, y: p.y + up * scale, z: p.z + Math.sin(a) * out * scale }, 0.8 + rng() * 0.9, 0);
    }
  }
  for (let i = 0; i < ground.fans; i++) add(i % 3 === 2 ? "tubeSponge" : "seaFan", bottom(0.5), 0.7 + rng() * 0.8, 0);
  for (let i = 0; i < ground.grass; i++) add("seaGrass", bottom(0.4), 0.7 + rng() * 0.8, 0);
  for (let i = 0; i < ground.stars; i++) add(i % 5 === 4 ? "octopus" : i % 2 ? "urchin" : "starfish", bottom(0.4), 0.8 + rng() * 0.6, 0);
  // Duże ryby stoją przy dnie. Złowi je tylko nurek z włócznią.
  for (let i = 0; i < (floor === "reef" ? 2 : floor === "sand" ? 0 : 1); i++) add("grouper", bottom(1.2), 1, 0);
  // Małże z perłami.
  for (let i = 0; i < (wild ? { reef: 3, sand: 4, boulders: 2, forest: 1 }[floor] : 2); i++) add("clam", bottom(1), 0.9 + rng() * 0.5, 0);

  return {
    place: "dive", seed, wreck, kind, floor, depth, center, length, width, boxes, pockets, items, heightAt,
    start: { x: 3, z: -3 },
    shoreAt: () => -60,
    margin: (p) => DIVE_RADIUS - Math.hypot(p.x - center.x, p.z - center.z),
    inset: 0,
    keep: (p) => {
      const out = Math.hypot(p.x - center.x, p.z - center.z);
      return out <= DIVE_RADIUS ? p : { x: center.x + ((p.x - center.x) * DIVE_RADIUS) / out, z: center.z + ((p.z - center.z) * DIVE_RADIUS) / out };
    },
    solid: (x, y, z) => inBox(x, y, z, 0.2),
  };
}

/** Gdzie jest teraz meduza albo rekin i w którą stronę płynie. */
export function whereIs(item: FieldItem, sea: Pick<Waters, "length" | "width" | "ring" | "heightAt">, time: number): Point3 & { heading: number } {
  if (item.kind === "shark") {
    // Rekin krąży wokół wraku.
    const { length, width } = sea.ring?.get(item.id) ?? sea, a = item.turn + time * 0.26, rx = length / 2 + 5, rz = width / 2 + 5, x = item.x + Math.cos(a) * rx, z = item.z + Math.sin(a) * rz;
    return { x, y: Math.max(sea.heightAt(x, z) + 0.9, item.y + Math.sin(a * 2) * 1.2), z, heading: Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz) };
  }
  if (item.kind === "barracuda") {
    const a = item.turn + time * 0.62, r = 5.5, x = item.x + Math.cos(a) * r, z = item.z + Math.sin(a) * r;
    return { x, y: Math.max(sea.heightAt(x, z) + 0.6, item.y + Math.sin(a * 3) * 0.5), z, heading: Math.atan2(-Math.sin(a), Math.cos(a)) };
  }
  // Murena co jakiś czas wychyla się i chowa.
  if (item.kind === "moray") return { x: item.x, y: item.y + 0.1 + Math.sin(time * 0.7 + item.turn) * 0.16, z: item.z, heading: item.turn + Math.sin(time * 0.5 + item.turn) * 0.5 };
  return { x: item.x + Math.sin(time * 0.3 + item.turn) * 0.5, y: item.y + Math.sin(time * 0.8 + item.turn) * 0.45, z: item.z + Math.cos(time * 0.24 + item.turn) * 0.5, heading: item.turn };
}

/** Kamera, która patrzy na postać lekko z góry, to jeszcze płynięcie prosto. */
export const LEVEL = 0.2;
/** Od takiego pochylenia kamery pływak na powierzchni nurkuje. */
export const DIVE_LOOK = 0.55;
/** Płynięcie tam, gdzie patrzy gracz. `y` to drążek (-1 do przodu), a `pitch` pochylenie kamery. Zwraca drążek w poziomie i siłę w pionie. */
export function swimWay({ x, y }: { x: number; y: number }, pitch: number): { x: number; y: number; lift: number } {
  const tilt = pitch - LEVEL, angle = Math.abs(tilt) < 0.1 ? 0 : Math.max(-1.45, Math.min(1.45, tilt * 1.35));
  return { x, y: y * Math.cos(angle), lift: y * Math.sin(angle) };
}
/** Tuż pod powierzchnią, skąd pływak sam się wynurza, gdy płynie w górę. */
export const atSurface = (y: number) => y >= TOP - 0.05;

export interface Diver {
  /** Płynie w poziomie w stronę `wish` i w pionie z siłą `lift` od -1 do 1. Ślizga się po ścianach. */
  step(from: Point3, wish: Point, lift: number, dt: number, fins: boolean): Point3;
  /** Najbliższa rzecz w zasięgu ręki, której nie zasłania ściana. */
  nearest(from: Point3): (FieldItem & { kind: NodeKind }) | null;
  /** Meduza albo rekin, których gracz właśnie dotknął. */
  hazardAt(from: Point3, time: number): (FieldItem & { kind: HazardKind }) | null;
  /** Groźne zwierzęta w chwili `time`, w które da się trafić harpunem. */
  prey(time: number): { id: number; kind: HazardKind; x: number; y: number; z: number }[];
  /** Czy jest tu czym oddychać: w suchym pokoju zatopionego statku chodzi się po podłodze, a pod sufitem można tylko wystawić głowę. */
  airAt(from: Point3): { floor: number | null } | null;
  /** Czy pocisk zatrzyma się na dnie, skale albo wraku. */
  solid(p: Point3): boolean;
  /** Czy gracz może tu złapać się łodzi, która stoi w `boat`. */
  byTheBoat(from: Point3, boat?: Point): boolean;
  remove(id: number): void;
}

const isMoving = (item: FieldItem): item is FieldItem & { kind: HazardKind } => Object.hasOwn(hazards, item.kind);

export function createDiver(sea: Waters, gathered: Iterable<number> = []): Diver {
  const removed = new Set(gathered), near = sea.items.filter(isNode), moving = sea.items.filter(isMoving), rocks = sea.items.filter((o) => o.radius > 0);
  const fits = ({ x, y, z }: Point3) =>
    !sea.boxes.some(({ min, max }) => x > min.x - BODY && x < max.x + BODY && y > min.y - BODY && y < max.y + BODY && z > min.z - BODY && z < max.z + BODY) &&
    !sea.pillars?.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + BODY) &&
    // Na płyciznę, na której nie ma już miejsca pod powierzchnią, nurek nie wpływa.
    sea.heightAt(x, z) + BODY < TOP &&
    !rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + BODY && y < o.y + o.scale * (o.kind === "seaBoulder" ? 0.95 : 0.8) + BODY);
  const distance = (a: Point3, b: Point3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const clear = (a: Point3, b: Point3) => Array.from({ length: 9 }, (_, i) => (i + 1) / 10).every((t) => {
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
    return !sea.boxes.some(({ min, max }) => x > min.x && x < max.x && y > min.y && y < max.y && z > min.z && z < max.z);
  });
  const pocketAt = ({ x, y, z }: Point3, below: number) => sea.pockets.find((one) => x > one.min.x && x < one.max.x && z > one.min.z && z < one.max.z && y > one.water - below && y < one.max.y);
  const overHatch = (hatch: Point, p: Point) => Math.abs(p.x - hatch.x) < 0.85 && Math.abs(p.z - hatch.z) < 0.85;
  return {
    step(from, wish, lift, dt, fins) {
      const power = Math.hypot(wish.x, wish.z), limit = power > 1 ? 1 / power : 1, faster = fins ? DIVE.fins : 1;
      let at = from;
      const attempt = (p: Point3) => { if (fits(p)) at = p; };
      const dx = wish.x * limit * SWIM_SPEED * faster * dt, dz = wish.z * limit * SWIM_SPEED * faster * dt;
      if (dx !== 0) attempt({ ...at, x: at.x + dx });
      if (dz !== 0) attempt({ ...at, z: at.z + dz });
      at = { ...at, ...sea.keep(at, BODY) };
      const push = Math.min(1, Math.max(-1, lift)), pocket = pocketAt(at, 0.6);
      if (pocket?.dry) {
        // W suchym pokoju się chodzi. Nad włazem unosi się na wodzie, wychodzi na podłogę, gdy idzie dalej, a patrząc w dół nurkuje.
        const { floor, hatch } = pocket.dry, over = overHatch(hatch, at), standing = floor + STAND, goal = over && power < 0.1 ? pocket.water : standing;
        if (!over || push > -0.35) {
          const rise = Math.max(-CLIMB_SPEED * dt, Math.min(CLIMB_SPEED * dt, goal - at.y));
          attempt({ ...at, y: at.y + rise });
          return at;
        }
      }
      const y = at.y + push * CLIMB_SPEED * faster * dt;
      // Pod sufitem z powietrzem wystaje tylko głowa.
      const top = pocket && !pocket.dry && at.y <= pocket.water + 0.05 ? pocket.water + 0.05 : TOP;
      attempt({ ...at, y: Math.min(top, Math.max(sea.heightAt(at.x, at.z) + BODY, y)) });
      return at;
    },
    airAt(from) {
      const pocket = pocketAt(from, BREATH);
      return pocket ? { floor: pocket.dry && from.y > pocket.dry.floor + BODY ? from.y - STAND : null } : null;
    },
    nearest(from) {
      let best: (FieldItem & { kind: NodeKind }) | null = null, closest = GRASP;
      for (const item of near) {
        if (removed.has(item.id)) continue;
        const middle = { x: item.x, y: item.y + 0.45, z: item.z }, d = distance(from, middle);
        if (d < closest && clear(from, middle)) { closest = d; best = item; }
      }
      return best;
    },
    hazardAt: (from, time) => moving.find((o) => !removed.has(o.id) && distance(from, whereIs(o, sea, time)) < STING[o.kind]!) ?? null,
    prey: (time) => moving.filter(({ id }) => !removed.has(id)).map((o) => ({ ...whereIs(o, sea, time), id: o.id, kind: o.kind })),
    solid: (p) => p.y <= sea.heightAt(p.x, p.z) || !fits(p),
    byTheBoat: (from, boat = { x: 0, z: 0 }) => from.y >= -DIVE.boarding && Math.hypot(from.x - boat.x, from.z - boat.z) < BOARDING,
    remove: (id) => { removed.add(id); },
  };
}
