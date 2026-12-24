import { describe, expect, it } from "vitest";
import { idInZone, zoneOf } from "../src/world/fieldItems";
import { isNode } from "../src/world/walker";
import type { ToPhone, Wish } from "../src/together/protocol";
import { readWish, tidyCode } from "../src/together/protocol";
import { createIsle } from "../src/together/isle";
import { createRoom, type Room } from "../src/together/room";
import { placeIslands } from "../src/game/data/zones";
import { afterEach } from "vitest";

afterEach(() => placeIslands(null));

const island = (seed = 7) => {
  let made = 0;
  const room = createRoom("TEST2", seed, () => `klucz${made++}`), heard: ToPhone[][] = [[], []];
  const phones = [0, 1].map((n) => (message: ToPhone) => void heard[n]!.push(message));
  expect(room.join("bearded", null, phones[0]!)).toEqual({ id: 0 });
  expect(room.join("curly", null, phones[1]!)).toEqual({ id: 1 });
  return { room, heard, phones, isle: createIsle(seed) };
};
const run = (room: Room, seconds: number) => { for (let i = 0; i < seconds * 10; i++) room.tick(0.1); };
const where = (room: Room, id: number) => room.view(id).position!;
/** Idzie prosto do celu tak, jak telefon: małymi krokami i na bieżąco. */
const goTo = (room: Room, id: number, to: { x: number; z: number }, stop: number) => {
  for (let i = 0; i < 3000; i++) {
    const at = where(room, id), away = Math.hypot(to.x - at.x, to.z - at.z);
    if (away <= stop) return;
    room.move(id, at.x + ((to.x - at.x) / away) * 0.35, at.z + ((to.z - at.z) / away) * 0.35);
    room.tick(0.1);
  }
};
const rejections = (list: ToPhone[]) => list.flatMap((m) => (m.t === "events" ? m.list.flatMap((e) => (e.type === "actionRejected" ? [e.reason] : [])) : []));

