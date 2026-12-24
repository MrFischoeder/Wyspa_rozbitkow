import { type BufferGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PointLight } from "three";
import type { BuildingId } from "../game/data/recipes";
import type { GameState, Place, Position } from "../game/state";
import { createRaft } from "../models/boats";
import { stageOf } from "../game/growth";
import { sourceFor } from "../game/power";
import { createGate, createPalisade, defenceModels } from "../models/defences";
import { createBulb, createCropRows, stationModels } from "../models/stations";
import { isTrap } from "../game/data/traps";
import { isSet } from "../game/trapping";
import type { TrapState } from "../game/state";
import { createBuoy, createTrap, SUNK, trapModels, type TrapLook } from "../models/traps";
import { storeModels } from "../models/stores";
import { merge } from "../models/mesh";
import { createPier } from "../models/pier";
import { createCampfire, createFlames, createShelter } from "../models/camp";
import type { Ground } from "./field";
import type { Point } from "./hex";
import { palette } from "./palette";
import { PIER } from "./pier";
import { waterTime, waveAt } from "./water";
import { lie } from "./shore";

export interface CampView {
  object: Group;
  /** Budowle widać, a pod ziemią zostaje samo światło. */
  reveal(on: boolean): void;
  /** Jedyne ruchome światło w grze: ognisko albo pochodnia gracza. */
  light: PointLight;
  /** Ustawia budowle i łodzie z całej mapy. */
  show(field: Ground, state: GameState, footing: (p: Position) => number): void;
  /** Rzeczy z piętra znikają, gdy gracz jest pod nim. */
  upstairs(visible: boolean): void;
  /** Ogień migocze i po zmierzchu oświetla okolicę. */
  update(now: number, dark: number, player: Point, still: boolean): void;
}

export const lookOf = ({ prey, left, bait }: TrapState): TrapLook => prey ?? (left <= 0 ? "broken" : bait ? "baited" : "set");
const buildingModels: Record<BuildingId, () => BufferGeometry> = { shelter: createShelter, campfire: createCampfire, pier: createPier, ...stationModels, ...trapModels, ...defenceModels };

