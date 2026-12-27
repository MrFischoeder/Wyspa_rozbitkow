import { createBoltedPlate, createCrateDoor, createCrateFrame, createCratePlate, createHangingWire, createTornPlate } from "../models/crates";
import { createFallenLeaf, createMooncaps, createTreeFungus } from "../models/plants";
import { createArmourStand, createCompassCase, createSewingBox, createMapCase, createFirstAidBox, createVestCase } from "../models/armour";
import { createSack } from "../models/packs";
import { createCamp, createHeartSafe, createLetter, createOldBook, createReport, createSeismograph, createStationLog, createStoryCase, createTablet } from "../models/story";
import { createCableDrum, createKeyStand, createNest } from "../models/machines";
import { BufferAttribute, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Vector3, type BufferGeometry } from "three";
import { createBoulder, createChest, createClayPit, createCoconut, createDriftwood, createWashedPlank, createStickPile, createFishSchool, createRock, createFarRock, createFarSpire, createClam, createShell, createSpire, createStone, createWreck } from "../models/objects";
import { createBamboo, createAgave, createAloe, createForageBush, createMint, createMushrooms, createPlantain, createGourdVine, createGuaco, createCornPlant, createPotatoPlant, createBananaPlant, createMangoTree, createPineapple, createBerryBush, createBush, createFallenPalm, createReeds, createResinStump, createRubberTree, createFarRubberTree, createFarPalm, createFarTree, createMidTree, createFlowers, createGrass, createJungleTree, createFiberPlant, createLeafPlant, createMahogany, createPalm, createStump, createVine } from "../models/plants";
import { createAltar, createBarrel, createBones, createBrokenFloor, createCannon, createCaveMouth, createBatteryBox, createCrate, createDartTrap, createLocker, createMotor, createMine, createPipes, createSpider, createStalagmite, createStalactite, createCaveRock, createStatue, createStrongbox, createTar, createUrn } from "../models/sites";
import { createConsole, createWiring, createWreckPanel, createWreckRadio, createWreckCompressor, createFuelCan, createFuelDrum, createOilSeep, createWashedCan, createWreckEngine, createScrapPile, createToolbox, createContainer, createFreighter, createPlane, createShip, createShipBox, createSuitcase } from "../models/hulks";
import { createRuinModel } from "../models/ruins";
import { createVillageFlames } from "../models/village";
import { createSailRoll } from "../models/boats";
import { createGirder } from "../models/stores";
import { createAirRack, createBuoy, createCoral, createDivingGear, createFunnel, createGoldChest, createSeaLocker, createKelp, createMast, createTimber, createGrouper, createSeaBoulder, createOctopus, createReefRock, createSeaFan, createSeaGrass, createStarfish, createTubeSponge, createUrchin } from "../models/sea";
import { TRUNK, VINE_ARM } from "./boughs";
import type { FieldItem, ItemKind } from "./fieldItems";
import type { Point } from "./hex";
import { PALMS } from "./finds";
import { treeKinds } from "../game/data/nodes";
import { createAcacia, createBulrush, createDeadTree, createLilyPads, createFarAcacia, createFarDeadTree, createFarMangrove, createFarMushroom, createFarCopal, createGiantMushroom, createGlowcap, createMangrove, createFallenObsidian, createObsidianRock, createOreVein, createCopal, createVent } from "../models/biomes";
import { createMoai, createTiki } from "../models/statues";
import { createHangingSnake, createSnake } from "../models/snakes";
import { palette } from "./palette";

export interface Model { near: BufferGeometry; /** Między `close` a `middle` metrów. */ mid?: BufferGeometry; middle?: number; far?: BufferGeometry; /** Dalej niż tyle metrów rzecz znika. */ range: number; /** Jeszcze prostszy, na horyzont. */ distant?: BufferGeometry; /** Do tylu metrów widać pełny model, zamiast `NEAR`. */ close?: number }

