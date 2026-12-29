import { flameMaterial } from "../models/flames";
import { troddenAt } from "./ruins";
import type { BiomeId } from "../game/data/zones";
import { createNoise } from "./noise";
import { treeKinds } from "../game/data/nodes";
import { DoubleSide, BufferAttribute, BufferGeometry, type Color, Color as Paint, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, MeshBasicMaterial, Object3D, Sphere, Vector3, type Material } from "three";
import { createRng } from "../game/rng";
import { createClayPit } from "../models/objects";
import { createBough, createSprig, createStump, createSapCup } from "../models/plants";
import { createLump } from "../models/objects";
import { boughsOf, lumpsOf, MEADOW, sprigsOf, stretchOf } from "./boughs";
import { carvable } from "./carve";
import { bend, sways, swaying } from "./sway";
import { CELL, CHUNK, CHUNK_CELLS, POND, type Land } from "./field";
import type { FieldItem, ItemKind } from "./fieldItems";
import type { Point } from "./hex";
import { itemModels, itemTint, NEAR, SHADED, shadowless, type ItemMeshes, type Model } from "./itemMeshes";
import { archipelago } from "../game/data/zones";
import { seaCenter } from "./ocean";
import { smoothstep } from "./noise";
import { palette } from "./palette";
import { createLava, createPond, createWaterMaterial, MURKY, murkColor, swellOf, waterColor } from "./water";

// Cały archipelag naraz. Blisko gracza są dokładne kawałki terenu i pełne rośliny, a dalej uproszczone, sklejone w duże płyty.

/** Do tylu metrów powstają dokładne kawałki mapy, a znikają trochę dalej, żeby nie migały na granicy. */
/** Tyle metrów od gracza widać źdźbła dołożone do kępek trawy. */
const SPRIGS = 34;
const DETAIL = 120, KEEP = 155;
/** Co ile kratek siatki leżą węzły terenu widzianego z daleka. */
const COARSE = 5;
/** Płyty dalsze niż `from` metrów mają teren jeszcze prostszy: węzły co tyle kratek. */
const ROUGH = { step: 10, from: 320 };
/** Tyle kawałków ma bok dużej płyty. */
const TILE = 12;
/** Podział każdego bliskiego kawałka morza. Musi być wszędzie taki sam, bo inaczej fale rozchodzą się na stykach. */
const SEA_CELLS = 16;
/** Z daleka widać co trzecie drzewo, za to większe. */
const THIN = 3, FULLER = 1.32;
/** Od tylu metrów drzew na płycie ubywa, a na końcu zostaje ich podana część. Drobnych skał nie widać dalej niż `rocks`. */
const FADE = { from: 60, to: 560, least: 0.12, rocks: 300 };
/** Drzewa z płyt dalszych niż tyle metrów są w jednej siatce na gatunek, bo każda siatka to osobny draw call. Ile ich ubywa, zmienia się skokami, żeby nie układać ich od nowa w każdej klatce. */
const POOLED = 220, STEPS = 12;
/** Dno głębiej niż tyle metrów i tak zasłania woda. */
const HIDDEN = -2.6;

/** Budowle i wraki widać z każdej odległości. */
const landmarks: ReadonlySet<ItemKind> = new Set(["cave", "temple", "fort", "bunker", "station", "village", "wreck", "mast", "funnel", "buoy"]);
const isTree = ({ kind }: FieldItem) => treeKinds.has(kind);
/** Co widać z daleka i czym to rysować. */
const distantKind = (item: FieldItem): "palm" | "tree" | "spire" | "rock" | "acacia" | "mangrove" | "copal" | "deadTree" | "giantMushroom" | null =>
  item.kind === "acacia" || item.kind === "mangrove" || item.kind === "copal" || item.kind === "deadTree" || item.kind === "giantMushroom" ? (item.id % THIN ? null : item.kind) :
  item.kind === "palm" ? (item.id % THIN ? null : "palm") : item.kind === "tree" || item.kind === "mahogany" ? (item.id % THIN && item.kind === "tree" ? null : "tree") : item.kind === "spire" ? "spire" : item.kind === "rock" && item.scale > 2.6 ? "rock" : null;

interface Chunk {
  cx: number;
  cz: number;
  items: FieldItem[];
  /** Dokładna siatka terenu i wody. Null, gdy kawałek jest daleko. */
  close: Group | null;
  matrices: Float32Array | null;
  tints: Float32Array | null;
  /** Konary drzew: położenia i to, od którego zaczynają się konary każdej rzeczy. */
  boughs: Float32Array | null;
  boughAt: Uint16Array | null;
  /** Położenie w dużych siatkach płyty: początek i liczba wierzchołków. */
  ground: [number, number] | null;
  water: [number, number] | null;
}
interface Tile { chunks: Chunk[]; ground: Mesh | null; /** Najprostszy teren płyty, widoczny z bardzo daleka zamiast `ground`. */ rough: Mesh | null; distant: Map<string, { mesh: InstancedMesh; count: number }>; dirty: boolean; center: Point; /** Dokładne kawałki, które znikną, gdy płyta je zastąpi. */ old: Group[] }
interface Batch { near: InstancedMesh; mid: InstancedMesh | null; middle: number; far: InstancedMesh | null; range: number; close: number }

