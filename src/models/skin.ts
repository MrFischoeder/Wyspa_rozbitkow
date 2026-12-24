import { Bone, type BufferGeometry, Euler, Group, type KeyframeTrack, Matrix4, MeshLambertMaterial, type MeshStandardMaterial, type Object3D, Quaternion, type SkinnedMesh, Vector3 } from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

// Rozbitek z Meshy: siatka na szkielecie, która co klatkę naśladuje pozę prostej figurki z `objects.ts`.
// Dzięki temu każda poza jest opisana raz, a broń i pochodnia dalej trzymają się tych samych rąk.

/** Limity modelu. Pilnuje ich `tests/skin.test.ts`. */
export const SKIN = { triangles: 4500, bones: 30, bytes: 500_000, texture: 512, height: 1.8 };

export interface Puppet {
  group: Group;
  /** Tułów figurki: pochylenie i wysokość. */
  body: Group;
  legs: readonly Group[];
  arms: readonly Group[];
}
export interface Stance {
  /** Faza kroku albo null, gdy postać nie idzie. */
  stride: number | null;
  crouched: boolean;
  /** W wodzie i podczas snu stopy nie stoją na ziemi. */
  afloat: boolean;
  /** Ręce, które tylko machają przy chodzeniu. */
  swinging: readonly boolean[];
}
export interface Skin {
  /** Rzeczy na tułowiu, głowie i stopach. Leżą we współrzędnych stojącej postaci. */
  chest: Group; head: Group; feet: readonly Group[];
  show(on: boolean): void;
  follow(stance: Stance, dt: number): void;
}

const X = new Vector3(1, 0, 0), q1 = new Quaternion(), q2 = new Quaternion(), q3 = new Quaternion(), v1 = new Vector3(), v2 = new Vector3();
const about = (angle: number) => new Quaternion().setFromAxisAngle(X, angle);