export function createCampView(hearths: readonly { x: number; y: number; z: number }[] = []): CampView {
  const object = new Group(), standing = new Group();
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true }), glow = new MeshBasicMaterial({ vertexColors: true });
  const flames = createFlames(), bulb = createBulb();
  // Światło istnieje cały czas, bo dodanie go później zmusiłoby telefon do przebudowy shaderów.
  const light = new PointLight(palette.flame, 0, 22, 1.4);
  object.add(standing, light);
  /** Bojki nad klatkami: jedna siatka, a każda kołysze się osobno. Gdy coś się złapało, bojka szarpie. */
  const BUOYS = 24, buoys = new InstancedMesh(createBuoy(), material, BUOYS), bob = new Object3D();
  let floats: { x: number; z: number; turn: number; depth: number; tugged: boolean }[] = [];
  buoys.frustumCulled = false;
  buoys.count = 0;
  object.add(buoys);
  let fires: Object3D[] = [], bulbs: Object3D[] = [], outdoors = true;
  /** Ogniska, które palą się zawsze, na przykład w osadzie. Rysuje je mapa, a stąd biorą tylko światło. */
  const steady = hearths.map(({ x, y, z }) => { const spot = new Object3D(); spot.position.set(x, y, z); return spot; });
  /** Siatki łodzi zależą od gry, więc powstają na nowo przy każdej zmianie. */
  const hulls: BufferGeometry[] = [];
  let stored: { geometry: BufferGeometry; ground: number } | null = null;
  const shapes: Partial<Record<BuildingId, BufferGeometry>> = {}, rows: Record<string, BufferGeometry> = {}, boxes = { basket: storeModels.basket(), chest: storeModels.chest(), strongChest: storeModels.strongChest(), bunk: storeModels.bunk(), girder: storeModels.girder(), cellar: storeModels.cellar(), bundle: storeModels.bundle(), woodBarrel: storeModels.woodBarrel(), metalBarrel: storeModels.metalBarrel(), granary: storeModels.granary(), woodshed: storeModels.woodshed() };

  const put = (geometry: BufferGeometry, place: Place, field: Ground, look: MeshLambertMaterial | MeshBasicMaterial = material) => {
    const mesh = new Mesh(geometry, look);
    mesh.position.set(place.x, Math.max(0, field.heightAt(place.x, place.z)), place.z);
    mesh.rotation.y = place.turn;
    mesh.castShadow = mesh.receiveShadow = look === material;
    standing.add(mesh);
    return mesh;
  };
  return {
    object,
    reveal(on) { standing.visible = buoys.visible = on; },
    light,
    upstairs(visible) { stored?.geometry.setDrawRange(0, visible ? Infinity : stored.ground); },
    show(field, state, footing) {
      stored = null;
      standing.clear();
      for (const old of hulls.splice(0)) old.dispose();
      fires = [];
      bulbs = [];
      outdoors = field.place === "land";
      floats = outdoors ? state.buildings.filter((one) => one.id === "cage" && isSet(one)).slice(0, BUOYS).map((one) => {
        const x = one.x + Math.cos(one.turn) * 0.7, z = one.z - Math.sin(one.turn) * 0.7;
        return { x, z, turn: one.turn, depth: -field.heightAt(x, z), tugged: !!one.trap?.prey };
      }) : [];
      buoys.count = floats.length;
      if (!outdoors) return;
      // Wszystkie budowle to jedna siatka, bo rozbudowany obóz ma ich kilkanaście. Osobno są tylko płomienie, bo się ruszają.
      if (state.buildings.length > 0) {
        const placed = (geometry: BufferGeometry, { x, z, turn }: Place, y = Math.max(0, field.heightAt(x, z))) => geometry.clone().rotateY(turn).translate(x, y, z);
        const geometry = merge(state.buildings.flatMap((building) => {
          const { id, crop } = building;
          if (id === "campfire" || id === "tripod") fires.push(put(flames, building, field, glow));
          // Żarówka świeci tylko w nocy, a widać ją, dopóki lampa ma prąd.
          if (id === "lamp" && sourceFor(state.buildings, building)) bulbs.push(put(bulb, building, field, glow));
          const look = isSet(building) ? lookOf(building.trap) : null, parts = [placed(building.hurt && (id === "palisade" || id === "gate") ? (rows[`${id}-broken`] ??= (id === "gate" ? createGate : createPalisade)(true)) : look && isTrap(id) ? (rows[`${id}-${look}`] ??= createTrap(id, look)) : (shapes[id] ??= buildingModels[id]()), building, id === "pier" ? PIER.deck : id === "cage" && look !== "broken" ? -SUNK : undefined)];
          if (crop) parts.push(placed(rows[`${crop.kind}${stageOf(crop)}`] ??= createCropRows(crop.kind, stageOf(crop)), building));
          return parts;
        })), mesh = new Mesh(geometry, material);
        mesh.castShadow = mesh.receiveShadow = true;
        hulls.push(geometry);
        standing.add(mesh);
      }
      // Wszystkie pojemniki to jedna siatka. Te z piętra są na końcu, więc wystarczy ich nie dorysować.
      if (state.stores.length > 0) {
        const parts = [...state.stores].sort((a, b) => (a.level ?? 0) - (b.level ?? 0)).map((store) => ({ level: store.level ?? 0, shape: boxes[store.kind].clone().rotateY(store.turn).translate(store.x, Math.max(0, footing(store)), store.z) }));
        const size = (list: typeof parts) => list.reduce((sum, { shape }) => sum + (shape.index?.count ?? shape.getAttribute("position").count), 0);
        const geometry = merge(parts.map(({ shape }) => shape)), mesh = new Mesh(geometry, material);
        mesh.castShadow = mesh.receiveShadow = true;
        hulls.push(geometry);
        standing.add(mesh);
        stored = { geometry, ground: size(parts.filter(({ level }) => level === 0)) };
      }
      for (const [index, raft] of state.boats.entries()) {
        if (index === state.sailing) continue;
        const geometry = createRaft(raft, true), mesh = put(geometry, raft, field), { y, pitch, roll } = lie(field, raft.plan, raft);
        hulls.push(geometry);
        mesh.position.y = y;
        mesh.rotation.set(pitch, raft.turn, roll, "YXZ");
      }
    },
    update(now, darkness, player, still) {
      const distance = (fire: Object3D) => Math.hypot(fire.position.x - player.x, fire.position.z - player.z);
      for (const [i, { x, z, turn, depth, tugged }] of floats.entries()) {
        const beat = still ? 0 : now * (tugged ? 7 : 1.6) + i * 2, dip = tugged ? Math.max(0, Math.sin(beat)) * 0.14 : 0;
        bob.position.set(x, waveAt(x, z, waterTime.value, depth) - dip, z);
        bob.rotation.set(Math.sin(beat) * (tugged ? 0.3 : 0.12), turn, Math.cos(beat * 0.8) * (tugged ? 0.26 : 0.1));
        bob.updateMatrix();
        buoys.setMatrixAt(i, bob.matrix);
      }
      if (floats.length) buoys.instanceMatrix.needsUpdate = true;
      for (const one of bulbs) one.visible = darkness > 0.35;
      const nearest = [...fires, ...(outdoors ? steady : []), ...bulbs.filter((one) => one.visible)].reduce<Object3D | null>((best, fire) => (!best || distance(fire) < distance(best) ? fire : best), null);
      const flicker = still ? 0 : Math.sin(now * 11) * 0.08 + Math.sin(now * 7.3) * 0.06;
      for (const fire of fires) fire.scale.set(1 - flicker * 0.5, 1 + flicker, 1 - flicker * 0.5);
      light.intensity = 0;
      if (!nearest) return;
      const dark = Math.max(0.12, darkness);
      const electric = bulbs.includes(nearest);
      light.position.copy(nearest.position).y += electric ? 2.4 : 1.3;
      light.intensity = electric ? 40 * dark : 26 * dark * (1 + flicker);
    },
  };
}
