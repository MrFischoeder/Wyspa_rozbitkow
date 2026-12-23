import { BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, Line, LineBasicMaterial, Mesh, MeshLambertMaterial, Vector3 } from "three";
import type { ItemId } from "../game/data/items";
import type { Dropped } from "../game/state";
import { merge, part } from "../models/mesh";
import { palette } from "./palette";
import type { Flight, Spot } from "./projectiles";

/** Pocisk z grotem w stronę dodatniego z, środkiem w zerze. */
function shaft(length: number, thick: number, wood: number, tip: number, tail?: number): BufferGeometry {
  return merge([
    part(new CylinderGeometry(thick, thick, length, 4), wood, { rotate: [Math.PI / 2, 0, 0] }),
    part(new ConeGeometry(thick * 2.6, length * 0.16, 4), tip, { at: [0, 0, length * 0.55], rotate: [Math.PI / 2, 0, 0] }),
    ...(tail === undefined ? [] : [0, Math.PI / 2].map((turn) => part(new CylinderGeometry(thick * 4, thick * 4, thick * 0.6, 3), tail, { at: [0, 0, -length * 0.42], rotate: [0, 0, turn] }))),
  ]);
}
const models: Partial<Record<ItemId, (burning: boolean) => BufferGeometry>> = {
  arrow: () => shaft(0.8, 0.018, palette.trunk, palette.rockDark, palette.flag),
  bolt: () => shaft(0.45, 0.024, palette.trunkDark, palette.iron, palette.flag),
  spear: () => shaft(2.1, 0.032, palette.trunk, palette.obsidianLight),
  harpoon: () => shaft(1.9, 0.032, palette.trunkDark, palette.iron),
  speargun: () => shaft(1.1, 0.022, palette.iron, palette.iron),
  stone: () => part(new IcosahedronGeometry(0.12, 0), palette.rock),
  obsidian: () => part(new IcosahedronGeometry(0.15, 0), palette.obsidianLight, { scale: [1, 0.7, 1.3] }),
  torch: (burning) => merge([
    part(new CylinderGeometry(0.05, 0.035, 0.7, 5), palette.trunkDark, { rotate: [Math.PI / 2, 0, 0] }),
    ...(burning ? [part(new ConeGeometry(0.17, 0.5, 5), palette.flame, { at: [0, 0.2, 0.34] }), part(new ConeGeometry(0.1, 0.36, 5), palette.flameCore, { at: [0.03, 0.2, 0.38] })] : []),
  ]),
};

/** Pociski w locie, te leżące na ziemi i lina harpuna. Leżące są jedną siatką. */
export function createShotView() {
  const object = new Group(), solid = new MeshLambertMaterial({ vertexColors: true, flatShading: true }), way = new Vector3();
  const flying: Mesh[] = [], made = new Map<ItemId, BufferGeometry>();
  const points = new BufferAttribute(new Float32Array(6), 3), rope = new Line(new BufferGeometry().setAttribute("position", points), new LineBasicMaterial({ color: palette.hat }));
  rope.frustumCulled = false;
  rope.visible = false;
  object.add(rope);
  let lying: Mesh | null = null, seen: readonly Dropped[] | null = null, place: number | null = null, burning = -1;
  return {
    object,
    setFlying(flights: readonly Flight[], hand: Spot) {
      while (flying.length < flights.length) { const mesh = new Mesh(undefined, solid); flying.push(mesh); object.add(mesh); }
      rope.visible = false;
      for (const [i, mesh] of flying.entries()) {
        const one = flights[i];
        mesh.visible = one !== undefined;
        if (!one) continue;
        if (!made.has(one.itemId)) made.set(one.itemId, models[one.itemId]!(true));
        mesh.geometry = made.get(one.itemId)!;
        mesh.position.set(one.x, one.y, one.z);
        mesh.lookAt(way.set(one.x + one.vx, one.y + one.vy, one.z + one.vz));
        // Tylko broń na lince ma krótki zasięg.
        if (one.range > 50) continue;
        rope.visible = true;
        points.setXYZ(0, hand.x, hand.y, hand.z);
        points.setXYZ(1, one.x, one.y, one.z);
        points.needsUpdate = true;
      }
    },
    setLying(dropped: readonly Dropped[], site: number | null) {
      const fires = dropped.filter(({ burns }) => burns).length;
      if (seen && site === place && fires === burning && dropped.length === seen.length && dropped.every((one, i) => one.x === seen![i]!.x && one.z === seen![i]!.z)) return;
      seen = dropped;
      place = site;
      burning = fires;
      if (lying) { object.remove(lying); lying.geometry.dispose(); lying = null; }
      const here = dropped.filter((one) => one.site === site);
      if (here.length === 0) return;
      const mid = here[0]!;
      lying = new Mesh(merge(here.map((one, i) => {
        // Strzały i włócznie wbijają się skosem, a kamienie i pochodnie leżą.
        const geometry = models[one.itemId]!(Boolean(one.burns)), flat = one.itemId === "stone" || one.itemId === "obsidian" || one.itemId === "torch", length = one.itemId === "spear" ? 0.75 : one.itemId === "bolt" ? 0.14 : 0.28;
        if (!flat) geometry.rotateX(1.05);
        geometry.rotateY(i * 2.4 + one.x);
        return geometry.translate(one.x - mid.x, one.y - mid.y + (flat ? 0.07 : length), one.z - mid.z);
      })), solid);
      lying.position.set(mid.x, mid.y, mid.z);
      object.add(lying);
    },
  };
}