describe("wspólna wyspa", () => {
  it("dwie osoby budzą się obok siebie, a trzecia i ta sama postać nie wejdą", () => {
    const { room, heard } = island(), a = where(room, 0), b = where(room, 1);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(12);
    expect(room.join("doctor", null, () => {})).toEqual({ why: "full" });
    const first = heard[0]!.find((m) => m.t === "room");
    expect(first).toMatchObject({ code: "TEST2", you: 0 });
    const alone = createRoom("TEST3", 7, () => "x");
    alone.join("curly", null, () => {});
    expect(alone.join("curly", null, () => {})).toEqual({ why: "lookTaken" });
  });

  it("po zerwaniu połączenia klucz oddaje tę samą postać, a cudzy klucz nie", () => {
    const { room, phones, heard } = island();
    room.leave(1, phones[1]!);
    run(room, 1);
    expect(heard[0]!.filter((m) => m.t === "mates").at(-1)).toMatchObject({ list: [{ id: 1, look: "curly", away: true }] });
    expect(room.join("sailor", "zgaduję", () => {})).toEqual({ why: "full" });
    expect(room.join("sailor", "klucz1", phones[1]!)).toEqual({ id: 1 });
    expect(room.view(1).look).toBe("curly");
    // Spóźnione zamknięcie starego połączenia nie wyrzuca gracza.
    room.leave(1, () => {});
    expect(room.awake()).toBe(2);
  });

  it("nie da się przeskoczyć na drugi koniec wyspy ani biec szybciej, niż wolno", () => {
    const { room, heard } = island(), from = where(room, 0);
    run(room, 3);
    room.move(0, from.x + 60, from.z);
    expect(where(room, 0)).toEqual(from);
    expect(heard[0]!.at(-1)).toMatchObject({ t: "pull", x: from.x, z: from.z });
    // Wiele drobnych kroków w tej samej chwili też się nie uda.
    for (let i = 0; i < 400; i++) { const at = where(room, 0); room.move(0, at.x, at.z - 0.4); }
    expect(Math.hypot(where(room, 0).x - from.x, where(room, 0).z - from.z)).toBeLessThan(10);
  });

  it("nie wchodzi się na głęboką wodę", () => {
    const { room, isle } = island(), from = where(room, 0);
    for (let turn = 0; turn < 8; turn++) {
      const angle = (turn * Math.PI) / 4;
      goTo(room, 0, { x: from.x + Math.sin(angle) * 150, z: from.z + Math.cos(angle) * 150 }, 140);
      const at = where(room, 0);
      expect(isle.land.heightAt(at.x, at.z)).toBeGreaterThan(-0.75);
    }
  });

  it("rzecz dostaje tylko jedna osoba, i tylko z bliska", () => {
    const { room, heard, isle } = island();
    isle.settleAround(where(room, 0), room.view(0));
    const near = where(room, 0), found = [...isle.settled.values()].flatMap(({ fixed, loose }) => [...fixed, ...loose]).filter((o) => isNode(o) && ["sticks", "stone", "shell", "driftwood", "stickPile"].includes(o.kind))
      .sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z));
    const item = found[0]!, wish: Wish = { t: "gather", id: item.id }, taken = () => (room.view(0).gathered[zoneOf(item.id)] ?? []).includes(idInZone(item.id));
    if (!isle.inReach(item, near, 0.8)) { room.wish(0, wish); run(room, 8); expect(taken()).toBe(false); }
    for (const id of [0, 1]) goTo(room, id, item, item.radius + 1.2);
    const before = [0, 1].map((id) => room.view(id).inventory.reduce((sum, one) => sum + one.quantity, 0));
    room.wish(0, wish);
    room.wish(1, wish);
    run(room, 12);
    expect(taken()).toBe(true);
    const after = [0, 1].map((id) => room.view(id).inventory.reduce((sum, one) => sum + one.quantity, 0));
    expect(after.filter((n, id) => n > before[id]!)).toHaveLength(1);
    expect(rejections(heard[1]!)).toContain("alreadyGathered");
  });

  it("jedna osoba układa ognisko, a druga dokłada i korzysta z niego", () => {
    const { room, heard } = island(), at = where(room, 0);
    goTo(room, 1, at, 1.5);
    // Rzeczy podajemy z ziemi: tak samo gracze będą się nimi dzielić.
    const give = (id: number, list: [string, number][]) => { const one = room.view(id); for (const [item, quantity] of list) one.inventory.push({ id: item as never, quantity }); };
    give(0, [["stick", 12], ["stone", 6], ["dryFrond", 2]]);
    give(1, [["stick", 5]]);
    room.wish(0, { t: "craft", recipe: "campfire", turn: 0 });
    run(room, 16);
    expect(room.view(1).buildings).toMatchObject([{ id: "campfire", cold: true }]);
    room.wish(0, { t: "light", index: 0 });
    run(room, 16);
    expect(rejections(heard[0]!)).toEqual([]);
    expect(room.view(1).buildings[0]!.cold).toBeUndefined();
    const fuel = room.view(0).buildings[0]!.fuel!;
    room.wish(1, { t: "feed", index: 0, log: "stick" });
    expect(room.view(0).buildings[0]!.fuel!).toBeGreaterThan(fuel);
    // Zegar jest wspólny i idzie raz, a nie po razie na gracza.
    const minute = room.view(0).minute;
    run(room, 10);
    expect(room.view(1).minute - minute).toBeCloseTo(12, 0);
    expect(room.view(0).minute).toBe(room.view(1).minute);
  });

  it("rzecz położona na ziemi może podnieść druga osoba", () => {
    const { room } = island();
    goTo(room, 1, where(room, 0), 1.2);
    const have = (id: number) => room.view(id).inventory.filter((one) => one.id === "coconut").reduce((sum, one) => sum + one.quantity, 0);
    room.wish(0, { t: "drop", item: "coconut" });
    expect(have(0)).toBe(0);
    room.wish(1, { t: "pick", index: 0 });
    expect(have(1)).toBe(4);
  });

  it("telefon dostaje tylko to, co się zmieniło, i nigdy cudzego plecaka", () => {
    const { room, heard } = island();
    run(room, 1);
    heard[0]!.length = heard[1]!.length = 0;
    room.wish(0, { t: "drop", item: "coconut" });
    room.tick(0.1);
    const patch = heard[1]!.find((m) => m.t === "state");
    expect(patch).toMatchObject({ patch: { dropped: [{ itemId: "coconut" }] } });
    expect(patch).not.toHaveProperty("patch.inventory");
    expect(patch).not.toHaveProperty("patch.seed");
  });
});

it("wiadomości z telefonu są czytane bardzo dokładnie", () => {
  for (const bad of ["", "[]", "null", '{"t":"at","x":"1","z":2}', '{"t":"at","x":1e9,"z":0}', '{"t":"gather","id":-1}', '{"t":"gather","id":1.5}', '{"t":"craft","recipe":"constructor","turn":0}', '{"t":"eat","item":"__proto__"}', '{"t":"feed","index":0,"log":"gold"}', '{"t":"join","look":"king","code":null,"key":null}', '{"t":"win"}']) expect(readWish(bad), bad).toBeNull();
  expect(readWish('{"t":"at","x":1,"z":2,"admin":true}')).toEqual({ t: "at", x: 1, z: 2 });
  expect(tidyCode(" ab-c 2d9 ")).toBe("ABC2D");
});
