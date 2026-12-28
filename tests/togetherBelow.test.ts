import { afterEach, describe, expect, it } from "vitest";
import type { ItemId } from "../src/game/data/items";
import { insideKey, siteAt } from "../src/game/data/sites";
import { placeIslands } from "../src/game/data/zones";
import { DIVE } from "../src/game/data/balance";
import type { GameState } from "../src/game/state";
import { createCellars, machineAt, type Cellar } from "../src/together/cellars";
import { createIsle, towards } from "../src/together/isle";
import { DENS, idsOf } from "../src/together/key";
import { readWish, type Mate, type ToPhone } from "../src/together/protocol";
import { createRoom, type Room } from "../src/together/room";
import type { Row } from "../src/together/wild";
import { isNode } from "../src/world/walker";

afterEach(() => placeIslands(null));

const run = (room: Room, seconds: number) => { for (let i = 0; i < seconds * 10; i++) room.tick(0.1); };
const rejections = (list: ToPhone[]) => list.flatMap((m) => (m.t === "events" ? m.list.flatMap((e) => (e.type === "actionRejected" ? [e.reason] : [])) : []));
const mate = (list: ToPhone[]): Mate => { const last = list.filter((m) => m.t === "mates").at(-1)!; return last.t === "mates" ? last.list[0]! : null!; };
type Extra = Partial<Record<ItemId, number>>;

/** Dwie osoby pod drzwiami podziemi. Zwierząt w środku nie ma, chyba że ktoś o nie prosi. */
function atDoor(site: number, extra: Extra = {}, beasts = false) {
  let made = 0;
  const seed = 7, room = createRoom("TEST2", seed, () => `klucz${made++}`), heard: ToPhone[][] = [[], []], phones = [0, 1].map((n) => (message: ToPhone) => void heard[n]!.push(message));
  room.join("bearded", null, phones[0]!);
  room.join("curly", null, phones[1]!);
  const isle = createIsle(seed), cellars = createCellars(isle), door = cellars.doorOf(site), { zone } = siteAt(site), pack = room.pack();
  const spot = (n: number) => ({ x: door.x + Math.sin(door.turn) * (2.5 + n), z: door.z + Math.cos(door.turn) * (2.5 + n) });
  room.load({
    ...pack,
    shared: { ...pack.shared, hunted: beasts ? {} : { [insideKey(site)]: Array.from({ length: 60 }, (_, id) => ({ id, wounds: 999, day: 999 })) } as never },
    players: pack.players.map((one, n) => ({ ...one, own: { ...one.own, zone, position: spot(n), light: 300, inventory: [...one.own.inventory!, { id: "torch" as const, quantity: 3 }, ...Object.entries(extra).map(([id, quantity]) => ({ id: id as ItemId, quantity }))] } })),
  });
  const cellar = () => cellars.at(site, room.view(0));
  /** Idzie jak telefon: sam wie, kiedy przeszedł przez drzwi. */
  const walkTo = (id: number, to: { x: number; z: number }, stop = 0.3, most = 3000): boolean => {
    for (let i = 0; i < most; i++) {
      const state = room.view(id), at = state.position!, away = Math.hypot(to.x - at.x, to.z - at.z);
      if (away <= stop) return true;
      const place = state.site === null ? isle : cellars.at(state.site, state), next = towards(place, at, { x: at.x + ((to.x - at.x) / away) * 0.3, z: at.z + ((to.z - at.z) / away) * 0.3 }, true), cross = cellars.crossing(state.site, next, state);
      room.move(id, next.x, next.z, undefined, undefined, (cross === undefined ? state.site : cross) ?? undefined);
      room.tick(0.1);
    }
    return false;
  };
  const enter = (id: number) => { const { x, z, turn } = door; for (let i = 0; i < 40 && room.view(id).site === null; i++) walkTo(id, { x: x - Math.sin(turn) * 1.6, z: z - Math.cos(turn) * 1.6 }, 0.2, 1); return room.view(id).site; };
  /** Stawia gracza w podziemiach w podanym miejscu, przez zapis. */
  const put = (id: number, p: { x: number; z: number }, own: Partial<GameState> = {}) => { const now = room.pack(); room.load({ ...now, players: now.players.map((one, n) => (n === id ? { ...one, own: { ...one.own, site, position: { x: p.x, z: p.z }, ...own } } : one)) }); };
  return { room, heard, isle, cellars, cellar, door, walkTo, enter, put, phones };
}
const beside = ({ walker, land }: Cellar, at: { x: number; z: number }, away: number) => Array.from({ length: 48 }, (_, i) => ({ x: at.x + Math.sin(i * 0.131) * away, z: at.z + Math.cos(i * 0.131) * away })).find((p) => land.margin(p) > 0.7 && !walker.stopsShot(p.x, walker.footing(p) + 0.5, p.z))!;

