import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, type Material } from "three";
import { createRng } from "../game/rng";
import { createBarracuda, createShark } from "../models/beasts";
import { merge, part } from "../models/mesh";
import { createJellyfish, createMoray, createReefFish } from "../models/sea";
import type { Land } from "./field";
import type { FieldItem, ItemKind } from "./fieldItems";
import type { Point } from "./hex";
import { itemModels, itemTint } from "./itemMeshes";
import { palette } from "./palette";
import { planks } from "./planks";
import { seabedId, type Seabed, type SeaPiece } from "./seabed";
import { whereIs, type Point3, type Waters } from "./underwater";

// Całe morze pod powierzchnią: dno, rafa, wraki i zwierzęta. Te same siatki widać z góry przez wodę i z bliska pod wodą.

const SIZE = 190, FINE = 76, COARSE = 38, SCHOOLS = 4, SCHOOL = 9, BUBBLES = 22, RAYS = 9;
/** Dno powstaje od nowa, gdy gracz odpłynie tyle metrów od jego środka, a na lądzie dalej niż `INLAND` od morza wcale. */
const MOVED = 20, INLAND = 45;
/** Tak daleko widać rzeczy na dnie: duże i drobiazgi. Kadłuby wraków widać jeszcze dalej. */
const SEEN = { big: 62, small: 40, beast: 70, hull: 95 };
const small = new Set<ItemKind>(["seaGrass", "starfish", "urchin", "shell", "clam", "octopus", "coral", "seaFan", "tubeSponge"]);
const chance = (a: number, b: number, salt: number) => { const v = Math.sin(a * 127.1 + b * 311.7 + salt * 74.7) * 43758.5453; return v - Math.floor(v); };

/** Od 1, gdy kamera jest nad wodą, do 0, gdy jest pod nią. Z góry głębia niebieszczeje sama, a pod wodą robi to mgła. */
const seenFromAbove = { value: 1 };
/** Im głębiej, tym bardziej niebiesko, gdy patrzy się z góry. */
function throughWater<M extends MeshLambertMaterial>(material: M): M {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uAbove = seenFromAbove;
    shader.uniforms.uSea = { value: new Color(palette.seaDeep) };
    shader.vertexShader = `varying float vSeaY;\n${shader.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>
      vec4 seaAt = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        seaAt = instanceMatrix * seaAt;
      #endif
      vSeaY = (modelMatrix * seaAt).y;`);
    shader.fragmentShader = `uniform float uAbove; uniform vec3 uSea; varying float vSeaY;\n${shader.fragmentShader}`.replace("#include <color_fragment>", `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, uSea, uAbove * (0.1 * smoothstep(0.6, 3.0, -vSeaY) + 0.44 * smoothstep(3.0, 20.0, -vSeaY)));`);
  };
  return material;
}

export interface SeaFloorView {
  object: Group;
  /** Rusza zwierzętami i dokłada dno wokół gracza. `below` mówi, że pod wodą jest kamera, `diver`, gdzie jest nurek, a `sky` to kolor nieba: nocą smugi światła gasną. */
  update(player: Point, time: number, still: boolean, look: { below: boolean; diver: Point3 | null; sky: Color; afloat: boolean; /** Kamera: gdzie jest i dokąd patrzy. Rzeczy za jej plecami się nie rysują. */ eye: Point; forward: Point3; half: number }): void;
  /** Rzecz zebrana albo zwierzę, którego już nie ma. */
  remove(id: number): void;
  /** Czego nie ma: numery rzeczy zabranych z danego miejsca. Woła się na początku i gdy coś odrośnie. */
  setGone(gone: (spot: number) => readonly number[]): void;
  /** O ile sekund zegar zwierząt różni się od zegara obrazu. Na wspólnej wyspie podaje go serwer. */
  setClock(shift: number): void;
}

