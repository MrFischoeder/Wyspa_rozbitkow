import { createTorchFlame, flameMaterial } from "./flames";
import { belts, caps, gloves, shoes, trousers, vests } from "./armour";
import { packs } from "./packs";
import type { WornIds } from "../game/armour";
import { items, type ItemId } from "../game/data/items";
import { createHandheld } from "./handheld";
import { isCarcass } from "../game/data/carcasses";
import { createLoad } from "./carcass";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { lidded } from "./lid";
import { storeModels } from "./stores";
import type { StoreKind } from "../game/data/stores";
import { BOW, oaring, aimingWith, carrying, roasting, fishingWith, withLeft, RELEASE, LUGGING, hauling, type Haft, sleeping, SORE, STROKE, striking, swimming, tinkering, working, type Job, type Move, type V3 } from "./moves";
import { createPaddle, createCrowbar, createHatchet, createMallet, createNetBundle, createPick, createRod, ROD, rodBend, createSaw, createSpade } from "./tools";
import { meshy } from "./meshy";
import type { LookId } from "../game/data/looks";
import { skinOf } from "./looks";
import { createSkin, fitted, type Skin } from "./skin";
import { AdditiveBlending, BufferAttribute, CircleGeometry, DataTexture, LinearFilter, Sprite, SpriteMaterial, SphereGeometry, BoxGeometry, BufferGeometry, Matrix4, Vector3, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry } from "three";
import { createRng } from "../game/rng";
import { palette } from "../world/palette";
import { merge, part, roughen } from "./mesh";

export function createRock({ kind }: { kind: 0 | 1 }): BufferGeometry {
  return kind ? meshy("rockB", { at: [0, -0.16, 0], scale: [1.5, 1.25, 1.7] }) : meshy("rockA", { at: [0, -0.16, 0], scale: [1.5, 1.45, 1.4] });
}

/** Kawałek, który dokłada się losowo do skały, żeby każda miała inny kształt. */
export const createLump = () => meshy("rockB", { at: [0, -0.2, 0], scale: [1, 1.05, 1.15] });

/** Wysoka, ostra skała. */
export function createSpire({ height }: { height: number }): BufferGeometry {
  return merge([
    meshy("basalt", { at: [0, -0.25, 0], scale: [1.9, height + 0.1, 2.2] }),
    meshy("rockB", { at: [0.55, -0.2, 0.3], rotate: [0, 1, 0], scale: [1.2, 1.5, 1.2] }),
  ]);
}

/** Skały widziane z daleka: ten sam obrys, a kilka razy mniej trójkątów. */
export const createFarRock = () => meshy("stoneA", { at: [0, -0.16, 0], scale: [1.5, 1.35, 1.6] });
export const createFarSpire = ({ height }: { height: number }) => meshy("basaltLow", { at: [0.1, -0.25, 0], scale: [2.1, height + 0.1, 2.3] });

/** Szczątki statku na plaży startowej. */
/** Statek, z którego wypadł rozbitek: przechylony, z dziobem na piasku. Rysowany w skali 2,6, więc ma 13 metrów. */
export function createWreck(): BufferGeometry {
  return meshy("shipwreckBody", { at: [0, -0.3, 0], rotate: [-0.05, 0, 0.2], scale: 5 / 9 });
}

export function createDriftwood({ seed }: { seed: number }): BufferGeometry {
  return merge([
    part(roughen(new CylinderGeometry(0.11, 0.15, 1.6, 5), 0.06, seed), palette.plank, { at: [0, 0.12, 0], rotate: [0, 0, Math.PI / 2 - 0.06] }),
    part(new CylinderGeometry(0.04, 0.07, 0.6, 4), palette.plankDark, { at: [0.35, 0.3, 0.1], rotate: [0.5, 0, -0.6] }),
  ]);
}

export function createStone({ kind = 0 }: { kind?: 0 | 1 } = {}): BufferGeometry {
  return meshy(kind ? "stoneB" : "stoneA", { at: [0, -0.02, 0], scale: kind ? [0.46, 0.32, 0.4] : [0.56, 0.4, 0.62] });
}

/** Wielka różowa muszla leżąca otworem do góry. */
export function createShell(): BufferGeometry {
  return meshy("shellBody", { at: [0, 0.12, 0], rotate: [-1.05, -0.75, 0], scale: 0.38 });
}

/** Otwarty małż: dwie karbowane muszle, jasne wnętrze i perła. */
export function createClam(): BufferGeometry {
  const lid = (tilt: number, y: number) => [
    part(new SphereGeometry(0.42, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), palette.urchin, { at: [0, y, 0], rotate: [tilt, 0, 0], scale: [1.15, 0.5, 0.85] }),
    part(new CylinderGeometry(0.4, 0.4, 0.03, 9), palette.shell, { at: [0, y, 0], rotate: [tilt, 0, 0], scale: [1.1, 1, 0.8] }),
  ];
  return merge([...lid(Math.PI, 0.2), ...lid(-0.75, 0.46), part(new IcosahedronGeometry(0.09, 1), palette.foam, { at: [0, 0.28, 0.12] })]);
}

export function createCoconut(): BufferGeometry {
  return meshy("nut", { at: [0, 0.14, 0], rotate: [1.2, 0.4, 0], scale: 0.4 });
}

export function createChest(open = false): BufferGeometry {
  const bands = (tall: number, y: number, deep: number) => [-0.35, 0.35].map((x) => part(new BoxGeometry(0.1, tall, deep), palette.iron, { at: [x, y, 0] }));
  return lidded(
    [part(new BoxGeometry(1.1, 0.5, 0.7), palette.plankDark, { at: [0, 0.27, 0] }), ...bands(0.5, 0.265, 0.76)],
    [part(new CylinderGeometry(0.36, 0.36, 1.1, 8, 1, false, 0, Math.PI), palette.plank, { at: [0, 0.52, 0], rotate: [0, -Math.PI / 2, Math.PI / 2] }), ...bands(0.1, 0.57, 0.76), part(new BoxGeometry(0.18, 0.2, 0.08), palette.gold, { at: [0, 0.54, 0.38] })],
    open, { y: 0.52, z: -0.36, wide: 0.98, deep: 0.58 });
}

/** Kilka ryb tuż pod powierzchnią, z płetwami nad wodą. */
export function createFishSchool({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 5 }, (_, i) => {
    const x = (rng() - 0.5) * 1.7, z = (rng() - 0.5) * 1.7, turn = rng() * 6;
    return [
      part(new OctahedronGeometry(0.2), i % 2 ? palette.fish : palette.fishBelly, { at: [x, 0.09, z], rotate: [0, turn, 0], scale: [1.7, 0.7, 0.5] }),
      part(new ConeGeometry(0.1, 0.22, 3), palette.fish, { at: [x, 0.25, z], rotate: [0, turn, 0], scale: [1, 1, 0.3] }),
    ];
  }).flat());
}

/** Dwie zwietrzałe deski z rozbitego statku, wyrzucone przez morze. */
export const createWashedPlank = (): BufferGeometry => merge([
  part(new BoxGeometry(0.24, 0.05, 1.7), palette.driftwood, { at: [-0.08, 0.05, 0], rotate: [0.02, 0.12, 0.03] }),
  part(new BoxGeometry(0.22, 0.05, 1.25), palette.plankLight, { at: [0.12, 0.12, 0.1], rotate: [0.05, -0.5, 0.06] }),
  part(new BoxGeometry(0.12, 0.045, 0.22), palette.driftwood, { at: [0.02, 0.05, 0.9], rotate: [0, 0.3, 0] }),
]);