export interface LandView extends ItemMeshes {
  /** Dokłada rzeczy, gdy proces w tle skończy kolejny heks. */
  add(items: readonly FieldItem[]): void;
  restore(ids: readonly number[]): void;
  /** Usuwa rzeczy na dobre, bez śladu i bez pnia. */
  erase(ids: readonly number[]): void;
  /** Pod którymi kauczukowcami wiszą kubki. */
  tap(ids: ReadonlySet<number>): void;
  /** Chowa trawę i drobiazgi tam, gdzie stoi obóz albo dom. */
  cover(spots: readonly { x: number; z: number; reach: number; hides(item: FieldItem): boolean }[]): void;
  /** Nie rysuje rzeczy, które zasłaniałyby gracza we wnętrzu wraku. */
  veil(hides: ((item: FieldItem) => boolean) | null): void;
  /** Dobudowuje mapę wokół gracza: po kawałku na klatkę albo od razu całą. Zwraca true, gdy coś się zmieniło. */
  stream(player: Point, all: boolean): boolean;
}

export function createLandView(land: Land): LandView {
  const object = new Group(), helper = new Object3D(), color = new Paint();
  const soil = carvable(new MeshLambertMaterial({ vertexColors: true })), leaves = swaying(carvable(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }))), blazing = flameMaterial(), glowing = new MeshBasicMaterial({ vertexColors: true });
  const shallows = createWaterMaterial(true), open = createWaterMaterial(false);
  const paint = createGroundPaint(land), rng = createRng(land.seed + 5);
  const chunks = new Map<number, Chunk>(), tiles = new Map<number, Tile>(), byId = new Map<number, FieldItem>();
  const removed = new Set<number>();
  let veiled: ((item: FieldItem) => boolean) | null = null;
  let tapped: ReadonlySet<number> = new Set();
  let covered = new Set<number>(), spots: Parameters<LandView["cover"]>[0] = [];
  const keyOf = (cx: number, cz: number) => (cx + 500) * 1000 + cz + 500;
  const tileOf = (cx: number, cz: number) => keyOf(Math.floor(cx / TILE), Math.floor(cz / TILE));

  const geometryOf = (positions: number[], colors: number[], depths?: number[], swells?: number[]) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
    if (depths) geometry.setAttribute("depth", new BufferAttribute(new Float32Array(depths), 1));
    if (swells) geometry.setAttribute("swell", new BufferAttribute(new Float32Array(swells), 1));
    geometry.computeVertexNormals();
    return geometry;
  };
  type Vertex = readonly [number, number, number];
  /** Trójkąty terenu na siatce o podanym kroku. `skirt` zasłania szpary między dokładnym a uproszczonym kawałkiem. */
  const soilOf = (cx: number, cz: number, step: number, heightAt: (i: number, j: number) => number, skirt: number, positions: number[], colors: number[]) => {
    const at = (i: number, j: number): Vertex => [(cx * CHUNK_CELLS + i) * CELL, heightAt(i, j), (cz * CHUNK_CELLS + j) * CELL];
    let highest = -Infinity;
    const put = (p: Vertex, q: Vertex, r: Vertex) => { for (const v of [p, q, r]) { positions.push(...v); colors.push(color.r, color.g, color.b); } };
    for (let j = 0; j < CHUNK_CELLS; j += step) for (let i = 0; i < CHUNK_CELLS; i += step) {
      const a = at(i, j), b = at(i + step, j), d = at(i, j + step), e = at(i + step, j + step);
      highest = Math.max(highest, a[1], b[1], d[1], e[1]);
      const even = ((cx * CHUNK_CELLS + i + cz * CHUNK_CELLS + j) & 1) === 0;
      for (const [p, q, r] of (even ? [[a, d, e], [a, e, b]] : [[a, d, b], [b, d, e]]) as [Vertex, Vertex, Vertex][]) {
        const x = (p[0] + q[0] + r[0]) / 3, y = (p[1] + q[1] + r[1]) / 3, z = (p[2] + q[2] + r[2]) / 3;
        const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        paint(color, x, y, z, Math.hypot(nx, nz) / Math.max(1e-6, Math.abs(ny)));
        color.multiplyScalar(0.95 + rng() * 0.1);
        put(p, q, r);
      }
      if (skirt > 0) {
        const wall = (p: Vertex, q: Vertex) => { const low = (v: Vertex): Vertex => [v[0], v[1] - skirt, v[2]]; put(p, low(p), q); put(q, low(p), low(q)); };
        if (j === 0) wall(b, a);
        if (i === 0) wall(a, d);
        if (j + step === CHUNK_CELLS) wall(d, e);
        if (i + step === CHUNK_CELLS) wall(e, b);
      }
    }
    return highest;
  };
  const scum = createNoise(land.seed + 71);
  /** Kwadrat wody. Z daleka piany i dna nie widać, więc głębokość ma dolną granicę. */
  const waterOf = (x0: number, z0: number, size: number, count: number, heightAt: (x: number, z: number) => number, shallowest: number, positions: number[], colors: number[], depths: number[], swells?: number[]) => {
    const step = size / count, row = count + 1, grid = Array.from({ length: row * row }, (_, n) => -heightAt(x0 + (n % row) * step, z0 + Math.floor(n / row) * step));
    const put = (i: number, j: number) => {
      const depth = grid[j * row + i]!;
      positions.push(x0 + i * step, 0, z0 + j * step);
      const [x, z] = [x0 + i * step, z0 + j * step], bog = land.bogAt(x, z);
      if (bog) murkColor(color, depth, smoothstep(0.24, 0.42, scum(x / 9, z / 9)) * 0.7); else waterColor(color, depth);
      colors.push(color.r, color.g, color.b);
      depths.push(Math.max(shallowest, depth) + (bog ? MURKY : 0));
      // Siła fal zależy tylko od miejsca na mapie, a nie od kawałka, więc sąsiednie kawałki mają na wspólnym brzegu tę samą wysokość.
      swells?.push(swellOf(-land.shapeAt(x, z)));
    };
    for (let j = 0; j < count; j++) for (let i = 0; i < count; i++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]] as const) put(i + a, j + b);
  };

  // Uproszczony świat: płyty po kilkadziesiąt kawałków, a woda w jednej siatce, bo ma mało trójkątów.
  const seas = Array.from({ length: 9 }, () => ({ sea: [] as number[], seaColors: [] as number[], seaDepths: [] as number[], chunks: [] as Chunk[] }));
  const lay = (positions: number[], colors: number[], look: MeshLambertMaterial, depths?: number[]) => {
    const geometry = geometryOf(positions, colors, depths);
    geometry.setIndex(new BufferAttribute(new Uint32Array(positions.length / 3), 1));
    geometry.computeBoundingSphere();
    const mesh = new Mesh(geometry, look);
    object.add(mesh);
    return mesh;
  };
  /** Pokazuje całą siatkę. Numery rogów z `lay` to na początku same zera, czyli nic nie widać. */
  const fill = ({ geometry }: Mesh) => { const { array } = geometry.index!; for (let i = 0; i < array.length; i++) array[i] = i; };
  const [left, right, top, bottom] = [seaCenter.x - archipelago.radius, seaCenter.x + archipelago.radius, seaCenter.z - archipelago.radius, seaCenter.z + archipelago.radius].map((v) => Math.floor(v / (CHUNK * TILE))) as [number, number, number, number];
  for (let tx = left; tx <= right; tx++) for (let tz = top; tz <= bottom; tz++) {
    const tile: Tile = { chunks: [], ground: null, rough: null, distant: new Map(), dirty: true, old: [], center: { x: (tx + 0.5) * TILE * CHUNK, z: (tz + 0.5) * TILE * CHUNK } };
    const soilAt: number[] = [], soilColors: number[] = [], roughAt: number[] = [], roughColors: number[] = [];
    for (let i = 0; i < TILE; i++) for (let j = 0; j < TILE; j++) {
      const cx = tx * TILE + i, cz = tz * TILE + j, x = cx * CHUNK, z = cz * CHUNK;
      const chunk: Chunk = { cx, cz, items: [], close: null, matrices: null, tints: null, boughs: null, boughAt: null, ground: null, water: null };
      const near = [0, 0.5, 1].some((u) => [0, 0.5, 1].some((v) => land.blend(x + u * CHUNK, z + v * CHUNK).length > 0));
      let lowest = -9;
      if (near) {
        const row = CHUNK_CELLS / COARSE + 1, heights = Array.from({ length: row * row }, (_, n) => land.shapeAt(x + (n % row) * COARSE * CELL, z + Math.floor(n / row) * COARSE * CELL));
        lowest = Math.min(...heights);
        if (Math.max(...heights) > HIDDEN) {
          const start = soilAt.length / 3;
          // Trochę niżej niż dokładny teren, żeby na styku nie wystawał.
          soilOf(cx, cz, COARSE, (a, b) => heights[(b / COARSE) * row + a / COARSE]! - 0.3, 0, soilAt, soilColors);
          chunk.ground = [start, soilAt.length / 3 - start];
          // Brzegi płyty mają ściankę w dół, bo sąsiednia płyta może mieć gęstszą siatkę.
          const edge = i === 0 || j === 0 || i === TILE - 1 || j === TILE - 1;
          soilOf(cx, cz, ROUGH.step, (a, b) => heights[(b / COARSE) * row + a / COARSE]! - 0.3, edge ? 6 : 0, roughAt, roughColors);
        }
      }
      if (lowest < 0.3) {
        // Dalekie morze jest w dziewięciu częściach, żeby nie rysować tego, co za plecami gracza.
        const third = (at: number, from: number, to: number) => Math.min(2, Math.floor(((at - from) / (to - from + 1)) * 3)), { sea, seaColors, seaDepths, chunks: afloat } = seas[third(tx, left, right) * 3 + third(tz, top, bottom)]!;
        const start = sea.length / 3;
        waterOf(x, z, CHUNK, near ? 2 : 1, near ? land.shapeAt : () => -9, 2.4, sea, seaColors, seaDepths);
        chunk.water = [start, sea.length / 3 - start];
        afloat.push(chunk);
      }
      tile.chunks.push(chunk);
      chunks.set(keyOf(cx, cz), chunk);
    }
    if (soilAt.length) { tile.ground = lay(soilAt, soilColors, soil); tile.rough = lay(roughAt, roughColors, soil); tile.rough.visible = false; fill(tile.rough); }
    tiles.set(keyOf(tx, tz), tile);
  }
  const farSeas = seas.filter(({ sea }) => sea.length).map(({ sea, seaColors, seaDepths, chunks: afloat }) => ({ mesh: lay(sea, seaColors, open, seaDepths), chunks: afloat }));
  // Morze aż po horyzont.
  {
    const size = CHUNK * TILE, x0 = left * size, x1 = (right + 1) * size, z0 = top * size, z1 = (bottom + 1) * size, out = 4000;
    const positions: number[] = [], colors: number[] = [], depths: number[] = [];
    for (const [a, b, c, d] of [[x0 - out, z0 - out, x1 + out, z0], [x0 - out, z1, x1 + out, z1 + out], [x0 - out, z0, x0, z1], [x1, z0, x1 + out, z1]] as const) {
      waterColor(color, 9);
      for (const [x, z] of [[a, b], [a, d], [c, d], [a, b], [c, d], [c, b]] as const) { positions.push(x, 0, z); colors.push(color.r, color.g, color.b); depths.push(9); }
    }
    object.add(new Mesh(geometryOf(positions, colors, depths), open));
  }
  // Z daleka nie widać oczek wodnych między drzewami, a każde to osobne rysowanie.
  const puddles = land.fields.flatMap(({ pond, lava, biome }) => [...(pond ? [{ at: pond as Point, look: createPond(pond, biome === "swamp") }] : []), ...(lava ? [{ at: lava as Point, look: createLava(lava) }] : [])]);
  for (const { look } of puddles) object.add(look);
  /** Budowle, które z bardzo daleka i tak giną we mgle. */
  const sights: { mesh: Mesh; reach: number }[] = [];

  const models = new Map<ItemKind, Model[]>(), batches = new Map<string, Batch>();
  const modelsOf = (kind: ItemKind) => { let found = models.get(kind); if (!found) { models.set(kind, (found = itemModels[kind]())); if (sways(kind)) found.forEach((one, look) => { for (const shape of [one.near, one.mid, one.far, one.distant]) if (shape) bend(shape, kind, look); }); } return found; };
  const instanced = (geometry: BufferGeometry, count: number, shadow: boolean, look: Material = leaves) => {
    const mesh = new InstancedMesh(geometry, look, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.count = 0;
    object.add(mesh);
    return mesh;
  };
  const roomy = (geometry: BufferGeometry, count: number, shadow: boolean, look?: Material) => { const mesh = instanced(geometry, count, shadow, look); mesh.frustumCulled = false; return mesh; };
  /** Odmiany z tym samym modelem mają jedną siatkę. */
  const shared = new Map<BufferGeometry, InstancedMesh>();
  const sharedBy = (geometry: BufferGeometry, count: number) => { let mesh = shared.get(geometry); if (!mesh) shared.set(geometry, (mesh = roomy(geometry, count, false))); return mesh; };
  const batchOf = (item: FieldItem): Batch | null => {
    const variants = modelsOf(item.kind), variant = item.id % variants.length, key = `${item.kind}${variant}`;
    let batch = batches.get(key);
    if (batch) return batch;
    const model = variants[variant];
    if (!model) return null;
    batch = { near: roomy(model.near, 1500, !shadowless.has(item.kind), item.kind === "villageFire" ? blazing : item.kind === "glowcap" || item.kind === "mooncapRing" || item.kind === "vent" ? glowing : undefined), mid: model.mid ? sharedBy(model.mid, 1500) : null, middle: model.middle ?? 0, far: model.far ? sharedBy(model.far, 4000) : null, range: model.range, close: model.close ?? NEAR };
    batches.set(key, batch);
    return batch;
  };
  // Cień korony wystarcza, a konary jest drogo liczyć dwa razy.
  const stumps = roomy(createStump(), 600, true), cups = roomy(createSapCup(), 60, false), dug = roomy(createClayPit({ seed: 29, dug: true }), 40, false), boughs = roomy(bend(createBough(), "bough"), 3000, false), lumps = roomy(createLump(), 1200, false), sprigs = roomy(bend(createSprig(), "sprig"), 3000, false);
  const place = (item: FieldItem, grow = 1) => {
    helper.position.set(item.x, item.y - 0.05, item.z);
    helper.rotation.set(0, item.turn, 0);
    helper.scale.setScalar(item.scale * grow);
    if (item.kind === "tree") helper.scale.y *= stretchOf(item.id);
    // Skały są raz wysokie, raz płaskie.
    if (item.kind === "rock") helper.scale.y *= 0.85 + stretchOf(item.id) * 0.2;
    helper.updateMatrix();
    return helper.matrix;
  };
  const limb = new Object3D(), whole = new Matrix4();
  /** Położenia dokładanych części względem rzeczy: konarów drzewa albo kawałków skały. */
  const limbsOf = (item: FieldItem) => item.kind === "tree" ? branchesOf(item) : item.kind === "rock" ? lumpsOf(item.id).map(({ x, y, z, turn, tilt, size }) => {
    limb.position.set(x, y, z);
    limb.rotation.set(tilt, turn, 0, "YXZ");
    limb.scale.setScalar(size);
    limb.updateMatrix();
    return limb.matrix.clone();
  }) : item.kind === "grass" ? sprigsOf(item.id).map(({ x, z, turn, size }) => {
    // Źdźbła stoją na terenie, a nie na wysokości środka kępy.
    const cos = Math.cos(item.turn), sin = Math.sin(item.turn), ground = land.heightAt(item.x + cos * x + sin * z, item.z - sin * x + cos * z);
    limb.position.set(x, ground - item.y, z).divideScalar(item.scale);
    limb.rotation.set(0, turn, 0, "YXZ");
    limb.scale.setScalar(size);
    limb.updateMatrix();
    return limb.matrix.clone();
  }) : [];
  const branchesOf = (tree: FieldItem) => boughsOf(tree.id).map(({ height, length, angle, lean }) => {
    limb.position.set(0, height, 0);
    limb.rotation.set(lean, angle, 0, "YXZ");
    limb.scale.setScalar(length);
    limb.updateMatrix();
    return limb.matrix.clone();
  });
  const gone = (item: FieldItem) => removed.has(item.id) || covered.has(item.id);

  const prepare = (chunk: Chunk) => {
    chunk.matrices = new Float32Array(chunk.items.length * 16);
    chunk.tints = new Float32Array(chunk.items.length * 3);
    chunk.boughAt = new Uint16Array(chunk.items.length + 1);
    const found: number[] = [];
    chunk.items.forEach((item, i) => {
      const matrix = place(item);
      matrix.toArray(chunk.matrices!, i * 16);
      itemTint(item, color).toArray(chunk.tints!, i * 3);
      for (const one of limbsOf(item)) found.push(...whole.multiplyMatrices(matrix, one).elements);
      chunk.boughAt![i + 1] = found.length / 16;
    });
    chunk.boughs = new Float32Array(found);
  };
  const markTile = ({ cx, cz }: Chunk) => { const tile = tiles.get(tileOf(cx, cz)); if (tile) tile.dirty = true; };
  const build = (chunk: Chunk) => {
    const { cx, cz } = chunk, x = cx * CHUNK, z = cz * CHUNK, close = new Group();
    if (chunk.ground) {
      const heights = land.heightsOf(cx, cz), positions: number[] = [], colors: number[] = [];
      // Głęboko pod wodą dno rysuje `seaFloorView.ts`, więc teren schodzi pod nie i nie zostawia nad nim uskoku.
      const sunk = (h: number) => h - 45 * smoothstep(4.5, 7, -h);
      soilOf(cx, cz, 1, (i, j) => sunk(heights[j * (CHUNK_CELLS + 1) + i]!), 3, positions, colors);
      const mesh = new Mesh(geometryOf(positions, colors), soil);
      mesh.receiveShadow = true;
      close.add(mesh);
    }
    if (chunk.water) {
      const positions: number[] = [], colors: number[] = [], depths: number[] = [], swells: number[] = [];
      waterOf(x, z, CHUNK, SEA_CELLS, chunk.ground ? (a, b) => land.heightAt(Math.min(a, x + CHUNK - 1e-4), Math.min(b, z + CHUNK - 1e-4)) : land.shapeAt, -Infinity, positions, colors, depths, swells);
      const mesh = new Mesh(geometryOf(positions, colors, depths, swells), shallows);
      mesh.receiveShadow = true;
      close.add(mesh);
    }
    chunk.close = close;
    object.add(close);
    prepare(chunk);
    markTile(chunk);
  };
  const discard = (chunk: Chunk) => {
    tiles.get(tileOf(chunk.cx, chunk.cz))!.old.push(chunk.close!);
    chunk.close = chunk.matrices = chunk.tints = chunk.boughs = chunk.boughAt = null;
    markTile(chunk);
  };
  /** Które płyty są teraz w `pools`. Kreska każe ułożyć je od nowa. */
  let pooled = "-";
  const reindex = (mesh: Mesh, among: Iterable<Chunk>, part: "ground" | "water") => {
    const index = mesh.geometry.index!;
    let n = 0;
    for (const chunk of among) {
      const range = chunk[part];
      if (range && !chunk.close) for (let i = 0; i < range[1]; i++) index.array[n++] = range[0] + i;
    }
    index.needsUpdate = true;
    mesh.geometry.setDrawRange(0, n);
    mesh.visible = n > 0;
  };
  /** Płyta pokazuje tylko te kawałki, które nie mają teraz dokładnej wersji. */
  const refresh = (tile: Tile) => {
    tile.dirty = false;
    pooled = "-";
    for (const group of tile.old.splice(0)) {
      object.remove(group);
      for (const mesh of group.children) if (mesh instanceof Mesh) mesh.geometry.dispose();
    }
    if (tile.ground) reindex(tile.ground, tile.chunks, "ground");
    const shown = new Map<string, FieldItem[]>();
    for (const chunk of tile.chunks) if (!chunk.close) for (const item of chunk.items) {
      const kind = distantKind(item);
      if (!kind || gone(item)) continue;
      const list = shown.get(kind);
      if (list) list.push(item);
      else shown.set(kind, [item]);
    }
    for (const [key, one] of tile.distant) if (!shown.has(key)) one.count = 0;
    for (const [key, items] of shown) {
      // W losowej kolejności, żeby z oddali las przerzedzał się równo.
      const order = (id: number) => (id * 7919) % 10_007;
      items.sort((a, b) => order(a.id) - order(b.id));
      let mesh = tile.distant.get(key)?.mesh;
      if (!mesh || mesh.instanceMatrix.count < items.length) {
        if (mesh) { object.remove(mesh); mesh.dispose(); }
        const model = modelsOf(key as ItemKind)[0]!;
        mesh = instanced(model.distant ?? model.far ?? model.near, items.length + 60, false);
        mesh.receiveShadow = false;
      }
      items.forEach((item, i) => { mesh.setMatrixAt(i, place(item, isTree(item) ? FULLER : 1)); mesh.setColorAt(i, itemTint(item, color)); });
      tile.distant.set(key, { mesh, count: items.length });
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
      mesh.boundingSphere = new Sphere(new Vector3(tile.center.x, 15, tile.center.z), CHUNK * TILE * 0.75);
    }
  };

  /** Drzewa z dalekich płyt, które widać: jedna siatka na gatunek. */
  const pools = new Map<string, InstancedMesh>();
  const fillPools = (seen: readonly { tile: Tile; share: number; rocks: boolean }[]) => {
    const parts = new Map<string, { mesh: InstancedMesh; count: number }[]>();
    for (const { tile, share, rocks } of seen) for (const [kind, { mesh, count }] of tile.distant) {
      if (!count || (!rocks && (kind === "rock" || kind === "spire"))) continue;
      const part = { mesh, count: Math.ceil(count * share) }, list = parts.get(kind);
      if (list) list.push(part);
      else parts.set(kind, [part]);
    }
    for (const [kind, pool] of pools) if (!parts.has(kind)) pool.visible = false;
    for (const [kind, list] of parts) {
      const count = list.reduce((sum, one) => sum + one.count, 0);
      let pool = pools.get(kind);
      if (!pool || pool.instanceMatrix.count < count) {
        if (pool) { object.remove(pool); pool.dispose(); }
        const model = modelsOf(kind as ItemKind)[0]!;
        pool = roomy(model.distant ?? model.far ?? model.near, Math.ceil(count * 1.4) + 60, false);
        pool.receiveShadow = false;
        pools.set(kind, pool);
      }
      let at = 0;
      for (const { mesh, count: n } of list) {
        pool.instanceMatrix.array.set((mesh.instanceMatrix.array as Float32Array).subarray(0, n * 16), at * 16);
        pool.instanceColor!.array.set((mesh.instanceColor!.array as Float32Array).subarray(0, n * 3), at * 3);
        at += n;
      }
      pool.count = count;
      pool.visible = true;
      for (const [attribute, size] of [[pool.instanceMatrix, 16], [pool.instanceColor!, 3]] as const) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, count * size);
        attribute.needsUpdate = true;
      }
    }
  };

  let streamed: Point = { x: Infinity, z: 0 }, queue: Chunk[] = [], tide = true;
  const close = new Set<Chunk>();
  const distanceTo = ({ cx, cz }: Chunk, p: Point) => Math.hypot(Math.max(0, cx * CHUNK - p.x, p.x - (cx + 1) * CHUNK), Math.max(0, cz * CHUNK - p.z, p.z - (cz + 1) * CHUNK));
  /** W dołach z gliną nic nie rośnie. */
  const pits: Parameters<LandView["cover"]>[0][number][] = [];
  const recover = () => {
    const now = new Set<number>();
    for (const spot of [...spots, ...pits]) {
      const r = Math.ceil((spot.reach + MEADOW) / CHUNK), cx = Math.floor(spot.x / CHUNK), cz = Math.floor(spot.z / CHUNK);
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const item of chunks.get(keyOf(cx + i, cz + j))?.items ?? []) if (Math.hypot(item.x - spot.x, item.z - spot.z) < spot.reach + (item.kind === "grass" ? MEADOW : 0) && spot.hides(item)) now.add(item.id);
    }
    covered = now;
  };
  const push = (mesh: InstancedMesh, chunk: Chunk, i: number) => {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    const to = mesh.count++;
    mesh.instanceMatrix.array.set(chunk.matrices!.subarray(i * 16, i * 16 + 16), to * 16);
    mesh.instanceColor!.array.set(chunk.tints!.subarray(i * 3, i * 3 + 3), to * 3);
  };
  const pushBoughs = (chunk: Chunk, i: number) => {
    const { kind } = chunk.items[i]!, mesh = kind === "rock" ? lumps : kind === "grass" ? sprigs : boughs, start = chunk.boughAt![i]!, end = chunk.boughAt![i + 1]!, room = mesh.instanceMatrix.count - mesh.count;
    if (end === start || room < end - start) return;
    mesh.instanceMatrix.array.set(chunk.boughs!.subarray(start * 16, end * 16), mesh.count * 16);
    for (let n = start; n < end; n++) mesh.instanceColor!.array.set(chunk.tints!.subarray(i * 3, i * 3 + 3), mesh.count++ * 3);
  };
  return {
    object,
    uncover() { /* Skały zasłaniają postać tylko w jaskiniach. */ },
    add(items) {
      const touched = new Set<Chunk>();
      for (const item of items) {
        byId.set(item.id, item);
        if (landmarks.has(item.kind)) {
          // Jest ich kilkanaście, więc każda budowla to osobna siatka, którą karta pomija poza kadrem.
          const mesh = new Mesh(modelsOf(item.kind)[0]!.near, leaves);
          place(item).decompose(mesh.position, mesh.quaternion, mesh.scale);
          mesh.castShadow = mesh.receiveShadow = true;
          object.add(mesh);
          sights.push({ mesh, reach: item.kind === "village" ? 800 : 1200 });
          continue;
        }
        const chunk = chunks.get(keyOf(Math.floor(item.x / CHUNK), Math.floor(item.z / CHUNK)));
        if (!chunk) continue;
        chunk.items.push(item);
        if (item.kind === "clayPit") pits.push({ x: item.x, z: item.z, reach: 3 * item.scale, hides: ({ kind }) => kind === "grass" || kind === "flowers" || kind === "bush" });
        touched.add(chunk);
      }
      for (const chunk of touched) { if (chunk.close) prepare(chunk); markTile(chunk); }
      recover();
    },
    stream(player, all) {
      let changed = false;
      if (all || Math.hypot(player.x - streamed.x, player.z - streamed.z) > 8) {
        streamed = { x: player.x, z: player.z };
        for (const chunk of close) if (distanceTo(chunk, player) > KEEP) { discard(chunk); close.delete(chunk); changed = tide = true; }
        const r = Math.ceil(DETAIL / CHUNK), cx = Math.floor(player.x / CHUNK), cz = Math.floor(player.z / CHUNK);
        queue = [];
        for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const chunk = chunks.get(keyOf(cx + i, cz + j)); if (chunk && !chunk.close && distanceTo(chunk, player) < DETAIL) queue.push(chunk); }
        queue.sort((a, b) => distanceTo(b, player) - distanceTo(a, player));
      }
      do {
        const chunk = queue.pop();
        if (!chunk) break;
        build(chunk);
        close.add(chunk);
        changed = tide = true;
      } while (all);
      // Jedna rzecz na klatkę: najpierw nowe kawałki, potem płyty, żeby gra nie szarpała.
      if (queue.length > 0 || (changed && !all)) return changed;
      for (const { mesh, reach } of sights) mesh.visible = Math.hypot(mesh.position.x - player.x, mesh.position.z - player.z) < reach;
      for (const { at, look } of puddles) look.visible = Math.hypot(at.x - player.x, at.z - player.z) < 280;
      if (tide) { tide = false; for (const one of farSeas) reindex(one.mesh, one.chunks, "water"); }
      for (const tile of tiles.values()) if (tile.dirty) { refresh(tile); changed = true; if (!all) break; }
      return changed;
    },
    update(player, camera, forward, halfAngle) {
      const flat = Math.hypot(forward.x, forward.z) || 1, fx = forward.x / flat, fz = forward.z / flat, limit = Math.cos(Math.min(Math.PI, halfAngle));
      for (const { near } of batches.values()) near.count = 0;
      for (const mesh of shared.values()) mesh.count = 0;
      stumps.count = cups.count = dug.count = boughs.count = lumps.count = sprigs.count = 0;
      const far: { tile: Tile; share: number; rocks: boolean }[] = [];
      let shape = "";
      for (const [id, tile] of tiles) {
        const { center, distant, ground, rough } = tile, away = Math.max(0, Math.hypot(center.x - player.x, center.z - player.z) - CHUNK * TILE * 0.5);
        // Tak daleko nie sięga żaden dokładny kawałek, więc wystarczy podmienić całą płytę.
        if (ground && rough) { rough.visible = away > ROUGH.from; ground.visible = !rough.visible && ground.geometry.drawRange.count > 0; }
        if (!distant.size) continue;
        const share = 1 - (1 - FADE.least) * smoothstep(FADE.from, FADE.to, away);
        if (away > POOLED) {
          for (const { mesh } of distant.values()) mesh.visible = false;
          const dx = center.x - camera.x, dz = center.z - camera.z, depth = Math.hypot(dx, dz), wide = halfAngle + Math.asin(Math.min(1, (CHUNK * TILE * 0.75) / depth));
          if (wide < Math.PI && (dx * fx + dz * fz) / depth < Math.cos(wide)) continue;
          const step = Math.ceil(share * STEPS), rocks = away <= FADE.rocks;
          far.push({ tile, share: step / STEPS, rocks });
          shape += `${id}:${step}${rocks ? "r" : ""},`;
          continue;
        }
        for (const [kind, { mesh, count }] of distant) {
          mesh.count = (kind === "rock" || kind === "spire") && away > FADE.rocks ? 0 : Math.ceil(count * share);
          mesh.visible = mesh.count > 0;
        }
      }
      if (shape !== pooled) { fillPools(far); pooled = shape; }
      for (const chunk of close) {
        const away = distanceTo(chunk, player);
        chunk.items.forEach((item, i) => {
          if (covered.has(item.id)) return;
          const batch = batchOf(item);
          if (!batch || away > batch.range) return;
          const cut = removed.has(item.id), distance = Math.hypot(item.x - player.x, item.z - player.z);
          if (cut && item.kind === "clayPit") { if (distance < batch.range) push(dug, chunk, i); return; }
          if (cut) { if (isTree(item) && distance < 120) push(stumps, chunk, i); return; }
          if (distance > batch.range || (distance < 40 && veiled?.(item))) return;
          const dx = item.x - camera.x, dz = item.z - camera.z, depth = Math.hypot(dx, dz);
          // Korona wystaje daleko poza pień, więc blisko kamery bierzemy szerszy kadr.
          const seen = depth < 14 || (dx * fx + dz * fz) / depth > limit;
          // To, co rzuca cień w kadr, rysujemy zawsze, nawet za plecami. Konary cienia nie rzucają.
          if (tapped.has(item.id) && distance < 60 && seen) push(cups, chunk, i);
          if (distance < batch.close) { if (seen || distance < SHADED) push(batch.near, chunk, i); if (seen && (item.kind !== "grass" || distance < SPRIGS)) pushBoughs(chunk, i); }
          else if (seen) push((distance < batch.middle ? batch.mid : null) ?? batch.far ?? batch.near, chunk, i);
        });
      }
      for (const mesh of [stumps, cups, dug, boughs, lumps, sprigs, ...[...batches.values()].map(({ near }) => near), ...shared.values()]) {
        mesh.visible = mesh.count > 0;
        // Do karty wysyłamy tylko użytą część bufora.
        for (const [attribute, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor!, 3]] as const) {
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0, mesh.count * size);
          attribute.needsUpdate = true;
        }
      }
    },
    tap(ids) { tapped = ids; },
    cover(next) { spots = next; recover(); },
    veil(hides) { veiled = hides; },
    remove(id) { removed.add(id); const item = byId.get(id); if (item) { const chunk = chunks.get(keyOf(Math.floor(item.x / CHUNK), Math.floor(item.z / CHUNK))); if (chunk && !chunk.close) markTile(chunk); } },
    restore(ids) { for (const id of ids) removed.delete(id); },
    erase(ids) {
      const gone = new Set(ids), touched = new Set<Chunk>();
      for (const id of gone) {
        const item = byId.get(id), chunk = item && chunks.get(keyOf(Math.floor(item.x / CHUNK), Math.floor(item.z / CHUNK)));
        byId.delete(id);
        if (chunk) touched.add(chunk);
      }
      for (const chunk of touched) { chunk.items = chunk.items.filter(({ id }) => !gone.has(id)); if (chunk.close) prepare(chunk); markTile(chunk); }
    },
    clear: () => {},
    // Mapa zostaje w pamięci przez całą grę.
    dispose: () => {},
    single(item) {
      const variants = modelsOf(item.kind), mesh = new Mesh(variants[item.id % variants.length]!.near, leaves);
      place(item).decompose(mesh.position, mesh.quaternion, mesh.scale);
      if (item.kind === "tree") {
        const limbs = limbsOf(item), twigs = new InstancedMesh(boughs.geometry, leaves, limbs.length);
        limbs.forEach((one, i) => twigs.setMatrixAt(i, one));
        mesh.add(twigs);
      }
      return mesh;
    },
  };
}

