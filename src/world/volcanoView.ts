import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Points, PointsMaterial, Quaternion, RingGeometry, Vector3 } from "three";
import { crater, fromCrater, type VolcanoPhase } from "../game/eruption";
import { createRng } from "../game/rng";
import { merge, part, roughen } from "../models/mesh";
import { VOLCANO } from "./field";
import { clearAt, FALL, rockAt, type Rock } from "./fallout";
import type { Point } from "./hex";
import { palette } from "./palette";

const PUFFS = 12, FLYING = 40, RINGS = 24, SHARDS = 7, FOUNTAIN = 12;
/** Dym: wysokość słupa i wielkość kłębów. */
const plumes: Record<VolcanoPhase, { high: number; size: number; pace: number }> = {
  asleep: { high: 0, size: 0, pace: 0 }, calm: { high: 110, size: 15, pace: 0.02 }, warning: { high: 230, size: 34, pace: 0.045 }, erupting: { high: 400, size: 62, pace: 0.09 },
};

/** Dym nad kraterem, kule lawy, czerwone kręgi pod spadającymi kamieniami i popiół w powietrzu. Każde to jedna siatka. */
export function createVolcanoView() {
  const object = new Group(), rng = createRng(1978);
  const smoke = new MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false });
  const plume = new InstancedMesh(merge([part(roughen(new IcosahedronGeometry(1, 1), 0.16, 4), palette.cloud)]), smoke, PUFFS);
  const ember = merge([part(roughen(new IcosahedronGeometry(1, 0), 0.2, 9), palette.lava)]);
  const heat = ember.getAttribute("color"), core = new Color(palette.flameCore);
  // Co trzecia ściana kamienia jest jaśniejsza, więc widać, że się żarzy.
  for (let i = 0; i < heat.count; i += 9) for (let j = i; j < i + 3; j++) heat.setXYZ(j, core.r, core.g, core.b);
  const bombs = new InstancedMesh(ember, new MeshBasicMaterial({ vertexColors: true, fog: false }), FLYING);
  const rings = new InstancedMesh(new RingGeometry(0.78, 1, 28).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: palette.redEyes, transparent: true, opacity: 0.85, depthWrite: false }), RINGS * 2);
  const grains = new Float32Array(260 * 3), dust = new BufferGeometry();
  for (let i = 0; i < grains.length; i++) grains[i] = rng();
  dust.setAttribute("position", new BufferAttribute(new Float32Array(grains.length), 3));
  const ash = new Points(dust, new PointsMaterial({ color: palette.ashSand, size: 0.09, transparent: true, opacity: 0.8, depthWrite: false }));
  for (const one of [plume, bombs, rings, ash]) { one.frustumCulled = false; object.add(one); }
  for (const one of [plume, bombs, rings]) one.instanceMatrix.setUsage(DynamicDrawUsage);

  const look = { ...plumes.calm, dark: 0 }, pale = new Color(0xb4aca6), black = new Color(0x4b4441), glow = new Color(0x4a1a08);
  const matrix = new Matrix4(), at = new Vector3(), spin = new Quaternion(), size = new Vector3(), up = new Vector3(0, 1, 0), normal = new Vector3(), axis = new Vector3(1, 0.4, 0.2).normalize();
  const bursts: { x: number; y: number; z: number; time: number }[] = [];
  let first = true;
  return {
    object,
    /** Odłamki po upadku kamienia. */
    burst(spot: Point & { y: number }) { bursts.push({ ...spot, time: 0 }); if (bursts.length > 6) bursts.shift(); },
    update(now: number, dt: number, phase: VolcanoPhase, rocks: readonly Rock[], eye: { x: number; y: number; z: number }, height: (p: Point) => number, still: boolean, fog: { near: number; far: number }) {
      const wanted = plumes[phase], ease = first || still ? 1 : Math.min(1, dt * 0.5), time = still ? 0 : now;
      first = false;
      for (const key of ["high", "size", "pace"] as const) look[key] += (wanted[key] - look[key]) * ease;
      look.dark += ((phase === "calm" || phase === "asleep" ? 0 : 1) - look.dark) * ease;
      // Dym ginie we mgle razem z górą, z której się unosi. Inaczej wisiałby nad pustym morzem.
      const away = fromCrater(eye), clear = clearAt(away, fog);
      plume.visible = look.size > 0.5 && clear > 0.03;
      if (plume.visible) {
        smoke.opacity = clear;
        if (smoke.transparent !== clear < 1) { smoke.transparent = clear < 1; smoke.needsUpdate = true; }
        smoke.color.copy(pale).lerp(black, look.dark);
        smoke.emissive.copy(glow).multiplyScalar(phase === "erupting" ? 1 : 0);
        for (let i = 0; i < PUFFS; i++) {
          const t = (time * wanted.pace + i / PUFFS) % 1, wide = look.size * (0.35 + t * 1.1) * Math.min(1, (1 - t) * 5) * Math.min(1, 0.4 + t * 6);
          at.set(crater.x + t * t * look.high * 0.55 + Math.sin(i * 2.4) * look.size * 0.35 * t, VOLCANO.height - 8 + t * look.high, crater.z + Math.cos(i * 2.4) * look.size * 0.4 * t);
          plume.setMatrixAt(i, matrix.compose(at, spin.setFromAxisAngle(up, i * 1.7 + t * 2), size.set(wide, wide * 0.85, wide)));
        }
        plume.instanceMatrix.needsUpdate = true;
      }
      let count = 0;
      const throwBomb = (x: number, y: number, z: number, scale: number, turn: number) => { if (count < FLYING) bombs.setMatrixAt(count++, matrix.compose(at.set(x, y, z), spin.setFromAxisAngle(axis, turn), size.setScalar(scale))); };
      for (const rock of rocks) { const p = rockAt(rock); if (p) throwBomb(p.x, p.y + 0.5, p.z, 0.62, rock.left * 7); }
      for (const one of bursts) {
        one.time += dt;
        if (one.time > 0.7) continue;
        for (let i = 0; i < SHARDS; i++) { const turn = i * 2.4 + one.x, t = one.time; throwBomb(one.x + Math.cos(turn) * t * 5, one.y + 0.2 + t * (5 + (i % 3)) - 9 * t * t, one.z + Math.sin(turn) * t * 5, 0.17 * (1 - t / 0.8), t * 9 + i); }
      }
      // Fontanna lawy nad kraterem.
      if (phase === "erupting" && !still && away < 3200) for (let i = 0; i < FOUNTAIN; i++) {
        const t = (now * 0.28 + i / FOUNTAIN) % 1, turn = i * 2.4 + Math.floor(now * 0.28 + i / FOUNTAIN), out = 20 + (i % 4) * 13;
        throwBomb(crater.x + Math.cos(turn) * t * out, VOLCANO.level + 330 * t * (1 - t) * (0.7 + (i % 3) * 0.25), crater.z + Math.sin(turn) * t * out, 2.4, t * 9);
      }
      bombs.count = count;
      bombs.visible = count > 0;
      bombs.instanceMatrix.needsUpdate = true;
      let marks = 0;
      for (const { x, y, z, left, house } of rocks.slice(0, RINGS)) {
        if (house) continue;
        // Krąg leży na zboczu, a drugi rośnie w nim, aż kamień spadnie.
        normal.set(height({ x: x - 1, z }) - height({ x: x + 1, z }), 2, height({ x, z: z - 1 }) - height({ x, z: z + 1 })).normalize();
        spin.setFromUnitVectors(up, normal);
        for (const scale of [FALL.radius, FALL.radius * Math.max(0.05, 1 - left / FALL.warn)]) rings.setMatrixAt(marks++, matrix.compose(at.set(x, y + 0.14, z), spin, size.setScalar(scale)));
      }
      rings.count = marks;
      rings.visible = marks > 0;
      rings.instanceMatrix.needsUpdate = true;
      ash.visible = phase === "erupting" && !still;
      if (ash.visible) {
        const spots = dust.getAttribute("position"), box = 26, wrap = (v: number) => v - Math.floor(v);
        for (let i = 0; i < spots.count; i++) spots.setXYZ(i, eye.x + (wrap(grains[i * 3]! + now * 0.02 - eye.x / box) - 0.5) * box, eye.y + (wrap(grains[i * 3 + 1]! - now * 0.07 - eye.y / box) - 0.5) * box, eye.z + (wrap(grains[i * 3 + 2]! - eye.z / box) - 0.5) * box);
        spots.needsUpdate = true;
      }
    },
  };
}
