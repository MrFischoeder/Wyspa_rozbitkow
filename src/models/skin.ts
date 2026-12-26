import { Bone, type BufferGeometry, Euler, Group, type KeyframeTrack, Matrix4, Mesh, MeshLambertMaterial, type MeshStandardMaterial, type Object3D, Quaternion, type SkinnedMesh, Vector3 } from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { LookId } from "../game/data/looks";
import { addFists, HANDS } from "./fingers";
import { bodyOf, builds, createCollar, createGlasses, createHead, isNewLook, recolour } from "./looks";
import type { Move, Pose, V3 } from "./moves";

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
  /** Ruch z `moves.ts`: dłonie, broń i tułów. Null to sama poza figurki. */
  move: ((going: number, hurry: number) => Move | null) | null;
  /** Nogi w wodzie, gdy ręce robią co innego, na przykład mierzą z harpuna. */
  legs?: Pose["legs"] | undefined;
  /** Bez oddychania, gdy gracz ograniczył animacje. */
  still: boolean;
}
export interface Skin {
  /** Rzeczy na tułowiu, głowie i stopach. Leżą we współrzędnych stojącej postaci. */
  chest: Group; head: Group; feet: readonly Group[];
  /** Kończyny z miejscami początku i końca, do rękawic i spodni: oba przedramiona, uda i łydki, zawsze prawa strona przed lewą. */
  limbs: readonly { holder: Group; from: V3; to: V3; wide: number }[];
  /** Trzymana rzecz w układzie, w którym chwyt to [0, -0.64, 0], trzonek to +z, a ostrze -y. */
  tool: Group;
  /** To samo dla lewej ręki: światło albo tarcza. */
  other: Group;
  show(on: boolean): void;
  /** Zdejmuje model, bo gracz wybrał inną postać. */
  drop(): void;
  follow(stance: Stance, dt: number): void;
}

const X = new Vector3(1, 0, 0), q1 = new Quaternion(), q2 = new Quaternion(), q3 = new Quaternion(), v1 = new Vector3(), v2 = new Vector3();
const about = (angle: number) => new Quaternion().setFromAxisAngle(X, angle);

