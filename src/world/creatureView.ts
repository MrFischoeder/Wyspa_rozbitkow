import { CircleGeometry, Color, Frustum, Matrix4, OctahedronGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Sphere, type Camera } from "three";
import { creatures, type CreatureId } from "../game/data/creatures";
import { creatureModels } from "../models/creatures";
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

export interface CreatureView {
  object: Group;
  update(animals: readonly Animal[], now: number, heightOf: (animal: Animal) => number, still: boolean, camera: Camera): void;
}

export function createCreatureView(): CreatureView {
  const object = new Group(), skin = createSkin(), helper = new Object3D(), seen = new Frustum(), lens = new Matrix4(), body = new Sphere(undefined, 3.5);
  const flocks = new Map<CreatureId, { mesh: InstancedMesh; gait: InstancedBufferAttribute }>();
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
      const geometry = creatureModels[kind](), gait = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
      geometry.setAttribute("gait", gait);
      const mesh = new InstancedMesh(geometry, skin, MOST);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      flocks.set(kind, (flock = { mesh, gait }));
      object.add(mesh);
    }
    return flock;
  };
  return {
    object,
    update(animals, now, heightOf, still, camera) {
      camera.updateMatrixWorld();
      seen.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const { mesh } of flocks.values()) mesh.count = 0;
      shade.count = signs.count = 0;
      for (const one of animals) {
        if (one.hidden) continue;
        const ground = one.y ?? heightOf(one);
        // Kogo nie widać w kadrze, tego nie rysujemy, bo każdy gatunek to osobne wywołanie.
        if (!seen.intersectsSphere((body.center.set(one.x, ground + one.lift + 1, one.z), body))) continue;
        const { kind } = one.spawn, { mesh, gait } = flockOf(kind), i = mesh.count;
        if (i >= MOST) continue;
        const { flies, swims } = creatures[kind], fast = Math.min(1, one.speed / 2.5), dying = one.mood === "dead" ? Math.min(1, one.time / 0.6) : 0;
        const bob = still || one.y !== undefined ? 0 : flies && one.lift > 0.1 ? Math.sin(now * 3 + one.spawn.id) * 0.12 : Math.abs(Math.sin(one.stride)) * 0.05 * fast + (one.speed === 0 ? Math.sin(now * 1.8 + one.spawn.id) * 0.008 : 0);
        // Zamach: najpierw cofnięcie, potem rzut do przodu.
        const swing = one.mood === "lunge" ? one.time / PACE.lunge : 0, thrust = still ? 0 : swing < 0.6 ? -swing * 0.35 : (swing - 0.6) * 1.9;
        helper.position.set(one.x + Math.sin(one.heading) * thrust, ground + one.lift * (1 - dying) + bob + dying * 0.12 - Math.max(0, one.mood === "dead" ? one.time - PACE.dead + 0.9 : 0) * 0.6, one.z + Math.cos(one.heading) * thrust);
        // Pokonane przewraca się na bok i po chwili znika pod ziemią. Szkielet i mumia padają na twarz.
        helper.rotation.set(one.mood === "alert" && !still ? -0.12 : swing > 0.6 ? 0.2 : -(one.pitch ?? 0) - (one.y !== undefined && one.mood === "chase" ? 0.12 : 0), one.heading, dying * (Math.PI / 2) * (one.spawn.id % 2 ? 1 : -1), "YXZ");
        if (one.asleep) { helper.position.y = ground + LYING.up; helper.position.x += Math.sin(one.heading) * 0.85; helper.position.z += Math.cos(one.heading) * 0.85; helper.rotation.set(LYING.pitch, one.heading, 0, "YXZ"); }
        helper.scale.setScalar(kind === "reefShark" ? 1.55 : kind === "dolphin" ? 1.25 : creatures[kind].folk ? 0.96 + ((one.spawn.id * 7) % 5) * 0.02 : 1);
        // Za osłoną przykuca.
        if (one.crouch) helper.scale.y *= 0.72;
        helper.updateMatrix();
        mesh.setMatrixAt(i, helper.matrix);
        const wings = flies && one.lift > 0.1 && !still;
        if (swims) gait.setXYZ(i, now * (kind === "dolphin" ? 9 : 2.6) + one.spawn.id, still ? 0 : 1, one.hurt);
        else gait.setXYZ(i, wings ? now * 15 + one.spawn.id : one.stride, dying ? 0 : wings ? 0.8 : flies ? 0 : Math.min(1, one.speed / 0.8), one.hurt);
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
      for (const { mesh, gait } of flocks.values()) { mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; gait.needsUpdate = true; }
      signs.instanceMatrix.needsUpdate = signs.instanceColor!.needsUpdate = true;
      signs.visible = signs.count > 0;
      shade.instanceMatrix.needsUpdate = true;
      shade.visible = shade.count > 0;
    },
  };
}
