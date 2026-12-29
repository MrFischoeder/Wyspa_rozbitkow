import { expect, it } from "vitest";
import { Vector3 } from "three";
import { createAnimal } from "../src/models/animals";
import { createBarracuda } from "../src/models/beasts";
import { creatureModels } from "../src/models/creatures";
import { createMoray, createReefFish } from "../src/models/sea";
import { meshy, trianglesOf, type MeshyId } from "../src/models/meshy";
import { meshyData } from "../src/models/meshyData";
import { createFallenPalm, createFarPalm, createGrass, createSprig, createPalm, createBough, createJungleTree, createMahogany, createPalmLeaf, createVine } from "../src/models/plants";
import { createBoulder, createFarRock, createFarSpire, createLump, createRock, createShell, createSpire, createStone } from "../src/models/objects";
import { createCrawlingSnake, createHangingSnake, createSnake, SNAKE_HANGS } from "../src/models/snakes";
import { worldOf } from "./world";
import { ARMS, type FolkJob, type FolkPose, folkPose, gripTilt, jobSpan, KIT, WORK_BEAT } from "../src/models/folkMoves";
import { createPerson, isArmed } from "../src/models/people";
import { lumpsOf, MEADOW, sprigsOf } from "../src/world/boughs";
import { PALMS } from "../src/world/finds";

const ids = Object.keys(meshyData) as MeshyId[];

