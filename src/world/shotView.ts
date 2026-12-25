import { spears } from "../game/data/ranged";
import { createBambooSpear, createStickSpear } from "../models/objects";
import { BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, Line, LineBasicMaterial, Mesh, MeshLambertMaterial, Vector3 } from "three";
import { items, type ItemId } from "../game/data/items";
import { createHandheld } from "../models/handheld";
import type { Dropped } from "../game/state";
import { createCarcass } from "../models/carcass";
import { merge, part } from "../models/mesh";
import { meshy } from "../models/meshy";
import { createPalmLeaf } from "../models/plants";
import { palette } from "./palette";
import { TRUNK_LENGTH } from "./felling";
import type { Flight, Spot } from "./projectiles";
import { tumbles, type Tumbler } from "./tumble";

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
  obsidianArrow: () => shaft(0.8, 0.018, palette.trunk, palette.obsidianLight, palette.flag),
  bolt: () => shaft(0.45, 0.024, palette.trunkDark, palette.iron, palette.flag),
  spear: () => meshy("spear", { at: [0, 0, -1.2], rotate: [Math.PI / 2, 0, 0], scale: [2, 2.45, 2] }),
  stickSpear: () => createStickSpear(), bambooSpear: () => createBambooSpear(),
  harpoon: () => shaft(1.9, 0.032, palette.trunkDark, palette.iron),
  speargun: () => shaft(1.1, 0.022, palette.iron, palette.iron),
  stone: () => meshy("stoneB", { at: [0, -0.11, 0], scale: 0.24 }),
  obsidian: () => part(new IcosahedronGeometry(0.15, 0), palette.obsidianLight, { scale: [1, 0.7, 1.3] }),
  stick: () => part(new CylinderGeometry(0.03, 0.025, 0.8, 5), palette.trunk, { rotate: [Math.PI / 2, 0, 0] }),
  coconut: () => meshy("nut", { scale: 0.4 }),
  scrap: () => part(new BoxGeometry(0.2, 0.05, 0.16), palette.iron),
  torch: (burning) => merge([
    meshy("torch", { at: [0, 0, -0.42], rotate: [Math.PI / 2, 0, 0], scale: 0.85 }),
    ...(burning ? [meshy("torchFlame", { at: [0, 0.02, 0.34], scale: 0.52 })] : []),
  ]),
};

