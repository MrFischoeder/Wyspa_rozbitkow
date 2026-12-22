import {
  AmbientLight, BackSide, BufferAttribute, CircleGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight, IcosahedronGeometry,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, PCFShadowMap, PerspectiveCamera, RingGeometry, Scene, SphereGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { isAdjacent, zones } from "../game/data/zones";
import { createRng } from "../game/rng";
import { merge, part, roughen } from "../models/mesh";
import { createCastaway } from "../models/objects";
import { createDecor, createGround } from "./island";
import { createLandmarks } from "./landmarks";
import { createMist, MIST_HEIGHT } from "./mist";
import { smoothstep } from "./noise";
import { palette } from "./palette";
import { findPath } from "./paths";
import { scatterDecor } from "./scatter";
import { createTerrain, HALF_DEPTH, HALF_WIDTH, zoneAtPoint, type Point } from "./terrain";
import { createSea, waterTime } from "./water";

export interface IslandView {
  render(now: number): void;
  resize(width: number, height: number): void;
  /** Prowadzi postać do sąsiedniej strefy. Obietnica spełnia się po dojściu. */
  walk(from: number, to: number): Promise<void>;
  reveal(zone: number): void;
  setTargets(zones: number[]): void;
  /** Pozycja strefy na ekranie w pikselach. */
  project(zone: number): { x: number; y: number; visible: boolean };
  /** Strefa pod palcem albo kursorem. */
  pick(x: number, y: number): number | null;
  recenter(): void;
  stats(): { triangles: number; drawCalls: number };
}

const WALK_SPEED = 7;
const REVEAL_SECONDS = 1.3;

export function createIslandView(canvas: HTMLCanvasElement, seed: number, startZone: number, reducedMotion: () => boolean): IslandView {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new Scene();
  const fog = new Fog(palette.skyHorizon, 90, 330);
  scene.fog = fog;
  addSkyAndLight(scene, seed);

  const terrain = createTerrain(seed);
  const paths = new Map<string, Point[]>();
  zones.forEach((_, a) => zones.forEach((_, b) => { if (a < b && isAdjacent(a, b)) paths.set(`${a}-${b}`, findPath(terrain, a, b)); }));
  const pathBetween = (a: number, b: number) => (a < b ? paths.get(`${a}-${b}`)! : [...paths.get(`${b}-${a}`)!].reverse());

  const layers = [createGround(terrain), createDecor(scatterDecor(terrain, [...paths.values()])), createLandmarks(terrain), createMist(terrain)];
  for (const { object } of layers) scene.add(object);
  scene.add(createSea(terrain));

  const discovered = zones.map(() => false);
  const revealing = new Map<number, number>();
  const setReveal = (zone: number, amount: number) => { for (const layer of layers) layer.setReveal(zone, amount); };

  const castaway = createCastaway();
  const shadow = new Mesh(new CircleGeometry(0.45, 12).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
  shadow.position.y = 0.09;
  castaway.group.add(shadow);
  castaway.group.rotation.y = 0.5;
  scene.add(castaway.group);
  const place = (p: Point) => castaway.group.position.set(p.x, terrain.heightAt(p.x, p.z), p.z);
  place(terrain.stand(startZone));

  const markerMaterial = new MeshBasicMaterial({ color: palette.marker, transparent: true, depthTest: false, depthWrite: false });
  const markers = Array.from({ length: 4 }, () => {
    const marker = new Mesh(new RingGeometry(1.25, 1.55, 28).rotateX(-Math.PI / 2), markerMaterial);
    marker.visible = false;
    marker.frustumCulled = false;
    marker.renderOrder = 5;
    scene.add(marker);
    return marker;
  });
  const surfaceAt = (x: number, z: number) => {
    const zone = zoneAtPoint(x, z);
    return Math.max(0, terrain.heightAt(x, z)) + (zone !== null && !discovered[zone] ? MIST_HEIGHT : 0);
  };

  const camera = new PerspectiveCamera(50, 1, 0.5, 700);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.rotateSpeed = 0.7;
  controls.minDistance = 12;
  controls.maxDistance = 125;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = 1.3;
  let homeDistance = 40;
  const home = new Vector3(0.12, 1, 0.95).normalize();
  const goal = new Vector3(), shift = new Vector3();
  /** Z bliska kamera patrzy na postać, z daleka na środek całej wyspy. */
  const updateGoal = () => {
    const far = smoothstep(homeDistance * 1.15, homeDistance * 1.9, controls.getDistance());
    goal.copy(castaway.group.position).setY(castaway.group.position.y + 1).lerp(shift.set(0, 1, 0), far);
  };
  const recenter = () => {
    controls.target.copy(castaway.group.position).setY(castaway.group.position.y + 1);
    camera.position.copy(controls.target).addScaledVector(home, homeDistance);
    controls.update();
  };

  let walking: { points: Point[]; lengths: number[]; done: number; resolve: () => void } | null = null;
  let last = 0, frame = 0;
  const size = new Vector2(1, 1);
  renderer.shadowMap.needsUpdate = true;

  const stepWalk = (dt: number) => {
    if (!walking) return;
    const { points, lengths } = walking;
    const total = lengths.at(-1)!;
    walking.done = reducedMotion() ? total : Math.min(total, walking.done + dt * WALK_SPEED);
    let i = 1;
    while (i < points.length - 1 && lengths[i]! < walking.done) i++;
    const a = points[i - 1]!, b = points[i]!, span = lengths[i]! - lengths[i - 1]!;
    const t = span > 0 ? (walking.done - lengths[i - 1]!) / span : 1;
    place({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    const turn = Math.atan2(b.x - a.x, b.z - a.z) - castaway.group.rotation.y;
    castaway.group.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12);
    castaway.pose(walking.done * 3.2);
    if (walking.done >= total) {
      const { resolve } = walking;
      walking = null;
      castaway.pose(null);
      resolve();
    }
  };

  const ray = new Vector3(), at = new Vector3();
  return {
    render(now) {
      const dt = Math.min(0.25, Math.max(0, now - last));
      last = now;
      frame++;
      if (!reducedMotion()) waterTime.value = now;
      stepWalk(dt);
      for (const [zone, progress] of revealing) {
        const next = reducedMotion() ? 1 : Math.min(1, progress + dt / REVEAL_SECONDS);
        setReveal(zone, smoothstep(0, 1, next));
        if (next >= 1) revealing.delete(zone); else revealing.set(zone, next);
        // Cienie są drogie, więc w trakcie animacji odświeżamy je co kilka klatek.
        if (next >= 1 || frame % 4 === 0) renderer.shadowMap.needsUpdate = true;
      }
      updateGoal();
      shift.copy(goal).sub(controls.target).multiplyScalar(reducedMotion() ? 1 : 1 - Math.exp(-dt * 5));
      controls.target.add(shift);
      camera.position.add(shift);
      controls.update();
      const floor = surfaceAt(camera.position.x, camera.position.z) + 2;
      if (camera.position.y < floor) { camera.position.y = floor; camera.lookAt(controls.target); }
      markerMaterial.opacity = reducedMotion() ? 0.8 : 0.62 + Math.sin(now * 3) * 0.25;
      renderer.render(scene, camera);
    },
    resize(width, height) {
      const ratio = controls.getDistance() / homeDistance, first = size.x === 1;
      size.set(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Na wąskim ekranie odsuwamy kamerę, żeby sąsiednie strefy mieściły się w kadrze.
      homeDistance = Math.min(54, Math.max(30, 12 / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect)));
      camera.updateProjectionMatrix();
      if (first) recenter();
      else camera.position.sub(controls.target).setLength(homeDistance * ratio).add(controls.target);
    },
    walk(from, to) {
      const points = pathBetween(from, to);
      const lengths = [0];
      for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z));
      return new Promise((resolve) => { walking = { points, lengths, done: 0, resolve }; });
    },
    reveal(zone) {
      if (discovered[zone]) return;
      discovered[zone] = true;
      revealing.set(zone, 0);
    },
    setTargets(targets) {
      markers.forEach((marker, i) => {
        const zone = targets[i];
        marker.visible = zone !== undefined;
        if (zone === undefined) return;
        const stand = terrain.stand(zone), position = marker.geometry.getAttribute("position") as BufferAttribute;
        const level = surfaceAt(stand.x, stand.z);
        const flat = new RingGeometry(1.25, 1.55, 28).rotateX(-Math.PI / 2).getAttribute("position");
        for (let v = 0; v < position.count; v++) {
          const x = stand.x + flat.getX(v), z = stand.z + flat.getZ(v);
          // Na stromym zboczu znacznik nie może wspinać się po ścianie.
          position.setXYZ(v, x, Math.min(level + 0.7, Math.max(level - 0.7, surfaceAt(x, z))) + 0.12, z);
        }
        position.needsUpdate = true;
      });
    },
    project(zone) {
      const stand = terrain.stand(zone);
      at.set(stand.x, surfaceAt(stand.x, stand.z) + 0.6, stand.z).project(camera);
      return { x: ((at.x + 1) / 2) * size.x, y: ((1 - at.y) / 2) * size.y, visible: at.z < 1 };
    },
    pick(x, y) {
      ray.set((x / size.x) * 2 - 1, 1 - (y / size.y) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
      // Idziemy wzdłuż promienia, aż zejdzie pod powierzchnię wyspy.
      for (let d = 1; d < 260; d += 0.3) {
        at.copy(camera.position).addScaledVector(ray, d);
        if (at.y > 14) continue;
        if (at.y < 0) return null;
        const zone = zoneAtPoint(at.x, at.z);
        if (zone !== null && terrain.heightAt(at.x, at.z) > -0.3 && at.y <= surfaceAt(at.x, at.z)) return zone;
      }
      return null;
    },
    recenter,
    stats: () => ({ triangles: renderer.info.render.triangles, drawCalls: renderer.info.render.calls }),
  };
}

function addSkyAndLight(scene: Scene, seed: number): void {
  const dome = new SphereGeometry(500, 24, 14);
  const position = dome.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  const top = new Color(palette.skyTop), horizon = new Color(palette.skyHorizon), color = new Color();
  for (let i = 0; i < position.count; i++) color.copy(horizon).lerp(top, smoothstep(0, 260, position.getY(i))).toArray(colors, i * 3);
  dome.setAttribute("color", new BufferAttribute(colors, 3));
  scene.add(new Mesh(dome, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false })));

  scene.add(new HemisphereLight(palette.skyLight, palette.groundLight, 1.5), new AmbientLight(0xffffff, 0.35));
  const sun = new DirectionalLight(palette.sun, 2.5);
  sun.position.set(-34, 52, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const reach = Math.hypot(HALF_WIDTH, HALF_DEPTH);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 160 });
  sun.shadow.normalBias = 0.12;
  scene.add(sun);

  const rng = createRng(seed + 9), clouds = new Group();
  const material = new MeshLambertMaterial({ vertexColors: true, fog: false });
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2 + rng() * 0.4, distance = 200 + rng() * 90;
    const puffs = Array.from({ length: 4 }, (_, p) => part(roughen(new IcosahedronGeometry(1, 1), 0.1, i * 7 + p), palette.cloud, { at: [(p - 1.5) * 9, rng() * 3, rng() * 5], scale: [9 + rng() * 5, 4 + rng() * 3, 7] }));
    const cloud = new Mesh(merge(puffs), material);
    cloud.position.set(Math.cos(angle) * distance, 45 + rng() * 40, Math.sin(angle) * distance);
    cloud.rotation.y = -angle + Math.PI / 2;
    clouds.add(cloud);
  }
  scene.add(clouds);
}