/** Kolor gruntu w punkcie. Na granicy heksów barwy przenikają się tak samo jak teren. */
function createGroundPaint(land: Land): (color: Color, x: number, y: number, z: number, slope: number) => void {
  const c = (hex: number) => new Paint(hex);
  const sand = c(palette.sand), wet = c(palette.wetSand), seabed = c(palette.seabed), meadow = c(palette.meadow), dry = c(palette.meadowDry);
  const jungleFloor = c(palette.jungleFloor), clearing = c(palette.jungleClearing), pondBed = c(palette.pondBed);
  const groveFloor = c(palette.groveFloor), forest = c(palette.forestFloor), rock = c(palette.rock), mine = c(0);
  const bank = (mine: Color, shore: number, edge: Color, from = 12, to = 26) => mine.lerp(edge, 1 - smoothstep(from, to, shore));
  const [savanna, savannaDry, savannaShade, moss, swampFloor, mud, hill, hillDark, alpine, scree, snow, ash, ashDark, ashSand, lava, glowMoss, glowFloor] =
    [palette.savannaGrass, palette.savannaDry, palette.savannaShade, palette.swampMoss, palette.swampFloor, palette.swampMud, palette.hillGrass, palette.hillGrassDark, palette.alpine, palette.scree, palette.snow, palette.ash, palette.ashDark, palette.ashSand, palette.lavaDark, palette.glowMoss, palette.glowFloor].map(c) as Color[];
  const villages = land.stations.filter(({ kind }) => kind === "village"), dirt = c(palette.trodden);
  const volcano = land.fields.find((field) => field.lava)?.lava, streams = createNoise(land.seed + 5);
  const wilds: Partial<Record<BiomeId, (mine: Color, y: number, shore: number, grove: number, x: number, z: number) => void>> = {
    savanna: (mine, _, shore, grove) => bank(mine.copy(savanna!).lerp(savannaDry!, smoothstep(0, -0.5, grove)).lerp(savannaShade!, smoothstep(0, 0.4, grove)), shore + grove * 14, sand, 16, 38),
    swamp: (mine, y, shore, grove) => bank(mine.copy(moss!).lerp(swampFloor!, smoothstep(-0.4, 0.2, grove)).lerp(mud!, 1 - smoothstep(0.1, 0.9, y)), shore + grove * 14, sand),
    hills: (mine, _, shore, grove) => bank(mine.copy(hill!).lerp(hillDark!, smoothstep(-0.3, 0.3, grove)), shore + grove * 14, sand),
    mountains: (mine, y, shore, grove) => bank(mine.copy(alpine!).lerp(hillDark!, smoothstep(0, 0.4, grove) * 0.6).lerp(scree!, smoothstep(13, 24, y + grove * 4)).lerp(snow!, smoothstep(33, 38, y + grove * 5)), shore + grove * 14, sand),
    volcano: (mine, y, shore, grove, x, z) => {
      bank(mine.copy(ash!).lerp(ashDark!, smoothstep(-0.3, 0.4, grove)).lerp(hillDark!, (1 - smoothstep(5, 13, y)) * smoothstep(-0.1, 0.5, grove) * 0.7), shore, ashSand!, 14, 34);
      if (!volcano) return;
      // Zastygające strugi spływają z krateru na wszystkie strony.
      const dx = x - volcano.x, dz = z - volcano.z, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx), stream = Math.abs(streams(Math.cos(a) * 2.6 + 7, Math.sin(a) * 2.6 + d / 130));
      mine.lerp(lava!, Math.max((1 - smoothstep(0.03, 0.09, stream)) * (1 - smoothstep(110, 165, d)), 1 - smoothstep(16, 25, d)) * 0.95);
    },
    glowwood: (mine, _, shore, grove) => bank(mine.copy(glowMoss!).lerp(glowFloor!, smoothstep(-0.35, 0.25, grove)), shore + grove * 14, sand),
  };
  const heights = land.fields.filter((field) => field.biome === "mountains");
  const snowy = (x: number, y: number, z: number) => y > 34 && heights.some(({ center }) => Math.hypot(center.x - x, center.z - z) < 360);
  return (color, x, y, z, slope) => {
    const shore = land.shoreAt(x, z), grove = land.groveAt(x, z);
    if (shore < 0) color.copy(wet).lerp(seabed, smoothstep(0, -12, shore));
    else {
      color.setScalar(0);
      let pond = false;
      for (const { field, weight } of land.blend(x, z)) {
        const wild = wilds[field.biome];
        if (wild) wild(mine, y, shore, grove, x, z);
        else if (field.biome === "jungle") mine.copy(clearing).lerp(jungleFloor, smoothstep(-0.45, 0, grove)).lerp(sand, 1 - smoothstep(12, 26, shore + grove * 14));
        else {
          mine.copy(meadow).lerp(dry, smoothstep(0, -0.5, grove)).lerp(groveFloor, smoothstep(-0.05, 0.25, grove)).lerp(forest, smoothstep(110, 180, shore) * 0.6);
          mine.lerp(sand, 1 - smoothstep(26, 52, shore + grove * 24));
        }
        pond ||= field.pond !== null && y < POND.level + 0.1 && Math.hypot(x - field.pond.x, z - field.pond.z) < POND.radius + 6;
        color.r += mine.r * weight; color.g += mine.g * weight; color.b += mine.b * weight;
      }
      if (shore < 5) color.lerp(wet, 0.85);
      if (pond) color.copy(pondBed);
    }
    // Plac osady i ścieżka do morza są udeptane.
    for (const village of villages) { const trodden = troddenAt(village, { x, z }); if (trodden > 0) color.lerp(dirt, trodden); }
    if (slope > 0.62 && y > 3 && !snowy(x, y, z)) color.lerp(rock, 0.85);
  };
}