/** Kilka patyków rzuconych na krzyż. */
export function createStickPile({ seed }: { seed: number }): BufferGeometry {
  const rng = createRng(seed);
  return merge(Array.from({ length: 5 }, (_, i) => part(new CylinderGeometry(0.03, 0.05, 0.95 + rng() * 0.4, 4), i % 2 ? palette.trunk : palette.driftwood, { at: [(rng() - 0.5) * 0.3, 0.1 + i * 0.045, (rng() - 0.5) * 0.3], rotate: [Math.PI / 2, 0, i * 1.1 + rng() * 0.5] })));
}

/** Odsłonięta glina: płaskie, wilgotne grudy. */
export function createClayPit({ seed, dug = false }: { seed: number; dug?: boolean }): BufferGeometry {
  const rng = createRng(seed), around = 11;
  // Wał z wykopanej ziemi, a w środku schodkowe ściany do mokrego dna. Z jednej strony wał jest niższy: tamtędy wchodzi się do dołu.
  const rings = [[3.3, -0.55], [2.7, 0.5], [2.2, 0.85], [1.85, 0.5], [1.6, 0.46], [1.3, 0.17], [0, 0.14]] as const, tones = [palette.trodden, palette.trodden, palette.pitWall, palette.clayWet, palette.pitWall, palette.pitFloor];
  const wobble = rings.map(([, y]) => Array.from({ length: around }, (_, i) => ({ out: 1 + (rng() - 0.5) * 0.16, up: y > 0.2 ? y * (i < 2 ? 0.35 : 0.8 + rng() * 0.4) : y })));
  const at = (ring: number, i: number) => { const angle = ((i % around) / around) * Math.PI * 2, { out, up } = wobble[ring]![i % around]!, r = rings[ring]![0] * out; return [Math.sin(angle) * r, up, Math.cos(angle) * r]; };
  const bands = tones.map((tone, ring) => {
    const points: number[] = [];
    for (let i = 0; i < around; i++) { const a = at(ring, i), b = at(ring, i + 1), d = at(ring + 1, i + 1), e = at(ring + 1, i); points.push(...a, ...b, ...d); if (rings[ring + 1]![0] > 0) points.push(...a, ...d, ...e); }
    const band = new BufferGeometry();
    band.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
    return part(band, tone);
  });
  return merge([
    ...bands,
    // Kałuża na dnie i bryły gliny gotowe do wzięcia. Wybrany dół jest pusty.
    part(new CircleGeometry(dug ? 1.05 : 0.6, 8).rotateX(-Math.PI / 2), palette.pitWater, { at: [dug ? 0 : 0.35, 0.2, dug ? 0 : -0.3] }),
    ...(dug ? [] : Array.from({ length: 6 }, (_, i) => { const angle = i * 1.15 + rng() * 0.4, out = 0.55 + rng() * 0.45; return part(roughen(new IcosahedronGeometry(0.24 + rng() * 0.12, 0), 0.05, seed + i + 1), i % 2 ? palette.clay : palette.clayWet, { at: [Math.sin(angle) * out, 0.24, Math.cos(angle) * out] }); })),
  ]);
}

/** Popękana skałka, którą da się rozbić kilofem. */
export function createBoulder(): BufferGeometry {
  return merge([
    meshy("rockRound", { at: [0, -0.12, 0], scale: [1.35, 1.25, 1.25] }), meshy("rockA", { at: [0.5, -0.1, 0.25], rotate: [0, 1.2, 0], scale: 0.75 }), meshy("rockB", { at: [-0.5, -0.05, 0.35], scale: 0.55 }),
    ...[-0.18, 0.14].map((x, i) => part(new BoxGeometry(0.05, 0.75, 0.06), palette.concreteDark, { at: [x, 0.52, 0.6 - i * 0.05], rotate: [-0.25, 0, i ? 0.5 : -0.35] })),
  ]);
}

/** Kopczyk kamieni z chorągiewką na skraju heksu. */
export function createCairn(): BufferGeometry {
  return merge([
    ...[0, 1, 2].map((i) => part(roughen(new IcosahedronGeometry(0.55 - i * 0.13, 0), 0.2, 90 + i), i % 2 ? palette.rock : palette.rockDark, { at: [0, 0.25 + i * 0.5, 0], scale: [1.2, 0.8, 1.1] })),
    part(new CylinderGeometry(0.04, 0.04, 2.4, 4), palette.trunk, { at: [0, 2.2, 0] }),
    part(new BoxGeometry(0.9, 0.5, 0.04), palette.flag, { at: [0.45, 3.1, 0] }),
  ]);
}


/** Gruby, lekko krzywy kij z jasnym, zastruganym końcem. Środek w zerze, a ostrze w stronę dodatniego z. */
export const createStickSpear = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.03, 0.034, 0.9, 6), palette.trunkDark, { at: [0, 0, -0.42], rotate: [Math.PI / 2 - 0.02, 0, 0] }), part(new CylinderGeometry(0.026, 0.03, 0.62, 6), palette.trunk, { at: [0, 0.004, 0.32], rotate: [Math.PI / 2 + 0.03, 0, 0] }),
  part(new ConeGeometry(0.027, 0.3, 6), palette.plankLight, { at: [0, -0.004, 0.77], rotate: [Math.PI / 2, 0, 0] }), part(new ConeGeometry(0.014, 0.09, 4), palette.trunkDark, { at: [0.035, 0, -0.2], rotate: [0, 0, -1.2] }),
]);
/** Bambus z kolankami, ścięty na ukos i przewiązany sznurkiem w miejscu chwytu. */
export const createBambooSpear = (): BufferGeometry => merge([
  part(new CylinderGeometry(0.03, 0.034, 2, 7), palette.bamboo, { at: [0, 0, -0.1], rotate: [Math.PI / 2, 0, 0] }), ...[-0.85, -0.4, 0.1, 0.55].map((z) => part(new CylinderGeometry(0.039, 0.039, 0.035, 7), palette.plankLight, { at: [0, 0, z], rotate: [Math.PI / 2, 0, 0] })),
  part(new ConeGeometry(0.031, 0.42, 7), palette.plankLight, { at: [0, 0, 1.11], rotate: [Math.PI / 2, 0, 0] }), part(new CylinderGeometry(0.041, 0.041, 0.2, 7), palette.thatch, { at: [0, 0, -0.2], rotate: [Math.PI / 2, 0, 0] }),
]);