/** Podnosi koronę: pień do wysokości `base` się wydłuża, a wszystko wyżej jedzie w górę o `by`. */
function raised(geometry: BufferGeometry, base: number, by: number): BufferGeometry {
  const at = geometry.getAttribute("position");
  for (let i = 0; i < at.count; i++) at.setY(i, at.getY(i) + by * Math.min(1, Math.max(0, at.getY(i) / base)));
  return geometry;
}

/** Bliżej rysujemy pełne modele, dalej uproszczone. */
export const NEAR = 55;
/** Bliżej niż tyle metrów rzecz może rzucać cień w kadr, nawet gdy sama jest poza nim. */
export const SHADED = 40;
/** Te są za małe albo za płaskie, żeby ich cień było widać. */
export const shadowless: ReadonlySet<ItemKind> = new Set(["grass", "bulrush", "lilyPads", "fallenFrond", "flowers", "leafPlant", "berryBush", "redBerryBush", "wolfBerryBush", "mintPatch", "plantainPatch", "gourdVine", "boleteRing", "amanitaRing", "treeFungus", "mooncapRing", "stalactite", "caveRock", "vent", "resinStump", "treeSnake", "kelp", "coral", "seaFan", "tubeSponge", "seaGrass", "starfish", "urchin", "shell", "stone", "coconut", "snake", "fish", "urn", "crate", "batteryBox", "suitcase", "stickPile", "fiberPlant", "reedBed", "clayPit", "pineapplePlant", "wildPotato", "wildCorn", "toolbox", "scrapPile", "plating", "fuelCan", "washedCan", "oilSeep", "wiring", "console", "wreckRadio", "wreckPanel", "tornPlate", "hangingWire", "shipBox"]);

