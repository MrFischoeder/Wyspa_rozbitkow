import { BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry } from "three";
import type { LockId } from "../game/data/locks";
import type { SiteKind } from "../game/data/sites";
import { createRng } from "../game/rng";
import { createGate, createGenerator, createHatchLid, createLiftCage, createShaftLadder, createSwitch } from "../models/machines";
import { paintMurals } from "../models/murals";
import { vaultDrop, descents, DOORWAY, FLOOR, RAMP, TILE, type Cell, type Interior } from "./interior";
import { hasWall, placeMurals, SHEET, sides, wallPoint } from "./murals";
import { roundOff } from "./caveShape";
import { createNoise } from "./noise";
import { palette } from "./palette";

interface Look { wall: number; wallAlt: number; low: number; floor: number; floorAlt: number; ceiling: number; /** Jak bardzo ściany są powyginane, w metrach. */ rough: number }
const looks: Record<SiteKind, Look> = {
  cave: { wall: palette.rock, wallAlt: palette.rockDark, low: palette.rockDark, floor: palette.caveFloor, floorAlt: palette.rockDark, ceiling: palette.rockDark, rough: 0.5 },
  temple: { wall: palette.temple, wallAlt: palette.templeDark, low: palette.moss, floor: palette.templeDark, floorAlt: palette.temple, ceiling: palette.templeDark, rough: 0.06 },
  fort: { wall: palette.fort, wallAlt: palette.fortDark, low: palette.fortDark, floor: palette.plankDark, floorAlt: palette.plank, ceiling: palette.fortDark, rough: 0.1 },
  bunker: { wall: palette.concrete, wallAlt: palette.concrete, low: palette.army, floor: palette.concreteDark, floorAlt: palette.concreteDark, ceiling: palette.concreteDark, rough: 0 },
};

export interface InteriorView {
  object: Group;
  /** Z zewnątrz widać tylko schody, a światło dnia sięga kilka metrów w głąb. `day` to 1 na powierzchni i 0 głęboko pod ziemią. */
  update(day: number, outside: boolean, sky: Color): void;
  /** Winda w bunkrze: wysokość klatki od 0 na dole do 1 na górze, czy ma prąd i czy właz przy drabinie jest otwarty. */
  work(lift: number, powered: boolean, unbolted: boolean): void;
  /** Które bramy w lochach są już otwarte. */
  unlock(opened: (lock: LockId) => boolean): void;
  dispose(): void;
}
/** Światło dnia słabnie za drzwiami e razy na tyle metrów. */
const DUSK = 5;