/** Broń w ręce, w układzie ramienia: dłoń jest w punkcie [0, -0.62, 0], a góra przy wyciągniętej ręce to dodatnie z. */
const weapons = {
  axe: createHatchet,
  fishingRod: createRod,
  castNet: createNetBundle,
  spear: () => meshy("spear", { at: [0, -0.64, -0.95], rotate: [Math.PI / 2, 0, 0], scale: [2, 2.45, 2] }),
  stickSpear: () => createStickSpear().translate(0, -0.64, 0.05),
  bambooSpear: () => createBambooSpear().translate(0, -0.64, 0.25),
  knife: () => meshy("knife", { at: [0, -0.64, 0.2], rotate: [0, Math.PI / 2, 0], scale: 0.56 }),
  sledge: () => createMallet(1.05),
  hammer: () => createMallet(),
  pickaxe: createPick,
  crowbar: createCrowbar,
  shovel: createSpade,
  saw: createSaw,
  shell: () => meshy("shellBody", { at: [0, -0.66, 0.1], scale: 0.42 }),
  shellBlade: () => meshy("shellBody", { at: [0, -0.64, 0.12], rotate: [0, 0, Math.PI / 2], scale: 0.3 }),
  // Płaska pałka wzdłuż z, a po obu wąskich bokach rząd czarnych ostrzy.
  obsidianClub: () => merge([
    part(new CylinderGeometry(0.03, 0.036, 0.42, 6), palette.trunkDark, { at: [0, -0.64, -0.02], rotate: [Math.PI / 2, 0, 0] }),
    part(new CylinderGeometry(0.044, 0.044, 0.1, 6), palette.hat, { at: [0, -0.64, 0.16], rotate: [Math.PI / 2, 0, 0] }),
    part(new BoxGeometry(0.05, 0.13, 0.78), palette.trunk, { at: [0, -0.64, 0.57] }),
    ...[0, 1, 2, 3].flatMap((i) => [-1, 1].map((side) => part(new ConeGeometry(0.085, 0.1, 4), i % 2 ? palette.obsidianLight : palette.obsidian, { at: [0, -0.64 + side * 0.105, 0.27 + i * 0.19], rotate: [side > 0 ? 0 : Math.PI, 0, 0], scale: [0.35, 1, 1.05] }))),
  ]),
  sharpStick: () => merge([part(new CylinderGeometry(0.028, 0.025, 0.72, 5), palette.trunk, { at: [0, -0.64, 0.16], rotate: [Math.PI / 2, 0, 0] }), part(new ConeGeometry(0.028, 0.2, 5), palette.plankLight, { at: [0, -0.64, 0.62], rotate: [Math.PI / 2, 0, 0] })]),
  stick: () => part(new CylinderGeometry(0.03, 0.025, 0.8, 5), palette.trunk, { at: [0, -0.64, 0.2], rotate: [Math.PI / 2, 0, 0] }),
  // Łuk stoi pionowo przy wyciągniętej ręce: ramiona wzdłuż z, a brzuśce w stronę celu, czyli w -y.
  bow: () => merge([
    part(new CylinderGeometry(0.035, 0.035, 0.3, 5), palette.trunkDark, { at: [0, -0.7, 0], rotate: [Math.PI / 2, 0, 0] }),
    ...[-1, 1].flatMap((side) => [
      part(new CylinderGeometry(0.02, 0.032, 0.42, 5), palette.trunk, { at: [0, -0.66, side * 0.33], rotate: [Math.PI / 2 - side * 0.25, 0, 0] }),
      part(new CylinderGeometry(0.012, 0.02, 0.34, 5), palette.trunk, { at: [0, -0.53, side * 0.66], rotate: [Math.PI / 2 - side * 0.6, 0, 0] }),
    ]),
  ]),
  crossbow: () => merge([
    part(new BoxGeometry(0.07, 0.8, 0.09), palette.trunkDark, { at: [0, -0.72, 0.03] }),
    part(new BoxGeometry(0.8, 0.05, 0.05), palette.iron, { at: [0, -1.02, 0.06] }),
    ...[-1, 1].map((side) => part(new CylinderGeometry(0.007, 0.007, 0.5, 3), palette.sail, { at: [side * 0.2, -0.88, 0.08], rotate: [0, 0, side * 0.95] })),
    part(new BoxGeometry(0.03, 0.5, 0.03), palette.trunk, { at: [0, -0.92, 0.1] }),
  ]),
  speargun: () => merge([
    part(new BoxGeometry(0.07, 0.85, 0.08), palette.trunkDark, { at: [0, -0.78, 0.03] }),
    part(new CylinderGeometry(0.02, 0.02, 1.15, 5), palette.iron, { at: [0, -1, 0.1] }),
    part(new ConeGeometry(0.045, 0.16, 4), palette.iron, { at: [0, -1.64, 0.1], rotate: [Math.PI, 0, 0] }),
    part(new CylinderGeometry(0.07, 0.07, 0.07, 7), palette.thatch, { at: [0, -0.6, -0.05], rotate: [0, 0, Math.PI / 2] }),
  ]),
  harpoon: () => merge([
    part(new CylinderGeometry(0.028, 0.032, 1.9, 5), palette.trunkDark, { at: [0, -0.64, 0.1], rotate: [Math.PI / 2, 0, 0] }),
    part(new ConeGeometry(0.06, 0.34, 4), palette.iron, { at: [0, -0.64, 1.2], rotate: [Math.PI / 2, 0, 0] }),
    ...[-1, 1].map((side) => part(new BoxGeometry(0.03, 0.03, 0.2), palette.iron, { at: [side * 0.07, -0.64, 1.03], rotate: [0, side * -0.7, 0] })),
    part(new CylinderGeometry(0.075, 0.075, 0.16, 6), palette.thatch, { at: [0, -0.64, -0.55], rotate: [Math.PI / 2, 0, 0] }),
  ]),
  stone: () => meshy("stoneB", { at: [0, -0.78, 0.03], scale: 0.2 }),
};
/** Cięciwa łuku i strzała na niej. Obie połówki cięciwy odchylają się tak daleko, jak ciągnie je dłoń. */
function createString(mesh: (geometry: BufferGeometry) => Mesh) {
  const object = new Group(), halves = [-1, 1].map((side) => { const half = mesh(part(new CylinderGeometry(0.006, 0.006, 1, 3), palette.sail, { at: [0, 0.5, 0] })); half.position.set(0, -0.44, side * 0.8); object.add(half); return { half, side }; });
  const arrow = mesh(merge([
    part(new CylinderGeometry(0.01, 0.01, 0.76, 4), palette.straw, { at: [0, -0.38, 0] }), part(new ConeGeometry(0.028, 0.1, 4), palette.rockDark, { at: [0, -0.8, 0], rotate: [Math.PI, 0, 0] }),
    part(new BoxGeometry(0.07, 0.12, 0.006), palette.sail, { at: [0, -0.07, 0] }), part(new BoxGeometry(0.006, 0.12, 0.07), palette.sail, { at: [0, -0.07, 0] }),
  ]));
  object.add(arrow);
  return {
    object,
    /** `slide` to jak daleko za cięciwą jest jeszcze strzała, którą zakłada dłoń. */
    pull(draw: number | null, slide = 0, hum = 0) {
      const back = (draw ?? 0) * BOW.pull + hum;
      for (const { half, side } of halves) { half.scale.y = Math.hypot(0.8, back); half.rotation.x = Math.atan2(-side * 0.8, back); }
      arrow.visible = draw !== null;
      arrow.position.set(0, -0.44 + back + slide, 0);
    },
  };
}
/** Rzucana broń przy zamachu leży wzdłuż kierunku rzutu, a łuk i kusza patrzą na cel. */
export const thrown = new Set<string>(["spear", "stickSpear", "bambooSpear", "harpoon", "stone", "stick", "torch"]);
type Weapon = keyof typeof weapons;
/** Co postać trzyma tylko na czas pracy. */
type Prop = Job | "paddle" | "fishingRod" | "castNet" | "roast";
const isWeapon = (id: string): id is Weapon => Object.hasOwn(weapons, id);
/** Każda rzecz ma w dłoni swój kształt: broń i narzędzia powyżej, a reszta w `handheld.ts`. */
/** Układa rzecz płasko do przewieszenia przez plecy: najdłuższy bok pionowo, najcieńszy w głąb, a cięższy koniec u góry. */
function flatOnBack(geometry: BufferGeometry): BufferGeometry {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!, size = [max.x - min.x, max.y - min.y, max.z - min.z], order = [0, 1, 2].sort((a, b) => size[b]! - size[a]!), at = geometry.getAttribute("position"), middle = [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2];
  let weight = 0;
  for (let i = 0; i < at.count; i++) weight += at.getComponent(i, order[0]!) - middle[order[0]!]!;
  const up = [0, 1, 2].map((n) => (n === order[0] ? Math.sign(weight) || 1 : 0)), deep = [0, 1, 2].map((n) => (n === order[2] ? 1 : 0)), y = new Vector3(...(up as [number, number, number])), z = new Vector3(...(deep as [number, number, number])), x = y.clone().cross(z);
  const flat = geometry.translate(-middle[0]!, -middle[1]!, -middle[2]!).applyMatrix4(new Matrix4().makeBasis(x, y, z).transpose()).translate(0, 0, -size[order[2]!]! / 2);
  flat.computeBoundingBox();
  return flat;
}
/** Jak daleko od środka jest górny koniec rzeczy. */
function tipOf(shape: BufferGeometry): number {
  const at = shape.getAttribute("position");
  let top = 0;
  for (let i = 1; i < at.count; i++) if (at.getY(i) > at.getY(top)) top = i;
  return at.getX(top);
}
const inPalm = (id: ItemId) => (isWeapon(id) ? weapons[id]() : createHandheld(id, items[id].category === "food"));