/** Modele powstają dopiero, gdy na mapie jest dana rzecz. */
export const itemModels: Record<ItemKind, () => Model[]> = {
  palm: () => PALMS.map((p) => ({ near: createPalm(p), far: createFarPalm(p), distant: createFarPalm(p, 4), range: Infinity, close: 34 })),
  // Oba rodzaje mają wspólny model średni i daleki, więc rysują się razem.
  tree: () => { const mid = createMidTree({ height: TRUNK }), far = createFarTree({ height: TRUNK }), distant = createFarTree({ height: TRUNK }, true); return ([0, 1] as const).map((kind) => ({ near: createJungleTree({ height: TRUNK, kind }), mid, middle: 90, far, distant, range: Infinity, close: 36 })); },
  acacia: () => [{ near: raised(createAcacia({ seed: 41 }), 1, 0.75), far: raised(createFarAcacia(), 1, 0.75), range: Infinity }],
  mangrove: () => [{ near: raised(createMangrove({ seed: 42 }), 1.5, 0.7), far: raised(createFarMangrove(), 1.5, 0.7), range: Infinity }],
  copal: () => [{ near: raised(createCopal({ seed: 43 }), 1, 0.4), far: raised(createFarCopal(), 1, 0.4), range: Infinity }],
  deadTree: () => [{ near: createDeadTree({ seed: 44 }), far: createFarDeadTree(), range: 500 }],
  giantMushroom: () => [0, 1].map((look) => ({ near: createGiantMushroom({ seed: 45 + look, look }), far: createFarMushroom(look), range: Infinity })),
  fallenObsidian: () => [{ near: createFallenObsidian(), range: 90 }],
  obsidianRock: () => [{ near: createObsidianRock({ seed: 47 }), range: 160 }],
  oreVein: () => [{ near: createOreVein({ seed: 48 }), range: 160 }],
  glowcap: () => [{ near: createGlowcap({ seed: 49 }), range: 120 }],
  vent: () => [{ near: createVent({ seed: 50 }), range: 90 }],
  lava: () => [],
  mahogany: () => [{ near: createMahogany({ height: 3.9 }), range: Infinity }],
  sailRoll: () => [{ near: createSailRoll(), range: 60 }],
  bush: () => [{ near: createBush({ seed: 7 }), range: 130 }],
  grass: () => ([0, 1, 2] as const).map((kind) => ({ near: createGrass({ kind }), range: 48 })),
  rock: () => ([0, 1] as const).map((kind) => ({ near: createRock({ kind }), far: createFarRock(), range: Infinity })),
  spire: () => [{ near: createSpire({ height: 2.6 }), far: createFarSpire({ height: 2.6 }), range: Infinity, close: 50 }],
  rubberTree: () => [{ near: createRubberTree({ height: TRUNK }), far: createFarRubberTree({ height: TRUNK }), range: 260 }],
  washedPlank: () => [{ near: createWashedPlank(), range: 110 }],
  driftwood: () => [{ near: createDriftwood({ seed: 12 }), range: 120 }],
  stone: () => ([0, 1] as const).map((kind) => ({ near: createStone({ kind }), range: 60 })),
  shell: () => [{ near: createShell(), range: 60 }],
  clam: () => [{ near: createClam(), range: 45 }],
  coconut: () => [{ near: createCoconut(), range: 60 }],
  berryBush: () => [{ near: createBerryBush({ seed: 14 }), range: 110 }],
  leafPlant: () => [{ near: createLeafPlant({ seed: 15 }), range: 90 }],
  fallenFrond: () => [{ near: createFallenLeaf(), range: 70 }],
  stickPile: () => [{ near: createStickPile({ seed: 23 }), range: 80 }],
  fiberPlant: () => [{ near: createFiberPlant({ seed: 24 }), range: 90 }],
  vestCase: () => [{ near: createVestCase(), range: 60 }],
  armourStand: () => [{ near: createArmourStand(), range: 60 }],
  oldSack: () => [{ near: createSack(), range: 60 }],
  aloePlant: () => [{ near: createAloe({ seed: 31 }), range: 90 }],
  redBerryBush: () => [{ near: createForageBush({ seed: 41, berry: palette.toadRed }), range: 60 }],
  wolfBerryBush: () => [{ near: createForageBush({ seed: 43, berry: palette.wolfBerry }), range: 60 }],
  mintPatch: () => [{ near: createMint({ seed: 45 }), range: 50 }],
  gourdVine: () => [{ near: createGourdVine({ seed: 53 }), range: 80 }],
  plantainPatch: () => [{ near: createPlantain({ seed: 47 }), range: 50 }],
  boleteRing: () => [{ near: createMushrooms({ seed: 49 }), range: 50 }],
  amanitaRing: () => [{ near: createMushrooms({ seed: 51, toad: true }), range: 50 }],
  treeFungus: () => [{ near: createTreeFungus({ seed: 55 }), range: 60 }],
  mooncapRing: () => [{ near: createMooncaps({ seed: 57 }), range: 60 }],
  guacoPlant: () => [{ near: createGuaco({ seed: 33 }), range: 90 }],
  sewingBox: () => [{ near: createSewingBox(), range: 70 }],
  firstAidBox: () => [{ near: createFirstAidBox(), range: 70 }],
  mapCase: () => [{ near: createMapCase(), range: 60 }],
  compassCase: () => [{ near: createCompassCase(), range: 60 }],
  agavePlant: () => [{ near: createAgave({ seed: 27 }), range: 110 }],
  bambooClump: () => [{ near: createBamboo({ seed: 25 }), range: 170 }],
  reedBed: () => [{ near: createReeds({ seed: 26 }), range: 100 }],
  fallenLog: () => [{ near: createFallenPalm({ seed: 27 }), range: 120 }],
  resinStump: () => [{ near: createResinStump({ seed: 28 }), range: 110 }],
  clayPit: () => [{ near: createClayPit({ seed: 29 }), range: 90 }],
  boulder: () => [{ near: createBoulder(), range: 130 }],
  bananaPlant: () => [{ near: createBananaPlant({ seed: 31 }), range: 130 }],
  mangoTree: () => [{ near: createMangoTree({ seed: 32 }), range: 130 }],
  pineapplePlant: () => [{ near: createPineapple({ seed: 33 }), range: 80 }],
  wildPotato: () => [{ near: createPotatoPlant({ seed: 34 }), range: 80 }],
  wildCorn: () => [{ near: createCornPlant({ seed: 35 }), range: 100 }],
  toolbox: () => [{ near: createToolbox(), range: 90 }],
  scrapPile: () => [{ near: createScrapPile({ seed: 36 }), range: 90 }],
  plating: () => [{ near: createBoltedPlate(), range: 90 }],
  bulrush: () => [0, 1].map((look) => ({ near: createBulrush({ seed: 61 + look }), range: 95 })),
  lilyPads: () => [0, 1].map((look) => ({ near: createLilyPads({ seed: 63 + look, bloom: look === 1 }), range: 85 })),
  tiki: () => [{ near: createTiki(), range: 220 }],
  moai: () => [{ near: createMoai(), range: 220 }],
  oilSeep: () => [{ near: createOilSeep(), range: 110 }],
  washedCan: () => [{ near: createWashedCan(), range: 80 }],
  fuelDrum: () => [{ near: createFuelDrum(), range: 80 }],
  fuelCan: () => [{ near: createFuelCan(), range: 80 }],
  wreckEngine: () => [{ near: createWreckEngine(), range: 90 }],
  mastPart: () => [{ near: createGirder(), range: 160 }],
  wiring: () => [{ near: createWiring(), range: 70 }],
  console: () => [{ near: createConsole(), range: 80 }],
  wreckPanel: () => [{ near: createWreckPanel(), range: 90 }],
  wreckCompressor: () => [{ near: createWreckCompressor(), range: 80 }],
  wreckRadio: () => [{ near: createWreckRadio(), range: 70 }],
  vine: () => [{ near: createVine(VINE_ARM), range: 85 }],
  fish: () => [{ near: createFishSchool({ seed: 16 }), range: 110 }],
  snake: () => [{ near: createSnake(), range: 60 }],
  treeSnake: () => [{ near: createHangingSnake(VINE_ARM), range: 60 }],
  flowers: () => [{ near: createFlowers({ seed: 9 }), range: 50 }],
  // Brzeg jeziorka to samo miejsce do picia, bez modelu.
  water: () => [],
  chest: () => [{ near: createChest(), range: 200 }],
  wreck: () => [{ near: createWreck(), range: Infinity }],
  cave: () => [{ near: createCaveMouth(), range: Infinity }],
  temple: () => [{ near: createRuinModel("temple"), range: Infinity }],
  fort: () => [{ near: createRuinModel("fort"), range: Infinity }],
  bunker: () => [{ near: createRuinModel("bunker"), range: Infinity }],
  villageFire: () => [{ near: createVillageFlames(), range: 260 }],
  village: () => [{ near: createRuinModel("village"), range: Infinity }],
  station: () => [{ near: createRuinModel("station"), range: Infinity }],
  seismograph: () => [{ near: createSeismograph(), range: 60 }],
  stationLog: () => [{ near: createStationLog(), range: 60 }],
  tar: () => [{ near: createTar(), range: 60 }],
  urn: () => [{ near: createUrn(), range: 60 }],
  altar: () => [{ near: createAltar(), range: 60 }],
  barrel: () => [{ near: createBarrel(), range: 60 }],
  strongbox: () => [{ near: createStrongbox(), range: 60 }],
  crate: () => [{ near: createCrate(), range: 60 }],
  helenaCase: () => [{ near: createStoryCase(), range: 90 }],
  fieldNotes: () => [{ near: createCamp(), range: 160 }],
  tablet: () => [{ near: createTablet(), range: 45 }],
  friarBook: () => [{ near: createOldBook(), range: 45 }],
  letter: () => [{ near: createLetter(), range: 45 }],
  report: () => [{ near: createReport(), range: 45 }],
  heartSafe: () => [{ near: createHeartSafe(), range: 45 }],
  nest: () => [{ near: createNest(null), range: 45 }],
  ironKey: () => [{ near: createNest(palette.concrete), range: 45 }],
  captainKey: () => [{ near: createKeyStand(palette.gold), range: 45 }],
  cableDrum: () => [{ near: createCableDrum(), range: 45 }],
  batteryBox: () => [{ near: createBatteryBox(), range: 40 }],
  locker: () => [{ near: createLocker(), range: 60 }],
  motor: () => [{ near: createMotor(), range: 60 }],
  plane: () => [{ near: createPlane(), range: 420 }],
  ship: () => [{ near: createShip(), range: 900 }],
  freighter: () => [{ near: createFreighter(), range: 1200 }],
  container: () => [{ near: createContainer(), range: 420 }],
  hull: () => [],
  crateWall: () => [],
  seaCrate: () => [{ near: createCrateFrame(), range: 330 }],
  cratePlate: () => [{ near: createCratePlate(), range: 330 }],
  crateDoor: () => [{ near: createCrateDoor(), range: 330 }],
  tornPlate: () => [{ near: createTornPlate(), range: 90 }],
  hangingWire: () => [{ near: createHangingWire(), range: 70 }],
  suitcase: () => [{ near: createSuitcase(), range: 60 }],
  shipBox: () => [{ near: createShipBox(), range: 70 }],
  spider: () => [{ near: createSpider(), range: 60 }],
  dartTrap: () => [{ near: createDartTrap(), range: 60 }],
  brokenFloor: () => [{ near: createBrokenFloor(), range: 60 }],
  mine: () => [{ near: createMine(), range: 60 }],
  bones: () => [{ near: createBones(), range: 60 }],
  stalactite: () => [{ near: createStalactite(), range: 45 }],
  caveRock: () => [0, 1].map((look) => ({ near: createCaveRock(look), range: 60 })),
  stalagmite: () => [{ near: createStalagmite(), range: 60 }],
  statue: () => [{ near: createStatue(), range: 60 }],
  cannon: () => [{ near: createCannon(), range: 60 }],
  pipes: () => [{ near: createPipes(), range: 60 }],
  // Drzwi na powierzchnię to otwór na końcu schodów, bez modelu.
  exit: () => [],
  goldChest: () => [{ near: createGoldChest(), range: 60 }],
  sledgeChest: () => [{ near: createSeaLocker(0xd9822b), range: 60 }],
  tankChest: () => [{ near: createSeaLocker(palette.tank), range: 60 }],
  harpoonChest: () => [{ near: createSeaLocker(0xb8402f), range: 60 }],
  navyChest: () => [{ near: createSeaLocker(0x5f7a3e), range: 60 }],
  airRack: () => [{ near: createAirRack(), range: 60 }],
  divingGear: () => [{ near: createDivingGear(), range: 60 }],
  timber: () => [{ near: createTimber(), range: 60 }],
  grouper: () => [{ near: createGrouper(), range: 45 }],
  kelp: () => [{ near: createKelp(), range: 45 }],
  coral: () => [{ near: createCoral(), range: 45 }],
  seaBoulder: () => [{ near: createSeaBoulder(), range: Infinity }],
  reefRock: () => [{ near: createReefRock(), range: Infinity }],
  seaFan: () => [{ near: createSeaFan(), range: 45 }],
  tubeSponge: () => [{ near: createTubeSponge(), range: 45 }],
  seaGrass: () => [{ near: createSeaGrass(), range: 34 }],
  starfish: () => [{ near: createStarfish(), range: 30 }],
  urchin: () => [{ near: createUrchin(), range: 30 }],
  octopus: () => [{ near: createOctopus(), range: 45 }],
  mast: () => [{ near: createMast(), range: Infinity }],
  funnel: () => [{ near: createFunnel(), range: Infinity }],
  buoy: () => [{ near: createBuoy(), range: Infinity }],
  // Te pływają, więc rysuje je `diveMesh.ts`.
  jellyfish: () => [],
  shark: () => [],
  barracuda: () => [],
  moray: () => [],
};