it.each(ids)("%s: model z Meshy jest mały, pokolorowany i bez błędnych liczb", (id) => {
  const geometry = meshy(id), position = geometry.getAttribute("position"), color = geometry.getAttribute("color");
  // Chaty i wrak widać z bliska po jednej sztuce, więc mogą być dokładniejsze.
  const large = ["hutBody", "chiefHutBody", "shipwreckBody"].includes(id);
  // Do wraków na lądzie wchodzi się pieszo, a w okolicy stoi najwyżej jeden. Ich wyposażenie widać tylko w środku.
  const wreck = id.startsWith("wreck"), fitting = ["planeSeats", "planeYokes", "shipHelm", "shipEngine", "shipBunk", "hatchDoor"].includes(id);
  expect(trianglesOf(id)).toBeLessThanOrEqual(wreck ? 2500 : fitting ? 700 : large ? 1400 : id.endsWith("Body") ? 800 : 400);
  expect(meshyData[id].length).toBeLessThan(wreck ? 45_000 : fitting ? 13_000 : large ? 25_000 : id.endsWith("Body") ? 14_000 : 8000);
  expect(position.count).toBe(trianglesOf(id) * 3);
  expect(color.count).toBe(position.count);
  for (const attribute of [position, color, geometry.getAttribute("normal")]) expect([...attribute.array].every(Number.isFinite)).toBe(true);
  geometry.computeBoundingBox();
  const size = geometry.boundingBox!.getSize(new Vector3());
  // Jeden wybrany wymiar ma długość 1, a pozostałe są podobne albo mniejsze. Ludzie, zwierzęta i chaty są od razu w metrach.
  const longest = Math.max(size.x, size.y, size.z);
  expect(longest).toBeGreaterThan(0.95);
  expect(longest).toBeLessThan(large ? 9.1 : id.endsWith("Body") || id === "longSpear" ? 4.3 : 1.2);
});
it("palmy mieszczą się w budżecie, a pień kończy się tam, gdzie wiszą kokosy", () => {
  const triangles = (one: ReturnType<typeof createPalm>) => one.getAttribute("position").count / 3;
  for (const palm of PALMS) {
    expect(triangles(createPalm(palm))).toBeLessThanOrEqual(360);
    expect(triangles(createFarPalm(palm))).toBeLessThanOrEqual(20);
    // Czubek pnia bez liści.
    const stem = createPalm(palm).getAttribute("position"), top = Array.from({ length: trianglesOf("palmTrunk") * 3 }, (_, i) => new Vector3().fromBufferAttribute(stem, i)).filter(({ y }) => y > palm.height - 0.25);
    expect(top.length).toBeGreaterThan(5);
    expect(top.reduce((sum, { x }) => sum + x, 0) / top.length).toBeCloseTo(palm.bend, 0);
  }
  expect(triangles(createFallenPalm({ seed: 27 }))).toBeLessThanOrEqual(300);
  expect(triangles(createPalmLeaf())).toBeLessThanOrEqual(40);
});
it("drzewa i skały składają się z małych części", () => {
  const triangles = (one: ReturnType<typeof createPalm>) => one.getAttribute("position").count / 3;
  for (const kind of [0, 1] as const) {
    expect(triangles(createJungleTree({ kind, height: 2.7 }))).toBeLessThanOrEqual(110);
    expect(triangles(createRock({ kind }))).toBeLessThanOrEqual(40);
    expect(triangles(createStone({ kind }))).toBeLessThanOrEqual(24);
  }
  for (const kind of [0, 1, 2] as const) expect(triangles(createGrass({ kind }))).toBeLessThanOrEqual(20);
  expect(triangles(createSprig())).toBeLessThanOrEqual(10);
  expect(triangles(createBough())).toBeLessThanOrEqual(20);
  expect(triangles(createLump())).toBeLessThanOrEqual(32);
  expect(triangles(createMahogany({ height: 3.2 }))).toBeLessThanOrEqual(130);
  expect(triangles(createSpire({ height: 2.6 }))).toBeLessThanOrEqual(90);
  // Z daleka widać skał setki, więc muszą być prostsze.
  expect(triangles(createFarRock())).toBeLessThanOrEqual(20);
  expect(triangles(createFarSpire({ height: 2.6 }))).toBeLessThanOrEqual(20);
  expect(triangles(createBoulder())).toBeLessThanOrEqual(130);
  expect(triangles(createVine(1.7))).toBeLessThanOrEqual(250);
});
it("każda skała ma własny układ kawałków, zawsze ten sam i mieszczący się w jej obrysie", () => {
  const rocks = Array.from({ length: 300 }, (_, id) => lumpsOf(id));
  expect(new Set(rocks.map((one) => JSON.stringify(one))).size).toBe(300);
  expect(lumpsOf(12)).toEqual(lumpsOf(12));
  expect(new Set(rocks.map((one) => one.length))).toEqual(new Set([1, 2, 3]));
  for (const { x, y, z, size } of rocks.flat()) {
    expect(Math.hypot(x, z)).toBeLessThanOrEqual(0.5);
    // Wyższą skałę postać ominęłaby inaczej, niż widać.
    expect(y + size).toBeLessThan(1.25);
  }
});
it("wokół każdej kępy rośnie inny płat trawy, który nie rozłazi się dalej, niż mówi MEADOW", () => {
  const patches = Array.from({ length: 200 }, (_, id) => sprigsOf(id));
  expect(new Set(patches.map((one) => JSON.stringify(one))).size).toBe(200);
  for (const patch of patches) { expect(patch.length).toBeGreaterThanOrEqual(5); expect(patch.length).toBeLessThanOrEqual(11); }
  for (const { x, z } of patches.flat()) expect(Math.hypot(x, z)).toBeLessThanOrEqual(MEADOW);
});
it("węże są lekkie, a wiszące zwisają na wysokości twarzy z prawdziwych drzew", () => {
  for (const geometry of [createSnake(), createCrawlingSnake(), createHangingSnake(1.7)]) expect(geometry.getAttribute("position").count / 3).toBeLessThanOrEqual(360);
  expect(SNAKE_HANGS).toBeGreaterThan(1.4);
  const items = worldOf(7).itemsOf(1), hung = items.filter((o) => o.kind === "treeSnake");
  expect(hung.length).toBeGreaterThan(5);
  for (const one of hung) expect(items.some((o) => o.kind === "tree" && Math.hypot(o.x - one.x, o.z - one.z) < 2.6)).toBe(true);
});