/** Ściany, podłoga i sufit jako jedna siatka. Trójkąty widać tylko od środka, więc kamera za ścianą nic nie zasłania. */
export function createInteriorMesh(placed: Interior): InteriorView {
  const { size, isMaze, annex, stairs, bounds, siphons, basement, gates, center, kind, height, door } = placed.local, look = looks[kind], sill = placed.local.heightAt(door.x, door.z);
  const rng = createRng(placed.seed + 5), noise = [1, 2, 3].map((n) => createNoise(placed.seed + n * 101));
  const positions: number[] = [], colors: number[] = [], color = new Color(), other = new Color();
  type Vertex = [number, number, number];
  /** Przesunięcie zależy tylko od miejsca, więc sąsiednie ściany zawsze się stykają. Podłoga zostaje prawie równa. */
  const bend = ([x, y, z]: Vertex): Vertex => {
    if (kind === "cave") {
      // Skała nie zna prostych kątów: najpierw owal, a potem nierówności, także przy samym otworze.
      const { at, up } = roundOff(placed.local, x, y, z), rough = look.rough * Math.min(1, 0.45 + Math.max(0, door.z - z) / 6), [a, b, c] = noise.map((n) => n(x * 0.55 + y * 0.7, z * 0.55 - y * 0.45)) as Vertex;
      return [at[0] + a * rough * 0.7, at[1] + b * rough * (up < 0.01 ? 0.12 : 0.8), at[2] + c * rough * 0.7];
    }
    // Przy drzwiach ściany są proste, żeby pasowały do otworu w murze albo w skale.
    const rough = look.rough * Math.min(1, Math.max(0, (door.z - z - 1) / 4)), up = (y - bounds({ i: 0, j: Math.floor((z + (size * TILE) / 2) / TILE) }, x, z).floor) / height, [a, b, c] = noise.map((n) => n(x * 0.55 + y * 0.7, z * 0.55 - y * 0.45)) as Vertex;
    return [x + a * rough * 0.7, y + (up < 0.01 ? b * rough * 0.12 : b * rough), z + c * rough * 0.7];
  };
  const quad = (corners: [Vertex, Vertex, Vertex, Vertex], base: number, alt: number, mix: number) => {
    const [a, b, c, d] = corners.map(bend) as [Vertex, Vertex, Vertex, Vertex];
    for (const triangle of [[a, b, c], [a, c, d]]) {
      color.set(base).lerp(other.set(alt), mix).multiplyScalar(0.9 + rng() * 0.2);
      for (const v of triangle) { positions.push(...v); colors.push(color.r, color.g, color.b); }
    }
  };
  const cells: Cell[] = [...annex, ...(basement?.cells ?? [])], flight = new Set(stairs);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (isMaze(i, j)) cells.push({ i, j });
  const shafts = basement ? [basement.lift, basement.hatch] : [];
  const rows = Math.round(height), half = TILE / 2, block = () => (kind === "bunker" ? 0 : rng());
  // Schody są na początku siatki, bo z powierzchni rysuje się tylko je.
  let shell = 0;
  for (const cell of [...stairs, ...cells]) {
    const { i, j } = cell, { x, z } = center({ i, j }), steps = flight.has(cell);
    if (!steps && shell === 0) shell = positions.length / 3;
    const treads = steps && kind !== "cave";
    if (treads) for (let t = TILE * 2; t > 0; t--) {
      // Stopnie co pół metra. Postać idzie po pochylni o tym samym nachyleniu.
      const near = z - half + t / 2, far = near - 0.5, at = (v: number) => bounds({ i, j }, x, v - 0.25).floor, y = at(near), next = at(far);
      for (const s of [-half, 0]) {
        quad([[x + s, y, far], [x + s, y, near], [x + s + half, y, near], [x + s + half, y, far]], look.floor, look.floorAlt, rng() * 0.7);
        if (y - next > 0.02) quad([[x + s + half, next, far], [x + s, next, far], [x + s, y, far], [x + s + half, y, far]], look.floorAlt, look.floor, rng() * 0.3);
      }
    }
    for (let s = 0; s < TILE; s++) for (let t = 0; t < TILE; t++) {
      const l = x - half + s, n = z - half + t, floor = (u: number, v: number): Vertex => [u, bounds({ i, j }, u, v).floor, v], top = (u: number, v: number): Vertex => { const { floor, ceiling } = bounds({ i, j }, u, v); return [u, ceiling - vaultDrop(placed.local, u, v, ceiling - floor), v]; };
      if (!treads) quad([floor(l, n), floor(l, n + 1), floor(l + 1, n + 1), floor(l + 1, n)], look.floor, look.floorAlt, kind === "fort" ? s % 2 : rng() * 0.7);
      quad([top(l, n), top(l + 1, n), top(l + 1, n + 1), top(l, n + 1)], look.ceiling, look.ceiling, 0);
    }
    for (const side of sides) {
      if (!hasWall(placed.local, cell, side)) continue;
      for (let s = 0; s < TILE; s++) for (let row = 0; row < rows; row++) {
        const from = -half + s, low = row / rows, high = (row + 1) / rows;
        const at = (along: number, up: number) => wallPoint(placed.local, cell, side, along, up);
        const [base, alt] = row === 0 ? [look.low, look.wall] : [look.wall, look.wallAlt];
        quad([at(from, low), at(from + 1, low), at(from + 1, high), at(from, high)], base, alt, block());
      }
    }
  }
  // Szyby: ściany na całą wysokość, a w dwóch z nich otwory na korytarze.
  for (const { cell, middle: { x, z } } of shafts) {
    const { floor, ceiling } = bounds(cell, x, z), upper = ceiling - height, lower = floor + height, wall = (l: Vertex, r: Vertex, from: number, to: number) => {
      for (let y = from; y < to - 0.01; y++) { const top = Math.min(to, y + 1); quad([[l[0], y, l[2]], [r[0], y, r[2]], [r[0], top, r[2]], [l[0], top, l[2]]], look.wall, look.wallAlt, 0); }
    };
    wall([x - half, 0, z - half], [x + half, 0, z - half], floor, ceiling);
    wall([x + half, 0, z + half], [x - half, 0, z + half], floor, ceiling);
    wall([x + half, 0, z - half], [x + half, 0, z + half], floor, upper);
    wall([x - half, 0, z + half], [x - half, 0, z - half], lower, ceiling);
    quad([[x - half, floor, z - half], [x - half, floor, z + half], [x + half, floor, z + half], [x + half, floor, z - half]], look.floor, look.floorAlt, 0);
    quad([[x - half, ceiling, z - half], [x + half, ceiling, z - half], [x + half, ceiling, z + half], [x - half, ceiling, z + half]], look.ceiling, look.ceiling, 0);
  }
  // Ciemna skorupa tuż za ścianami schodów. Zasłania powierzchnię, gdy kamera otrze się o ścianę albo gdy między stopniami zostanie szpara.
  const cased = positions.length / 3;
  for (let z = door.z - (kind === "cave" ? 2.5 : DOORWAY.depth); z > 0.5 + door.z - stairs.length * TILE; z--) {
    const near = z, far = z - 1, at = (v: number) => { const { floor, ceiling } = bounds(stairs[0]!, door.x, v); return [floor - 0.45, ceiling + 0.4] as const; }, [f0, c0] = at(near), [f1, c1] = at(far), l = door.x - half - 0.35, r = door.x + half + 0.35;
    for (const [a, b, c, d] of [[[l, f1, far], [l, f0, near], [r, f0, near], [r, f1, far]], [[l, c1, far], [r, c1, far], [r, c0, near], [l, c0, near]], [[l, f0, near], [l, f1, far], [l, c1, far], [l, c0, near]], [[r, f1, far], [r, f0, near], [r, c0, near], [r, c1, far]]] as const) {
      for (const v of [a, b, c, a, c, d]) { positions.push(...v); colors.push(0.012, 0.012, 0.014); }
    }
  }
  // Mur z drzwiami widziany od środka. Jaskinia go nie ma: korytarz sam zwęża się w otwór i rozchyla ku skałom przed progiem.
  if (kind === "cave") {
    const { floor, ceiling } = bounds(stairs.at(-1)!, door.x, door.z), high = ceiling - floor, rim: (readonly [number, number])[] = [...Array.from({ length: rows + 1 }, (_, n) => [-half, n / rows] as const), ...[-1, 0, 1].map((s) => [s, 1] as const), ...Array.from({ length: rows + 1 }, (_, n) => [half, 1 - n / rows] as const)];
    const at = ([s, up]: readonly [number, number], z: number): Vertex => [door.x + s, floor + (high - vaultDrop(placed.local, door.x + s, door.z, high)) * up, z];
    for (let n = 0; n + 1 < rim.length; n++) quad([at(rim[n]!, door.z), at(rim[n + 1]!, door.z), at(rim[n + 1]!, door.z + 0.3), at(rim[n]!, door.z + 0.3)], look.wallAlt, look.wallAlt, 0);
  } else {
    const { half: opening, depth } = DOORWAY, z = door.z - depth, y = sill, top = bounds(stairs.at(-1)!, door.x, z).ceiling, [l, r, a, b] = [door.x - half, door.x + half, door.x - opening + 0.02, door.x + opening - 0.02];
    for (const [from, to] of [[l, a], [b, r]] as const) quad([[to, y, z], [from, y, z], [from, top, z], [to, top, z]], look.wall, look.wallAlt, block());
    // Framuga zasłania wycięte wnętrze kamiennych słupków.
    const edge = door.z + 0.44;
    quad([[a, y, z], [a, y, edge], [a, top, edge], [a, top, z]], look.wallAlt, look.wall, block());
    quad([[b, y, edge], [b, y, z], [b, top, z], [b, top, edge]], look.wallAlt, look.wall, block());
  }
  // Mur i skorupa muszą być w tej części siatki, którą widać z zewnątrz.
  const front = positions.length / 3 - cased, tail = [positions.splice(cased * 3), colors.splice(cased * 3)] as const;
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([...tail[0], ...positions]), 3));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array([...tail[1], ...colors]), 3));
  geometry.computeVertexNormals();
  const dusk = { value: 0 }, material = new MeshLambertMaterial({ vertexColors: true });
  const dim: MeshLambertMaterial["onBeforeCompile"] = (shader) => {
    shader.uniforms.uDay = dusk;
    shader.vertexShader = `uniform float uDay;\n${shader.vertexShader}`.replace("#include <color_vertex>", `#include <color_vertex>
      float inward = distance(position, vec3(${[door.x, sill + 1, door.z].map((v) => v.toFixed(3)).join(", ")}));
      vColor.rgb *= mix(1.0 + 4.0 * exp(-inward / 3.0), exp(-inward / ${DUSK.toFixed(1)}), uDay);`);
  };
  material.onBeforeCompile = dim;
  material.customProgramCacheKey = () => `interior${placed.site}`;
  // Malowidła leżą na tych samych punktach co ściany, więc przylegają do nich także tam, gdzie skała jest krzywa.
  const murals = placeMurals(placed), spots: number[] = [], sheet: number[] = [];
  let onStairs = 0;
  murals.all.forEach(({ cell, side, from, motif: { u, v, width, height: tall, up } }, index) => {
    if (index === murals.stairs) onStairs = spots.length / 3;
    for (let s = 0; s < width; s++) for (let row = 0; row < tall; row++) {
      const corner = (a: number, b: number) => ({ at: bend(wallPoint(placed.local, cell, side, from + s + a, (up + row + b) / rows)), uv: [(u + s + a) / SHEET, 1 - (v + tall - row - b) / SHEET] as const });
      const [a, b, c, d] = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)];
      for (const one of [a, b, c, a, c, d]) { spots.push(one.at[0] - side[0] * 0.012, one.at[1], one.at[2] - side[1] * 0.012); sheet.push(...one.uv); }
    }
  });
  const painted = new BufferGeometry(), paint = paintMurals(kind);
  painted.setAttribute("position", new BufferAttribute(new Float32Array(spots), 3));
  painted.setAttribute("uv", new BufferAttribute(new Float32Array(sheet), 2));
  painted.setAttribute("color", new BufferAttribute(new Float32Array(spots.length).fill(1), 3));
  painted.computeVertexNormals();
  const pigment = new MeshLambertMaterial({ map: paint, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), pictures = new Mesh(painted, pigment);
  pigment.onBeforeCompile = dim;
  pigment.customProgramCacheKey = () => `murals${placed.site}`;
  // Głęboko pod ziemią powierzchni się nie rysuje, a dzień w drzwiach widać z daleka, więc nie znika w ciemności.
  const day = new Mesh(new PlaneGeometry(kind === "cave" ? 4 : DOORWAY.half * 2, kind === "cave" ? 3.8 : 3.2), new MeshBasicMaterial({ color: palette.skyHorizon, fog: false }));
  day.position.set(door.x, sill + 1.6, door.z + (kind === "cave" ? 0.6 : 0));
  day.rotation.y = Math.PI;
  // Z zewnątrz korytarz kończy się ciemnością, bo labiryntu się wtedy nie rysuje.
  const dark = new Mesh(new PlaneGeometry(TILE + 2, height + 2), new MeshBasicMaterial({ color: palette.darkness, fog: false }));
  dark.position.set(door.x, sill - descents[kind].drop + height / 2, door.z - stairs.length * TILE);
  const group = new Group().add(new Mesh(geometry, material), day, dark, pictures), { spot } = placed;
  group.position.set(spot.x, spot.y, spot.z);
  group.rotation.y = spot.turn;
  const pools = new Group();
  if (siphons.length) {
    // Tafla wody na obu pochylniach. Resztę zasłaniają podłoga i sufit.
    const surface: number[] = [], long = RAMP * TILE;
    for (const [cx, z0, y] of siphons.flatMap(({ mouth, path, water }) => { const end = center(path.at(-RAMP)!); return [[mouth.x, mouth.z - long, water], [end.x, end.z + half - long, water]] as const; })) {
      const l = cx - half, r = cx + half, z1 = z0 + long;
      surface.push(l, y, z0, l, y, z1, r, y, z1, l, y, z0, r, y, z1, r, y, z0);
    }
    const water = new BufferGeometry();
    water.setAttribute("position", new BufferAttribute(new Float32Array(surface), 3));
    water.computeVertexNormals();
    pools.add(new Mesh(water, new MeshLambertMaterial({ color: palette.tunnelWater, transparent: true, opacity: 0.72, side: DoubleSide, depthWrite: false })));
  }
  group.add(pools);
  const doorsOf = gates.map(({ x, z, turn, lock }) => {
    // Zawias jest przy ścianie, więc otwarta brama staje wzdłuż korytarza.
    const hinge = new Group(), leaf = new Mesh(createGate(TILE - 0.02, height - 0.02, lock === null ? null : lock ? palette.gold : palette.rust), new MeshLambertMaterial({ vertexColors: true }));
    hinge.position.set(x - (Math.cos(turn) * TILE) / 2, FLOOR, z + (Math.sin(turn) * TILE) / 2);
    hinge.rotation.y = turn;
    leaf.position.x = TILE / 2;
    return { lock, turn, hinge: hinge.add(leaf) };
  });
  const cage = new Group(), lid = new Group(), machines = new Group(), glow = new MeshBasicMaterial({ color: palette.redEyes });
  if (basement) {
    const { lift, hatch, generator, drop } = basement, steel = new MeshLambertMaterial({ vertexColors: true }), put = (model: BufferGeometry, x: number, y: number, z: number, turn = 0, into: Group = machines) => { const mesh = new Mesh(model, steel); mesh.position.set(x, y, z); mesh.rotation.y = turn; into.add(mesh); };
    put(createGenerator(), generator.x, FLOOR, generator.z);
    cage.position.set(lift.middle.x, FLOOR, lift.middle.z);
    put(createLiftCage(TILE - 0.1, height - 0.35), 0, 0, 0, 0, cage);
    put(createShaftLadder(drop + 1.6), hatch.middle.x, FLOOR - drop, hatch.middle.z - half + 0.25);
    lid.position.set(hatch.middle.x + half, FLOOR, hatch.middle.z);
    put(createHatchLid(TILE - 0.02), 0, 0, 0, 0, lid);
    // Przyciski wiszą na ścianach tuż obok szybu, a lampka nad nimi mówi, czy jest prąd.
    for (const [x, y, side] of [[lift.middle.x + half - 0.08, FLOOR, 1], [lift.middle.x - half + 0.08, FLOOR - drop, -1]] as const) {
      put(createSwitch(), x, y, lift.middle.z + (half - 0.12), side > 0 ? 0 : Math.PI);
      const lamp = new Mesh(new BoxGeometry(0.1, 0.14, 0.14), glow);
      lamp.position.set(x, y + 1.68, lift.middle.z + (half - 0.12));
      machines.add(lamp);
    }
    group.add(machines.add(cage, lid));
  }
  if (doorsOf.length) group.add(...doorsOf.map(({ hinge }) => hinge));
  const bright = new Color(palette.skyHorizon);
  return {
    object: group,
    update(now, outside, sky) {
      dusk.value = now;
      geometry.setDrawRange(0, outside ? shell + front : Infinity);
      painted.setDrawRange(0, outside ? onStairs : Infinity);
      pictures.visible = !outside || onStairs > 0;
      day.visible = now <= 0;
      (day.material as MeshBasicMaterial).color.copy(bright).multiply(sky);
      dark.visible = outside;
      pools.visible = !outside;
      machines.visible = !outside;
      for (const { hinge } of doorsOf) hinge.visible = !outside;
    },
    unlock(opened) { for (const { lock, turn, hinge } of doorsOf) hinge.rotation.y = turn + (lock !== null && opened(lock) ? Math.PI * 0.47 : 0); },
    work(lift, powered, unbolted) {
      cage.position.y = FLOOR - (1 - lift) * (basement?.drop ?? 0);
      glow.color.set(powered ? palette.ghostEyes : palette.redEyes);
      lid.visible = !unbolted;
    },
    dispose() { paint.dispose(); group.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshLambertMaterial).dispose(); } }); },
  };
}