const rods = (count: number, length: number, thick: number, color: number) => Array.from({ length: count }, (_, i) => part(new CylinderGeometry(thick, thick, length * (1 - (i % 3) * 0.08), 5), color, { at: [(i % 3 - 1) * thick * 2.1, thick + Math.floor(i / 3) * thick * 1.8, (i % 2) * 0.05], rotate: [Math.PI / 2, 0, (i % 3 - 1) * 0.05] }));
const lumps = (color: number, size: number, count = 3) => Array.from({ length: count }, (_, i) => part(new IcosahedronGeometry(size, 0), color, { at: [Math.sin(i * 2.1) * size * 1.1, size * 0.8, Math.cos(i * 2.1) * size * 1.1] }));
/** Wszystko, co nie leży w stosie po swojemu, wygląda na ziemi tak jak w dłoni. */
const strewn = (id: ItemId, quantity: number) => Array.from({ length: Math.min(quantity, 3) }, (_, i) => {
  const one = createHandheld(id, items[id].category === "food").scale(1.25, 1.25, 1.25);
  one.computeBoundingBox();
  const { min, max } = one.boundingBox!;
  return one.translate(-(min.x + max.x) / 2, 0.01 - min.y, -(min.z + max.z) / 2).rotateY(i * 1.9).translate(Math.sin(i * 2.1) * 0.24 * Math.min(i, 1), 0, Math.cos(i * 2.1) * 0.24 * Math.min(i, 1));
});
/** Plecak i worek leżą jak węzełek z płótna. */
const sack = () => [part(new IcosahedronGeometry(0.24, 1), palette.sail, { at: [0, 0.2, 0], scale: [1, 0.85, 1] }), part(new ConeGeometry(0.1, 0.2, 6), palette.sail, { at: [0, 0.46, 0], rotate: [Math.PI, 0, 0] }), part(new CylinderGeometry(0.06, 0.06, 0.04, 6), palette.trunkDark, { at: [0, 0.38, 0] })];
/** Skóra rozłożona na ziemi: płat i cztery łapy. */
const pelt = (color: number) => [part(new BoxGeometry(0.6, 0.03, 0.85), color, { at: [0, 0.04, 0] }), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(new BoxGeometry(0.26, 0.028, 0.15), color, { at: [x * 0.38, 0.035, z * 0.34], rotate: [0, x * z * 0.5, 0] })))];
/** Rzeczy wyrzucone z plecaka, leżące na ziemi. */
const laid: Partial<Record<ItemId, (quantity: number) => BufferGeometry[]>> = {
  trunk: () => [meshy("log", { at: [0, 0.2, 0], rotate: [0, Math.PI / 2, 0], scale: [TRUNK_LENGTH, 1.15, 1.15] })],
  boarCarcass: () => [createCarcass("boarCarcass")], jaguarCarcass: () => [createCarcass("jaguarCarcass")], crocodileCarcass: () => [createCarcass("crocodileCarcass")], monitorCarcass: () => [createCarcass("monitorCarcass")], capybaraCarcass: () => [createCarcass("capybaraCarcass")], monkeyCarcass: () => [createCarcass("monkeyCarcass")], turtleCarcass: () => [createCarcass("turtleCarcass")],
  bone: (n) => Array.from({ length: Math.min(n, 4) }, (_, i) => [part(new CylinderGeometry(0.022, 0.022, 0.42, 5), palette.bone, { at: [0, 0.05 + i * 0.035, 0], rotate: [Math.PI / 2, i * 1.1, 0] }), ...[-1, 1].map((end) => part(new IcosahedronGeometry(0.045, 0), palette.bone, { at: [Math.sin(i * 1.1) * end * 0.21, 0.05 + i * 0.035, Math.cos(i * 1.1) * end * 0.21] }))]).flat(),
  rawHide: () => pelt(palette.rawHide), oldHide: () => pelt(palette.boneDark), scrapedHide: () => pelt(palette.rawHide), hide: () => pelt(palette.hide), agave: () => rods(3, 0.8, 0.07, palette.agave), agaveFiber: () => rods(6, 0.6, 0.015, palette.sail),
  leaf: (n) => Array.from({ length: Math.min(n, 4) }, (_, i) => createPalmLeaf([-0.5 + i * 0.07, 0.08 + i * 0.05, (i - 1.5) * 0.12], (i - 1.5) * 0.45)),
  axe: () => [meshy("axe", { at: [0, 0.09, -0.4], rotate: [Math.PI / 2, 0, 0], scale: 0.86 })], hammer: () => [meshy("hammer", { at: [0, 0.14, 0], scale: 0.62 })], sledge: () => [meshy("hammer", { at: [0, 0.2, 0], scale: 1.05 })],
  obsidianClub: () => [part(new BoxGeometry(0.13, 0.05, 1.1), palette.trunk, { at: [0, 0.06, 0] }), ...[0, 1, 2, 3].map((i) => part(new BoxGeometry(0.26, 0.025, 0.14), i % 2 ? palette.obsidianLight : palette.obsidian, { at: [0, 0.06, -0.1 + i * 0.18] }))],
  obsidianBlade: () => lumps(palette.obsidianLight, 0.09),
  knife: () => [meshy("knife", { at: [0, 0.06, 0], rotate: [Math.PI / 2, 0, 0], scale: 0.56 })], spear: () => [meshy("spear", { at: [0, 0.08, -1.2], rotate: [Math.PI / 2, 0, 0], scale: [2, 2.45, 2] })], torch: () => [meshy("torch", { at: [0, 0.08, -0.42], rotate: [Math.PI / 2, 0, 0], scale: 0.85 })],
  stickSpear: () => [createStickSpear().translate(0, 0.05, 0)], bambooSpear: () => [createBambooSpear().translate(0, 0.05, 0)],
  sharpStick: (n) => rods(Math.min(n, 5), 0.8, 0.03, palette.plankLight), shavings: (n) => rods(Math.min(n, 6), 0.22, 0.014, palette.plankLight), stick: (n) => rods(Math.min(n, 5), 0.8, 0.03, palette.trunk), branch: (n) => rods(Math.min(n, 3), 1.1, 0.045, palette.trunkDark), bamboo: () => rods(5, 1.2, 0.04, palette.bamboo), reed: () => rods(6, 1, 0.025, palette.reed),
  wood: (n) => rods(Math.min(n, 3), 1.2, 0.12, palette.trunk), hardwood: (n) => rods(Math.min(n, 3), 1.2, 0.12, palette.trunkDark), plank: () => [0, 1, 2].map((i) => part(new BoxGeometry(0.26, 0.05, 1.2), palette.trunk, { at: [i % 2 * 0.05, 0.03 + i * 0.055, 0] })),
  stone: (n) => Array.from({ length: Math.min(n, 3) }, (_, i) => meshy(i % 2 ? "stoneA" : "stoneB", { at: [Math.sin(i * 2.1) * 0.16, 0, Math.cos(i * 2.1) * 0.16], rotate: [0, i * 2, 0], scale: 0.28 })), clay: () => lumps(palette.trunk, 0.16), coconut: (n) => Array.from({ length: Math.min(n, 3) }, (_, i) => meshy("nut", { at: [Math.sin(i * 2.1) * 0.17, 0.14, Math.cos(i * 2.1) * 0.17], rotate: [1.2, i * 2, 0], scale: 0.4 })), obsidian: (n) => lumps(palette.obsidianLight, 0.14, Math.min(n, 3)), charcoal: (n) => lumps(palette.rockDark, 0.09, Math.min(n, 4)), scrap: (n) => lumps(palette.iron, 0.12, Math.min(n, 4)),
};

