import { CircleGeometry, Color, Frustum, Matrix4, OctahedronGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Sphere, type Camera } from "three";
import { creatures, type CreatureId } from "../game/data/creatures";
import { creatureModels, isPerson, personLooks } from "../models/creatures";
import { folkPose, gripTilt, jobPhase } from "../models/folkMoves";
import { isArmed, isReaching, isSpearman } from "../models/people";
import type { Bench } from "./benchView";
import { PACE, type Animal } from "./creatures";

/** Najwyżej tylu przedstawicieli jednego gatunku widać naraz. */
const MOST = 14;
/** Człowiek leży na wznak, a nie jak pokonane zwierzę. */
const LYING = { pitch: -Math.PI / 2, up: 0.32 };

/** Wspólny materiał: kończyny ruszają się w shaderze, rany migają na czerwono, a oczy świecą. */
function createSkin(): MeshLambertMaterial {
  const skin = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  skin.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 limb;\nattribute float glow;\nattribute vec3 gait;\nvarying float vGlow;\nvarying float vHurt;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vGlow = glow; vHurt = gait.z;
        float bend = sin(gait.x) * limb.z * gait.y, co = cos(bend), si = sin(bend);
        if (limb.w < 0.5) { vec2 arm = transformed.yz - limb.xy; transformed.yz = limb.xy + vec2(arm.x * co - arm.y * si, arm.x * si + arm.y * co); }
        // Wąż: po ciele biegnie fala, najsłabsza przy głowie.
        else if (limb.w > 1.5) transformed.x += sin(gait.x * 1.6 - transformed.z * 5.0) * limb.z * gait.y * (1.1 - transformed.z * 0.5);
        else { vec2 arm = transformed.xy - limb.xy; transformed.xy = limb.xy + vec2(arm.x * co - arm.y * si, arm.x * si + arm.y * co); }`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlow;\nvarying float vHurt;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow + vec3(0.75, 0.06, 0.03) * vHurt;");
  };
  return skin;
}

/** Ludzie: kąty barków, łokci, bioder, kolan i tułowia każdego z osobna składa shader. */
function createFolkSkin(): MeshLambertMaterial {
  const skin = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  skin.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        attribute vec4 arm; attribute vec4 leg; attribute vec4 rig; attribute float glow; attribute vec3 gait;
        attribute vec4 pose; attribute vec4 turn; attribute vec4 cross_;
        varying float vGlow; varying float vHurt;
        vec2 swivel(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vGlow = glow; vHurt = gait.z;
        vec3 p = transformed;
        float hip = rig.w, knee = hip * 0.52, elbow = mix(rig.x, rig.z, 0.47), way = arm.x;
        vec2 bent = way < 0.0 ? pose.xy : pose.zw;
        float inner = (way < 0.0 ? cross_.x : cross_.y) * -way;
        if (arm.w > 0.5) {
          // Rzecz w dłoni: najpierw celuje trzonkiem tam, gdzie ma, a dopiero potem idzie za ręką.
          if (way != 0.0) { p.zx = swivel(p.zx - arm.zy, -inner) + arm.zy; p.yz = swivel(p.yz - vec2(rig.z, arm.z), cross_.z) + vec2(rig.z, arm.z); }
        }
        bool held = arm.w > 0.5 && way != 0.0;
        float upper = held ? 1.0 : arm.y, lower = held ? 1.0 : arm.z;
        p.yz = mix(p.yz, swivel(p.yz - vec2(elbow, 0.0), bent.y) + vec2(elbow, 0.0), lower);
        p.yz = mix(p.yz, swivel(p.yz - vec2(rig.x, 0.0), bent.x) + vec2(rig.x, 0.0), upper);
        p.zx = mix(p.zx, swivel(p.zx - vec2(0.0, way * rig.y), inner) + vec2(0.0, way * rig.y), upper);
        // Krok: noga, która idzie do przodu, zgina kolano.
        float phase = gait.x + (leg.x < 0.0 ? 3.14159 : 0.0), thigh = -sin(phase) * 0.52 * gait.y - turn.z * 0.95, shin = max(0.0, cos(phase)) * 0.95 * gait.y + turn.z * 1.65;
        p.yz = swivel(p.yz - vec2(knee, 0.0), shin * leg.z) + vec2(knee, 0.0);
        p.yz = swivel(p.yz - vec2(hip, 0.0), thigh * leg.y) + vec2(hip, 0.0);
        p.yz = swivel(p.yz - vec2(hip, 0.0), turn.x * leg.w) + vec2(hip, 0.0);
        p.zx = swivel(p.zx, turn.y * leg.w);
        p.y -= hip * (1.0 - 0.48 * cos(turn.z * 0.95) - 0.52 * cos(turn.z * 0.7));
        if (arm.w > 0.5 && arm.w < 8.5 && abs(arm.w - turn.w) > 0.5) p = vec3(0.0, 0.5, 0.0);
        transformed = p;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlow;\nvarying float vHurt;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow + vec3(0.75, 0.06, 0.03) * vHurt;");
  };
  return skin;
}
interface Flock { mesh: InstancedMesh; gait: InstancedBufferAttribute; /** Kąty ludzi. */ folk?: { pose: InstancedBufferAttribute; turn: InstancedBufferAttribute; cross: InstancedBufferAttribute } }

/** Pracownicy mają inne ręce niż rozbitek, więc pieniek i kozioł stoją od nich gdzie indziej. */
const NEAR = { split: 1.12, saw: 0.62 } as const;

export interface CreatureView {
  /** Pieńki i kozły, przy których ktoś teraz pracuje. */
  benches(): Bench[];
  object: Group;
  update(animals: readonly Animal[], now: number, heightOf: (animal: Animal) => number, still: boolean, camera: Camera): void;
}

export function createCreatureView(): CreatureView {
  const object = new Group(), skin = createSkin(), folkSkin = createFolkSkin(), benches: Bench[] = [], helper = new Object3D(), seen = new Frustum(), lens = new Matrix4(), body = new Sphere(undefined, 3.5);
  const flocks = new Map<CreatureId, Flock>();
  const shade = new InstancedMesh(new CircleGeometry(0.5, 12).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26, depthWrite: false }), 60);
  shade.frustumCulled = false;
  shade.instanceMatrix.setUsage(DynamicDrawUsage);
  object.add(shade);
  // Kryształ nad głową pokazuje czujność: rośnie i czerwienieje, a pełny oznacza, że stworzenie widzi gracza.
  const signs = new InstancedMesh(new OctahedronGeometry(0.16), new MeshBasicMaterial({ color: 0xffffff }), 40), calm = new Color(0xffe08a), wild = new Color(0xe0301e), tone = new Color();
  signs.frustumCulled = false;
  signs.instanceMatrix.setUsage(DynamicDrawUsage);
  signs.setColorAt(0, calm);
  object.add(signs);
  const flockOf = (kind: CreatureId) => {
    let flock = flocks.get(kind);
    if (!flock) {
      const geometry = creatureModels[kind](), changing = (size: number) => new InstancedBufferAttribute(new Float32Array(MOST * size), size).setUsage(DynamicDrawUsage) as InstancedBufferAttribute, gait = changing(3);
      const folk = isPerson(kind) ? { pose: changing(4), turn: changing(4), cross: changing(4) } : null;
      if (folk) { geometry.setAttribute("pose", folk.pose); geometry.setAttribute("turn", folk.turn); geometry.setAttribute("cross_", folk.cross); }
      geometry.setAttribute("gait", gait);
      const mesh = new InstancedMesh(geometry, folk ? folkSkin : skin, MOST);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      flocks.set(kind, (flock = { mesh, gait, ...(folk && { folk }) }));
      object.add(mesh);
    }
    return flock;
  };
  return {
    object,
    benches: () => [...benches],
    update(animals, now, heightOf, still, camera) {
      camera.updateMatrixWorld();
      seen.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const { mesh } of flocks.values()) mesh.count = 0;
      shade.count = signs.count = benches.length = 0;
      for (const one of animals) {
        if (one.hidden) continue;
        const ground = one.y ?? heightOf(one);
        // Kogo nie widać w kadrze, tego nie rysujemy, bo każdy gatunek to osobne wywołanie.
        if (!seen.intersectsSphere((body.center.set(one.x, ground + one.lift + 1, one.z), body))) continue;
        const { kind } = one.spawn, { mesh, gait, folk } = flockOf(kind), i = mesh.count;
        if (i >= MOST) continue;
        const { flies, swims } = creatures[kind], fast = Math.min(1, one.speed / 2.5), dying = one.mood === "dead" ? Math.min(1, one.time / 0.6) : 0;
        const bob = still || one.y !== undefined ? 0 : flies && one.lift > 0.1 ? Math.sin(now * 3 + one.spawn.id) * 0.12 : (one.job && one.job !== "carry" ? 0 : Math.abs(Math.sin(one.stride)) * 0.05 * fast) + (one.speed === 0 ? Math.sin(now * 1.8 + one.spawn.id) * 0.008 : 0);
        // Zamach: najpierw cofnięcie, potem rzut do przodu.
        const swing = one.mood === "lunge" ? one.time / PACE.lunge : 0, thrust = still ? 0 : swing < 0.6 ? -swing * 0.35 : (swing - 0.6) * 1.9;
        helper.position.set(one.x + Math.sin(one.heading) * thrust, ground + one.lift * (1 - dying) + bob + dying * 0.12 - Math.max(0, one.mood === "dead" ? one.time - PACE.dead + 0.9 : 0) * 0.6, one.z + Math.cos(one.heading) * thrust);
        // Pokonane przewraca się na bok i po chwili znika pod ziemią. Szkielet i mumia padają na twarz.
        helper.rotation.set(one.mood === "alert" && !still ? -0.12 : swing > 0.6 ? 0.2 : -(one.pitch ?? 0) - (one.y !== undefined && one.mood === "chase" ? 0.12 : 0), one.heading, dying * (Math.PI / 2) * (one.spawn.id % 2 ? 1 : -1), "YXZ");
        // Małpa zwisa z konaru głową w dół i lekko się kołysze.
        if (one.climb?.act === "hang" && !dying) helper.rotation.set(Math.PI + (still ? 0 : Math.sin(now * 1.7 + one.spawn.id) * 0.16), one.heading, 0, "YXZ");
        if (one.asleep) { helper.position.y = ground + LYING.up; helper.position.x += Math.sin(one.heading) * 0.85; helper.position.z += Math.cos(one.heading) * 0.85; helper.rotation.set(LYING.pitch, one.heading, 0, "YXZ"); }
        helper.scale.setScalar(kind === "reefShark" ? 1.55 : kind === "dolphin" ? 1.25 : creatures[kind].folk ? 0.96 + ((one.spawn.id * 7) % 5) * 0.02 : 1);
        // Za osłoną przykuca.
        if (one.crouch) helper.scale.y *= 0.72;
        helper.updateMatrix();
        mesh.setMatrixAt(i, helper.matrix);
        const wings = flies && one.lift > 0.1 && !still;
        if (swims) gait.setXYZ(i, now * (kind === "dolphin" ? 9 : 2.6) + one.spawn.id, still ? 0 : 1, one.hurt);
        else gait.setXYZ(i, wings ? now * 15 + one.spawn.id : one.stride, dying ? 0 : wings ? 0.8 : flies ? 0 : Math.min(1, one.speed / 0.8), one.hurt);
        if (folk && isPerson(kind)) {
          const look = personLooks[kind], armed = isArmed(look), down = one.asleep || dying > 0;
          const pose = folkPose({ armed, stabs: isSpearman(look), reach: isReaching(look), speed: down ? 0 : one.speed, stride: one.stride, job: down ? undefined : one.job, lunge: swing > 0 && !still ? Math.min(1, swing) : 0, fierce: one.mood === "chase" || one.mood === "alert", now: now + one.spawn.id, still });
          folk.pose.setXYZW(i, ...pose.right, ...pose.left);
          folk.turn.setXYZW(i, pose.pitch, pose.twist, pose.crouch, pose.kit);
          folk.cross.setXYZW(i, ...pose.inward, gripTilt(pose, armed), 0);
          gait.setXYZ(i, pose.stride, down ? 0 : pose.pace, one.hurt);
          if (one.job === "split" || one.job === "saw") benches.push({ x: one.x, y: ground, z: one.z, turn: one.heading, away: NEAR[one.job], job: one.job, phase: (jobPhase(one.job, one.stride) + 0.02) % 1 });
        }
        mesh.count++;
        if (one.aware > 0.02 && one.mood !== "dead" && one.y === undefined && signs.count < 40) {
          helper.position.set(one.x, ground + one.lift + (kind === "skeleton" || kind === "zombie" || kind === "mummy" || creatures[kind].folk || one.spawn.raider !== undefined ? 2.35 : 1.65), one.z);
          helper.rotation.set(0, now * 2, 0);
          helper.scale.setScalar(0.5 + one.aware * 0.9);
          helper.scale.y *= 1.5;
          helper.updateMatrix();
          signs.setColorAt(signs.count, tone.copy(calm).lerp(wild, one.aware >= 1 ? 1 : one.aware * 0.6));
          signs.setMatrixAt(signs.count++, helper.matrix);
        }
        if (shade.count < 60 && !dying && !one.level && one.y === undefined) {
          helper.position.set(one.x, ground + 0.06, one.z);
          helper.rotation.set(0, 0, 0);
          helper.scale.setScalar(kind === "crab" || kind === "parrot" || kind === "viper" ? 0.5 : kind === "crocodile" ? 1.9 : kind === "wildBoar" || kind === "jaguar" || kind === "giantSpider" ? 1.5 : 1);
          helper.updateMatrix();
          shade.setMatrixAt(shade.count++, helper.matrix);
        }
      }
      for (const { mesh, gait, folk } of flocks.values()) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = gait.needsUpdate = true;
        if (folk) folk.pose.needsUpdate = folk.turn.needsUpdate = folk.cross.needsUpdate = true;
      }
      signs.instanceMatrix.needsUpdate = signs.instanceColor!.needsUpdate = true;
      signs.visible = signs.count > 0;
      shade.instanceMatrix.needsUpdate = true;
      shade.visible = shade.count > 0;
    },
  };
}