/** `scale` to skala całej postaci na mapie, więc model dostaje odwrotną, żeby miał prawdziwy wzrost. */
export function createSkin({ scene, animations }: GLTF, puppet: Puppet, scale: number, look: LookId = "bearded"): Skin {
  const { group, body, legs, arms } = puppet, root = new Group(), kind = bodyOf(look), build = builds[kind];
  root.add(scene);
  root.scale.setScalar(build.size / scale);
  const bones = new Map<string, Bone>();
  let hands: number[] = [];
  scene.traverse((one) => {
    if (one instanceof Bone) bones.set(one.name.replace(/^mixamorig:?/, ""), one);
    if (!(one as SkinnedMesh).isSkinnedMesh) return;
    const skinned = one as SkinnedMesh, { map } = skinned.material as MeshStandardMaterial;
    skinned.material = isNewLook(look) ? new MeshLambertMaterial({ vertexColors: true, flatShading: true }) : new MeshLambertMaterial({ map });
    skinned.frustumCulled = false;
    addFists(skinned.geometry, HANDS[kind]);
    if (isNewLook(look)) skinned.geometry = recolour(skinned.geometry, skinned.skeleton.bones.map(({ name }) => name), look);
    skinned.updateMorphTargets();
    hands = skinned.morphTargetInfluences!;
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
  const pinned = (to: Bone) => { const holder = new Group(); holder.matrixAutoUpdate = false; holder.matrix.copy(new Matrix4().copy(to.matrixWorld).invert().scale(new Vector3().setScalar(build.size))); to.add(holder); return holder; };
  const chest = pinned(bone("Spine2")), head = pinned(bone("Head")), feet = soles.map(pinned);
  // Rzeczy są modelowane na brodatego rozbitka. Na drobniejszej postaci są węższe, a buty stoją bliżej siebie.
  const holder = (to: Group, size: readonly [number, number, number], x = 0) => { const one = new Group(); one.scale.set(...size); one.position.set(x, 0, -0.04 * (1 - size[2])); to.add(one); return one; };
  const onChest = holder(chest, build.chest), onHead = holder(head, build.head), onFeet = feet.map((foot, i) => holder(foot, [1, 1, 1], (i ? -1 : 1) * build.foot));
  const spotIn = (one: Bone): V3 => { const { x, y, z } = one.getWorldPosition(v1).divideScalar(build.size); return [x, y, z]; };
  const limbs = [...sides.map((side) => ["ForeArm", "Hand", side]), ...sides.map((side) => ["UpLeg", "Leg", side]), ...sides.map((side) => ["Leg", "Foot", side])].map(([top, end, side]) => ({ holder: pinned(bone(`${side}${top}`)), from: spotIn(bone(`${side}${top}`)), to: spotIn(bone(`${side}${end}`)), wide: build.chest[0] }));
  if (isNewLook(look)) {
    const paint = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
    head.add(new Mesh(createHead(look), paint));
    if (kind === "man") chest.add(new Mesh(createCollar(look), paint));
  }
  if (look === "curly") head.add(new Mesh(createGlasses(), new MeshLambertMaterial({ vertexColors: true })));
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

  // Zginanie łokci i kolan: z miejsca dłoni albo stopy wychodzi obrót obu kości.
  const spotOf = (one: Object3D, out = new Vector3()) => group.worldToLocal(one.getWorldPosition(out));
  const basis = (way: Vector3, side: Vector3) => { const z = way.clone().normalize(), x = side.clone().addScaledVector(z, -side.dot(z)).normalize(); return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, new Vector3().crossVectors(z, x), z)); };
  const limbOf = (top: Bone, middle: Bone, end: Bone, bend: V3) => {
    const a = top.getWorldPosition(new Vector3()), b = middle.getWorldPosition(new Vector3()), c = end.getWorldPosition(new Vector3()), side = new Vector3(...bend);
    return { top, middle, end, upper: a.distanceTo(b), lower: b.distanceTo(c), first: basis(b.clone().sub(a), side).invert(), next: basis(c.clone().sub(b), side).invert() };
  };
  const armsOf = [0, 1].map((i) => limbOf(upper[i]!, lower[i]!, bone(`${sides[i]!}Hand`), [0, 0, 1])), legsOf = [0, 1].map((i) => limbOf(thighs[i]!, shins[i]!, soles[i]!, [0, 0, -1]));
  /** Kładzie koniec kończyny w `target`. `pole` mówi, w którą stronę wystaje łokieć albo kolano. Zwraca kierunek przedramienia. */
  const bendTo = ({ top, middle, upper: a, lower: b, first, next }: ReturnType<typeof limbOf>, target: Vector3, pole: Vector3): Vector3 => {
    const from = spotOf(top), way = target.clone().sub(from), length = Math.min(Math.max(way.length(), Math.abs(a - b) + 0.02), (a + b) * 0.998);
    way.normalize();
    const out = pole.clone().addScaledVector(way, -pole.dot(way)).normalize(), near = (a * a + length * length - b * b) / (2 * length), high = Math.sqrt(Math.max(0, a * a - near * near));
    const joint = from.clone().addScaledVector(way, near).addScaledVector(out, high), end = from.clone().addScaledVector(way, length), back = out.clone().negate(), fore = end.sub(joint);
    face(top, basis(joint.clone().sub(from), back).multiply(first).multiply(bind.get(top)!.facing));
    face(middle, basis(fore, back).multiply(next).multiply(bind.get(middle)!.facing));
    return fore.normalize();
  };
  /** Dłoń ustawia się kciukiem wzdłuż trzonka, a przedramię skręca się razem z nią o połowę. */
  const turnHand = ({ middle, end, next }: ReturnType<typeof limbOf>, fore: Vector3, thumb: Vector3) => {
    const turn = basis(fore, thumb).multiply(next);
    face(middle, facing(middle, new Quaternion()).slerp(turn.clone().multiply(bind.get(middle)!.facing), 0.5));
    // Nadgarstek ugina się tak, żeby trzonek leżał w poprzek dłoni.
    const tip = fore.clone().addScaledVector(thumb, -Math.max(-0.75, Math.min(0.75, fore.dot(thumb)))).normalize();
    face(end, basis(tip, thumb).multiply(next).multiply(bind.get(end)!.facing));
  };
  const wrists = armsOf.map(({ end }) => end), torso = [spine, bone("Spine1"), bone("Spine2")], neck = bone("Head");
  /** Średnie miejsce nadgarstka w chodzie i w biegu. Różnica od niego to samo machanie ręką. */
  const midway = [walk, run].map((clip) => {
    const sum = [new Vector3(), new Vector3()];
    for (let i = 0; i < 8; i++) {
      for (const one of all) { const turn = clip.get(`${one.name} quaternion`)?.(i / 8); if (turn) one.quaternion.fromArray(turn); }
      root.updateMatrixWorld(true);
      wrists.forEach((one, side) => sum[side]!.addScaledVector(chest.worldToLocal(one.getWorldPosition(v1)), 1 / 8));
    }
    for (const [one, { turn }] of bind) one.quaternion.copy(turn);
    root.updateMatrixWorld(true);
    return sum;
  });
  const sways = new Vector3(), tool = new Group(), other = new Group(), toolTurn = new Quaternion(), GRIP = new Vector3(0, -0.64, 0), PALM = build.palm, DEEP = 0.012;
  const otherTurn = new Quaternion();
  let armed = false, paired = false, going01 = 0, clock = 0;

  let pace = 0, before: number | null = null;
  group.add(root);
  group.add(tool, other);
  return {
    chest: onChest, head: onHead, feet: onFeet, limbs, tool, other,
    show(on) { root.visible = on; },
    drop() { group.remove(root, tool, other); },
    follow({ stride, crouched, afloat, swinging, move: ask, legs: paddling, still }, dt) {
      if (!root.visible) return;
      root.getWorldQuaternion(rootTurn);
      const going = stride !== null, lean = body.rotation.x;
      if (going && before !== null && dt > 0) pace += (Math.min(9, Math.abs(stride - before) / 2.6 / dt) - pace) * Math.min(1, dt * 6);
      before = stride;
      clock += dt;
      going01 += ((going ? 1 : 0) - going01) * Math.min(1, dt * 8);
      const hurry = crouched ? 0 : Math.min(1, Math.max(0, (pace - 1.8) / 3.4)), move = ask?.(going01, going ? hurry : hurry * going01) ?? null;
      root.position.y = 0;
      root.updateMatrixWorld(true);
      for (const [one, { turn, at }] of bind) { one.quaternion.copy(turn); one.position.copy(at); }
      if (going) {
        // Im szybciej, tym więcej biegu, a mniej chodu.
        const phase = (((stride / (Math.PI * 2)) % 1) + 1) % 1;
        for (const one of all) {
          const slow = walk.get(`${one.name} quaternion`)?.(phase), fast = run.get(`${one.name} quaternion`)?.(phase);
          if (slow && fast) one.quaternion.fromArray(slow).slerp(q1.fromArray(fast), hurry).normalize();
        }
      }
      scene.updateMatrixWorld(true);
      if (lean && !move) nudge(spine, about(lean));
      // Tułów skręca się po trochu w trzech kręgach, a głowa dalej patrzy przed siebie.
      const breath = going || afloat || still ? 0 : Math.sin(clock * 1.9) * 0.012;
      if (move || breath) {
        const { twist = 0, side = 0 } = move ?? {}, bow = (move?.lean ?? 0) + (move && crouched ? lean : 0) + breath;
        for (const one of torso) nudge(one, new Quaternion().setFromEuler(new Euler(bow / 3, twist / 3, -side / 3, "YXZ")));
        if (move?.head) nudge(neck, new Quaternion().setFromEuler(new Euler(-move.head[0], move.head[1], 0, "YXZ")));
        else if (!afloat) nudge(neck, new Quaternion().setFromEuler(new Euler(-bow * 0.6, -twist * 0.75, side * 0.6, "YXZ")));
      }
      /** Miejsce z ruchu przełożone na układ postaci. */
      const drop = move?.drop ?? 0, spot = (at: V3) => (move!.firm ? new Vector3(at[0], at[1] + drop, at[2]) : group.worldToLocal(chest.localToWorld(new Vector3(...at))));
      const chestTurn = move && !move.firm ? facing(torso[2]!, new Quaternion()).multiply(bind.get(torso[2]!)!.facing.clone().invert()) : new Quaternion(), heading = (way: V3) => new Vector3(...way).normalize().applyQuaternion(chestTurn);
      for (const i of [0, 1]) {
        const paddle = (move?.legs ?? paddling)?.[i];
        if (paddle) {
          // W wodzie noga idzie od biodra, a stopa jest wyciągnięta. Przy kopnięciu w bok zadziera się na zewnątrz.
          const [thigh, knee, out] = paddle, away = (angle: number) => new Quaternion().setFromEuler(new Euler(angle, 0, (i ? 1 : -1) * out, "ZXY"));
          face(thighs[i]!, away(thigh).multiply(bind.get(thighs[i]!)!.facing));
          face(shins[i]!, away(thigh + knee).multiply(bind.get(shins[i]!)!.facing));
          face(soles[i]!, away(thigh + knee + (knee > 1 ? 0.2 : 1)).multiply(bind.get(soles[i]!)!.facing));
        } else if (going) {
          if (crouched) { nudge(thighs[i]!, about(-0.55)); nudge(shins[i]!, about(0.75)); }
        } else if (move?.feet) {
          const [x, y, z] = move.feet[i]!;
          bendTo(legsOf[i]!, new Vector3(x, y + drop, z), new Vector3(x * 0.8, 0, 1));
          // Odsunięta w tył stopa stoi na palcach.
          face(soles[i]!, new Quaternion().setFromEuler(new Euler(afloat ? 0 : Math.max(0, -z - 0.32) * 4, x * 1.4, 0, "YXZ")).multiply(bind.get(soles[i]!)!.facing));
        } else {
          const swing = legs[i]!.rotation.x, knee = afloat ? Math.max(0, swing) * 0.9 + 0.12 : Math.max(0, -swing) * 1.5 + Math.max(0, swing) * 1.7;
          const thigh = about(swing), shin = about(swing + knee);
          face(thighs[i]!, thigh.multiply(bind.get(thighs[i]!)!.facing));
          face(shins[i]!, shin.multiply(bind.get(shins[i]!)!.facing));
          face(soles[i]!, (afloat ? about(swing + knee + 0.9) : new Quaternion()).multiply(bind.get(soles[i]!)!.facing));
        }
        if (i === 1 && move?.left) {
          // Lewa ręka trzyma swoje niezależnie od tego, co robi prawa. Jej miejsce idzie za klatką piersiową.
          const { grip, shaft, sway } = move.left, tilt = facing(torso[2]!, new Quaternion()).multiply(bind.get(torso[2]!)!.facing.clone().invert());
          const target = group.worldToLocal(chest.localToWorld(new Vector3(...grip))), from = spotOf(upper[1]!);
          if (going && sway) target.addScaledVector(chest.worldToLocal(wrists[1]!.getWorldPosition(new Vector3())).sub(midway[0]![1]!.clone().lerp(midway[1]![1]!, hurry)), sway);
          const fore = bendTo(armsOf[1]!, target.clone().addScaledVector(target.clone().sub(from).normalize(), -PALM), new Vector3(0.6, -0.8, -0.5));
          turnHand(armsOf[1]!, fore, new Vector3(...shaft).normalize().applyQuaternion(tilt));
          continue;
        }
        const arm = arms[i]!, idle = swinging[i]!, main = move?.hand === i;
        if (move && (main ? move.grip : move.second ?? move.free)) {
          const shaft = move.shaft && heading(move.shaft), blade = move.face && heading(move.face), target = spot(main || move.second ? move.grip! : move.free!);
          if (move.sway && (main || move.second)) {
            // Dłoń dalej macha w rytmie kroku, tylko słabiej.
            const swing = chest.worldToLocal(wrists[move.hand]!.getWorldPosition(new Vector3())).sub(midway[0]![move.hand]!.clone().lerp(midway[1]![move.hand]!, hurry));
            if (main) sways.copy(swing.multiplyScalar(move.sway));
            target.add(sways);
          }
          if (!main && move.second && shaft && blade) target.addScaledVector(shaft, move.second[0]).addScaledVector(blade, move.second[1]);
          const from = spotOf(upper[i]!), out = i ? 1 : -1, pole = !main && move.elbow ? new Vector3(...move.elbow) : new Vector3(out * (target.y > 1.6 + drop ? 1 : 0.55), -0.8, target.z > 0.1 ? -0.35 : -0.6);
          // Chwyt jest w środku dłoni, a kość kończy się w nadgarstku.
          const wrist = target.clone().addScaledVector(target.clone().sub(from).normalize(), -PALM);
          const fore = bendTo(armsOf[i]!, wrist, pole);
          turnHand(armsOf[i]!, fore, (main || move.second) && shaft ? shaft : move.legs ? new Vector3(-out, 0, 0.15) : new Vector3(-out * 0.6, 0.8, 0.2));
          continue;
        }
        // Wolna ręka macha w chodzie, a na postoju wisi.
        if (going && (move || (idle && !lean))) continue;
        const turn = new Quaternion().setFromEuler(new Euler(move ? 0 : lean));
        if (!move) turn.multiply(arm.quaternion);
        if (idle || move) turn.multiply(splay[i]!);
        const hung = turn.multiply(hanging[i]!);
        face(upper[i]!, hung.clone().multiply(bind.get(upper[i]!)!.facing));
        face(lower[i]!, about(idle || move ? -0.25 : 0).multiply(hung).multiply(bind.get(lower[i]!)!.facing));
      }
      // Przejścia między pozami są płynne, ale zajęte ręce idą dokładnie za bronią.
      const blend = 1 - Math.exp(-dt * 22);
      for (const one of all) {
        const was = last.get(one)!, busy = !move && [0, 1].some((i) => !swinging[i] && (one === upper[i] || one === lower[i]));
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
      // Broń leży w dłoni, a jej kierunek zmienia się płynnie.
      tool.visible = move?.shaft !== undefined;
      if (move?.shaft && move.face) {
        const z = heading(move.shaft), x = new Vector3().crossVectors(heading(move.face).negate(), z).normalize(), turn = q3.setFromRotationMatrix(new Matrix4().makeBasis(x, new Vector3().crossVectors(z, x), z));
        toolTurn.slerp(turn, armed && dt > 0 ? 1 - Math.exp(-dt * 26) : 1);
        const wrist = wrists[move.hand]!, palm = spotOf(wrist), fingers = spotOf(bone(`${sides[move.hand]!}HandMiddle4`), v2).sub(palm).normalize();
        tool.quaternion.copy(toolTurn);
        const inner = v2.clone().set(0, -1, 0).applyQuaternion(facing(wrist, new Quaternion()).multiply(bind.get(wrist)!.facing.clone().invert()));
        tool.position.copy(palm).addScaledVector(fingers, PALM).addScaledVector(inner, DEEP).sub(v1.copy(GRIP).add(v2.set(0, 0, move.choke ?? 0)).applyQuaternion(toolTurn));
      }
      armed = tool.visible;
      const second = move?.left ?? move?.beside;
      other.visible = second !== undefined;
      if (second) {
        const tilt = facing(torso[2]!, new Quaternion()).multiply(bind.get(torso[2]!)!.facing.clone().invert()), way = (at: V3) => (move!.left ? new Vector3(...at).normalize().applyQuaternion(tilt) : heading(at));
        const z = way(second.shaft), x = new Vector3().crossVectors(way(second.face).negate(), z).normalize();
        otherTurn.slerp(q3.setFromRotationMatrix(new Matrix4().makeBasis(x, new Vector3().crossVectors(z, x), z)), paired && dt > 0 ? 1 - Math.exp(-dt * 26) : 1);
        const palm = spotOf(wrists[1]!), fingers = spotOf(bone("LeftHandMiddle4"), v2).sub(palm).normalize();
        other.quaternion.copy(otherTurn);
        other.position.copy(palm).addScaledVector(fingers, PALM).sub(v1.copy(GRIP).applyQuaternion(otherTurn));
      }
      paired = other.visible;
      for (const i of [0, 1]) {
        const holds = (i === 1 && move?.left) || move && (move.hand === i ? move.shaft ?? move.fist : move.second ?? move.fist), fist = holds ? 1 : move?.open || afloat ? 0.08 : 0.32;
        hands[i] = hands[i]! + (fist - hands[i]!) * Math.min(1, dt * 14);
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