/** Pociski w locie, te leżące na ziemi i lina harpuna. Leżące są jedną siatką. */
export function createShotView() {
  const object = new Group(), solid = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: DoubleSide }), way = new Vector3();
  const flying: Mesh[] = [], made = new Map<ItemId, BufferGeometry>();
  const points = new BufferAttribute(new Float32Array(6), 3), rope = new Line(new BufferGeometry().setAttribute("position", points), new LineBasicMaterial({ color: palette.hat }));
  rope.frustumCulled = false;
  rope.visible = false;
  object.add(rope);
  let lying: Mesh | null = null, seen: readonly Dropped[] | null = null, place: number | null = null, burning = -1;
  return {
    object,
    /** `rolling` to rzeczy, które się odbijają i toczą. */
    setFlying(flights: readonly Flight[], hand: Spot, rolling: readonly Tumbler[] = []) {
      while (flying.length < flights.length + rolling.length) { const mesh = new Mesh(undefined, solid); flying.push(mesh); object.add(mesh); }
      rope.visible = false;
      for (const [i, mesh] of flying.entries()) {
        const loose = rolling[i - flights.length];
        if (loose && i >= flights.length) {
          if (!made.has(loose.itemId)) made.set(loose.itemId, (models[loose.itemId] ?? models.stone!)(true));
          mesh.visible = true;
          mesh.geometry = made.get(loose.itemId)!;
          mesh.position.set(loose.x, loose.y, loose.z);
          mesh.rotation.set(0, 0, 0);
          if (Math.hypot(loose.vx, loose.vz) > 0.01) mesh.lookAt(way.set(loose.x + loose.vx, loose.y, loose.z + loose.vz));
          mesh.rotateX(loose.roll);
          continue;
        }
        const one = flights[i];
        mesh.visible = one !== undefined;
        if (!one) continue;
        if (!made.has(one.itemId)) made.set(one.itemId, models[one.itemId]!(true));
        mesh.geometry = made.get(one.itemId)!;
        mesh.position.set(one.x, one.y, one.z);
        mesh.lookAt(way.set(one.x + one.vx, one.y + one.vy, one.z + one.vz));
        // Rzucone kamienie, patyki i pochodnie koziołkują.
        if (tumbles(one.itemId)) mesh.rotateX(one.gone * 1.3);
        // Tylko broń na lince ma krótki zasięg.
        if (one.range > 50) continue;
        rope.visible = true;
        points.setXYZ(0, hand.x, hand.y, hand.z);
        points.setXYZ(1, one.x, one.y, one.z);
        points.needsUpdate = true;
      }
    },
    /** `moving` to miejsca rzeczy, które dopiero tam lecą, więc jeszcze ich nie widać. */
    setLying(all: readonly Dropped[], site: number | null, moving: ReadonlySet<string> = new Set()) {
      const dropped = moving.size ? all.filter(({ x, z }) => !moving.has(`${x},${z}`)) : all;
      const fires = dropped.filter(({ burns }) => burns).length;
      if (seen && site === place && fires === burning && dropped.length === seen.length && dropped.every((one, i) => one.x === seen![i]!.x && one.z === seen![i]!.z && one.quantity === seen![i]!.quantity)) return;
      seen = dropped;
      place = site;
      burning = fires;
      if (lying) { object.remove(lying); lying.geometry.dispose(); lying = null; }
      const here = dropped.filter((one) => one.site === site);
      if (here.length === 0) return;
      const mid = here[0]!;
      lying = new Mesh(merge(here.map((one, i) => {
        // Strzały i włócznie wbijają się skosem, a kamienie i pochodnie leżą.
        if (one.quantity !== undefined) return merge(laid[one.itemId]?.(one.quantity) ?? (items[one.itemId].carry ? sack() : strewn(one.itemId, one.quantity))).rotateY(one.turn ?? one.x * 5).translate(one.x - mid.x, one.y - mid.y + 0.01, one.z - mid.z);
        const geometry = models[one.itemId]!(Boolean(one.burns)), flat = one.itemId === "stone" || one.itemId === "stick" || one.itemId === "obsidian" || one.itemId === "torch", length = spears.has(one.itemId) ? (one.itemId === "stickSpear" ? 0.5 : 0.75) : one.itemId === "bolt" ? 0.14 : 0.28;
        if (!flat) geometry.rotateX(1.05);
        geometry.rotateY(i * 2.4 + one.x);
        return geometry.translate(one.x - mid.x, one.y - mid.y + (flat ? 0.07 : length), one.z - mid.z);
      })), solid);
      lying.position.set(mid.x, mid.y, mid.z);
      object.add(lying);
    },
  };
}
