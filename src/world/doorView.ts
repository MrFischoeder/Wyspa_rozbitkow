import { BoxGeometry, type BufferGeometry, Color, InstancedMesh, Matrix4, MeshLambertMaterial, type Object3D, Group } from "three";
import { merge, part } from "../models/mesh";
import { createHatchDoor } from "../models/wrecks";
import type { Position } from "../game/state";
import type { Leaf } from "./home";
import { DOORWAY } from "./home";

// Skrzydła drzwi domów i bram palisady. Otwierają się przed graczem i jego ludźmi, a za nimi same się zamykają.

/** Z tak bliska otwierają się same, tak szeroko i tak szybko. */
const NEAR = 1.75, WIDE = 1.45, PACE = 4.5;
const white = 0xffffff, grey = 0xc4c4c4, iron = 0x6a6a6a;
/** Skrzydło zaczyna się przy zawiasie i biegnie wzdłuż osi x. Kolor daje miejsce, w którym wisi. */
const models: Record<Leaf["kind"], () => BufferGeometry> = {
  house: () => { const wide = DOORWAY - 0.1; return merge([
    ...[0, 1, 2].map((i) => part(new BoxGeometry(wide / 3 - 0.02, 2.05, 0.07), i === 1 ? grey : white, { at: [(wide / 3) * (i + 0.5), 1.05, 0] })),
    ...[0.4, 1.7].map((y) => part(new BoxGeometry(wide - 0.06, 0.12, 0.13), grey, { at: [wide / 2, y, 0] })), part(new BoxGeometry(0.06, 0.16, 0.2), iron, { at: [wide - 0.14, 1.02, 0] }),
  ]); },
  hatch: createHatchDoor,
  gate: () => merge([
    ...[0, 1, 2, 3].map((i) => part(new BoxGeometry(0.21, 1.42 + (i % 2) * 0.08, 0.09), i % 2 ? grey : white, { at: [0.13 + i * 0.235, 0.78, 0] })),
    ...[0.35, 1.2].map((y) => part(new BoxGeometry(0.92, 0.1, 0.16), grey, { at: [0.48, y, 0] })),
  ]),
};

export interface DoorView {
  object: Object3D;
  set(leaves: readonly Leaf[]): void;
  /** `friends` to ludzie gracza. `inside` mówi, czy gracz jest w tym samym domu, bo wtedy znikają drzwi, które by go zasłaniały. */
  update(dt: number, player: Position | null, friends: readonly Position[], yaw: number, inside: ((leaf: Leaf) => boolean) | null, still: boolean): void;
  /** Woła się, gdy skrzydło rusza i gdy się zatrzaśnie. */
  onMove: ((leaf: Leaf, opens: boolean) => void) | null;
}

export function createDoorView(): DoorView {
  const object = new Group(), material = new MeshLambertMaterial({ vertexColors: true, flatShading: true }), color = new Color(), matrix = new Matrix4(), shape: Partial<Record<Leaf["kind"], BufferGeometry>> = {};
  let rows: { mesh: InstancedMesh; leaves: { leaf: Leaf; open: number; side: number; shown: string }[] }[] = [];
  const view: DoorView = {
    object,
    onMove: null,
    set(leaves) {
      const before = new Map(rows.flatMap((row) => row.leaves.map((one) => [`${one.leaf.x.toFixed(2)},${one.leaf.z.toFixed(2)}`, one] as const)));
      for (const { mesh } of rows) { object.remove(mesh); mesh.dispose(); }
      rows = (["house", "gate", "hatch"] as const).flatMap((kind) => {
        const own = leaves.filter((one) => one.kind === kind);
        if (!own.length) return [];
        const mesh = new InstancedMesh((shape[kind] ??= models[kind]()), material, own.length);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        own.forEach((leaf, i) => mesh.setColorAt(i, color.set(leaf.color)));
        object.add(mesh);
        return [{ mesh, leaves: own.map((leaf) => { const old = before.get(`${leaf.x.toFixed(2)},${leaf.z.toFixed(2)}`); return { leaf, open: old?.open ?? 0, side: old?.side ?? 1, shown: "" }; }) }];
      });
    },
    update(dt, player, friends, yaw, inside, still) {
      const eye = { x: Math.sin(yaw), z: Math.cos(yaw) };
      for (const { mesh, leaves } of rows) {
        let changed = false;
        leaves.forEach((one, i) => {
          const { leaf } = one, near = (p: Position) => Math.hypot(p.x - leaf.middle.x, p.z - leaf.middle.z) < NEAR && (p.level ?? 0) === leaf.level;
          const comer = player && near(player) ? player : friends.find(near), normal = { x: Math.sin(leaf.turn), z: Math.cos(leaf.turn) };
          // Skrzydło odchyla się od tego, kto idzie, więc nigdy go nie uderza.
          if (comer && one.open < 0.05) one.side = (comer.x - leaf.x) * normal.x + (comer.z - leaf.z) * normal.z >= 0 ? 1 : -1;
          const was = one.open > 0;
          one.open = still ? Number(!!comer) : comer ? Math.min(1, one.open + dt * PACE) : Math.max(0, one.open - dt * PACE * 0.6);
          if (one.open > 0 !== was) view.onMove?.(leaf, !was);
          let hidden = false;
          if (player && inside?.(leaf)) {
            const side = eye.x * normal.x + eye.z * normal.z, away = (leaf.middle.x - player.x) * normal.x + (leaf.middle.z - player.z) * normal.z;
            hidden = leaf.level > (player.level ?? 0) || (Math.abs(side) > 0.3 && away * side > 0);
          }
          const key = `${one.open.toFixed(3)},${one.side},${hidden}`;
          if (key === one.shown) return;
          one.shown = key;
          changed = true;
          const eased = one.open * one.open * (3 - 2 * one.open);
          if (hidden) matrix.makeScale(0, 0, 0); else matrix.makeRotationY(leaf.turn + eased * WIDE * one.side);
          mesh.setMatrixAt(i, matrix.setPosition(leaf.x, leaf.y, leaf.z));
        });
        if (changed) mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
  return view;
}