interface Batch { items: { item: FieldItem; matrix: Matrix4; tint: Color }[]; mesh: InstancedMesh; range: number }
type BeastKind = "shark" | "jellyfish" | "barracuda" | "moray";
const isBeast = (kind: ItemKind): kind is BeastKind => kind === "shark" || kind === "jellyfish" || kind === "barracuda" || kind === "moray";

export function createSeaFloorView(land: Pick<Land, "heightAt" | "shoreAt">, seabed: Seabed): SeaFloorView {
  const object = new Group(), solid = throughWater(new MeshLambertMaterial({ vertexColors: true, flatShading: true })), smooth = throughWater(new MeshLambertMaterial({ vertexColors: true }));
  const soft = throughWater(new MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.86, emissive: palette.jelly, emissiveIntensity: 0.28 }));
  object.visible = false;

  // Dno: gęsta siatka, gdy gracz jest na wodzie, a rzadsza, gdy patrzy na nią z lądu.
  const sheet = (cells: number) => {
    const geometry = new PlaneGeometry(SIZE, SIZE, cells, cells).rotateX(-Math.PI / 2), points = geometry.getAttribute("position") as BufferAttribute, colors = new BufferAttribute(new Float32Array(points.count * 3), 3);
    geometry.setAttribute("color", colors);
    const mesh = new Mesh(geometry, solid);
    mesh.frustumCulled = false;
    mesh.visible = false;
    object.add(mesh);
    return { mesh, geometry, points, colors, flat: Float32Array.from(points.array), step: SIZE / cells };
  };
  const fine = sheet(FINE), coarse = sheet(COARSE);
  const sand = new Color(palette.sand), dark = new Color(palette.seabed), color = new Color(), helper = new Object3D(), rockColor = new Color(palette.rock);
  /** Węzły leżą zawsze w tych samych miejscach mapy, więc ich wysokość liczy się raz. */
  let heights = new Map<number, number>();
  const heightOf = (x: number, z: number) => {
    const key = Math.round(x / 2.5) * 65_536 + Math.round(z / 2.5) + 32_768, known = heights.get(key);
    if (known !== undefined) return known;
    if (heights.size > 40_000) heights = new Map();
    const y = seabed.heightAt(x, z);
    heights.set(key, y);
    return y;
  };
  let middle: Point | null = null, dense = false, schools: { x: number; y: number; z: number; phase: number }[] = [];
  const lay = (player: Point) => {
    const { mesh, geometry, points, colors, flat, step } = dense ? fine : coarse, at = { x: Math.round(player.x / 5) * 5, z: Math.round(player.z / 5) * 5 };
    middle = { x: player.x, z: player.z };
    fine.mesh.visible = dense;
    coarse.mesh.visible = !dense;
    for (let i = 0; i < points.count; i++) {
      const x = flat[i * 3]! + at.x, z = flat[i * 3 + 2]! + at.z;
      points.setXYZ(i, x, heightOf(x, z), z);
      color.copy(sand).lerp(dark, 0.3 + chance(Math.floor(x / 22), Math.floor(z / 22), 2) * 0.7).multiplyScalar(0.9 + chance(Math.round(x / step), Math.round(z / step), 3) * 0.16).toArray(colors.array, i * 3);
    }
    points.needsUpdate = colors.needsUpdate = true;
    geometry.computeVertexNormals();
    mesh.geometry = geometry;
    schools = [];
    for (let i = Math.round(player.x / 16) - 4; i <= player.x / 16 + 4; i++) for (let j = Math.round(player.z / 16) - 4; j <= player.z / 16 + 4; j++) {
      if (schools.length >= SCHOOLS || chance(i, j, 9) > 0.12) continue;
      const x = (i + chance(i, j, 4) - 0.5) * 16, z = (j + chance(i, j, 5) - 0.5) * 16, y = seabed.heightAt(x, z);
      if (y < -4.5) schools.push({ x, y: Math.max(y + 1.6, y * 0.55), z, phase: chance(i, j, 6) * 20 });
    }
  };

  const swarm = (geometry: BufferGeometry, count: number, material: Material = solid) => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    object.add(mesh);
    return mesh;
  };

  // Rzeczy: jedna siatka na rodzaj, wypełniana tymi, które są w pobliżu.
  const batches = new Map<string, Batch>(), removed = new Set<number>();
  let near: readonly SeaPiece[] = [], key = "", asked: Point = { x: Infinity, z: 0 }, drawn: Point = { x: Infinity, z: 0 }, goneAt: (spot: number) => readonly number[] = () => [], sea: Waters = seabed.waters({ x: 1e6, z: 1e6 });
  const meshFor = (name: string, geometry: BufferGeometry, count: number): InstancedMesh => {
    const old = batches.get(name)?.mesh;
    if (old && old.instanceMatrix.count >= count) return old;
    if (old) { object.remove(old); old.dispose(); }
    const mesh = swarm(geometry, Math.ceil(count * 1.4) + 4, smooth);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count * 3), 3).setUsage(DynamicDrawUsage);
    return mesh;
  };
  const made = new Map<ItemKind, ReturnType<(typeof itemModels)[ItemKind]>>();
  const modelsOf = (kind: ItemKind) => { let known = made.get(kind); if (!known) made.set(kind, (known = itemModels[kind]())); return known; };
  const shapes: Record<BeastKind, () => BufferGeometry> = { shark: () => createShark().scale(1.35, 1.35, 1.35), jellyfish: createJellyfish, barracuda: createBarracuda, moray: createMoray };
  const herds = new Map<BeastKind, InstancedMesh>();
  let beasts: (FieldItem & { kind: BeastKind })[] = [];
  const settle = () => {
    const lists = new Map<string, { item: FieldItem; model: BufferGeometry; range: number }[]>();
    beasts = [];
    for (const { items } of near) for (const item of items) {
      if (removed.has(item.id)) continue;
      if (isBeast(item.kind)) { beasts.push(item as FieldItem & { kind: BeastKind }); continue; }
      const models = modelsOf(item.kind), variant = item.id % models.length, model = models[variant]!;
      const name = `${item.kind}${variant}`, list = lists.get(name) ?? [];
      if (!lists.has(name)) lists.set(name, list);
      list.push({ item, model: model.near, range: small.has(item.kind) ? SEEN.small : SEEN.big });
    }
    for (const [name, batch] of batches) if (!lists.has(name)) batch.items = [];
    for (const [name, list] of lists) {
      const items = list.map(({ item }) => {
        helper.position.set(item.x, item.y - 0.05, item.z);
        helper.rotation.set(0, item.turn, 0);
        helper.scale.setScalar(item.scale);
        helper.updateMatrix();
        return { item, matrix: helper.matrix.clone(), tint: itemTint(item, new Color()) };
      });
      batches.set(name, { items, range: list[0]!.range, mesh: meshFor(name, batches.get(name)?.mesh.geometry ?? list[0]!.model, list.length) });
    }
    for (const kind of Object.keys(shapes) as BeastKind[]) {
      const count = beasts.filter((one) => one.kind === kind).length, old = herds.get(kind);
      if (count === 0 || (old && old.instanceMatrix.count >= count)) continue;
      if (old) { object.remove(old); old.dispose(); }
      herds.set(kind, swarm(old?.geometry ?? shapes[kind](), count + 6, kind === "jellyfish" ? soft : solid));
    }
    drawn = { x: Infinity, z: 0 };
  };
  let aim: { x: number; z: number; half: number } | null = null;
  /** W którą stronę patrzy kamera. Gdy patrzy stromo w dół, widać wszystko dookoła. */
  const aimOf = ({ x, y, z }: Point3, half: number) => (Math.abs(y) > 0.6 ? null : { x: x / Math.hypot(x, z), z: z / Math.hypot(x, z), half });
  /** Z zapasem na obrót o ćwierć radiana, bo dopiero wtedy siatki wypełnia się od nowa. */
  const turned = (next: typeof aim) => (next && aim ? next.x * aim.x + next.z * aim.z < Math.cos(0.22) : next !== aim);
  const fill = (player: Point, wide: boolean, below: boolean, eye: Point) => {
    drawn = { x: player.x, z: player.z };
    for (const { items, mesh, range } of batches.values()) {
      let count = 0;
      // Pod wodą dalej jest już tylko mgła.
      const reach = below ? Math.min(range, 46) : wide ? range : range * 0.5;
      for (const { item, matrix, tint } of items) {
        if (removed.has(item.id) || Math.hypot(item.x - player.x, item.z - player.z) > reach) continue;
        const dx = item.x - eye.x, dz = item.z - eye.z, away = Math.hypot(dx, dz);
        if (aim && away > 9 && (dx * aim.x + dz * aim.z) / away < Math.cos(aim.half + 0.42)) continue;
        mesh.setMatrixAt(count, matrix);
        mesh.setColorAt(count++, tint);
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
    }
  };

  // Kadłuby wraków i skały stojące na dnie. W jednej klatce powstaje najwyżej jeden, żeby gra nie szarpnęła.
  const hulls = new Map<string, Group>();
  const drop = (name: string) => { const hull = hulls.get(name); if (!hull) return; object.remove(hull); hull.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); }); hulls.delete(name); };
  const film = new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, side: DoubleSide, depthWrite: false });
  const raise = ({ sea: wreck, spot, boxes, pockets }: SeaPiece) => {
    const rng = createRng(wreck.seed + 5 + spot), hull = new Group().add(new Mesh(merge(boxes.flatMap((box) => planks(box, rng))), solid));
    // Lustro wody we włazie suchego pokoju i pod sufitem tam, gdzie zostało trochę powietrza.
    if (pockets.length) hull.add(new Mesh(merge(pockets.map(({ min, max, water, dry }) => {
      const [x, z, w, d] = dry ? [dry.hatch.x, dry.hatch.z, 1.7, 1.7] : [(min.x + max.x) / 2, (min.z + max.z) / 2, max.x - min.x, max.z - min.z];
      return part(new PlaneGeometry(w, d), palette.waterNear, { at: [x, water, z], rotate: [-Math.PI / 2, 0, 0] });
    })), film));
    return hull;
  };
  let stacks = "";
  const build = (player: Point) => {
    const rocks = seabed.pillars(player, 90), wanted = rocks.map(({ x, z }) => `${Math.round(x)}:${Math.round(z)}`).join();
    if (wanted !== stacks) {
      stacks = wanted;
      drop("rocks");
      // Skały na morzu wyrastają z dna, a nie unoszą się pod powierzchnią.
      if (rocks.length) hulls.set("rocks", new Group().add(new Mesh(merge(rocks.map(({ x, z, radius }, i) => {
        const y = seabed.heightAt(x, z) - 0.5, high = -y - 0.3;
        return part(new CylinderGeometry(radius * 0.95, radius * 1.35, high, 7, 3), rockColor.getHex(), { at: [x, y + high / 2, z], rotate: [0, i * 1.7, 0] });
      })), solid)));
      const made = hulls.get("rocks");
      if (made) object.add(made);
      return;
    }
    const wrecks = near.filter(({ boxes, center }) => boxes.length && Math.hypot(center.x - player.x, center.z - player.z) < SEEN.hull);
    for (const name of [...hulls.keys()]) if (name !== "rocks" && !wrecks.some(({ spot }) => String(spot) === name)) drop(name);
    const missing = wrecks.find(({ spot }) => !hulls.has(String(spot)));
    if (missing) { const hull = raise(missing); hulls.set(String(missing.spot), hull); object.add(hull); }
  };

  // Ławice, bąbelki oddechu, smugi światła i powierzchnia widziana od spodu.
  const fish = swarm(createReefFish(0xffffff), SCHOOLS * SCHOOL);
  for (let i = 0; i < SCHOOLS * SCHOOL; i++) fish.setColorAt(i, new Color(palette.corals[Math.floor(i / SCHOOL) % 2 ? 2 : 0]!));
  const bubbles = swarm(new IcosahedronGeometry(0.045, 0), BUBBLES, new MeshBasicMaterial({ color: palette.foam, transparent: true, opacity: 0.65 })), born = Array.from({ length: BUBBLES }, () => ({ x: 0, y: -999, z: 0, age: 1 }));
  const rays = swarm(new ConeGeometry(1, 1, 5, 1, true).translate(0, -0.5, 0), RAYS, new MeshBasicMaterial({ color: palette.sunray, transparent: true, opacity: 0.055, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }));
  const top = new PlaneGeometry(150, 150, 44, 44).rotateX(Math.PI / 2), wave = top.getAttribute("position"), glare = new BufferAttribute(new Float32Array(wave.count * 3), 3).setUsage(DynamicDrawUsage);
  top.setAttribute("color", glare);
  const surface = new Mesh(top, new MeshBasicMaterial({ vertexColors: true }));
  surface.frustumCulled = false;
  object.add(surface);
  const bright = new Color(palette.sunray), blue = new Color(palette.waterNear), sunray = new Color(palette.sunray);
  let before = 0, sunk = false;

  const fromBelow = (player: Point, time: number, still: boolean, sky: Color) => {
    surface.material.color.copy(sky);
    (rays.material as MeshBasicMaterial).color.copy(sunray).multiply(sky);
    const slow = still ? 0 : time, step = 150 / 44, at = { x: Math.round(player.x / step) * step, z: Math.round(player.z / step) * step };
    surface.position.set(at.x, 0, at.z);
    for (let i = 0; i < wave.count; i++) {
      const x = wave.getX(i) + at.x, z = wave.getZ(i) + at.z, shine = 0.5 + 0.5 * Math.sin(x * 0.5 + slow * 1.1 + Math.sin(z * 0.4 + slow * 0.7) * 1.6);
      color.copy(blue).lerp(bright, 0.15 + shine * shine * 0.6 * (1 - Math.min(1, Math.hypot(x - player.x, z - player.z) / 45))).toArray(glare.array, i * 3);
    }
    glare.needsUpdate = true;
    // Smugi stoją w miejscu, a nurek je mija.
    for (let i = 0; i < RAYS; i++) {
      const wrap = (v: number, center: number) => center + ((((v - center) % 44) + 66) % 44) - 22, x = wrap(i * 17.3, player.x), z = wrap(i * 29.7, player.z), fade = Math.min(1, (22 - Math.max(Math.abs(x - player.x), Math.abs(z - player.z))) / 5);
      helper.position.set(x, 0, z);
      helper.rotation.set(0.12, i, 0.2);
      helper.scale.set((1.6 + (i % 3) * 0.6) * fade, 24, (1.6 + (i % 3) * 0.6) * fade);
      helper.updateMatrix();
      rays.setMatrixAt(i, helper.matrix);
    }
    rays.count = RAYS;
    rays.instanceMatrix.needsUpdate = true;
  };
  const breathe = (time: number, dt: number, diver: Point3 | null) => {
    if (!diver && born.every(({ y }) => y < -500)) { bubbles.count = 0; return; }
    born.forEach((bubble, i) => {
      bubble.age += dt * 0.5;
      if (bubble.age >= 1) {
        // Oddech wychodzi seriami, więc bąbelki rodzą się po kilka.
        if (diver && Math.sin(time * 2.2) > 0.75) Object.assign(bubble, { x: diver.x + Math.sin(i * 2.1) * 0.2, y: diver.y + 0.5, z: diver.z + Math.cos(i * 2.1) * 0.2, age: (i % 5) * 0.04 });
        else bubble.y = -999;
      } else bubble.y += dt * 1.9;
      helper.position.set(bubble.x + Math.sin(time * 5 + i) * 0.06, Math.min(-0.05, bubble.y), bubble.z);
      helper.rotation.set(0, 0, 0);
      helper.scale.setScalar(bubble.y < -500 ? 0 : 0.6 + (i % 3) * 0.35);
      helper.updateMatrix();
      bubbles.setMatrixAt(i, helper.matrix);
    });
    bubbles.count = BUBBLES;
    bubbles.instanceMatrix.needsUpdate = true;
  };
  const stir = (player: Point, time: number, still: boolean) => {
    for (const mesh of herds.values()) mesh.count = 0;
    for (const item of beasts) {
      if (removed.has(item.id) || Math.hypot(item.x - player.x, item.z - player.z) > SEEN.beast) continue;
      const at = whereIs(item, sea, time), mesh = herds.get(item.kind)!, puff = item.kind === "jellyfish" && !still ? Math.sin(time * 2.4 + item.id) : 0;
      helper.position.set(at.x, at.y, at.z);
      helper.rotation.set(0, at.heading + ((item.kind === "shark" || item.kind === "barracuda") && !still ? Math.sin(time * (item.kind === "shark" ? 4 : 11)) * 0.09 : 0), 0);
      helper.scale.set(1 + puff * 0.09, 1 - puff * 0.12, 1 + puff * 0.09);
      helper.updateMatrix();
      mesh.setMatrixAt(mesh.count++, helper.matrix);
    }
    for (const mesh of herds.values()) mesh.instanceMatrix.needsUpdate = true;
    const now = still ? 0 : time;
    schools.forEach(({ x, y, z, phase }, s) => {
      for (let i = 0; i < SCHOOL; i++) {
        const a = now * 0.3 + phase + i * 0.15, r = 3.4 + (i % 3) * 0.6;
        helper.position.set(x + Math.cos(a) * r, y + Math.sin(i * 1.7) * 0.4, z + Math.sin(a) * r);
        helper.rotation.set(0, Math.atan2(-Math.sin(a), Math.cos(a)), 0);
        helper.scale.setScalar(1.5);
        helper.updateMatrix();
        fish.setMatrixAt(s * SCHOOL + i, helper.matrix);
      }
    });
    fish.count = schools.length * SCHOOL;
    fish.instanceMatrix.needsUpdate = true;
  };
  let shift = 0;
  const forget = () => { removed.clear(); for (const { spot } of near) for (const id of goneAt(spot)) removed.add(seabedId(spot, id)); };
  return {
    object,
    setClock(next) { shift = next; },
    setGone(gone) { goneAt = gone; forget(); settle(); },
    remove(id) { removed.add(id); drawn = { x: Infinity, z: 0 }; },
    update(player, time, still, { below, diver, sky, afloat, eye, forward, half }) {
      const dt = Math.min(0.1, Math.max(0, time - before));
      before = time;
      object.visible = land.shoreAt(player.x, player.z) < INLAND;
      seenFromAbove.value = below ? 0 : 1;
      if (!object.visible) return;
      if (afloat !== dense) { dense = afloat; middle = null; drawn = { x: Infinity, z: 0 }; }
      if (Math.hypot(player.x - asked.x, player.z - asked.z) > 6) {
        asked = { x: player.x, z: player.z };
        const now = seabed.around(player);
        if (now.key !== key) { key = now.key; near = now.pieces; sea = seabed.waters(player); forget(); settle(); }
      }
      if (!middle || Math.hypot(player.x - middle.x, player.z - middle.z) > MOVED) lay(player);
      const now = aimOf(forward, half);
      if (below !== sunk || turned(now) || Math.hypot(player.x - drawn.x, player.z - drawn.z) > 3) { sunk = below; aim = now; fill(player, dense, below, eye); }
      build(player);
      stir(player, time + shift, still);
      breathe(time, dt, diver);
      surface.visible = rays.visible = below;
      if (below) fromBelow(player, time, still, sky);
    },
  };
}
