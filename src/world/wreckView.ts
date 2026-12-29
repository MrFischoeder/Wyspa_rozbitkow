import { DoubleSide, FrontSide, Group, Mesh, MeshLambertMaterial } from "three";
import type { Position } from "../game/state";
import { wreckModel } from "../models/wrecks";
import { between, holds, roomAt, type Beached } from "./beached";
import type { Point } from "./hex";
import type { Ruin } from "./ruins";

/** Jak daleko widać wrak i jak daleko jego wnętrze. */
const SEEN: Record<Beached, number> = { plane: 420, ship: 900, freighter: 1200 }, INDOORS = 45;

/** Wraki na lądzie. Gdy gracz jest w środku, znika kadłub albo nadbudówka, a zostają ściany zwrócone do niego, więc kamera widzi wnętrze bez przeszkód. */
export function createWreckView() {
  const object = new Group(), outer = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: DoubleSide }), inner = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: FrontSide });
  const wrecks = new Map<Ruin, { whole: Mesh; hull: Mesh; rooms: Mesh[] }>();
  const place = (wreck: Ruin) => {
    const { whole, hull, rooms } = wreckModel(wreck.kind as Beached);
    const put = (geometry: typeof hull, lining: boolean) => {
      const mesh = new Mesh(geometry, lining ? inner : outer);
      mesh.position.set(wreck.x, wreck.y, wreck.z);
      mesh.rotation.y = wreck.turn;
      mesh.castShadow = !lining;
      mesh.receiveShadow = true;
      mesh.visible = false;
      object.add(mesh);
      return mesh;
    };
    const made = { whole: put(whole, false), hull: put(hull, false), rooms: rooms.map((one) => put(one, true)) };
    wrecks.set(wreck, made);
    return made;
  };
  return {
    object,
    update(all: readonly Ruin[], player: Position, eye: Point & { y: number }) {
      for (const wreck of all) {
        const kind = wreck.kind as Beached, away = Math.hypot(wreck.x - player.x, wreck.z - player.z), seen = away < SEEN[kind], known = wrecks.get(wreck);
        if (!seen && !known) continue;
        const { whole, hull, rooms } = known ?? place(wreck), near = away < INDOORS, plans = holds[kind].rooms, at = wreck.inside(eye);
        const own = near ? plans[roomAt(kind, wreck.inside(player), player.level ?? 0)] : undefined;
        // Kamera, która sama wjechała w kadłub, też nic nie traci.
        const eyes = near && !own && !player.level && eye.y < wreck.y + 3.4 && roomAt(kind, at, 0) >= 0;
        whole.visible = seen && !own && !eyes;
        hull.visible = own?.level === 1;
        rooms.forEach((mesh, i) => { const room = plans[i]!; mesh.visible = near && !(own?.level === 0 && room.level) && !(own && between(own, room, at.x)); });
      }
    },
  };
}
