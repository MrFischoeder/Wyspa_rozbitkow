import { BufferGeometry, DoubleSide, Color, Group, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from "three";
import { merge } from "../models/mesh";
import { meshy } from "../models/meshy";
import type { HangingNut } from "./finds";
import type { FieldItem, ItemKind } from "./fieldItems";
import type { Point } from "./hex";
import { bend, swaying } from "./sway";
import { itemModels, itemTint } from "./itemMeshes";

/** Dalej tych drobiazgów i tak nie widać. */
const SEEN = 75, STEP = 14;

/** Rzeczy po burzy i kokosy: wszystkie w pobliżu gracza to jedna siatka, układana od nowa, gdy gracz odejdzie. */
export function createLooseView() {
  const object = new Group(), material = swaying(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })), models = new Map<ItemKind, BufferGeometry>(), up = new Vector3(0, 1, 0), tint = new Color();
  let nuts: readonly HangingNut[] = [], items: readonly FieldItem[] = [], mesh: Mesh | null = null, at: Point = { x: Infinity, z: 0 };
  const shape = (item: FieldItem, from: Point) => {
    if (!models.has(item.kind)) models.set(item.kind, itemModels[item.kind]()[0]!.near);
    const model = models.get(item.kind)!.clone(), one = model.index ? model.toNonIndexed() : model, colors = one.getAttribute("color");
    for (const name of Object.keys(one.attributes)) if (!["position", "normal", "color"].includes(name)) one.deleteAttribute(name);
    bend(one, item.kind);
    itemTint(item, tint);
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, colors.getX(i) * tint.r, colors.getY(i) * tint.g, colors.getZ(i) * tint.b);
    return one.applyMatrix4(new Matrix4().compose(new Vector3(item.x - from.x, item.y - 0.05, item.z - from.z), new Quaternion().setFromAxisAngle(up, item.turn), new Vector3().setScalar(item.scale)));
  };
  const clear = () => { if (mesh) { object.remove(mesh); mesh.geometry.dispose(); mesh = null; } };
  return {
    object,
    /** Kokosy wiszące na palmach: zielone i brązowe. */
    setNuts(next: readonly HangingNut[]) { nuts = next; at = { x: Infinity, z: 0 }; },
    set(next: readonly FieldItem[]) { items = next; at = { x: Infinity, z: 0 }; },
    remove(id: number) { if (items.some((one) => one.id === id)) { items = items.filter((one) => one.id !== id); at = { x: Infinity, z: 0 }; } },
    update(player: Point) {
      if (Math.hypot(player.x - at.x, player.z - at.z) < STEP) return;
      at = { x: player.x, z: player.z };
      clear();
      const near = items.filter((one) => Math.hypot(one.x - at.x, one.z - at.z) < SEEN);
      const up = nuts.filter((one) => Math.hypot(one.x - at.x, one.z - at.z) < SEEN);
      if (near.length + up.length === 0) return;
      mesh = new Mesh(merge([...near.map((one) => shape(one, at)), ...up.map((one) => bend(meshy(one.ripe ? "nut" : "nutGreen", { at: [one.x - at.x, one.y, one.z - at.z], rotate: [0.3, one.id * 2.4, 0.2], scale: one.ripe ? 0.56 : 0.46 }), "coconut"))]), material);
      mesh.position.set(at.x, 0, at.z);
      mesh.receiveShadow = true;
      object.add(mesh);
    },
  };
}