let haloLook: SpriteMaterial | null = null;
/** Okrągła, miękka poświata: jasna w środku i niewidoczna na brzegu. Jedna na całą grę. */
function haloMaterial(): SpriteMaterial {
  if (haloLook) return haloLook;
  const size = 32, data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const away = Math.hypot((i % size) - 15.5, Math.floor(i / size) - 15.5) / 15.5, light = Math.max(0, 1 - away) ** 2.6;
    data.set([255 * light, 150 * light, 50 * light, 255], i * 4);
  }
  const map = new DataTexture(data, size, size);
  map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return (haloLook = new SpriteMaterial({ map, blending: AdditiveBlending, depthWrite: false, fog: false, opacity: 0.6, transparent: true }));
}
export type LightSource = "torch" | "flashlight";
/** Co nosi się w lewej ręce. */
type LeftThing = LightSource | "woodShield";

/** Co z ekwipunku nurka ma na sobie gracz. */
export interface DivingGear { fins: boolean }

export interface Castaway {
  group: Group;
  /** Podmienia prostą figurkę na model ze szkieletem. Do tego czasu (i gdyby plik się nie wczytał) widać figurkę. */
  embody(model: GLTF, scale: number, look: LookId): void;
  /** Układa model tak, jak stoi figurka. Wołane raz na klatkę, po wszystkich pozach. */
  settle(dt: number, still: boolean): void;
  /** Faza kroku. `null` oznacza, że postać stoi. */
  pose(stride: number | null): void;
  /** Pchanie: obie ręce przed sobą i tułów pochylony. Wołane po `pose`. */
  shove(haft: Haft, walked: number, way: readonly [number, number], going: number): void;
  /** Skradanie: ugięte nogi i pochylony tułów. */
  crouch(on: boolean): void;
  /** Skok: podkurczone nogi i ręce w górze. Wołane po `pose`, `rise` to prędkość w górę od 1 do -1. */
  vault(rise: number): void;
  /** Praca narzędziem: jeden zamach albo ruch piły, od 0 do 1. */
  swing(progress: number, job: Job): void;
  /** Pieczenie nad ogniem: jedzenie wisi `reach` metrów od dłoni. */
  roast(item: ItemId, reach: number, high: boolean, time: number): void;
  /** Wielkość płomienia pochodni w ręce. */
  burn(size: number): void;
  /** Wiosłowanie w dłubance, na siedząco. */
  paddle(time: number, rowing: boolean): void;
  /** Łowienie: patrz `fishingWith`. Wywoływane co klatkę po `pose`. */
  fish(tool: "fishingRod" | "castNet", phase: string, time: number, progress: number, pull: number, tug: number): void;
  /** Szczytówka wędki na mapie. */
  rodTip(into: Vector3): Vector3;
  /** Celowanie: naciąg od 0 do 1 i kąt w górę. Wołane po `pose` albo `swim`. */
  /** `ready` od 0 do 1: zakładanie następnej strzały na cięciwę. */
  aim(id: string, draw: number, up: number, ready?: number): void;
  /** Cios trzymaną bronią albo pięścią, od 0 do 1. */
  strike(progress: number): void;
  /** Co postać trzyma: światło w lewej ręce albo broń w prawej. Zgaszona pochodnia nie ma płomienia. */
  hold(id: ItemId | null, left: ItemId | null, lit: boolean): void;
  /** Pancerz na tułowiu i głowie. Czego nie ma w modelach, tego nie widać. */
  /** Duże narzędzie albo broń przewieszone przez plecy. */
  sling(id: ItemId | null): void;
  dress(worn: WornIds): void;
  /** Plecak na plecach: który z `packs`. */
  carry(kind: string | null): void;
  /** Pień albo tusza w obu rękach. */
  /** Pień, tusza albo pojemnik niesiony w obu rękach. */
  /** Krwawi, więc trzyma się za bok. */
  bleed(on: boolean): void;
  lug(load: ItemId | null, box?: StoreKind | null): void;
  /** Pływanie na powierzchni i pod wodą (`deep`). Postać leży w wodzie, ma puste ręce, a sprzęt nurka widać tylko tu. */
  swim(stride: number, moving: boolean, gear: DivingGear, deep: boolean): void;
  /** Praca rękami przy czymś, co leży nisko. Czas w sekundach. */
  tinker(time: number): void;
  /** Leży na plecach i oddycha. Czas w sekundach. */
  lie(time: number): void;
  /** Koniec nurkowania albo snu. */
  dryOff(): void;
  /**
   * Widok z oczu postaci, wołany po ustawieniu pozy: głowy i tułowia nie widać, a ręce są tam, gdzie sięga wzrok.
   * `spread` to odstęp rąk od środka ekranu, `pitch` pochylenie wzroku, a `rest` znaczy, że ręce nic teraz nie robią.
   */
  ownEyes(eyes: { spread: number; pitch: number; rest: boolean } | null): void;
  /** Koniec pracy: siekiera znika z ręki, a postać się prostuje. */
  relax(): void;
}

