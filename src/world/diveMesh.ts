import { AdditiveBlending, BoxGeometry, BufferAttribute, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry } from "three";
import { createRng } from "../game/rng";
import { merge, part } from "../models/mesh";
import { createBarracuda, createShark } from "../models/beasts";
import { createMoray, createJellyfish, createReefFish } from "../models/sea";
import { smoothstep } from "./noise";
import { palette } from "./palette";
import { whereIs, type Box, type Point3, type Underwater } from "./underwater";

const SIZE = 150, BUBBLES = 22, SCHOOL = 14;
const looks: Record<Box["look"], { colors: [number, number]; along: number; up: number }> = {
  hull: { colors: [palette.wreckWood, palette.wreckWoodDark], along: 4, up: 0.55 },
  deck: { colors: [palette.plankDark, palette.wreckWoodDark], along: 0.6, up: 9 },
  steel: { colors: [palette.wreckSteel, palette.wreckSteelDark], along: 2.4, up: 1.5 },
  steelDeck: { colors: [palette.wreckSteelDark, palette.rust], along: 2.2, up: 9 },
  mast: { colors: [palette.wreckWoodDark, palette.wreckWoodDark], along: 99, up: 99 },
  // Drzwi, które zacięły się na dobre, są czerwone, żeby nie szukać przy nich drogi.
  door: { colors: [0x8e3b2c, 0x7c3527], along: 99, up: 0.7 },
  bunk: { colors: [palette.plankDark, palette.wreckWoodDark], along: 99, up: 99 },
};

/** Ściana wraku jako osobne deski albo blachy. */
export function planks({ min, max, look }: Box, rng: () => number): BufferGeometry[] {
  const { colors, along, up } = looks[look], size = { x: max.x - min.x, y: max.y - min.y, z: max.z - min.z };
  // Pokład dzielimy wzdłuż wraku, a burty na długie, poziome pasy.
  const nx = Math.max(1, Math.round(size.x / along)), ny = Math.max(1, Math.round(size.y / up)), nz = look === "hull" || look === "steel" ? Math.max(1, Math.round(size.z / 4)) : 1, parts: BufferGeometry[] = [];
  // Przez szpary w podłodze byłoby widać jasny piasek.
  const flat = ny === 1 && (look === "hull" || look === "steel");
  const color = new Color(), moss = new Color(palette.moss);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
    color.set(colors[Math.floor(rng() * 2)]!).multiplyScalar(0.86 + rng() * 0.3).lerp(moss, rng() < 0.22 ? 0.45 : 0.08);
    const thick = 1 + rng() * 0.12, w = size.x / nx, h = size.y / ny, d = size.z / nz;
    parts.push(part(new BoxGeometry(nx > 1 && !flat ? w - 0.05 : w * (w < 1 ? thick : 1), ny > 1 ? h - 0.04 : h * (h < 1 ? thick : 1), nz > 1 && !flat ? d - 0.05 : d * (d < 1 ? thick : 1)), color.getHex(), {
      at: [min.x + (i + 0.5) * w, min.y + (j + 0.5) * h, min.z + (k + 0.5) * d],
    }));
  }
  return parts;
}

export interface DiveMesh {
  object: Group;
  /** Rusza zwierzętami, falami i bąbelkami. */
  /** `sky` to kolor nieba o tej porze: nocą tafla i smugi światła gasną. */
  update(time: number, player: Point3, still: boolean, sky: Color): void;
  /** Meduza albo rekin znika po spotkaniu z graczem. */
  remove(id: number): void;
}

