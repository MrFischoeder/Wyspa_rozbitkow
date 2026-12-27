import { holdsPot } from "../game/kettle";
import { createKettle } from "../models/stations";
import { BoxGeometry, type BufferGeometry, Color, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PointLight, Vector3 } from "three";
import type { BuildingId } from "../game/data/recipes";
import type { GameState, Place, Position, Store } from "../game/state";
import { createRaft } from "../models/boats";
import { stageOf } from "../game/growth";
import { sourceFor } from "../game/power";
import { createGate, createPalisade, defenceModels, fenceMarks } from "../models/defences";
import { createBulb, createCropRows, createRack, quenched, stationModels } from "../models/stations";
import { isDry } from "../game/rot";
import { isTrap } from "../game/data/traps";
import { isSet } from "../game/trapping";
import type { TrapState } from "../game/state";
import { createBuoy, createTrap, SUNK, trapModels, type TrapLook } from "../models/traps";
import type { StoreKind } from "../game/data/stores";
import { openModels, storeModels } from "../models/stores";
import { merge, part } from "../models/mesh";
import { createPier } from "../models/pier";
import { HEARTH } from "../game/data/balance";
import { burns, isFurnace } from "../game/effects";
import { burnsFor } from "../game/hearth";
import { createCampfire, createShelter } from "../models/camp";
import { createFlames, flameMaterial } from "../models/flames";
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
  show(field: Ground, state: GameState, footing: (p: Position) => number, ajar: (store: Store) => boolean): void;
  /** Rzeczy z piętra znikają, gdy gracz jest pod nim. */
  upstairs(visible: boolean): void;
  /** Ogień migocze i po zmierzchu oświetla okolicę. */
  update(now: number, dark: number, player: Point, still: boolean): void;
}

export const lookOf = ({ prey, left, bait }: TrapState): TrapLook => prey ?? (left <= 0 ? "broken" : bait ? "baited" : "set");
/** Kształt każdej budowli. Tym samym rysuje się jej cień, zanim stanie. */
export const buildingModels: Record<BuildingId, () => BufferGeometry> = { shelter: createShelter, campfire: () => createCampfire(0), fireRing: () => createCampfire(1), spit: () => createCampfire(2), pier: createPier, ...stationModels, ...trapModels, ...defenceModels };

/** Tyle najbliższych pojemników rysuje się dokładnie. */
const CLOSE = 90;
/** Pudełko w miejsce dalekiego pojemnika: ta sama wielkość i główny kolor. */
function crateOf(shape: BufferGeometry): BufferGeometry {
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!, colors = shape.getAttribute("color"), points = shape.getAttribute("position"), areas = new Map<number, number>(), [a, b, c] = [new Vector3(), new Vector3(), new Vector3()], color = new Color();
  // Liczy się kolor, który zajmuje najwięcej miejsca, bo średnia z desek i okuć jest bura.
  for (let i = 0; i < points.count; i += 3) {
    a.fromBufferAttribute(points, i); b.fromBufferAttribute(points, i + 1); c.fromBufferAttribute(points, i + 2);
    const hex = color.fromBufferAttribute(colors, i).getHex();
    areas.set(hex, (areas.get(hex) ?? 0) + b.sub(a).cross(c.sub(a)).length());
  }
  const main = [...areas].reduce((most, one) => (one[1] > most[1] ? one : most))[0];
  return part(new BoxGeometry(max.x - min.x, max.y - min.y, max.z - min.z), main, { at: [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2] });
}