/** Prosta figurka. Jej ręce, nogi i tułów opisują każdą pozę, a model z Meshy (`skin.ts`) je naśladuje. */
export function createCastaway(): Castaway {
  const material = new MeshLambertMaterial({ vertexColors: true });
  const group = new Group(), body = new Group();
  const mesh = (geometry: BufferGeometry) => { const m = new Mesh(geometry, material); m.castShadow = false; return m; };
  let plate: (() => BufferGeometry[]) | null = null;
  const person = () => [
    part(new CylinderGeometry(0.24, 0.3, 0.72, 6), palette.shirt, { at: [0, 1.02, 0] }),
    part(new IcosahedronGeometry(0.27, 1), palette.skin, { at: [0, 1.62, 0] }),
    ...(plate?.() ?? []),
  ];
  // Plecak i pancerz są w tej samej siatce co tułów, więc nie kosztują dodatkowego rysowania.
  const bagged = () => merge([...person(), ...onBack()]);
  const onBack = (front?: number) => (bag !== null && bag in packs ? packs[bag as keyof typeof packs](front) : []);
  let bag: string | null = null, plain = merge(person()), loaded = bagged(), dressed = "", girdle = "", crouched = false, inside = false;
  const torso = mesh(plain);
  body.add(torso);
  const strawHat = () => merge([
    part(new CylinderGeometry(0.5, 0.54, 0.06, 8), palette.hat, { at: [0, 1.76, 0] }),
    part(new CylinderGeometry(0.26, 0.29, 0.1, 8), palette.hatBand, { at: [0, 1.82, 0] }),
    part(new CylinderGeometry(0.2, 0.26, 0.2, 8), palette.hat, { at: [0, 1.95, 0] }),
  ]);
  const hat = mesh(strawHat());
  // Włosy widać dopiero pod wodą, gdy nie ma kapelusza.
  const hair = mesh(merge([
    part(new IcosahedronGeometry(0.285, 1), palette.trunkDark, { at: [0, 1.68, -0.05], scale: [1, 0.86, 0.98] }),
    part(new IcosahedronGeometry(0.12, 0), palette.trunkDark, { at: [0.05, 1.9, -0.02] }),
  ]));
  hair.visible = false;
  const head = new Group().add(hat, hair);
  body.add(head);
  const limb = (x: number, y: number, length: number, radius: number, color: number) => {
    const pivot = new Group();
    pivot.position.set(x, y, 0);
    pivot.add(mesh(part(new CylinderGeometry(radius, radius * 0.85, length, 5), color, { at: [0, -length / 2, 0] })));
    body.add(pivot);
    return pivot;
  };
  const legs = [limb(-0.14, 0.7, 0.7, 0.12, palette.trousers), limb(0.14, 0.7, 0.7, 0.12, palette.trousers)];
  const arms = [limb(-0.33, 1.32, 0.62, 0.08, palette.skin), limb(0.33, 1.32, 0.62, 0.08, palette.skin)];
  const snorkel = mesh(merge([
    part(new BoxGeometry(0.4, 0.17, 0.14), palette.rubber, { at: [0, 1.68, 0.22] }),
    part(new BoxGeometry(0.32, 0.1, 0.04), palette.waterNear, { at: [0, 1.68, 0.3] }),
    part(new CylinderGeometry(0.035, 0.035, 0.62, 5), palette.fins, { at: [0.3, 1.86, 0.05], rotate: [-0.4, 0, 0] }),
  ])), tank = mesh(merge([
    part(new CylinderGeometry(0.15, 0.15, 0.62, 7), palette.tank, { at: [0, 1.08, -0.36] }),
    part(new CylinderGeometry(0.05, 0.05, 0.14, 5), palette.iron, { at: [0, 1.45, -0.36] }),
  ])), flippers = legs.map((leg) => {
    const flipper = mesh(part(new BoxGeometry(0.26, 0.5, 0.05), palette.fins, { at: [0, -0.92, 0.04] }));
    leg.add(flipper);
    return flipper;
  });
  head.add(snorkel);
  body.add(tank);
  const second = mesh(tank.geometry);
  second.position.x = 0.16;
  body.add(second);
  /** Maska, butle i płetwy, które gracz ma na sobie. Dwie butle wiszą obok siebie. */
  const wear = ({ face, back, spare, feet }: WornIds) => {
    snorkel.visible = face === "snorkel";
    tank.visible = back !== undefined;
    second.visible = spare !== undefined;
    tank.position.x = spare ? -0.16 : 0;
    for (const flipper of flippers) flipper.visible = feet === "fins";
  };
  wear({});
  // Narzędzie do pracy powstaje dopiero wtedy, gdy jest potrzebne.
  const makers = { paddle: createPaddle, axe: createHatchet, split: createHatchet, hammer: createMallet, saw: createSaw, pickaxe: createPick, crowbar: createCrowbar, sledge: () => createMallet(1.05), shovel: createSpade, drill: () => part(new CylinderGeometry(0.014, 0.024, 0.72, 5), palette.trunk, { at: [0, -0.64, 0.2], rotate: [Math.PI / 2, 0, 0] }), haul: () => part(new CylinderGeometry(0.02, 0.02, 0.2, 4), palette.hat, { at: [0, -0.64, 0], rotate: [Math.PI / 2, 0, 0] }), crank: () => part(new CylinderGeometry(0.022, 0.022, 0.18, 5), palette.trunk, { at: [0, -0.64, 0], rotate: [Math.PI / 2, 0, 0] }), fishingRod: createRod, castNet: createNetBundle, roast: () => part(new CylinderGeometry(0.018, 0.026, 1, 5), palette.trunk, { at: [0, 0, 0.42], rotate: [Math.PI / 2, 0, 0] }) } satisfies Record<Prop, () => BufferGeometry>, tools: Partial<Record<Prop, Mesh>> = {};
  let busyWith: Prop | null = null;
  const take = (job: Prop | null) => { busyWith = job; if (job && !tools[job]) { tools[job] = mesh(makers[job]()); inHand.add(tools[job]); } for (const [id, tool] of Object.entries(tools)) tool.visible = id === job; if (morsel) morsel.spin.visible = job === "roast"; };
  /** Ugięcie wędki w metrach na szczytówce. */
  let bent = 0, straight: Float32Array | null = null;
  const bendRod = (bend: number) => {
    const spots = tools.fishingRod!.geometry.getAttribute("position") as BufferAttribute;
    straight ??= Float32Array.from(spots.array);
    for (let i = 0; i < spots.count; i++) { const z = straight[i * 3 + 2]!, drop = rodBend(z, bend); spots.setY(i, straight[i * 3 + 1]! - drop); spots.setZ(i, z - drop * 0.3); }
    spots.needsUpdate = true;
  };
  // Wszystko, co postać trzyma, wisi w jednym miejscu: z oczu na ręce figurki, a z zewnątrz w dłoni modelu.
  const inHand = new Group(), inLight = new Group();
  arms[1]!.add(inHand);
  arms[0]!.add(inLight);
  // Pochodnia ma świecący płomień, więc składa się z dwóch siatek.
  const torchFire = new Mesh(createTorchFlame(), flameMaterial(false));
  torchFire.position.set(0, -0.66, 0.5);
  torchFire.rotation.x = Math.PI / 2;
  // Poświata wokół płomienia, którą widać też w dzień.
  const halo = new Sprite(haloMaterial());
  halo.position.y = 0.14;
  torchFire.add(halo);
  halo.scale.setScalar(1.5);
  const torch = new Group().add(mesh(meshy("torch", { at: [0, -0.66, -0.15], rotate: [Math.PI / 2, 0, 0], scale: 0.85 })), torchFire);
  const flashlight = new Group().add(mesh(part(new CylinderGeometry(0.06, 0.05, 0.36, 7), palette.armyDark, { at: [0, -0.72, 0], rotate: [0, 0, 0] })),
    new Mesh(part(new CylinderGeometry(0.075, 0.075, 0.05, 7), palette.flashlight, { at: [0, -0.92, 0] }), new MeshBasicMaterial({ vertexColors: true, fog: false })));
  // Tarcza z trzech desek: środek przed dłonią, a przód w stronę -y.
  const woodShield = new Group().add(mesh(merge([
    ...[-1, 0, 1].map((i) => part(new BoxGeometry(0.2, 0.05, i ? 0.62 : 0.76), i ? palette.plank : palette.plankLight, { at: [i * 0.205, -0.76 + Math.abs(i) * 0.03, 0], rotate: [0, 0, i * -0.16] })),
    ...[-0.2, 0.2].map((z) => part(new BoxGeometry(0.56, 0.035, 0.07), palette.trunkDark, { at: [0, -0.715, z] })),
    part(new CylinderGeometry(0.075, 0.095, 0.05, 7), palette.iron, { at: [0, -0.805, 0], rotate: [Math.PI, 0, 0] }),
  ])));
  const lights = { torch, flashlight, woodShield };
  const cord = createString(mesh);
  let held: ItemId | null = null, armed: { id: ItemId; mesh: Mesh } | null = null, wet = false;
  /** Zwykła rzecz w lewej ręce: owoc, patyk albo lina. */
  let spare: Mesh | null = null;
  /** Jedzenie nabite na patyk. */
  let morsel: { id: ItemId; spin: Group; mesh: Mesh } | null = null;
  const showHands = () => {
    for (const id of Object.keys(lights) as LeftThing[]) lights[id].visible = id === held && !wet && !busyWith;
    if (spare) spare.visible = !wet && !busyWith;
    // Harpun działa w wodzie, więc widać go także tam.
    if (armed) armed.mesh.visible = (!wet || armed.id === "harpoon" || armed.id === "speargun") && !busyWith;
  };
  for (const light of Object.values(lights)) { light.visible = false; inLight.add(light); }
  let lugging = false, throwing = false, sore = false;
  let inArms = "trunk", clasp = LUGGING;
  const loads: Partial<Record<string, BufferGeometry>> = {}, log = mesh(meshy("log", { scale: [1.9, 1.05, 1.05] }));
  loads.trunk = log.geometry;
  log.position.set(0, 0.98, 0.5);
  log.visible = false;
  body.add(log);
  group.add(body);

  // Od tego miejsca: model ze szkieletem.
  let act: ((going: number, hurry: number) => Move | null) | null = null;
  const bearing = (going: number, hurry: number) => { const id = lugging ? null : armed?.id ?? null; return lugging ? clasp : id ? carrying(id, going, hurry) : sore ? SORE : null; };
  let skin: Skin | null = null, stride: number | null = null, idle: readonly number[] = [0, 0], worn: { chest: string | null; cap: string | null } = { chest: null, cap: null };
  /** Buty widać tylko na modelu, bo figurka nie ma stóp. */
  const boots = [0, 1].map(() => { const boot = mesh(new BufferGeometry()); boot.visible = false; return boot; });
  const kit = mesh(new BufferGeometry()), topper = mesh(new BufferGeometry()), onSpine = mesh(new BufferGeometry());
  /** Rękawice na obu przedramionach, a potem spodnie: uda i łydki. */
  const sleeves = Array.from({ length: 6 }, (): { mesh: Mesh; limb: { from: V3; to: V3; wide: number } | null } => { const one = mesh(new BufferGeometry()); one.visible = false; return { mesh: one, limb: null }; });
  let covered: { hands: ItemId | null; legs: ItemId | null } = { hands: null, legs: null };
  let slung: ItemId | null = null;
  onSpine.visible = false;
  onSpine.position.set(0, 1.32, -0.24);
  /** Pancerz i plecak na modelu. Figurka jest krótsza i szersza od niego. */
  const outfit = () => {
    if (!skin) return;
    // Rękawy i nogawki idą wzdłuż kości, więc zginają się razem z ręką i nogą.
    sleeves.forEach((one, i) => {
      const id = i < 2 ? covered.hands : covered.legs, sew = id === null ? undefined : id in gloves ? gloves[id as keyof typeof gloves] : trousers[id as keyof typeof trousers];
      one.mesh.visible = sew !== undefined && one.limb !== null;
      if (!sew || !one.limb) return;
      one.mesh.geometry.dispose();
      one.mesh.geometry = merge(sew(one.limb.from, one.limb.to, i, one.limb.wide));
    });
    const plates = [...(plate?.() ?? []), ...(girdle in belts ? belts[girdle as keyof typeof belts]() : [])], load = !wet ? onBack(0.2) : [], cap = worn.cap !== null && worn.cap in caps ? caps[worn.cap as keyof typeof caps]() : [];
    for (const one of [kit, topper]) one.geometry.dispose();
    kit.visible = plates.length + load.length > 0;
    topper.visible = cap.length > 0;
    if (kit.visible) kit.geometry = fitted(merge([...plates, ...load]), [0.78, 0.8, 0.8], 0.78, 1.1);
    // Rzecz na plecach leży na wierzchu plecaka, a bez niego na samych plecach.
    if (kit.visible) { kit.geometry.computeBoundingBox(); onSpine.position.z = Math.min(-0.2, kit.geometry.boundingBox!.min.z) - 0.05; } else onSpine.position.z = -0.24;
    if (topper.visible) topper.geometry = fitted(merge(cap), [0.6, 0.6, 0.64], 1.72, 1.9, 0);
  };
  /** Woda i sen: plecak znika z pleców. */
  let paddling: Move["legs"];
  const soak = (on: boolean) => { if (wet !== on) { wet = on; outfit(); } };
  /** Figurka znika, a zostają jej ręce, bo trzymają broń i widać je z oczu. */
  const swap = () => {
    if (!skin) return;
    torso.visible = hat.visible = hair.visible = false;
    for (const leg of legs) leg.children[0]!.visible = false;
    for (const arm of arms) arm.children[0]!.visible = inside;
    skin.show(!inside);
    if (inside) {
      arms[1]!.add(inHand);
      // Obok łuku światło trzyma ta sama dłoń, trochę z boku.
      const beside = armed?.id === "bow" && held !== null;
      arms[beside ? 1 : 0]!.add(inLight);
      inLight.position.set(beside ? -0.16 : 0, 0, 0);
    } else {
      inLight.position.set(0, 0, 0);
      skin.tool.add(inHand); skin.other.add(inLight);
      if (armed) { armed.mesh.rotation.set(0, 0, 0); armed.mesh.position.set(0, 0, 0); }
    }
  };
  return {
    group,
    embody(model, scale, look) {
      const first = skin === null;
      skin?.drop();
      skin = createSkin(model, { group, body, legs, arms }, scale, look);
      // Z oczu widać ręce figurki, więc też mają kolor skóry tej postaci.
      for (const arm of arms) { const one = arm.children[0] as Mesh, was = one.geometry; one.geometry = part(was, skinOf(look)); }
      skin.chest.add(kit, tank, second, onSpine);
      skin.limbs.forEach(({ holder, ...limb }, i) => { holder.add(sleeves[i]!.mesh); sleeves[i]!.limb = limb; });
      skin.head.add(topper, snorkel);
      if (first) tank.geometry = second.geometry = fitted(tank.geometry, [0.9, 0.9, 0.86], 0.78, 1.09);
      if (first) snorkel.geometry = fitted(snorkel.geometry, [0.56, 0.56, 0.56], 1.68, 1.79, 0.03);
      // Płetwy leżą na stopach, a nie zwisają z nóg.
      flippers.forEach((flipper, i) => {
        flipper.geometry.dispose();
        flipper.geometry = part(new BoxGeometry(0.2, 0.04, 0.5), palette.fins, { at: [i ? 0.15 : -0.15, 0.04, 0.3] });
        skin!.feet[i]!.add(flipper);
      });
      boots.forEach((boot, i) => skin!.feet[i]!.add(boot));
      log.position.y = 1.1;
      outfit();
      swap();
    },
    settle(dt, still) {
      if (!skin) return;
      swap();
      if (inside) return;
      skin.follow({ stride, crouched, afloat: wet, swinging: arms.map((arm, i) => Math.abs(arm.rotation.x - idle[i]!) < 1e-6 && arm.rotation.z === 0), move: act && ((going, hurry) => { const move = act!(going, hurry); return held && !wet && !busyWith && !lugging && !throwing ? withLeft(move, held, going, hurry) : move; }), legs: wet ? paddling : undefined, still }, dt);
    },
    sling(id) {
      if (slung === id) return;
      slung = id;
      onSpine.visible = id !== null;
      if (!id) return;
      onSpine.geometry.dispose();
      const shape = flatOnBack(inPalm(id)), { max } = shape.boundingBox!;
      // Napięta cięciwa: od końca do końca łuku.
      onSpine.geometry = id === "bow" ? merge([shape, part(new BoxGeometry(0.012, max.y * 1.96, 0.012), palette.foam, { at: [tipOf(shape), 0, -0.02] })]) : shape;
      // Długa włócznia wisi bardziej pionowo, żeby nie ciągnęła się po ziemi.
      onSpine.rotation.z = max.y > 0.8 ? -0.42 : -0.62;
    },
    dress(ids) {
      const { body: chest = null, head: cap = null, feet = null } = ids, now = JSON.stringify(ids);
      if (dressed === now) return;
      dressed = now;
      wear(ids);
      girdle = ids.waist ?? "";
      covered = { hands: ids.hands ?? null, legs: ids.legs ?? null };
      boots.forEach((boot, i) => {
        boot.visible = feet !== null && feet in shoes;
        if (!boot.visible) return;
        boot.geometry.dispose();
        boot.geometry = merge(shoes[feet as keyof typeof shoes](i ? 1 : -1));
      });
      const full = torso.geometry === loaded;
      for (const old of [plain, loaded, hat.geometry]) old.dispose();
      plate = chest !== null && chest in vests ? vests[chest as keyof typeof vests] : null;
      plain = merge(person());
      loaded = bagged();
      torso.geometry = full ? loaded : plain;
      hat.geometry = cap !== null && cap in caps ? merge(caps[cap as keyof typeof caps]()) : strawHat();
      worn = { chest, cap };
      outfit();
    },
    bleed(on) { sore = on; },
    lug(load, box = null) {
      lugging = log.visible = load !== null || box !== null;
      const id = box ? `box:${box}` : load;
      if (!id || id === inArms) return;
      inArms = id;
      clasp = LUGGING;
      log.position.set(0, 0.98, 0.5);
      log.rotation.y = 0;
      if (box) {
        const shape = (loads[id] ??= storeModels[box]());
        shape.computeBoundingBox();
        const { min, max } = shape.boundingBox!, size = { x: max.x - min.x, z: max.z - min.z }, long = size.z > size.x, wide = Math.max(size.x, size.z), deep = Math.min(size.x, size.z), hands = Math.min(0.46, wide / 2);
        log.geometry = shape;
        // Pojemnik opiera się o brzuch, dłuższym bokiem w poprzek, a dłonie trzymają go z boków od spodu.
        log.rotation.y = long ? Math.PI / 2 : 0;
        log.position.set(0, 0.84, 0.2 + deep / 2);
        clasp = { ...LUGGING, grip: [-hands, 0.96, 0.2 + deep * 0.4], free: [hands, 0.96, 0.2 + deep * 0.4], lean: -0.14 };
        return;
      }
      if (!load) return;
      log.geometry = (loads[load] ??= isCarcass(load) ? createLoad(load) : meshy("log", { scale: [1.9, 1.05, 1.05] }));
    },
    carry(kind) {
      if (bag === kind) return;
      bag = kind;
      loaded.dispose();
      loaded = bagged();
      if (!wet) torso.geometry = kind ? loaded : plain;
      outfit();
    },
    hold(id, left, lit) {
      if (held !== left) {
        if (spare) { inLight.remove(spare); spare.geometry.dispose(); spare = null; }
        if (left && !(left in lights)) inLight.add(spare = mesh(inPalm(left)));
      }
      held = left;
      for (const light of Object.values(lights)) if (light.children[1]) light.children[1].visible = lit;
      if (armed?.id !== id) {
        if (armed) { inHand.remove(armed.mesh); armed.mesh.geometry.dispose(); }
        armed = id ? { id, mesh: mesh(inPalm(id)) } : null;
        if (armed) inHand.add(armed.mesh);
        if (id === "bow") { cord.pull(null); armed!.mesh.add(cord.object); }
      }
      showHands();
      if (!wet) for (const arm of arms) arm.rotation.x = 0;
    },
    aim(id, draw, up, ready = 1) {
      const standing = stride === null && !wet;
      // Pochodnię rzuca prawa ręka.
      if (id === "torch" && !throwing) { throwing = true; inHand.add(torch); }
      act = () => aimingWith(id, draw, up, standing, ready);
      if (id === "bow") {
        // Po strzale cięciwa drga, a strzała pojawia się dopiero z dłonią, która ją niesie.
        const lying = ready >= 1, near = Math.min(1, (ready - BOW.nocked) / (1 - BOW.nocked));
        if (lying) cord.pull(1 - (1 - draw) ** 1.6);
        else if (near > 0) cord.pull(0, (1 - near) * 0.3);
        else cord.pull(null, 0, Math.cos(ready * 60) * Math.max(0, 1 - ready / 0.4) * 0.12);
      }
      if (!thrown.has(id)) {
        // Lewa ręka ciągnie cięciwę do tyłu albo podtrzymuje kuszę.
        arms[1]!.rotation.set(-1.52, 0, 0);
        // Łuk trochę pochylony w bok, żeby nie chował się za postacią.
        if (armed) armed.mesh.rotation.y = id === "bow" ? 0.45 : 0;
        arms[0]!.rotation.set(-1.45 - draw * 0.15, 0, id === "bow" ? 0.55 - draw * 0.25 : 0.6);
        return;
      }
      const lift = -1.9 - draw * 0.9;
      arms[1]!.rotation.set(lift, 0, 0);
      arms[0]!.rotation.set(-1.3, 0, 0);
      // Broń obraca się w dłoni, więc przy każdym zamachu celuje do przodu.
      if (armed && id !== "stone" && id !== "stick" && id !== "sharpStick") {
        armed.mesh.rotation.x = -lift;
        armed.mesh.position.set(0, -0.64 + 0.64 * Math.cos(lift), -0.64 * Math.sin(lift));
      }
    },
    strike(progress) {
      const id = armed?.id ?? null;
      if (progress < 1 && !wet) act = () => striking(id, progress);
      const lift = progress < 0.35 ? progress / 0.35 : 1 - (progress - 0.35) / 0.65;
      arms[1]!.rotation.x = -0.9 - lift * 1.5;
      body.rotation.x = 0.22 * (1 - lift);
      if (progress >= 1) body.rotation.x = 0;
    },
    swing(progress, job) {
      if (busyWith !== job) take(job);
      stride = null;
      act = () => working(job, progress);
      showHands();
      // Wolny zamach w górę i szybkie uderzenie w dół.
      const lift = progress < 0.65 ? progress / 0.65 : 1 - (progress - 0.65) / 0.35;
      arms[1]!.rotation.x = -0.7 - lift * 1.9;
      arms[0]!.rotation.x = -0.5 - lift * 0.8;
      body.rotation.x = 0.2 - lift * 0.3;
    },
    fish(tool, phase, time, progress, pull, tug) {
      // Wędka gnie się do wody: przy skubnięciu ledwo drgnie, przy braniu wygina się w łuk.
      const want = phase === "bite" ? 0.5 + Math.sin(time * 13) * 0.07 : phase === "nibble" ? Math.max(0, Math.sin(time * 15)) * 0.2 : phase === "reel" ? 0.32 + pull * 0.25 + tug * 0.3 : phase === "land" ? 0.4 * (1 - progress) : 0.03;
      bent += (want - bent) * 0.35;
      stride = null;
      if (busyWith !== tool) take(tool);
      if (tool === "fishingRod") bendRod(bent);
      act = () => fishingWith(tool, phase, time, progress, pull, tug);
      showHands();
      // Rzucona sieć jest już w wodzie.
      if (tool === "castNet") tools.castNet!.visible = !(phase === "haul" || (phase === "cast" && progress >= RELEASE));
      const back = phase === "cast" ? Math.max(0, 1 - Math.abs(progress - 0.38) / 0.3) : phase === "reel" ? (0.5 - Math.cos(time * 3.4) * 0.5) * pull * 0.4 : phase === "land" ? 0.5 : 0;
      arms[1]!.rotation.set(tool === "castNet" ? -1.1 - back * 0.5 + Math.sin(time * 4) * 0.08 : -0.95 - back * 1.3 + tug * 0.35, 0, 0);
      arms[0]!.rotation.set(-1 - back * 0.3 - Math.sin(time * 4) * 0.08, 0, 0.3);
    },
    burn(size) { torchFire.scale.setScalar(0.35 + 0.65 * size); },
    paddle(time, rowing) {
      stride = null;
      if (busyWith !== "paddle") take("paddle");
      act = () => oaring(time, rowing);
      showHands();
      const pull = rowing ? Math.cos(time * 3.6) : 0;
      arms[1]!.rotation.set(-0.9 - pull * 0.4, 0, 0);
      arms[0]!.rotation.set(-1.2 - pull * 0.3, 0, 0.3);
    },
    roast(item, reach, high, time) {
      stride = null;
      if (busyWith !== "roast") take("roast");
      act = () => roasting(time, high);
      showHands();
      const stick = tools.roast!;
      stick.position.y = -0.64;
      stick.scale.z = reach / 0.9;
      if (!morsel || morsel.id !== item) {
        if (morsel) { inHand.remove(morsel.spin); morsel.mesh.geometry.dispose(); }
        // Środek jedzenia jest na patyku, więc obraca się razem z nim.
        const shape = createHandheld(item, true), spin = new Group();
        shape.computeBoundingBox();
        const { min, max } = shape.boundingBox!;
        shape.translate(-(min.x + max.x) / 2, -(min.y + max.y) / 2, -(min.z + max.z) / 2);
        spin.add(mesh(shape));
        inHand.add(spin);
        morsel = { id: item, spin, mesh: spin.children[0] as Mesh };
      }
      morsel.spin.visible = true;
      morsel.spin.scale.setScalar(1.45);
      morsel.spin.position.set(0, -0.64, reach);
      morsel.spin.rotation.z = Math.sin(time * 0.9) * 1.3;
      arms[1]!.rotation.set(-1.05, 0, 0);
      arms[0]!.rotation.set(-0.5, 0, 0);
    },
    rodTip: (into) => inHand.localToWorld(into.set(0, -0.64 - rodBend(ROD - 0.05, bent), ROD - 0.05 - bent * 0.3)),
    tinker(time) {
      stride = null;
      act = () => tinkering(time);
      take(null);
      // Lekki przysiad, tułów pochylony, a ręce pracują na zmianę.
      body.rotation.x = 0.55;
      body.position.y = -0.1;
      legs[0]!.rotation.x = -0.75; legs[1]!.rotation.x = -0.35;
      arms[0]!.rotation.x = -1.15 + Math.sin(time * 9) * 0.3;
      arms[1]!.rotation.x = -1.15 - Math.sin(time * 9) * 0.3;
    },
    lie(time) {
      stride = null;
      act = () => sleeping(time);
      take(null);
      hat.visible = false;
      hair.visible = true;
      soak(true);
      showHands();
      torso.geometry = plain;
      body.rotation.x = 0;
      body.position.y = 0;
      const breath = Math.sin(time * 1.7);
      torso.scale.z = 1 + breath * 0.05;
      legs[0]!.rotation.x = -1.1; legs[1]!.rotation.x = -1.3;
      arms[0]!.rotation.set(-1.4, 0, 0.3);
      arms[1]!.rotation.set(-1.2 - breath * 0.04, 0, -0.3);
    },
    relax() {
      act = bearing;
      take(null);
      body.rotation.x = 0;
      body.position.y = 0;
      showHands();
    },
    swim(phase, moving, gear, deep) {
      stride = null;
      hat.visible = false;
      soak(true);
      showHands();
      // Pod wodą na plecach jest miejsce na butlę.
      torso.geometry = plain;
      hair.visible = true;
      body.position.y = 0;
      const stroke = !moving ? (deep ? "hover" : "tread") : !deep ? "crawl" : gear.fins ? "fins" : "frog", move = swimming(stroke, phase);
      paddling = move.legs;
      act = () => move;
      // Z oczu widać ręce figurki: wyciągnięte do przodu i zagarniające wodę na boki.
      const wave = Math.sin((phase / STROKE) * Math.PI * 2), reach = moving ? -2.3 + wave * 0.6 : -0.5, spread = moving ? 0.35 + wave * 0.35 : 0.95 + wave * 0.25;
      legs[0]!.rotation.x = wave * 0.45; legs[1]!.rotation.x = -wave * 0.45;
      arms[0]!.rotation.set(!deep && moving ? -1.7 + wave * 1.1 : reach, 0, -spread);
      arms[1]!.rotation.set(!deep && moving ? -1.7 - wave * 1.1 : reach, 0, spread);
    },
    dryOff() {
      torso.scale.z = 1;
      hat.visible = true;
      soak(false);
      showHands();
      torso.geometry = bag ? loaded : plain;
      hair.visible = false;
      for (const arm of arms) arm.rotation.set(0, 0, 0);
    },
    pose(phase) {
      stride = phase;
      act = bearing;
      if (throwing) { throwing = false; inLight.add(torch); }
      if (armed?.id === "bow") cord.pull(null);
      const swing = stride === null ? 0 : Math.sin(stride) * 0.75;
      if (armed && (armed.mesh.rotation.x !== 0 || armed.mesh.rotation.y !== 0)) { armed.mesh.rotation.set(0, 0, 0); armed.mesh.position.set(0, 0, 0); }
      arms[0]!.rotation.z = arms[1]!.rotation.z = 0;
      legs[0]!.rotation.x = swing; legs[1]!.rotation.x = -swing;
      arms[0]!.rotation.x = -swing; arms[1]!.rotation.x = swing;
      idle = [-swing, swing];
      if (held) arms[0]!.rotation.x = -1.25 + swing * 0.12;
      if (armed) arms[1]!.rotation.x = -1.2 + swing * 0.1;
      if (lugging) for (const [i, arm] of arms.entries()) arm.rotation.set(-1, 0, i ? 0.12 : -0.12);
      body.position.y = stride === null ? 0 : Math.abs(Math.cos(stride)) * 0.1;
      if (!crouched) return;
      legs[0]!.rotation.x = swing * 0.4 - 0.95; legs[1]!.rotation.x = -swing * 0.4 + 0.25;
      body.position.y = -0.2;
      body.rotation.x = 0.42;
    },
    vault(rise) {
      stride = null;
      legs[0]!.rotation.x = -0.75 - rise * 0.35; legs[1]!.rotation.x = 0.25 + rise * 0.3;
      body.position.y = 0;
      // Zajęta ręka zostaje przy swojej rzeczy, a wolna wymachuje.
      if (!held) arms[0]!.rotation.set(-0.9 - rise * 0.5, 0, -0.35);
      if (!armed) arms[1]!.rotation.set(-0.5 - rise * 0.3, 0, 0.45);
    },
    shove(haft, walked, way, going) {
      const move = hauling(haft, walked, way, going);
      // Kroki liczy ta poza, a nie zwykły chód.
      stride = null;
      body.position.y = 0;
      act = () => move;
      for (const arm of arms) arm.rotation.set(-1.35, 0, 0);
      body.rotation.x = 0.3;
      if (armed) armed.mesh.visible = false;
    },
    ownEyes(eyes) {
      const on = eyes !== null;
      if (on !== inside) {
        inside = on;
        head.visible = torso.visible = !on;
        tank.position.y = on ? -9 : 0;
        for (const leg of legs) leg.visible = !on;
        arms.forEach((arm, i) => { arm.position.set(i ? 0.33 : -0.33, 1.32, 0); arm.scale.setScalar(on ? 0.62 : 1); });
      }
      if (!eyes) return;
      body.rotation.x = body.position.y = 0;
      arms.forEach((arm, i) => {
        // Pusta ręka zwisa poza kadrem, a trzymaną rzecz widać z boku.
        if (eyes.rest) arm.rotation.set(lugging || (i ? armed : held) ? arm.rotation.x + 0.12 : 0, 0, 0);
        // Z oczu broń jest po prawej stronie ekranu, a światło po lewej.
        arm.position.set((i ? -1 : 1) * eyes.spread, 1.3 - Math.sin(eyes.pitch) * 0.3, 0.34);
        arm.rotation.z *= -1;
        arm.rotation.x += eyes.pitch * 0.9;
      });
    },
    crouch(on) {
      crouched = on;
      if (!on) body.rotation.x = 0;
    },
  };
}