export function createDiveMesh(sea: Underwater, gathered: ReadonlySet<number>, boat: BufferGeometry | null): DiveMesh {
  const object = new Group(), rng = createRng(sea.seed + 5 + sea.wreck), { depth, center } = sea;
  const solid = new MeshLambertMaterial({ vertexColors: true, flatShading: true });

  const bed = new PlaneGeometry(SIZE, SIZE, 64, 64).rotateX(-Math.PI / 2).translate(center.x, 0, center.z), spot = bed.getAttribute("position"), sand = new Float32Array(spot.count * 3);
  const light = new Color(palette.sand), dark = new Color(palette.seabed), color = new Color();
  for (let i = 0; i < spot.count; i++) {
    const x = spot.getX(i), z = spot.getZ(i), y = sea.heightAt(x, z);
    spot.setY(i, y);
    color.copy(dark).lerp(light, smoothstep(-0.9, 1.1, y + depth)).multiplyScalar(0.93 + rng() * 0.12).toArray(sand, i * 3);
  }
  bed.setAttribute("color", new BufferAttribute(sand, 3));
  bed.computeVertexNormals();
  const floor = new Mesh(bed, solid), wreck = sea.boxes.length ? new Mesh(merge(sea.boxes.flatMap((box) => planks(box, rng))), solid) : null;
  floor.receiveShadow = true;
  if (wreck) object.add(wreck), (wreck.receiveShadow = wreck.castShadow = true);

  // Łódź nad głową i lina kotwicy pokazują drogę powrotną. Kto nurkuje wpław, ten jej nie ma.
  const hull = new Mesh(boat ?? undefined, solid), rope = new Mesh(part(new CylinderGeometry(0.05, 0.05, depth, 4), palette.sail, { at: [2.4, -depth / 2, 0] }), solid);
  hull.rotation.y = Math.PI / 2;
  hull.castShadow = true;

  // Powierzchnia widziana od spodu: jasna, z biegnącymi refleksami.
  const top = new PlaneGeometry(SIZE, SIZE, 44, 44).rotateX(-Math.PI / 2).translate(center.x, 0, center.z), wave = top.getAttribute("position"), glare = new BufferAttribute(new Float32Array(wave.count * 3), 3).setUsage(DynamicDrawUsage);
  top.setAttribute("color", glare);
  const surface = new Mesh(top, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));

  const rays = new Mesh(merge(Array.from({ length: 7 }, (_, i) => {
    const angle = i * 2.4, r = 5 + i * 2.6;
    return part(new ConeGeometry(1.5 + rng() * 1.4, depth * 1.05, 5, 1, true), palette.sunray, { at: [Math.cos(angle) * r, -depth * 0.52, center.z * 0.6 + Math.sin(angle) * r], rotate: [0.12, 0, 0.2] });
  })), new MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: 0.055, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }));

  const swarm = (geometry: BufferGeometry, count: number, material = solid as MeshLambertMaterial | MeshBasicMaterial) => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    object.add(mesh);
    return mesh;
  };
  const schools = palette.corals.slice(0, 3).map((shade, i) => ({ mesh: swarm(createReefFish(shade), SCHOOL), x: center.x + (i - 1) * 17, y: -depth + 5 + i * 1.3, z: center.z - sea.width / 2 - 8 - i * 2, phase: i * 2 }));
  const bubbles = swarm(new IcosahedronGeometry(0.045, 0), BUBBLES, new MeshBasicMaterial({ color: palette.foam, transparent: true, opacity: 0.65 }));
  const born = Array.from({ length: BUBBLES }, () => ({ x: 0, y: -999, z: 0, age: 1 }));

  const alive = new Map<number, Mesh>(), shapes = { shark: createShark(), jellyfish: createJellyfish(), barracuda: createBarracuda(), moray: createMoray() };
  const soft = new MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.86, emissive: palette.jelly, emissiveIntensity: 0.28 });
  for (const item of sea.items) {
    if (!(item.kind in shapes) || gathered.has(item.id)) continue;
    const mesh = new Mesh(shapes[item.kind as keyof typeof shapes], item.kind === "jellyfish" ? soft : solid);
    if (item.kind === "shark") mesh.scale.setScalar(1.35);
    alive.set(item.id, mesh);
    object.add(mesh);
  }
  object.add(floor, surface, rays);
  // Lustro wody we włazie suchego pokoju i pod sufitem tam, gdzie zostało trochę powietrza.
  if (sea.pockets.length) object.add(new Mesh(merge(sea.pockets.map(({ min, max, water, dry }) => {
    const [x, z, w, d] = dry ? [dry.hatch.x, dry.hatch.z, 1.7, 1.7] : [(min.x + max.x) / 2, (min.z + max.z) / 2, max.x - min.x, max.z - min.z];
    return part(new PlaneGeometry(w, d), palette.waterNear, { at: [x, water, z], rotate: [-Math.PI / 2, 0, 0] });
  })), new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, side: DoubleSide, depthWrite: false })));
  if (boat) object.add(hull, rope);

  const helper = new Object3D(), bright = new Color(palette.sunray), blue = new Color(palette.waterNear);
  let before = 0;
  return {
    object,
    update(time, player, still, sky) {
      surface.material.color.copy(sky);
      rays.material.color.copy(sky);
      const dt = Math.min(0.1, Math.max(0, time - before)), slow = still ? 0 : time;
      before = time;
      hull.position.y = still ? 0 : Math.sin(time * 1.1) * 0.08;
      for (let i = 0; i < wave.count; i++) {
        const x = wave.getX(i), z = wave.getZ(i), shine = 0.5 + 0.5 * Math.sin(x * 0.5 + slow * 1.1 + Math.sin(z * 0.4 + slow * 0.7) * 1.6);
        color.copy(blue).lerp(bright, 0.15 + shine * shine * 0.6 * (1 - Math.min(1, Math.hypot(x - player.x, z - player.z) / 45))).toArray(glare.array, i * 3);
      }
      glare.needsUpdate = true;
      for (const { mesh, x, y, z, phase } of schools) {
        for (let i = 0; i < SCHOOL; i++) {
          const a = time * 0.35 + phase + i * 0.13, r = 4 + (i % 4) * 0.5;
          helper.position.set(x + Math.cos(a) * r, y + Math.sin(i * 1.7) * 0.7, z + Math.sin(a) * r);
          helper.rotation.set(0, Math.atan2(-Math.sin(a), Math.cos(a)) + Math.sin(time * 8 + i) * 0.12, 0);
          helper.scale.setScalar(1);
          helper.updateMatrix();
          mesh.setMatrixAt(i, helper.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
      born.forEach((bubble, i) => {
        bubble.age += dt * 0.5;
        if (bubble.age >= 1) {
          // Oddech wychodzi seriami, więc bąbelki rodzą się po kilka.
          if (Math.sin(time * 2.2) > 0.75) Object.assign(bubble, { x: player.x + Math.sin(i * 2.1) * 0.2, y: player.y + 0.5, z: player.z + Math.cos(i * 2.1) * 0.2, age: (i % 5) * 0.04 });
          else bubble.y = -999;
        } else bubble.y += dt * 1.9;
        helper.position.set(bubble.x + Math.sin(time * 5 + i) * 0.06, Math.min(-0.05, bubble.y), bubble.z);
        helper.rotation.set(0, 0, 0);
        helper.scale.setScalar(bubble.y < -500 ? 0 : 0.6 + (i % 3) * 0.35);
        helper.updateMatrix();
        bubbles.setMatrixAt(i, helper.matrix);
      });
      bubbles.instanceMatrix.needsUpdate = true;
      for (const [id, mesh] of alive) {
        const item = sea.items[id]!, at = whereIs(item, sea, time);
        mesh.position.set(at.x, at.y, at.z);
        mesh.rotation.y = at.heading + ((item.kind === "shark" || item.kind === "barracuda") && !still ? Math.sin(time * (item.kind === "shark" ? 4 : 11)) * 0.09 : 0);
        if (item.kind === "jellyfish" && !still) mesh.scale.set(1 + Math.sin(time * 2.4 + id) * 0.09, 1 - Math.sin(time * 2.4 + id) * 0.12, 1 + Math.sin(time * 2.4 + id) * 0.09);
      }
    },
    remove(id) {
      const mesh = alive.get(id);
      if (mesh) object.remove(mesh);
      alive.delete(id);
    },
  };
}