export function createCampView(hearths: readonly { x: number; y: number; z: number }[] = []): CampView {
  const object = new Group(), standing = new Group();
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true }), glow = new MeshBasicMaterial({ vertexColors: true }), blazing = flameMaterial();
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
  /** Wszystkie pojemniki to dwie siatki: najbliższe `CLOSE` dokładne, a reszta jako zwykłe pudełka, żeby setki skrzyń nie spowalniały gry. */
  let boxed: { stores: (Store & { y: number; open?: true })[]; at: Point | null } = { stores: [], at: null }, piles: { mesh: Mesh; ground: number }[] = [], above = true;
  const fillStores = (player: Point) => {
    for (const { mesh } of piles) { standing.remove(mesh); mesh.geometry.dispose(); }
    piles = [];
    boxed.at = { x: player.x, z: player.z };
    const away = ({ x, z }: Point) => Math.hypot(x - player.x, z - player.z), sorted = [...boxed.stores].sort((a, b) => away(a) - away(b));
    for (const [list, fine] of [[sorted.slice(0, CLOSE), true], [sorted.slice(CLOSE), false]] as const) {
      if (!list.length) continue;
      // Te z piętra są na końcu, więc wystarczy ich nie dorysować.
      const parts = [...list].sort((a, b) => (a.level ?? 0) - (b.level ?? 0)).map((store) => ({ level: store.level ?? 0, shape: ((fine && store.open && (ajar[store.kind] ??= openModels[store.kind]?.())) || (fine ? boxes : crude)[store.kind]).clone().rotateY(store.turn).translate(store.x, store.y, store.z) }));
      const size = (some: typeof parts) => some.reduce((sum, { shape }) => sum + (shape.index?.count ?? shape.getAttribute("position").count), 0);
      const mesh = new Mesh(merge(parts.map(({ shape }) => shape)), material), ground = size(parts.filter(({ level }) => level === 0));
      for (const { shape } of parts) shape.dispose();
      mesh.castShadow = fine;
      mesh.receiveShadow = true;
      if (!above) mesh.geometry.setDrawRange(0, ground);
      piles.push({ mesh, ground });
      standing.add(mesh);
    }
  };
  const shapes: Partial<Record<BuildingId, BufferGeometry>> = {}, rows: Record<string, BufferGeometry> = {}, boxes = Object.fromEntries(Object.entries(storeModels).map(([kind, model]) => [kind, model()])) as Record<StoreKind, BufferGeometry>;
  const ajar: Partial<Record<StoreKind, BufferGeometry>> = {};
  const crude = Object.fromEntries(Object.entries(boxes).map(([kind, shape]) => [kind, crateOf(shape)])) as typeof boxes;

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
    upstairs(visible) {
      above = visible;
      for (const { mesh, ground } of piles) mesh.geometry.setDrawRange(0, visible ? Infinity : ground);
    },
    show(field, state, footing, isAjar) {
      for (const { mesh } of piles) mesh.geometry.dispose();
      piles = [];
      boxed = { stores: [], at: null };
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
      if (state.fencePlan?.length) {
        const height = (p: Point) => Math.max(0, field.heightAt(p.x, p.z)), geometry = fenceMarks(state.fencePlan, height), mesh = new Mesh(geometry, material);
        mesh.castShadow = true;
        hulls.push(geometry);
        standing.add(mesh);
      }
      if (state.buildings.length > 0) {
        const placed = (geometry: BufferGeometry, { x, z, turn }: Place, y = Math.max(0, field.heightAt(x, z))) => geometry.clone().rotateY(turn).translate(x, y, z);
        const geometry = merge(state.buildings.flatMap((building) => {
          const { id, crop } = building;
          if (id !== "kitchen" && burns(building)) {
            const fire = put(flames, building, field, blazing);
            // Dogasający ogień jest niski.
            if (burnsFor(building) <= HEARTH.low) fire.userData.low = 0.55;
            // Płomień liże garnek od spodu, zamiast przechodzić przez zupę.
            if (building.pot && id !== "tripod") fire.userData.flat = 0.55;
            fires.push(fire);
          }
          // Żarówka świeci tylko w nocy, a widać ją, dopóki lampa ma prąd.
          if (id === "lamp" && sourceFor(state.buildings, building)) bulbs.push(put(bulb, building, field, glow));
          const look = isSet(building) ? lookOf(building.trap) : null, parts = [placed(id === "gate" ? (rows[`gate-${!!building.hurt}`] ??= createGate(!!building.hurt, false)) : building.hurt && id === "palisade" ? (rows["palisade-broken"] ??= createPalisade(true)) : look && isTrap(id) ? (rows[`${id}-${look}`] ??= createTrap(id, look)) : id === "rack" && building.hides ? (rows[`rack-${building.hides.count}-${isDry(building)}`] ??= createRack(building.hides.count, isDry(building))) : building.cold && isFurnace(id) ? (rows[`${id}-cold`] ??= quenched(buildingModels[id]())) : (shapes[id] ??= buildingModels[id]()), building, id === "pier" ? PIER.deck : id === "cage" && look !== "broken" ? -SUNK : undefined)];
          if (building.pot && holdsPot(id)) { const full = Boolean(building.pot.dish || building.pot.inside.length); parts.push(placed(rows[`kettle-${id}-${full}`] ??= createKettle(id as "tripod", full), building)); }
          if (crop) parts.push(placed(rows[`${crop.kind}${stageOf(crop)}`] ??= createCropRows(crop.kind, stageOf(crop)), building));
          return parts;
        })), mesh = new Mesh(geometry, material);
        mesh.castShadow = mesh.receiveShadow = true;
        hulls.push(geometry);
        standing.add(mesh);
      }
      // Pojemniki dorysuje `update`, gdy wiadomo, które są blisko gracza.
      boxed = { stores: state.stores.map((store) => ({ ...store, y: Math.max(0, footing(store)), ...(isAjar(store) && { open: true as const }) })), at: null };
      for (const [index, raft] of state.boats.entries()) {
        if (index === state.sailing || raft.crew) continue;
        const geometry = createRaft(raft, true), mesh = put(geometry, raft, field), { y, pitch, roll } = lie(field, raft.plan, raft);
        hulls.push(geometry);
        mesh.position.y = y;
        mesh.rotation.set(pitch, raft.turn, roll, "YXZ");
      }
    },
    update(now, darkness, player, still) {
      if (boxed.stores.length && (!boxed.at || (boxed.stores.length > CLOSE && Math.hypot(boxed.at.x - player.x, boxed.at.z - player.z) > 6))) fillStores(player);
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
      for (const fire of fires) fire.scale.set(1 - flicker * 0.5, (1 + flicker) * ((fire.userData.flat as number | undefined) ?? 1), 1 - flicker * 0.5).multiplyScalar((fire.userData.low as number | undefined) ?? 1);
      light.intensity = 0;
      if (!nearest) return;
      const dark = Math.max(0.12, darkness);
      const electric = bulbs.includes(nearest);
      light.position.copy(nearest.position).y += electric ? 2.4 : 1.3;
      light.intensity = electric ? 40 * dark : 26 * dark * (1 + flicker);
    },
  };
}