/** `scale` to skala całej postaci na mapie, więc model dostaje odwrotną, żeby miał prawdziwy wzrost. */
export function createSkin({ scene, animations }: GLTF, puppet: Puppet, scale: number): Skin {
  const { group, body, legs, arms } = puppet, root = new Group();
  root.add(scene);
  root.scale.setScalar(1 / scale);
  const bones = new Map<string, Bone>();
  scene.traverse((one) => {
    if (one instanceof Bone) bones.set(one.name.replace(/^mixamorig:?/, ""), one);
    if (!(one as SkinnedMesh).isSkinnedMesh) return;
    const skinned = one as SkinnedMesh, { map } = skinned.material as MeshStandardMaterial;
    skinned.material = new MeshLambertMaterial({ map });
    skinned.frustumCulled = false;
  });
  const bone = (name: string) => { const found = bones.get(name); if (!found) throw new Error(`Brak kości ${name}`); return found; };
  const all = [...bones.values()], hips = bone("Hips"), spine = bone("Spine"), sides = ["Right", "Left"] as const;
  // Figurka ma ręce i nogi od strony -x, a potem +x. Postać patrzy w stronę +z, więc +x to jej lewa strona.
  const upper = sides.map((side) => bone(`${side}Arm`)), lower = sides.map((side) => bone(`${side}ForeArm`));
  const thighs = sides.map((side) => bone(`${side}UpLeg`)), shins = sides.map((side) => bone(`${side}Leg`)), soles = sides.map((side) => bone(`${side}Foot`));

  // Poza T: z niej liczy się każdy obrót, a rzeczy na postaci są do niej przypięte.
  root.updateMatrixWorld(true);
  const local = (one: Object3D) => one.getWorldQuaternion(new Quaternion()), bind = new Map(all.map((one) => [one, { turn: one.quaternion.clone(), at: one.position.clone(), facing: local(one) }]));
  /** Kostki i palce z ich wysokością nad ziemią, gdy postać stoi. */
  const ground = [...soles, ...sides.flatMap((side) => [bone(`${side}ToeBase`), bone(`${side}Toe_End`)])].map((one) => ({ one, rest: one.getWorldPosition(v1).y }));
  const pinned = (to: Bone) => { const holder = new Group(); holder.matrixAutoUpdate = false; holder.matrix.copy(new Matrix4().copy(to.matrixWorld).invert()); to.add(holder); return holder; };
  const chest = pinned(bone("Spine2")), head = pinned(bone("Head")), feet = soles.map(pinned);
  /** Zwieszona ręka: obrót z pozy T w dół, a potem wszystko tak, jak obraca ją figurka. */
  const hanging = [1, -1].map((side) => new Quaternion().setFromEuler(new Euler(0, 0, side * Math.PI / 2)));
  const splay = [-1, 1].map((side) => new Quaternion().setFromEuler(new Euler(0, 0, side * 0.2)));

  /** Ruch kości w animacji, z czasem od 0 do 1. Chód i bieg mieszają się tu ręcznie, bo zegarem jest przebyta droga. */
  const motion = (name: string) => {
    const clip = animations.find((one) => one.name === name);
    if (!clip) throw new Error(`Brak animacji ${name}`);
    return new Map(clip.tracks.flatMap((track) => {
      const [, who, what] = /^(.*)\.(quaternion|position)$/.exec(track.name) ?? [], mover = who && bones.get(who.replace(/^mixamorig:?/, ""));
      if (!mover || (what === "position" && mover !== hips)) return [];
      const at = (track as KeyframeTrack & { createInterpolant(): { evaluate(time: number): ArrayLike<number> } }).createInterpolant();
      return [[`${mover.name} ${what}`, (phase: number) => at.evaluate(phase * clip.duration)] as const];
    }));
  };
  const walk = motion("walk"), run = motion("run");
  const last = new Map(all.map((one) => [one, one.quaternion.clone()]));

  /** Obrót kości liczony w układzie stojącej postaci. */
  const facing = (one: Object3D, out: Quaternion) => out.copy(q3.copy(rootTurn).invert()).multiply(one.getWorldQuaternion(q2));
  const rootTurn = new Quaternion();
  const face = (one: Bone, turn: Quaternion) => { one.parent!.updateWorldMatrix(true, false); one.quaternion.copy(facing(one.parent!, q1).invert().multiply(turn)); one.updateWorldMatrix(false, false); };
  const nudge = (one: Bone, turn: Quaternion) => { one.updateWorldMatrix(true, false); face(one, turn.clone().multiply(facing(one, new Quaternion()))); };

  let pace = 0, before: number | null = null;
  group.add(root);
  return {
    chest, head, feet,
    show(on) { root.visible = on; },
    follow({ stride, crouched, afloat, swinging }, dt) {
      if (!root.visible) return;
      root.getWorldQuaternion(rootTurn);
      const going = stride !== null, lean = body.rotation.x;
      if (going && before !== null && dt > 0) pace += (Math.min(9, Math.abs(stride - before) / 2.6 / dt) - pace) * Math.min(1, dt * 6);
      before = stride;
      for (const [one, { turn, at }] of bind) { one.quaternion.copy(turn); one.position.copy(at); }
      if (going) {
        // Im szybciej, tym więcej biegu, a mniej chodu.
        const hurry = crouched ? 0 : Math.min(1, Math.max(0, (pace - 1.8) / 3.4)), phase = (((stride / (Math.PI * 2)) % 1) + 1) % 1;
        for (const one of all) {
          const slow = walk.get(`${one.name} quaternion`)?.(phase), fast = run.get(`${one.name} quaternion`)?.(phase);
          if (slow && fast) one.quaternion.fromArray(slow).slerp(q1.fromArray(fast), hurry).normalize();
        }
      }
      scene.updateMatrixWorld(true);
      if (lean) nudge(spine, about(lean));
      for (const i of [0, 1]) {
        if (going) {
          if (crouched) { nudge(thighs[i]!, about(-0.55)); nudge(shins[i]!, about(0.75)); }
        } else {
          const swing = legs[i]!.rotation.x, knee = afloat ? Math.max(0, swing) * 0.9 + 0.12 : Math.max(0, -swing) * 1.5 + Math.max(0, swing) * 1.7;
          const thigh = about(swing), shin = about(swing + knee);
          face(thighs[i]!, thigh.multiply(bind.get(thighs[i]!)!.facing));
          face(shins[i]!, shin.multiply(bind.get(shins[i]!)!.facing));
          face(soles[i]!, (afloat ? about(swing + knee + 0.9) : new Quaternion()).multiply(bind.get(soles[i]!)!.facing));
        }
        const arm = arms[i]!, idle = swinging[i]!;
        if (idle && going && !lean) continue;
        const turn = new Quaternion().setFromEuler(new Euler(lean)).multiply(arm.quaternion);
        if (idle) turn.multiply(splay[i]!);
        const hung = turn.multiply(hanging[i]!);
        face(upper[i]!, hung.clone().multiply(bind.get(upper[i]!)!.facing));
        face(lower[i]!, about(idle ? -0.25 : 0).multiply(hung).multiply(bind.get(lower[i]!)!.facing));
      }
      // Przejścia między pozami są płynne, ale zajęte ręce idą dokładnie za bronią.
      const blend = 1 - Math.exp(-dt * 22);
      for (const one of all) {
        const was = last.get(one)!, busy = [0, 1].some((i) => !swinging[i] && (one === upper[i] || one === lower[i]));
        if (!busy && dt > 0) one.quaternion.copy(q1.copy(was).slerp(one.quaternion, blend));
        was.copy(one.quaternion);
      }
      // Niższa stopa stoi na ziemi.
      root.position.y = 0;
      root.updateWorldMatrix(true, true);
      if (!afloat) {
        const sunk = Math.min(...ground.map(({ one, rest }) => group.worldToLocal(one.getWorldPosition(v1)).y - rest));
        root.position.y = -sunk + (going && !crouched ? Math.max(0, pace - 3) * 0.012 : 0);
        root.updateWorldMatrix(false, true);
      }
      // Ręce figurki wracają na prawdziwe barki, a z nimi broń.
      body.updateWorldMatrix(true, false);
      for (const i of [0, 1]) arms[i]!.position.copy(body.worldToLocal(upper[i]!.getWorldPosition(v2)));
    },
  };
}

/** Rzecz wymodelowana dla figurki, dopasowana do proporcji modelu. */
export function fitted(geometry: BufferGeometry, size: readonly [number, number, number], from: number, to: number, forward = 0): BufferGeometry {
  return geometry.translate(0, -from, 0).scale(...size).translate(0, to, forward);
}