/** Odcień rzeczy, żeby sąsiednie drzewa i kwiaty nie były jednakowe. */
export function itemTint({ kind, tint }: FieldItem, color: Color): Color {
  if (kind === "flowers") return color.set(palette.petals[Math.floor(tint * palette.petals.length)]!);
  if (kind === "coral" || kind === "seaFan" || kind === "tubeSponge" || kind === "starfish") return color.set(palette.corals[Math.floor(tint * palette.corals.length)]!);
  // Skała z wulkanu powoli porasta mchem.
  if (kind === "fallenObsidian") return color.setRGB(1 + tint * 0.6, 1 + tint * 2.6, 1);
  return color.setScalar(0.85 + tint * 0.3);
}

interface Batch { items: FieldItem[]; matrices: Float32Array; tints: Float32Array; near: InstancedMesh; far: InstancedMesh | null; range: number; shadow: boolean }

export interface ItemMeshes {
  object: Group;
  /** Wybiera, co narysować. Woła się po ruchu albo obrocie kamery. */
  update(player: Point, camera: Vector3, forward: Vector3, halfAngle: number): void;
  remove(id: number): void;
  /** Usuwa rzecz razem z pniem, gdy staje na niej dom. */
  clear(id: number): void;
  /** Zwalnia pamięć karty graficznej. */
  /** Skały jaskini bliżej kamery niż podany dystans kurczą się do zera, żeby nie zasłaniały postaci. */
  uncover(distance: number): void;
  dispose(): void;
  /** Osobny model ścinanego drzewa, żeby mogło się przewrócić. */
  single(item: FieldItem): Mesh;
}