describe("podziemia wspólnej wyspy", () => {
  it("wchodzi się przez drzwi jaskini i wychodzi z powrotem, a druga osoba wie, gdzie kto jest", () => {
    const { room, heard, cellar, door, enter, walkTo } = atDoor(0);
    expect(enter(0)).toBe(0);
    expect(room.view(1).site).toBeNull();
    expect(mate(heard[1]!).site).toBe(0);
    const { start } = cellar().land;
    walkTo(0, start, 1);
    expect(Math.hypot(room.view(0).position!.x - start.x, room.view(0).position!.z - start.z)).toBeLessThan(1.1);
    // Plan jaskini rysuje się dla obu osób.
    expect(room.view(1).caves?.[0]?.length ?? 0).toBeGreaterThan(0);
    walkTo(0, { x: door.x + Math.sin(door.turn) * 2, z: door.z + Math.cos(door.turn) * 2 });
    expect(room.view(0).site).toBeNull();
    expect(rejections(heard[0]!)).toEqual([]);
  });
  it("z daleka nikt nie wejdzie do podziemi ani z nich nie wyjdzie", () => {
    const { room, heard, cellar, put, door } = atDoor(0), { start } = cellar().land;
    const far = { x: door.x + Math.sin(door.turn) * 9, z: door.z + Math.cos(door.turn) * 9 };
    put(0, far, { site: null });
    room.move(0, door.x, door.z, undefined, undefined, 0);
    expect(room.view(0).site).toBeNull();
    expect(heard[0]!.at(-1)!.t).toBe("pull");
    put(0, start);
    room.move(0, start.x, start.z);
    expect(room.view(0).site).toBe(0);
    expect(heard[0]!.at(-1)).toMatchObject({ t: "pull", site: 0 });
  });
  it("tę samą rzecz w jaskini zabiera tylko jedna osoba, a bez światła nikt", () => {
    const { room, heard, cellar, put } = atDoor(0), place = cellar(), item = place.items.find((o) => isNode(o) && !["mushroom"].includes(o.kind) && beside(place, o, o.radius + 0.6))!, at = beside(place, item, item.radius + 0.6);
    put(0, at, { offhand: null, light: 0, charge: 0 });
    put(1, at, { offhand: "torch", light: 300 });
    room.wish(0, { t: "gather", id: item.id });
    expect(rejections(heard[0]!)).toContain("tooDark");
    room.wish(1, { t: "gather", id: item.id });
    run(room, 15);
    expect(room.view(0).gathered[insideKey(0)]).toContain(item.id);
    room.wish(0, { t: "gather", id: item.id });
    expect(heard[0]!.at(-1)!.t).toBe("gone");
  });
  it("potwory widzi tylko ten, kto jest w środku, i mogą go zranić", () => {
    const { room, heard, cellar, put } = atDoor(1, {}, true), { start } = cellar().land, known = (n: number) => heard[n]!.flatMap((m) => (m.t === "wild" ? m.list : [])) as Row[];
    put(0, start, { offhand: "torch", light: 300 });
    heard[0]!.length = heard[1]!.length = 0;
    run(room, 2);
    expect(known(0).some(([key]) => idsOf(key).zone === DENS + 1)).toBe(true);
    expect(known(0).every(([key]) => idsOf(key).zone === DENS + 1)).toBe(true);
    expect(known(1).some(([key]) => idsOf(key).zone >= DENS)).toBe(false);
    const row = known(0).find(([, kind]) => kind !== "bat")!, spot = beside(cellar(), { x: row[2], z: row[3] }, 1);
    put(0, spot, { offhand: "torch", light: 300, hand: null });
    const before = room.view(0).health;
    run(room, 25);
    expect(room.view(0).health < before || room.view(0).site === null).toBe(true);
  });
  it("w bunkrze jedna osoba uruchamia generator, a druga zjeżdża windą i odsuwa rygiel włazu", () => {
    const { room, heard, cellar, put } = atDoor(3, { fuel: 1, canister: 1 }), place = cellar(), works = place.land.basement!, light = { offhand: "torch" as const, light: 300 };
    put(0, beside(place, works.generator, 1.6), light);
    put(1, works.lift.upper, light);
    room.wish(1, { t: "machine", do: "lift" });
    expect(rejections(heard[1]!)).toEqual(["liftDead"]);
    room.wish(0, { t: "machine", do: "generator" });
    run(room, 20);
    expect(rejections(heard[0]!)).toEqual([]);
    expect(machineAt(cellar().land, room.view(1), room.view(1).position!)).toMatchObject({ do: "lift" });
    room.wish(1, { t: "machine", do: "lift" });
    run(room, 2.5);
    expect(mate(heard[0]!).ride).toMatchObject({ lift: true });
    run(room, 4);
    expect(place.land.isLow(room.view(1).position!)).toBe(true);
    put(1, works.hatch.lower, light);
    room.wish(1, { t: "machine", do: "ladder" });
    expect(rejections(heard[1]!).at(-1)).toBe("hatchBolted");
    room.wish(1, { t: "machine", do: "hatch" });
    run(room, 15);
    room.wish(1, { t: "machine", do: "ladder" });
    run(room, 5);
    expect(place.land.isLow(room.view(1).position!)).toBe(false);
  });
  it("w forcie klucz jednej osoby otwiera bramę dla obu", () => {
    const { room, heard, cellar, put } = atDoor(4), place = cellar(), gate = place.land.gates.find(({ lock }) => lock === 0)!, side = [1, -1].map((d) => ({ x: gate.x + Math.sin(gate.turn) * 1.3 * d, z: gate.z + Math.cos(gate.turn) * 1.3 * d })).find((p) => place.land.vaultAt(p) !== 0)!;
    put(0, side, { offhand: "torch", light: 300 });
    put(1, side, { offhand: "torch", light: 300 });
    room.wish(0, { t: "machine", do: "gate" });
    expect(rejections(heard[0]!)).toEqual(["needsKey"]);
    const pack = room.pack(), key = insideKey(4);
    room.load({ ...pack, shared: { ...pack.shared, gathered: { ...pack.shared.gathered, [key]: [9100] } } });
    room.wish(1, { t: "machine", do: "gate" });
    run(room, 10);
    expect(rejections(heard[1]!)).toEqual([]);
    const beyond = { x: gate.x * 2 - side.x, z: gate.z * 2 - side.z }, step = towards(cellar(), side, beyond, false);
    expect(Math.hypot(step.x - beyond.x, step.z - beyond.z)).toBeLessThan(0.5);
  });
  it("w zalanym tunelu ubywa powietrza, a kto zginie, tego rzeczy leżą przed wejściem", () => {
    const { room, cellar, put, door } = atDoor(2), place = cellar(), { path } = place.land.siphons[0]!, deep = path.map((cell) => { const { x, z } = place.land.local.center(cell); return place.land.toWorld(x, z); }).filter((p) => place.land.isFlooded(p));
    put(0, deep[Math.floor(deep.length / 2)]!, { swimming: true, tunnel: { breath: DIVE.lungs, under: true } as GameState["tunnel"], offhand: null });
    run(room, 5);
    expect(room.view(0).tunnel!.breath).toBeLessThan(DIVE.lungs - 3);
    const stores = room.view(0).stores.length;
    for (let i = 0; i < 300 && room.view(0).site !== null; i++) run(room, 1);
    expect(room.view(0)).toMatchObject({ site: null, tunnel: null, status: "playing" });
    expect(room.view(0).stores.length).toBe(stores + 1);
    const bag = room.view(0).stores.at(-1)!;
    expect(Math.hypot(bag.x - door.x, bag.z - door.z)).toBeLessThan(6);
  });
  it("świt nie odnawia jaskini, w której ktoś jest, a pustą odnawia", () => {
    const restock = (inside: boolean) => {
      const { room, cellar, put } = atDoor(0), key = insideKey(0);
      if (inside) put(1, cellar().land.start, { offhand: "torch", light: 300 });
      const pack = room.pack();
      room.load({ ...pack, shared: { ...pack.shared, day: 3, minute: 359, hunted: { [key]: [{ id: 1, wounds: 999, day: 4 }] } as never } });
      run(room, 20);
      return room.view(0).hunted[key]?.length ?? 0;
    };
    expect(restock(true)).toBe(1);
    expect(restock(false)).toBe(0);
  });
  it("pod ziemią się nie buduje, a wyjście z gry i powrót zostawia gracza w środku", () => {
    const { room, heard, cellar, put, phones } = atDoor(0, { stick: 9, stone: 9, leaf: 9 });
    put(0, cellar().land.start, { offhand: "torch", light: 300 });
    room.wish(0, { t: "craft", recipe: "campfire", turn: 0 });
    expect(rejections(heard[0]!)).toEqual(["insideSite"]);
    room.leave(0, phones[0]!);
    expect(room.join("bearded", "klucz0", phones[0]!)).toEqual({ id: 0 });
    expect(room.view(0).site).toBe(0);
  });
  it("wadliwe wiadomości z podziemi odpadają", () => {
    expect(readWish(JSON.stringify({ t: "machine", do: "lift" }))).toEqual({ t: "machine", do: "lift" });
    expect(readWish(JSON.stringify({ t: "machine", do: "teleport" }))).toBeNull();
    expect(readWish(JSON.stringify({ t: "at", x: 1, z: 2, site: 3 }))).toEqual({ t: "at", x: 1, z: 2, site: 3 });
    for (const site of [-1, 1.5, 9999, "0"]) expect(readWish(JSON.stringify({ t: "at", x: 1, z: 2, site }))).toBeNull();
  });
});