it("potwory i zwierzęta z Meshy stoją na ziemi, patrzą w stronę +z, mają się czym ruszać i mieszczą się w limicie", () => {
  const limits = { wildBoar: 500, jaguar: 800, crocodile: 500, monitor: 500, bat: 300, giantSpider: 650, crab: 450, turtle: 420, reefShark: 420, manta: 300, seaTurtle: 420 } as const;
  for (const [kind, most] of Object.entries(limits)) {
    const beast = creatureModels[kind as keyof typeof limits](), limb = beast.getAttribute("limb"), count = beast.getAttribute("position").count;
    expect(count / 3, kind).toBeLessThanOrEqual(most);
    expect(limb.count, kind).toBe(count);
    expect(beast.getAttribute("glow").count, kind).toBe(count);
    expect([...beast.getAttribute("position").array, ...limb.array].every(Number.isFinite), kind).toBe(true);
    beast.computeBoundingBox();
    if (!["reefShark", "manta", "seaTurtle", "bat"].includes(kind)) expect(Math.abs(beast.boundingBox!.min.y), kind).toBeLessThan(0.06);
    const swings = [...Array(limb.count).keys()].map((i) => limb.getZ(i));
    // Rekin płynie całym ciałem, więc nie macha niczym osobno.
    if (kind !== "reefShark") { expect(Math.max(...swings), kind).toBeGreaterThan(0.3); expect(Math.min(...swings), kind).toBeLessThan(-0.3); }
  }
  for (const id of ["boar", "panther"] as const) expect(createAnimal(id).body.getAttribute("position").count / 3).toBeLessThanOrEqual(500);
  for (const [model, most] of [[createShell(), 80], [createReefFish(0xffffff), 60], [createBarracuda(), 320], [createMoray(), 440]] as const) expect(model.getAttribute("position").count / 3).toBeLessThanOrEqual(most);
});

it("ludzie mają opuszczone ręce, twarz i broń, a w modelu kończyny do zginania i narzędzia do pracy", () => {
  for (const look of ["chief", "guard", "woman", "villager", "child", "worker", "workerWoman", "hunter", "brute", "zombie", "skeleton", "mummy"] as const) {
    const person = createPerson(look), arm = person.getAttribute("arm"), leg = person.getAttribute("leg"), all = [...Array(arm.count).keys()], handy = ["woman", "villager", "worker", "workerWoman"].includes(look);
    expect(person.getAttribute("position").count / 3, look).toBeLessThanOrEqual(handy ? 1500 : 940);
    for (const attribute of ["arm", "leg", "rig", "glow"]) expect(person.getAttribute(attribute).count, look).toBe(person.getAttribute("position").count);
    // Obie ręce mają całe przedramiona, a obie nogi podudzia.
    for (const side of [-1, 1]) {
      expect(all.some((i) => arm.getX(i) === side && arm.getW(i) === 0 && arm.getZ(i) > 0.95), look).toBe(true);
      expect(all.some((i) => leg.getX(i) === side && leg.getZ(i) > 0.95), look).toBe(true);
    }
    expect(all.some((i) => arm.getW(i) === KIT.saw), look).toBe(handy);
    expect(all.some((i) => arm.getW(i) === ARMS), look).toBe(isArmed(look));
    // Bez narzędzi, których nie widać, póki nie są w użyciu.
    const plain = all.filter((i) => arm.getW(i) === 0 || arm.getW(i) === ARMS), low = Math.min(...plain.map((i) => person.getAttribute("position").getY(i)));
    expect(low, look).toBeGreaterThan(isArmed(look) ? -1 : -0.05);
    expect([...person.getAttribute("position").array].every(Number.isFinite), look).toBe(true);
  }
});
it("ręce przy pracy i w walce ruszają się płynnie, a broń w spoczynku stoi pionowo", () => {
  const base = { armed: false, reach: false, speed: 0, stride: 0, lunge: 0, fierce: false, now: 0, still: false }, numbers = (pose: FolkPose) => [...pose.right, ...pose.left, pose.pitch, pose.twist, pose.crouch, pose.aim];
  for (const job of Object.keys(jobSpan) as FolkJob[]) for (let i = 0; i < 100; i++) {
    const at = (part: number) => numbers(folkPose({ ...base, job, stride: part * jobSpan[job] * WORK_BEAT })), a = at(i / 100), b = at((i + 1) / 100);
    expect(Math.max(...a.map((one, k) => Math.abs(one - b[k]!))), job).toBeLessThan(0.45);
  }
  for (const stabs of [true, false]) for (let i = 1; i < 100; i++) {
    const at = (lunge: number) => numbers(folkPose({ ...base, armed: true, stabs, lunge })), a = at(i / 100), b = at((i + 1) / 100);
    expect(Math.max(...a.map((one, k) => Math.abs(one - b[k]!)))).toBeLessThan(0.45);
  }
  expect(folkPose({ ...base, armed: true, still: true }).aim).toBeCloseTo(Math.PI / 2);
  expect(gripTilt(folkPose({ ...base, armed: true, still: true }), true)).toBeCloseTo(0);
});