export function createItemMeshes(items: readonly FieldItem[], gathered: ReadonlySet<number>): ItemMeshes {
  const object = new Group(), helper = new Object3D(), color = new Color();
  const material = new MeshLambertMaterial({ vertexColors: true }), shining = new MeshBasicMaterial({ vertexColors: true });
  const cleared = { value: 0 }, yielding = new MeshLambertMaterial({ vertexColors: true });
  yielding.onBeforeCompile = (shader) => {
    shader.uniforms.uClear = cleared;
    shader.vertexShader = `uniform float uClear;\n${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      transformed *= smoothstep(uClear - 0.9, uClear - 0.3, -(modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z);`);
  };
  const removed = new Set(gathered), stumps: FieldItem[] = [];
  const batches: Batch[] = [], batchOf = new Map<number, Batch>();

  const instanced = (geometry: BufferGeometry, count: number, shadow: boolean, glows = false, yields = false) => {
    const mesh = new InstancedMesh(geometry, glows ? shining : yields ? yielding : material, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.count = 0;
    object.add(mesh);
    return mesh;
  };
  const place = (item: FieldItem) => {
    helper.position.set(item.x, item.y - 0.05, item.z);
    helper.rotation.set(0, item.turn, 0);
    helper.scale.setScalar(item.scale);
    helper.updateMatrix();
    return helper.matrix;
  };

  for (const kind of Object.keys(itemModels) as ItemKind[]) {
    const all = items.filter((o) => o.kind === kind);
    if (all.length === 0) continue;
    itemModels[kind]().forEach((model, variant, variants) => {
      const mine = all.filter((o) => o.id % variants.length === variant);
      if (mine.length === 0) return;
      const batch: Batch = {
        items: mine, range: model.range, shadow: !shadowless.has(kind), matrices: new Float32Array(mine.length * 16), tints: new Float32Array(mine.length * 3),
        near: instanced(model.near, mine.length, !shadowless.has(kind), kind === "mooncapRing", kind === "caveRock" || kind === "stalagmite" || kind === "stalactite"), far: model.far ? instanced(model.far, mine.length, false) : null,
      };
      mine.forEach((item, i) => {
        place(item).toArray(batch.matrices, i * 16);
        itemTint(item, color).toArray(batch.tints, i * 3);
        batchOf.set(item.id, batch);
      });
      batches.push(batch);
    });
  }

  const isTree = (item: FieldItem) => treeKinds.has(item.kind);
  const stumpMesh = instanced(createStump(), Math.max(1, items.filter(isTree).length), true);
  const refreshStumps = () => {
    stumps.forEach((item, i) => { stumpMesh.setMatrixAt(i, place(item)); stumpMesh.setColorAt(i, color.setScalar(1)); });
    stumpMesh.count = stumps.length;
    stumpMesh.instanceMatrix.needsUpdate = true;
    stumpMesh.instanceColor!.needsUpdate = true;
  };
  stumps.push(...items.filter((o) => removed.has(o.id) && isTree(o)));
  refreshStumps();

  const push = (mesh: InstancedMesh, batch: Batch, i: number) => {
    const to = mesh.count++;
    (mesh.instanceMatrix as BufferAttribute).array.set(batch.matrices.subarray(i * 16, i * 16 + 16), to * 16);
    mesh.instanceColor!.array.set(batch.tints.subarray(i * 3, i * 3 + 3), to * 3);
  };
  return {
    object,
    update(player, camera, forward, halfAngle) {
      const flat = Math.hypot(forward.x, forward.z) || 1, fx = forward.x / flat, fz = forward.z / flat, limit = Math.cos(Math.min(Math.PI, halfAngle));
      for (const batch of batches) {
        batch.near.count = 0;
        let close = false;
        if (batch.far) batch.far.count = 0;
        batch.items.forEach((item, i) => {
          if (removed.has(item.id)) return;
          const distance = Math.hypot(item.x - player.x, item.z - player.z);
          if (distance > batch.range) return;
          // Wszystko blisko gracza rysujemy zawsze, bo rzuca cień nawet spoza kadru.
          if (distance < NEAR) { close = true; return push(batch.near, batch, i); }
          const dx = item.x - camera.x, dz = item.z - camera.z;
          if ((dx * fx + dz * fz) / Math.hypot(dx, dz) > limit) push(batch.far ?? batch.near, batch, i);
        });
        // Cień z daleka i tak nie sięga kadru, więc nie rysujemy go na darmo.
        batch.near.castShadow = batch.shadow && close;
        for (const mesh of [batch.near, batch.far]) {
          if (!mesh) continue;
          // Do karty wysyłamy tylko użytą część bufora.
          for (const [attribute, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor!, 3]] as const) {
            attribute.clearUpdateRanges();
            attribute.addUpdateRange(0, mesh.count * size);
            attribute.needsUpdate = true;
          }
        }
      }
    },
    remove(id) {
      removed.add(id);
      const item = items[id]!;
      if (isTree(item)) { stumps.push(item); refreshStumps(); }
    },
    uncover(distance) { cleared.value = distance; },
    clear(id) {
      removed.add(id);
      const stump = stumps.findIndex((o) => o.id === id);
      if (stump >= 0) { stumps.splice(stump, 1); refreshStumps(); }
    },
    dispose() {
      for (const mesh of object.children) if (mesh instanceof InstancedMesh) { mesh.geometry.dispose(); mesh.dispose(); }
      material.dispose();
      shining.dispose();
      yielding.dispose();
    },
    single(item) {
      const mesh = new Mesh(batchOf.get(item.id)!.near.geometry, material);
      mesh.position.set(item.x, item.y - 0.05, item.z);
      mesh.rotation.y = item.turn;
      mesh.scale.setScalar(item.scale);
      return mesh;
    },
  };
}
