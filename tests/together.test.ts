import { rollLayout } from "../src/game/layout";
import { createLand } from "../src/world/field";
import type { ItemId } from "../src/game/data/items";
import { CRATE, cratesAshore, washAway } from "../src/game/crates";
import { describe, expect, it } from "vitest";
import { idInZone, zoneOf } from "../src/world/fieldItems";
import { gatherNodes } from "../src/game/data/nodes";
import { isNode, SWIM_PACE, WALK_SPEED } from "../src/world/walker";
import type { BoxRef, ToPhone, Wish } from "../src/together/protocol";
import { readPlan, readWish, tidyCode } from "../src/together/protocol";
import { createIsle } from "../src/together/isle";
import { createDepths } from "../src/together/depths";
import { createRoom, type Room } from "../src/together/room";
import { isMurky, placeIslands, zones, zoneCenter, zoneUnder } from "../src/game/data/zones";
import { afterEach } from "vitest";
import { creatures, FIGHT } from "../src/game/data/creatures";
import { spawnLand } from "../src/world/creatures";
import { rollOf } from "../src/together/shots";
import type { Row } from "../src/together/wild";
import { createRng } from "../src/game/rng";
import { gather } from "../src/game/actions";
import { newGame, type GameState } from "../src/game/state";
import { FINDS, nutTurn } from "../src/game/tides";
import { findsOn } from "../src/world/finds";
import { bogNear } from "../src/world/field";
import { houseCost, missingPieces } from "../src/game/house";
import { cellCenter, fromPlan, templates } from "../src/game/plan";
import { SPAN } from "../src/world/fences";
import { ladderFoot } from "../src/world/tower";
import { recipes } from "../src/game/data/recipes";
import { builtTraits, canoePlan, finished, raftCost, raftPieces, raftTemplates, seaworthy } from "../src/game/raftPlan";
import { missingRaftPieces } from "../src/game/sailing";
import { createOcean, seaward } from "../src/world/ocean";
import { pierSpot } from "../src/world/pier";
import { shoreProblem } from "../src/world/shore";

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

  it("na bagnie wspólnej wyspy nabiera się brudnej wody, a na plaży nie", () => {
    const { room, isle, heard } = island(), zone = zones.findIndex(({ island: home }, id) => home === 0 && isMurky(id)), c = zoneCenter(zone);
    room.wish(0, { t: "scoop" });
    expect(room.view(0).inventory.some(({ id }) => id === "dirtyWater")).toBe(false);
    const edge = Array.from({ length: 2601 }, (_, i) => ({ x: c.x - 100 + (i % 51) * 4, z: c.z - 100 + Math.floor(i / 51) * 4 })).find((p) => { const y = isle.land.heightAt(p.x, p.z); return y > 0.05 && y < 0.4 && bogNear(isle.land, p, { x: 0, z: -1 }) !== null; })!;
    const pack = room.pack(), one = pack.players[0]!;
    room.load({ ...pack, players: [{ ...one, own: { ...one.own, zone, position: { ...one.own.position!, ...edge }, inventory: [...one.own.inventory!, { id: "bottle", quantity: 1 }] } }, pack.players[1]!] });
    room.wish(0, { t: "scoop" });
    run(room, 12);
    expect(rejections(heard[0]!)).toEqual([]);
    expect(room.view(0).inventory).toContainEqual({ id: "dirtyWater", quantity: 2 });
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

  it("na głębokiej wodzie jest się tylko wpław", () => {
    const { room, isle } = island(), from = where(room, 0);
    for (let turn = 0; turn < 8; turn++) {
      const angle = (turn * Math.PI) / 4;
      goTo(room, 0, { x: from.x + Math.sin(angle) * 150, z: from.z + Math.cos(angle) * 150 }, 140);
      const at = where(room, 0);
      expect(isle.isAfloat(at, room.view(0).swimming === true)).toBe(room.view(0).swimming === true);
      if (isle.land.heightAt(at.x, at.z) < -1.2) expect(room.view(0).swimming).toBe(true);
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
    give(0, [["stick", 12], ["stone", 6], ["leaf", 2]]);
    give(1, [["stick", 5]]);
    room.wish(0, { t: "craft", recipe: "campfire", turn: 0 });
    run(room, 16);
    expect(room.view(1).buildings).toMatchObject([{ id: "campfire", cold: true }]);
    room.wish(0, { t: "light", index: 0 });
    run(room, 16);
    expect(rejections(heard[0]!)).toEqual([]);
    expect(room.view(1).buildings[0]!.cold).toBeUndefined();
    const fuel = room.view(0).buildings[0]!.fuel!;
    room.wish(1, { t: "feed", index: 0, log: "stick", count: 1 });
    expect(room.view(0).buildings[0]!.fuel!).toBeGreaterThan(fuel);
    // Zegar jest wspólny i idzie raz, a nie po razie na gracza.
    const minute = room.view(0).minute;
    run(room, 10);
    expect(room.view(1).minute - minute).toBeCloseTo(12, 0);
    expect(room.view(0).minute).toBe(room.view(1).minute);
  });

  it("budowla staje tam, gdzie leżał jej cień, a złożona przenosi się w nowe miejsce", () => {
    const { room, heard, isle } = island(), at = where(room, 0), ways = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12);
    room.view(0).inventory.push({ id: "stick", quantity: 12 });
    const spots = ways.map((a) => ({ x: at.x + Math.sin(a) * 2.2, z: at.z + Math.cos(a) * 2.2 })).filter((p) => isle.isFree(room.view(0), p, 0.75)), [near] = spots, other = spots.find((p) => Math.hypot(p.x - near!.x, p.z - near!.z) > 1)!;
    // Za daleko: serwer nie wierzy telefonowi na słowo.
    room.wish(0, { t: "craft", recipe: "campfire", turn: 0, x: at.x + 40, z: at.z });
    expect(heard[0]!.at(-1)).toEqual({ t: "cramped" });
    room.wish(0, { t: "craft", recipe: "campfire", turn: 1, ...near! });
    run(room, 16);
    expect(room.view(1).buildings).toMatchObject([{ id: "campfire", turn: 1, ...near! }]);
    room.view(0).inventory.push({ id: "hammer", quantity: 1 });
    // Duże narzędzie na plecach widzi też druga osoba.
    room.view(0).inventory.push({ id: "shovel", quantity: 1 });
    room.wish(0, { t: "sling", index: room.view(0).inventory.findIndex(({ id }) => id === "shovel") });
    expect(room.view(0).inventory.find(({ back }) => back)?.id).toBe("shovel");
    room.wish(0, { t: "sling", index: -1 });
    expect(room.view(0).hand).toBe("shovel");
    expect(readWish(JSON.stringify({ t: "sling", index: -2 }))).toBeNull();
    room.wish(0, { t: "hold", item: "hammer" });
    room.wish(0, { t: "fold", index: 0 });
    run(room, 10);
    expect(heard[0]!.some((m) => m.t === "events" && m.list.some(({ type }) => type === "buildingFolded"))).toBe(true);
    room.wish(0, { t: "place", index: 0, turn: 2, ...other });
    run(room, 10);
    expect(room.view(1).buildings).toMatchObject([{ id: "campfire", turn: 2, ...other }]);
    expect(rejections(heard[0]!)).toEqual([]);
  });

  it("mapa jest wspólna: rysuje ją droga obu osób, a znaki stawia i zabiera każda z nich", () => {
    const { room, heard } = island(), at = where(room, 0), pins = (id: number) => room.view(id).pins ?? [], start = room.view(1).seen!.length;
    expect(start).toBeGreaterThan(0);
    const spot = { x: at.x + 20.4, z: at.z };
    room.wish(0, { t: "pin", do: "add", ...spot, text: "  jagody   tu " });
    expect(pins(1)).toMatchObject([{ x: Math.round(spot.x), text: "jagody tu" }]);
    // Nieodkrytego miejsca nie da się zaznaczyć.
    room.wish(1, { t: "pin", do: "add", x: at.x + 3000, z: at.z, text: "daleko" });
    room.wish(1, { t: "pin", do: "add", x: at.x, z: at.z + 5, text: "obóz" });
    const [first, second] = pins(0);
    expect(pins(0)).toHaveLength(2);
    // Oboje zabierają ten sam znak: drugi zostaje na miejscu.
    for (const id of [0, 1]) room.wish(id, { t: "pin", do: "drop", x: first!.x, z: first!.z });
    expect(pins(0)).toEqual([second]);
    room.wish(0, { t: "pin", do: "name", x: second!.x, z: second!.z, text: "baza" });
    run(room, 2);
    expect(heard[1]!.flatMap((m) => (m.t === "state" && m.patch.pins ? [m.patch.pins] : [])).at(-1)).toEqual([{ ...second!, text: "baza" }]);
    goTo(room, 1, { x: at.x + 90, z: at.z }, 25);
    expect(room.view(0).seen!.length).toBeGreaterThan(start);
    expect(readWish(JSON.stringify({ t: "pin", do: "add", x: 1, z: 2, text: "x".repeat(21) }))).toBeNull();
    expect(readWish(JSON.stringify({ t: "pin", do: "drop", x: 1, z: 2 }))).toEqual({ t: "pin", do: "drop", x: 1, z: 2 });
  });

  it("ogród, deszczówka i pułapki są wspólne: jedna osoba sadzi, a druga podlewa i zbiera", () => {
    const { room, heard } = island(), at = where(room, 0), have = (id: number, item: string) => room.view(id).inventory.filter((one) => one.id === item).reduce((sum, one) => sum + one.quantity, 0);
    goTo(room, 1, at, 1.5);
    const put = (one: object) => room.view(0).buildings.push({ zone: 0, turn: 0, x: at.x + 1, z: at.z, ...one } as never) - 1;
    const bed = put({ id: "bed" }), rain = put({ id: "collector", water: 3, z: at.z + 1 }), snare = put({ id: "snare", z: at.z - 1, trap: { left: 4 } });
    room.view(0).inventory.push({ id: "corn", quantity: 1 });
    room.wish(0, { t: "tend", what: "sow", index: bed, kind: "corn" });
    run(room, 6);
    expect(room.view(1).buildings[bed]!.crop).toMatchObject({ kind: "corn", grown: 0 });
    room.view(1).inventory.push({ id: "bottle", quantity: 1 });
    room.wish(1, { t: "tend", what: "rain", index: rain });
    run(room, 6);
    expect(room.view(0).buildings[rain]!.water).toBeLessThan(3);
    expect(have(1, "water")).toBeGreaterThan(0);
    room.wish(1, { t: "hold", item: "bottle", side: "right" });
    room.wish(1, { t: "tend", what: "water", index: bed });
    run(room, 6);
    expect(room.view(0).buildings[bed]!.crop!.watered).toBe(true);
    room.view(0).buildings[bed]!.crop!.grown = 99;
    // Oboje sięgają po ten sam plon, a dostaje go jedna osoba.
    room.wish(0, { t: "tend", what: "harvest", index: bed });
    room.wish(1, { t: "tend", what: "harvest", index: bed });
    run(room, 6);
    expect([have(0, "corn"), have(1, "corn")].filter((n) => n > 0)).toHaveLength(1);
    expect(room.view(0).buildings[bed]!.crop).toBeUndefined();
    expect(room.view(0).buildings[snare]!.id).toBe("snare");
    // Z daleka i przy czymś, czego nie ma, nic się nie dzieje.
    room.wish(0, { t: "tend", what: "rain", index: 99 });
    expect(readWish(JSON.stringify({ t: "tend", what: "burn", index: 0 }))).toBeNull();
    expect(readWish(JSON.stringify({ t: "tend", what: "sow", index: 0, kind: "corn" }))).toEqual({ t: "tend", what: "sow", index: 0, kind: "corn" });
    expect(rejections(heard[0]!).concat(rejections(heard[1]!)).filter((why) => why !== "notHere")).toEqual([]);
  });

  it("noc mija szybciej dopiero wtedy, gdy śpią wszyscy, a dwie osoby nie leżą na jednym posłaniu", () => {
    const { room, heard, phones } = island(), at = where(room, 0);
    goTo(room, 1, at, 1.5);
    room.wish(0, { t: "sleep", nap: false });
    expect(heard[0]!.some((m) => m.t === "asleep")).toBe(false);
    // Wieczór ustawiamy przez zapis, bo zegar wyspy liczy serwer.
    const saved = room.pack(), { x, z } = at;
    room.load({ ...saved, shared: { ...saved.shared, minute: 20 * 60, stores: [{ kind: "cot", zone: 0, x: x + 0.8, z, turn: 0, items: [] }] } });
    const lies = (id: number) => heard[id]!.flatMap((m) => (m.t === "asleep" ? [m.at.kind] : [])), minute = () => room.view(0).minute + room.view(0).day * 1440;
    room.wish(0, { t: "sleep", nap: false });
    const before = minute();
    run(room, 5);
    expect(minute() - before).toBeLessThan(12);
    expect(heard[1]!.filter((m) => m.t === "mates").at(-1)).toMatchObject({ list: [{ lies: { kind: "cot" } }] });
    room.wish(1, { t: "sleep", nap: false });
    expect([lies(0), lies(1)]).toEqual([["cot"], ["ground"]]);
    const both = minute();
    run(room, 5);
    expect(minute() - both).toBeGreaterThan(30);
    // Śpiący nie chodzi, a o świcie budzą się oboje.
    const lying = where(room, 0);
    room.move(0, x + 1, z);
    expect(where(room, 0)).toEqual(lying);
    run(room, 90);
    expect(room.view(0).day).toBe(saved.shared.day! + 1);
    for (const id of [0, 1]) expect(heard[id]!.some((m) => m.t === "rest")).toBe(true);
    expect(heard[1]!.filter((m) => m.t === "mates").at(-1)).not.toMatchObject({ list: [{ lies: {} }] });
    // Kto zniknie w czasie snu, nie wstrzymuje drugiej osoby.
    room.leave(1, phones[1]!);
    expect(readWish(JSON.stringify({ t: "sleep", nap: 1 }))).toBeNull();
  });

  it("rybę piecze się nad ogniskiem, a o tym, czy się spaliła, decyduje serwer", () => {
    const { room, heard } = island(), have = (id: string) => room.view(0).inventory.filter((one) => one.id === id).reduce((sum, one) => sum + one.quantity, 0);
    room.view(0).inventory.push({ id: "fishOnStick", quantity: 3 });
    room.wish(0, { t: "hold", item: "fishOnStick" });
    room.wish(0, { t: "roast", item: "fishOnStick" });
    expect(rejections(heard[0]!)).toEqual(["needsCampfire"]);
    const { x, z } = where(room, 0);
    room.view(0).buildings.push({ id: "campfire", zone: 0, x: x + 1.5, z, turn: 0 });
    // Z księgi receptur też się piecze, a nie robi od razu.
    room.wish(0, { t: "craft", recipe: "cookedFish", turn: 0 });
    run(room, 5);
    room.wish(0, { t: "lift" });
    expect([have("fishOnStick"), have("cookedFish")]).toEqual([3, 0]);
    expect(heard[0]!.filter((m) => m.t === "roast").at(-1)).toMatchObject({ item: "fishOnStick", high: false });
    expect(heard[1]!.filter((m) => m.t === "mates").at(-1)).toMatchObject({ list: [{ work: { roast: "fish" } }] });
    // Kto wstanie za wcześnie, zostaje z surową rybą.
    room.wish(0, { t: "stop" });
    expect(have("fishOnStick")).toBe(3);
    const done = () => { const last = heard[0]!.filter((m) => m.t === "roast").at(-1); return last?.t === "roast" ? last.done : 0; };
    room.wish(0, { t: "roast", item: "fishOnStick" });
    run(room, 1);
    while (done() < 0.62) run(room, 0.5);
    room.wish(0, { t: "lift" });
    expect([have("fishOnStick"), have("cookedFish") > 0]).toEqual([2, true]);
    const eaten = have("cookedFish");
    room.wish(0, { t: "roast", item: "fishOnStick" });
    run(room, 60);
    expect([have("fishOnStick"), have("cookedFish"), have("burntMeal")]).toEqual([1, eaten, 1]);
  });

  it("garnek stawia się na wspólnym ogniu, a zupę może zdjąć druga osoba", () => {
    const { room, heard } = island(), have = (id: number, what: string) => room.view(id).inventory.filter((one) => one.id === what).reduce((sum, one) => sum + one.quantity, 0);
    goTo(room, 1, where(room, 0), 1.2);
    const { x, z } = where(room, 0);
    room.view(0).buildings.push({ id: "tripod", zone: 0, x: x + 1.5, z, turn: 0, fuel: 400 });
    room.view(0).inventory.push({ id: "pot", quantity: 1 }, { id: "knife", quantity: 1 }, { id: "fish", quantity: 1 }, { id: "corn", quantity: 1 }, { id: "bottle", quantity: 1 }, { id: "water", quantity: 1 });
    room.wish(0, { t: "pot", index: 0, job: { do: "hang" } });
    for (const item of ["fish", "corn", "water"] as const) room.wish(0, { t: "pot", index: 0, job: { do: "fill", item, count: 1 } });
    room.wish(0, { t: "pot", index: 0, job: { do: "start" } });
    expect(rejections(heard[0]!)).toEqual([]);
    expect(room.view(1).buildings[0]!.pot?.dish?.id).toBe("fishSoup");
    for (let i = 0; i < 40 && room.view(1).buildings[0]!.pot?.left; i++) run(room, 10);
    room.wish(1, { t: "pot", index: 0, job: { do: "serve" } });
    expect([have(0, "fishSoup"), have(1, "fishSoup")]).toEqual([0, 2]);
    expect(readWish(JSON.stringify({ t: "pot", index: 0, job: { do: "fill", item: "fish", count: -1 } }))).toBeNull();
    expect(readWish(JSON.stringify({ t: "pot", index: 0, job: { do: "boil" } }))).toBeNull();
  });

  it("rzecz położona na ziemi może podnieść druga osoba", () => {
    const { room } = island();
    goTo(room, 1, where(room, 0), 1.2);
    for (const id of [0, 1]) room.view(id).inventory.push({ id: "coconut", quantity: 2 });
    const have = (id: number) => room.view(id).inventory.filter((one) => one.id === "coconut").reduce((sum, one) => sum + one.quantity, 0);
    // Szczątki łodzi leżą tuż obok, więc na czas tego testu znikają.
    room.view(0).dropped.length = 0;
    room.wish(0, { t: "drop", item: "coconut", amount: 9 });
    expect(have(0)).toBe(0);
    room.wish(1, { t: "pick", index: 0 });
    expect(have(1)).toBe(4);
  });

  it("tej samej rzeczy nigdy nie dostają dwie osoby: podniesionej, zebranej ani wyrzuconej dwa razy", () => {
    const { room, isle } = island();
    goTo(room, 1, where(room, 0), 0.8);
    const have = (id: number, item: ItemId) => room.view(id).inventory.filter((one) => one.id === item).reduce((sum, one) => sum + one.quantity, 0), both = (item: ItemId) => have(0, item) + have(1, item);
    const { x, z } = where(room, 0), y = isle.walker.footing({ x, z }), lying = room.view(0).dropped;
    lying.length = 0;
    lying.push({ itemId: "rope", quantity: 1, site: null, x, y, z });
    // Oboje dotykają w tej samej chwili, każdy po kilka razy.
    for (let i = 0; i < 3; i++) for (const id of [1, 0]) room.wish(id, { t: "pick", index: 0 });
    expect([have(0, "rope"), have(1, "rope"), room.view(0).dropped.length]).toEqual([0, 1, 0]);
    // Jedno dotknięcie wysłane dwa razy nie wyrzuca rzeczy, której już nie ma.
    for (let i = 0; i < 2; i++) room.wish(1, { t: "drop", item: "rope", amount: 1 });
    expect([both("rope"), room.view(0).dropped.length]).toEqual([0, 1]);
    // Oboje zbierają ten sam patyk: praca trwa u obojga, a patyk dostaje jeden.
    room.view(0).dropped.length = 0;
    isle.settleAround({ x, z }, room.view(0));
    const stick = [...isle.settled.values()].flatMap(({ fixed, loose }) => [...fixed, ...loose]).filter((one) => one.kind === "driftwood").sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]!;
    for (const id of [0, 1]) goTo(room, id, stick, 1);
    const before = both("stick");
    for (const id of [0, 1]) room.wish(id, { t: "gather", id: stick.id });
    run(room, 12);
    expect(both("stick") - before).toBeGreaterThan(0);
    expect(Math.min(have(0, "stick"), have(1, "stick"))).toBe(0);
    expect(room.view(0).gathered[zoneOf(stick.id)]!.filter((id) => id === idInZone(stick.id))).toHaveLength(1);
  });

  /** Skrzynia między dwiema osobami, które stoją obok siebie. */
  const chestBetween = (inside: GameState["inventory"]) => {
    const all = island(), { room } = all;
    goTo(room, 1, where(room, 0), 0.8);
    const { x, z } = where(room, 0), spot = all.isle.walker.storeSpot({ x, z }, { x: 0, z: 1 }, 0.6)!;
    room.view(0).stores.push({ kind: "chest", items: inside, x: spot.x, z: spot.z, turn: 0, zone: room.view(0).zone });
    const box = (index = 0): BoxRef => { const { kind, x, z } = room.view(0).stores[index]!; return { index, kind, x, z }; };
    const count = (list: GameState["inventory"], item: ItemId) => list.filter((one) => one.id === item).reduce((sum, one) => sum + one.quantity, 0);
    const have = (id: number, item: ItemId) => count(room.view(id).inventory, item), stored = (item: ItemId) => room.view(0).stores.reduce((sum, one) => sum + count(one.items, item), 0);
    return { ...all, box, have, stored };
  };

  it("dwie osoby przy jednej skrzyni: rzecz dostaje jedna, druga dowiaduje się, że się spóźniła", () => {
    const { room, heard, box, have, stored } = chestBetween([{ id: "rope", quantity: 1 }, { id: "stick", quantity: 7 }]), both = box();
    for (const id of [0, 1]) room.wish(id, { t: "box", box: both, do: "peek" });
    run(room, 1);
    expect(heard[0]!.filter((m) => m.t === "mates").at(-1)).toMatchObject({ list: [{ peek: { x: both.x, z: both.z } }] });
    for (const id of [1, 0]) room.wish(id, { t: "take", box: both, item: "rope", amount: 1 });
    expect([have(0, "rope"), have(1, "rope"), stored("rope")]).toEqual([0, 1, 0]);
    expect(heard.map((list) => list.filter((m) => m.t === "gone").length)).toEqual([1, 0]);
    // Oboje chcą po pięć z siedmiu: pierwszy bierze pięć, drugi to, co zostało.
    for (const id of [0, 1]) room.wish(id, { t: "take", box: both, item: "stick", amount: 5 });
    expect([have(0, "stick"), have(1, "stick"), stored("stick")]).toEqual([5, 2, 0]);
    // Schowane od razu widzi i może wziąć druga osoba.
    room.wish(0, { t: "put", box: both, item: "stick", amount: 5 });
    room.wish(1, { t: "take", box: both, item: "stick", amount: 5 });
    expect([have(0, "stick"), have(1, "stick")]).toEqual([0, 7]);
  });

  it("choćby oboje klikali na oślep przy skrzyniach, żadnej rzeczy nie ubywa ani nie przybywa", () => {
    const { room, box, have, stored, heard } = chestBetween([{ id: "stick", quantity: 23 }, { id: "stone", quantity: 9 }, { id: "rope", quantity: 3 }]), rng = createRng(5), kinds: ItemId[] = ["stick", "stone", "rope"];
    const { x, z } = where(room, 0), second = createIsle(7).walker.storeSpot({ x, z }, { x: 1, z: 0 }, 0.45)!;
    room.view(0).stores.push({ kind: "basket", items: [{ id: "stick", quantity: 4 }], x: second.x, z: second.z, turn: 0, zone: room.view(0).zone });
    const arms = () => heard.flatMap((list) => { const last = list.filter((m) => m.t === "arms").at(-1); return last?.t === "arms" && last.box ? [last.box] : []; });
    const total = (item: ItemId) => have(0, item) + have(1, item) + stored(item) + arms().reduce((sum, one) => sum + one.items.filter(({ id }) => id === item).reduce((n, { quantity }) => n + quantity, 0), 0), start = kinds.map(total);
    // Telefon zna stan sprzed chwili, więc połowa życzeń dotyczy skrzyni, która już stoi gdzie indziej.
    let known = [box(0), box(1)], lifts = 0;
    for (let i = 0; i < 1500; i++) {
      const id = Math.floor(rng() * 2), item = kinds[Math.floor(rng() * 3)]!, amount = 1 + Math.floor(rng() * 6), one = known[Math.floor(rng() * known.length)]!, other = known[Math.floor(rng() * known.length)]!, dice = rng(), here = where(room, id);
      if (dice < 0.35) room.wish(id, { t: "take", box: one, item, amount });
      else if (dice < 0.6) room.wish(id, { t: "put", box: one, item, amount });
      else if (dice < 0.75) room.wish(id, { t: "move", box: one, into: other, item, amount });
      else if (dice < 0.8) room.wish(id, { t: "box", box: one, do: "materials" });
      else if (dice < 0.88) room.wish(id, { t: "box", box: one, do: "carry" });
      else { const turn = rng() * 6.28; room.wish(id, { t: "setBox", x: here.x + Math.sin(turn) * 1.5, z: here.z + Math.cos(turn) * 1.5, turn }); }
      if (room.view(0).stores.length < 2) lifts++;
      expect(room.view(0).stores.length + arms().length).toBe(2);
      expect(kinds.map(total)).toEqual(start);
      if (i % 3 === 0 && room.view(0).stores.length) known = room.view(0).stores.map((_, index) => box(index));
    }
    expect(lifts).toBeGreaterThan(20);
  });

  it("skrzynię w rękach ma tylko jedna osoba, a gdy ta zniknie, skrzynia wraca na ziemię", () => {
    const { room, heard, phones, box, have, stored } = chestBetween([{ id: "rope", quantity: 2 }]), was = box();
    for (const id of [0, 1]) room.wish(id, { t: "box", box: was, do: "carry" });
    run(room, 1);
    expect(room.view(0).stores).toHaveLength(0);
    expect(heard[0]!.filter((m) => m.t === "arms").at(-1)).toMatchObject({ box: { kind: "chest", items: [{ id: "rope", quantity: 2 }] } });
    expect(heard[1]!.filter((m) => m.t === "arms").at(-1)).toEqual({ t: "arms", box: null });
    expect(heard[1]!.some((m) => m.t === "gone")).toBe(true);
    expect(heard[1]!.filter((m) => m.t === "mates").at(-1)).toMatchObject({ list: [{ box: "chest" }] });
    // Kto dalej ma otwarte okno tej skrzyni, niczego już z niej nie wyjmie.
    room.wish(1, { t: "take", box: was, item: "rope", amount: 1 });
    expect(have(1, "rope")).toBe(0);
    // Z pełnymi rękami nic się nie zbiera ani nie robi.
    room.wish(0, { t: "hold", item: "compass" });
    expect(rejections(heard[0]!)).toContain("handsFull");
    // Zapis zrobiony w tej chwili nie gubi skrzyni.
    expect(room.pack().shared.stores).toMatchObject([{ kind: "chest", items: [{ id: "rope" }] }]);
    const here = where(room, 0);
    room.wish(0, { t: "setBox", x: here.x + 9, z: here.z, turn: 0 });
    expect(heard[0]!.at(-1)).toEqual({ t: "cramped" });
    room.leave(0, phones[0]!);
    expect(room.view(1).stores).toHaveLength(1);
    room.wish(1, { t: "take", box: box(), item: "rope", amount: 2 });
    expect([have(1, "rope"), stored("rope")]).toEqual([2, 0]);
  });

  it("życzenie trafia do właściwej skrzyni, choć druga osoba zabrała tę, która stała na liście wcześniej", () => {
    const { room, isle, box, have, stored } = chestBetween([{ id: "stone", quantity: 1 }]), { x, z } = where(room, 0), spot = isle.walker.storeSpot({ x, z }, { x: 1, z: 0 }, 0.45)!;
    room.view(0).stores.push({ kind: "basket", items: [{ id: "rope", quantity: 1 }], x: spot.x, z: spot.z, turn: 0, zone: 0 });
    const first = box(0), second = box(1);
    room.wish(0, { t: "box", box: first, do: "carry" });
    room.wish(1, { t: "put", box: second, item: "compass", amount: 1 });
    expect([room.view(1).stores[0]!.kind, stored("compass"), have(1, "compass")]).toEqual(["basket", 1, 0]);
    expect(readWish(JSON.stringify({ t: "take", box: { ...first, kind: "worek" }, item: "rope", amount: 1 }))).toBeNull();
    expect(readWish(JSON.stringify({ t: "take", box: first, item: "rope", amount: -1 }))).toBeNull();
    expect(readWish(JSON.stringify({ t: "take", box: first, item: "rope", amount: 2 }))).toEqual({ t: "take", box: first, item: "rope", amount: 2 });
  });

  it("zdjęty plecak leży na ziemi z rzeczami, a założyć może go druga osoba", () => {
    const { room, box, have } = chestBetween([]);
    room.view(0).inventory.push({ id: "coconut", quantity: 9 });
    room.wish(0, { t: "packOff", item: "hidePack", carry: false, turn: 2 });
    expect(room.view(0).stores).toHaveLength(2);
    expect([have(0, "hidePack"), have(0, "coconut")]).toEqual([0, 0]);
    // Druga osoba zdejmuje swój i zakłada ten z kokosami. Zdjęty zostaje na ziemi, więc plecaki są dalej dwa.
    const left = box(1);
    room.wish(1, { t: "box", box: left, do: "wear" });
    room.wish(1, { t: "box", box: left, do: "wear" });
    expect([have(1, "hidePack"), have(0, "hidePack"), room.view(0).stores.filter((one) => one.kind === "hidePack").length]).toEqual([1, 0, 1]);
  });

  it("okno plecaka działa jak w zwykłej grze: wydzielanie, ostrzenie, naprawa i odkładanie pnia", () => {
    const { room, heard } = island(), of = (id: ItemId) => room.view(0).inventory.filter((one) => one.id === id);
    room.view(0).inventory.push({ id: "coconut", quantity: 5 }, { id: "stone", quantity: 2 }, { id: "knife", quantity: 1, wear: 80 });
    room.wish(0, { t: "split", item: "coconut", amount: 3 });
    expect(of("coconut").map((one) => [one.quantity, one.apart !== undefined])).toEqual([[2, false], [3, true]]);
    room.wish(0, { t: "drop", item: "coconut", apart: of("coconut")[1]!.apart! });
    expect(of("coconut").map((one) => one.quantity)).toEqual([2]);
    room.wish(0, { t: "hone", index: room.view(0).inventory.findIndex((one) => one.id === "knife") });
    run(room, 20);
    expect(of("knife")[0]!.wear).toBeLessThan(80);
    room.wish(0, { t: "mend", index: room.view(0).inventory.findIndex((one) => one.id === "knife") });
    expect(rejections(heard[0]!)).toHaveLength(1);
    const { x, z } = where(room, 0), lying = room.view(0).dropped;
    lying.length = 0;
    lying.push({ itemId: "trunk", quantity: 1, site: null, x, y: createIsle(7).walker.footing({ x, z }), z });
    room.wish(0, { t: "pick", index: 0 });
    expect([room.view(0).carrying, room.view(0).dropped.length]).toEqual(["trunk", 0]);
    room.wish(0, { t: "setDown", turn: 1 });
    expect([room.view(0).carrying, room.view(0).dropped.map((one) => one.itemId)]).toEqual([null, ["trunk"]]);
    expect(readWish(JSON.stringify({ t: "stash", item: "coconut", bin: "sock" }))).toBeNull();
    expect(readWish(JSON.stringify({ t: "split", item: "coconut", amount: -2 }))).toBeNull();
  });

  it("telefon dostaje tylko to, co się zmieniło, i nigdy cudzego plecaka", () => {
    const { room, heard } = island();
    run(room, 1);
    room.view(0).inventory.push({ id: "coconut", quantity: 2 });
    heard[0]!.length = heard[1]!.length = 0;
    room.wish(0, { t: "drop", item: "coconut", amount: 9 });
    room.tick(0.1);
    const patch = heard[1]!.find((m) => m.t === "state");
    expect(patch).toMatchObject({ patch: { dropped: expect.arrayContaining([expect.objectContaining({ itemId: "coconut" })]) as unknown } });
    expect(patch).not.toHaveProperty("patch.inventory");
    expect(patch).not.toHaveProperty("patch.seed");
  });
});

describe("jedzenie dla większej liczby osób", () => {
  const DAWN = 1200;
  const nuts = (isle: ReturnType<typeof createIsle>, day: number, plenty?: number[]) => findsOn(isle.land, 0, isle.settled.get(0)!.fixed, { storms: 0, day, ...(plenty && { plenty }) }).filter(({ kind }) => kind === "coconut").map(({ id }) => id);

  it("nikt nie ma własnego zapasu oprócz kompasu i plecaka, a z każdym nowym rozbitkiem morze wyrzuca trochę rzeczy", () => {
    const { room } = island();
    for (const id of [0, 1]) expect(room.view(id).inventory).toEqual([{ id: "compass", quantity: 1 }, { id: "hidePack", quantity: 1 }]);
    const lying = room.view(0).dropped;
    expect(lying.filter(({ itemId }) => itemId === "cannedFood")).toHaveLength(2);
    for (const { x, z } of lying) expect(Math.min(...[0, 1].map((id) => Math.hypot(where(room, id).x - x, where(room, id).z - z)))).toBeLessThan(9);
    // Ponowne wejście tej samej osoby nic nie dokłada.
    room.join("curly", "klucz1", () => {});
    expect(room.view(0).dropped).toHaveLength(lying.length);
  });

  it("po dołączeniu drugiej osoby jedzenia przybywa przez cztery dni, a po jej odejściu tak samo powoli ubywa", () => {
    const room = createRoom("TEST4", 7, () => "k"), other = () => {};
    room.join("bearded", null, () => {});
    const share = () => room.view(0).plenty![0], day = () => { for (let i = 0; i < DAWN; i++) room.tick(1); };
    for (let i = 0; i < 20; i++) room.tick(1);
    day();
    expect(share()).toBe(1);
    room.join("curly", null, other);
    const grown = [1, 2, 3, 4, 5].map(() => { day(); return share(); });
    expect(grown).toEqual([1.2, 1.4, 1.6, 1.8, 1.8]);
    room.leave(1, other);
    const left = [1, 2, 3].map(() => { day(); return share(); });
    // Pierwszego dnia wyspa jeszcze pamięta wczorajszą grę.
    expect(left).toEqual([1.8, 1.6, 1.4]);
  });

  it("krótkie zajrzenie na wyspę nic nie daje", () => {
    const room = createRoom("TEST5", 7, () => "k"), other = () => {};
    room.join("bearded", null, () => {});
    room.join("curly", null, other);
    for (let i = 0; i < 60; i++) room.tick(1);
    room.leave(1, other);
    for (let i = 0; i < DAWN * 2; i++) room.tick(1);
    expect(room.view(0).plenty).toEqual([1, 1, 1]);
  });

  it("kokosów robi się więcej, ale żaden nie zjawia się nagle ani nie znika przed czasem", () => {
    const isle = createIsle(7), START = 20;
    isle.settle(0, newGame(7));
    const grow = (day: number) => Array.from({ length: Math.min(20, day - START + 1) }, (_, back) => Math.min(1.8, 1 + 0.2 * (day - back - START)));
    // Pierwszego dnia leży dokładnie to samo co dla jednej osoby.
    expect(nuts(isle, START, grow(START))).toEqual(nuts(isle, START));
    const many = Array.from({ length: 14 }, (_, i) => nuts(isle, START + 20 + i, grow(START + 20 + i)).length), few = Array.from({ length: 14 }, (_, i) => nuts(isle, START + 20 + i).length), sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
    expect(sum(many) / sum(few)).toBeGreaterThan(1.5);
    expect(sum(many) / sum(few)).toBeLessThan(2.1);
    for (let day = START + 1; day < START + 12; day++) expect(nuts(isle, day, grow(day)).length - nuts(isle, day - 1, grow(day - 1)).length).toBeLessThanOrEqual(6);
    // Gdy ktoś odejdzie, to, co już leży, leży dalej.
    const before = grow(START + 20), after = [1.6, ...before].slice(0, 20), lying = nuts(isle, START + 20, before), next = new Set(nuts(isle, START + 21, after));
    expect(lying.filter((id) => nutTurn(START + 20, idInZone(id) - FINDS.nuts) === nutTurn(START + 21, idInZone(id) - FINDS.nuts)).every((id) => next.has(id))).toBe(true);
  });

  it("z krzaka jest więcej owoców i szybciej odrastają", () => {
    const pick = (plenty?: number[]) => Array.from({ length: 200 }, (_, rng) => gather({ ...newGame(7), position: { x: 0, z: 0 }, inventory: [], rng, ...(plenty && { plenty }) }, { id: 5, kind: "berryBush" })).map(({ state }) => ({ found: state.inventory.reduce((all, { quantity }) => all + quantity, 0), back: state.regrowing[0]!.day }));
    const mean = (list: { found: number }[]) => list.reduce((all, { found }) => all + found, 0) / list.length, alone = pick(), pair = pick([1.8]);
    expect(mean(pair) / mean(alone)).toBeCloseTo(Math.sqrt(1.8), 1);
    // Mały krzak wschodzi wcześniej dla kilku osób, a pełny wyrasta kilka dni po nim.
    expect([alone[0]!.back, pair[0]!.back]).toEqual([4, 2]);
    expect(pick([1])).toEqual(alone);
  });
});

it("wiadomości z telefonu są czytane bardzo dokładnie", () => {
  for (const bad of ["", "[]", "null", '{"t":"at","x":"1","z":2}', '{"t":"at","x":1e9,"z":0}', '{"t":"gather","id":-1}', '{"t":"gather","id":1.5}', '{"t":"craft","recipe":"constructor","turn":0}', '{"t":"craft","recipe":"blade","turn":0,"set":9}', '{"t":"craft","recipe":"blade","turn":0,"set":-1}', '{"t":"eat","item":"__proto__"}', '{"t":"feed","index":0,"log":"gold"}', '{"t":"join","look":"king","code":null,"key":null}', '{"t":"win"}']) expect(readWish(bad), bad).toBeNull();
  expect(readWish('{"t":"at","x":1,"z":2,"admin":true}')).toEqual({ t: "at", x: 1, z: 2 });
  expect(tidyCode(" ab-c 2d9 ")).toBe("ABC2D");
});

it("rzecz ułożoną na siatce przez jedną osobę obie robią potem jednym przyciskiem", () => {
  const { room } = island();
  expect(readWish('{"t":"craft","recipe":"blade","turn":0,"set":0}')).toEqual({ t: "craft", recipe: "blade", turn: 0, set: 0 });
  const saved = room.pack();
  room.load({ ...saved, players: saved.players.map((one) => ({ ...one, own: { ...one.own, inventory: [{ id: "stone", quantity: 6 }] } })) });
  room.wish(0, { t: "craft", recipe: "blade", turn: 0, set: 0 });
  run(room, 30);
  expect(room.view(0).inventory.some(({ id }) => id === "blade")).toBe(true);
  for (const id of [0, 1]) expect(room.view(id).mastered).toContain("blade");
});

it("na wspólnej wyspie fale też zabierają wszystko ze strefy kontenera, ale nie stawiają go na obozie", () => {
  const land = (camp: boolean) => {
    const { room } = island();
    room.view(0);
    const saved = room.pack(), { zone, goes } = cratesAshore({ seed: 7, storms: 1, stormed: 9, day: 9 })[0]!, map = createIsle(7);
    const stormy = { ...room.view(0), storms: 1, stormed: 9, day: 9, stormDay: 30, minute: 600 };
    map.settle(zone, stormy);
    const crate = map.settled.get(zone)!.loose.find(({ kind }) => kind === "seaCrate")!, { x, z } = crate, at = (dx: number) => ({ itemId: "stone" as const, quantity: 1, x: x + dx, z, y: 1, turn: 0, site: null });
    room.load({ ...saved, shared: { ...saved.shared, storms: 1, stormed: 9, day: 9, stormDay: 30, minute: 600, dropped: [at(0), at(20)], buildings: camp ? [{ id: "campfire", x: x + 2, z, zone, turn: 0 }] : [] }, players: saved.players.map((one) => ({ ...one, own: { ...one.own, zone, position: { x: x + 12, z } } })) } as typeof saved);
    return { room, goes, zone };
  };
  const free = land(false);
  expect(free.room.view(0).ashore).toMatchObject([{ zone: free.zone, goes: free.goes }]);
  expect(washAwayAt(free.room.view(0), free.goes).dropped).toHaveLength(1);
  const camped = land(true);
  const crate = camped.room.view(0).ashore?.[0], fire = camped.room.view(0).buildings[0]!;
  if (crate) expect(Math.hypot(crate.x - fire.x, crate.z - fire.z)).toBeGreaterThanOrEqual(CRATE.apart[1]);
  expect(washAwayAt(camped.room.view(0), camped.goes)).toMatchObject({ dropped: { length: 2 }, buildings: { length: 1 } });
});
const washAwayAt = (state: GameState, day: number) => { const turn = { state: { ...state, day }, events: [] }; washAway(turn); return turn.state; };
it("branie losuje serwer: telefon nie wie, kiedy ryba weźmie, a złowiona trafia do jednego plecaka", () => {
  const { room, heard } = island(), way = [...Array(24).keys()].map((i) => (i * Math.PI) / 12), land = (placeIslands({ ...rollLayout(7, true, false), shared: true }), createLand(7)), countItem = (state: GameState, id: string) => state.inventory.reduce((sum, one) => sum + (one.id === id ? one.quantity : 0), 0);
  room.view(0).inventory.push({ id: "fishingRod", quantity: 1 });
  room.wish(0, { t: "hold", item: "fishingRod" });
  // Do wody idzie się tak jak każdy.
  const last = () => heard[0]!.filter((m) => m.t === "angling").at(-1);
  for (let step = 0; step < 400 && !last(); step++) {
    const { x, z } = room.view(0).position!, best = way.map((a) => ({ x: x + Math.sin(a) * 0.4, z: z + Math.cos(a) * 0.4 })).sort((a, b) => land.shoreAt(a.x, a.z) - land.shoreAt(b.x, b.z))[0]!;
    room.move(0, best.x, best.z);
    room.tick(0.1);
    if (step % 10 === 9) { room.wish(0, { t: "cast", turn: Math.atan2(best.x - x, best.z - z) }); room.tick(0.1); }
  }
  expect(last()).toBeDefined();
  const fish = () => countItem(room.view(0), "fish");
  let bites = 0;
  for (let i = 0; i < 20_000 && fish() === 0; i++) {
    const now = last() as Extract<ToPhone, { t: "angling" }>;
    expect(now.now.empty).toBeNull();
    if (now.now.phase === "wait") expect(now.now.until).toBe(999);
    if (now.now.phase === "bite") { bites++; room.wish(0, { t: "strike" }); }
    room.wish(0, { t: "pull", on: !now.now.tugging && now.now.tension < 0.6 });
    room.tick(0.1);
    if (heard[0]!.at(-1)?.t === "mates" && !heard[0]!.slice(-6).some((m) => m.t === "angling") && heard[0]!.slice(-40).some((m) => m.t === "rest")) { const { x, z } = now; const me = room.view(0).position!; room.wish(0, { t: "cast", turn: Math.atan2(x - me.x, z - me.z) }); }
  }
  expect(bites).toBeGreaterThan(0);
  expect(fish()).toBe(1);
  expect(heard[1]!.some((m) => m.t === "mates" && m.list.some(({ work }) => work?.fish?.phase === "wait"))).toBe(true);
  expect(countItem(room.view(1), "fish")).toBe(0);
});

/** Stawia pierwszego gracza tuż przy dziku, a drugiego zostawia na plaży. */
const meet = (mine: Partial<GameState> = {}) => {
  const all = island(), { room, isle } = all;
  const boar = zones.flatMap((zone, id) => (zone.island === 0 ? spawnLand(isle.land, id).filter(({ kind }) => kind === "wildBoar") : []))[0]!;
  const pack = room.pack(), one = pack.players[0]!, spot = Array.from({ length: 16 }, (_, i) => ({ x: boar.x + Math.sin(i * 0.4) * 5, z: boar.z + Math.cos(i * 0.4) * 5 })).find((p) => isle.walker.clearLine(p, boar))!;
  room.load({ ...pack, players: [{ ...one, own: { ...one.own, ...mine, zone: boar.zone!, position: { ...one.own.position!, ...spot } } }, pack.players[1]!] });
  const seen = new Map<number, Row>();
  let read = 0;
  /** Zwierzęta tak, jak zna je telefon pierwszego gracza. */
  const look = () => { for (const m of all.heard[0]!.slice(read)) if (m.t === "wild") { if (m.new) seen.clear(); for (const key of m.gone ?? []) seen.delete(key); for (const row of m.list) seen.set(row[0], row); } read = all.heard[0]!.length; return seen; };
  const key = boar.zone! * 100_000 + boar.id;
  return { ...all, boar, key, look };
};

describe("zwierzęta na wspólnej wyspie", () => {
  const wounds = (list: ToPhone[]) => list.flatMap((m) => (m.t === "events" ? m.list.filter((e) => e.type === "damaged") : []));

  it("telefon widzi dzika, a dzik rani tylko tego, kto jest blisko", () => {
    const { room, heard, key, look } = meet();
    run(room, 2);
    expect(look().get(key)?.[1]).toBe("wildBoar");
    // Po wejściu na wyspę przez chwilę nic nie rani.
    expect(wounds(heard[0]!)).toHaveLength(0);
    run(room, 25);
    expect(wounds(heard[0]!).length).toBeGreaterThan(0);
    expect(wounds(heard[1]!)).toHaveLength(0);
    expect(room.view(0).health).toBeLessThan(room.view(1).health);
  });
  it("cios liczy serwer: z daleka i za szybko się nie da, a pokonany dzik zostawia tuszę dla obu", () => {
    const { room, heard, key, look, isle } = meet({ hand: "spear", inventory: [{ id: "spear", quantity: 1 }, { id: "knife", quantity: 1 }] });
    room.wish(1, { t: "hit", id: key, heavy: false });
    run(room, 1);
    expect(room.view(1).hunted).toEqual({});
    let blows = 0;
    for (let i = 0; i < 900 && !room.view(1).dropped.some(({ itemId }) => itemId === "boarCarcass"); i++) {
      room.tick(0.1);
      const row = look().get(key), at = where(room, 0);
      if (!row) continue;
      const away = Math.hypot(row[2] - at.x, row[3] - at.z);
      if (away > 2) room.move(0, at.x + ((row[2] - at.x) / away) * 0.3, at.z + ((row[3] - at.z) / away) * 0.3);
      // Telefon, który prosi o cios sto razy na sekundę, i tak bije w tempie broni.
      const before = heard[0]!.length;
      for (let n = 0; n < 5; n++) room.wish(0, { t: "hit", id: key, heavy: false });
      const hits = heard[0]!.slice(before).filter((m) => m.t === "events" && m.list.some((e) => e.type === "creatureHit" || e.type === "creatureSlain")).length;
      expect(hits).toBeLessThanOrEqual(1);
      blows += hits;
    }
    expect(blows).toBeGreaterThan(0);
    const body = room.view(1).dropped.find(({ itemId }) => itemId === "boarCarcass")!;
    expect(body.y).toBeCloseTo(isle.walker.footing(body), 1);
    run(room, 0.3);
    expect(look().get(key)?.[5] ?? "dead").toBe("dead");
    goTo(room, 0, body, 0.6);
    room.wish(0, { t: "dress" });
    run(room, 12);
    expect(room.view(0).inventory.some(({ id }) => id === "rawHide")).toBe(true);
    expect(room.view(1).dropped.some(({ itemId }) => itemId === "boarCarcass")).toBe(false);
  });
  it("unik kosztuje siły i przez chwilę chroni, a skradanie widzi druga osoba", () => {
    const { room, heard } = meet();
    run(room, 1);
    const before = room.view(0).stamina;
    room.wish(0, { t: "dodge" });
    expect(before - room.view(0).stamina).toBeCloseTo(FIGHT.dodge.stamina, 0);
    room.wish(0, { t: "sneak", on: true });
    run(room, 1);
    expect(heard[1]!.filter((m) => m.t === "mates").at(-1)).toMatchObject({ list: [{ id: 0, low: true }] });
    expect(creatures.wildBoar.threat).toBeDefined();
  });
  it("życzenia walki muszą mieć poprawny kształt", () => {
    expect(readWish('{"t":"hit","id":100003,"heavy":true}')).toEqual({ t: "hit", id: 100003, heavy: true });
    for (const bad of ['{"t":"hit","id":-1,"heavy":true}', '{"t":"hit","id":1}', '{"t":"sneak","on":1}']) expect(readWish(bad)).toBeNull();
    expect(readWish('{"t":"dodge"}')).toEqual({ t: "dodge" });
  });
});

describe("strzelanie na wspólnej wyspie", () => {
  const archer = { hand: "bow" as const, inventory: [{ id: "bow" as const, quantity: 1 }, { id: "arrow" as const, quantity: 5 }] };
  it("strzała leci w dzika, widzą ją obie osoby, a potem da się ją podnieść", () => {
    const { room, heard, key, look } = meet(archer);
    run(room, 1);
    const row = look().get(key)!, shoot = { t: "shoot", x: row[2], y: 1, z: row[3], draw: 1, what: "beast", id: key } as const;
    room.wish(0, shoot);
    // Drugi strzał od razu po pierwszym nie wyleci, a bez broni w ręce nic nie leci.
    room.wish(0, shoot);
    room.wish(1, shoot);
    run(room, 2);
    for (const list of heard) expect(list.filter((m) => m.t === "loosed")).toHaveLength(1);
    const landed = heard[1]!.filter((m) => m.t === "landed");
    expect(landed).toHaveLength(1);
    expect(room.view(0).inventory.find(({ id }) => id === "arrow")?.quantity).toBe(4);
    expect(landed[0]).toMatchObject({ shot: { hit: true } });
    expect(Object.values(room.view(1).hunted).flat().some(({ hurt }) => hurt > 0)).toBe(true);
    const lying = room.view(1).dropped.find(({ itemId }) => itemId === "arrow")!;
    expect(lying).toBeDefined();
    goTo(room, 1, lying, 0.5);
    run(room, 0.3);
    expect(room.view(1).inventory.some(({ id }) => id === "arrow")).toBe(true);
  });
  it("kamień rzucony w bok toczy się do tego samego miejsca na serwerze i na telefonie", () => {
    const { room, heard, isle } = meet({ hand: "stone", inventory: [{ id: "stone", quantity: 2 }] }), at = where(room, 0);
    room.wish(0, { t: "shoot", x: at.x - 8, y: 1, z: at.z - 3, draw: 1 });
    run(room, 5);
    const landed = heard[1]!.find((m) => m.t === "landed")!;
    if (landed.t !== "landed" || !landed.shot.roll) throw new Error("bez toczenia");
    const end = rollOf(isle, landed.shot.roll).at(-1)!, stone = room.view(1).dropped.find(({ itemId }) => itemId === "stone")!;
    expect([stone.x, stone.z]).toEqual([end.x, end.z]);
    expect(landed.shot.end).toEqual({ x: stone.x, z: stone.z });
  });
  it("celowanie widzi druga osoba, a życzenia mają poprawny kształt", () => {
    const { room, heard } = meet(archer);
    room.wish(0, { t: "aim", turn: 1.5 });
    run(room, 0.3);
    expect(heard[1]!.filter((m) => m.t === "mates").at(-1)).toMatchObject({ list: [{ id: 0, aim: 1.5 }] });
    room.wish(0, { t: "aim", turn: null });
    run(room, 0.3);
    expect(JSON.stringify(heard[1]!.filter((m) => m.t === "mates").at(-1))).not.toContain("aim");
    expect(readWish('{"t":"shoot","x":1,"y":2,"z":3,"draw":0.5,"what":"beast","id":7}')).toEqual({ t: "shoot", x: 1, y: 2, z: 3, draw: 0.5, what: "beast", id: 7 });
    for (const bad of ['{"t":"shoot","x":1,"y":2,"z":3,"draw":2}', '{"t":"shoot","x":1,"z":3,"draw":1}', '{"t":"aim","turn":"a"}']) expect(readWish(bad)).toBeNull();
  });
});

/** Płynie prosto w morze, aż brzeg zostanie `far` metrów za plecami. */
const swimOut = (room: Room, isle: ReturnType<typeof createIsle>, id: number, far: number) => {
  for (let i = 0; i < 1500 && isle.land.shoreAt(where(room, id).x, where(room, id).z) > -far; i++) {
    const at = where(room, id), shore = (x: number, z: number) => isle.land.shoreAt(x, z), dx = shore(at.x - 2, at.z) - shore(at.x + 2, at.z), dz = shore(at.x, at.z - 2) - shore(at.x, at.z + 2), long = Math.hypot(dx, dz) || 1;
    room.move(id, at.x + (dx / long) * 0.3, at.z + (dz / long) * 0.3);
    room.tick(0.1);
  }
};
describe("pływanie na wspólnej wyspie", () => {
  it("z plaży można wypłynąć i wrócić, a druga osoba to widzi", () => {
    const { room, heard, isle } = island();
    swimOut(room, isle, 0, 25);
    const out = where(room, 0);
    expect(isle.land.shoreAt(out.x, out.z)).toBeLessThan(-24);
    expect(room.view(0).swimming).toBe(true);
    expect(room.view(1).swimming).toBe(false);
    expect(room.view(0).stamina).toBeLessThan(room.view(1).stamina);
    expect(heard[1]!.filter((m) => m.t === "mates").at(-1)).toMatchObject({ list: [{ id: 0, swims: true }] });
    // Na głębokiej wodzie nikt się nie kładzie spać, a rzecz wyrzucona z plecaka opada na dno.
    room.wish(0, { t: "drop", item: "compass" });
    room.wish(0, { t: "sleep", nap: false });
    expect(rejections(heard[0]!)).toEqual(["swimming"]);
    expect(room.view(1).dropped.find(({ itemId }) => itemId === "compass")!.y).toBeLessThan(-2);
    const home = isle.land.landing(out);
    goTo(room, 0, home, 1);
    expect(room.view(0).swimming).toBe(false);
  });
  it("ze skrzynią w rękach nie wchodzi się na głęboką wodę", () => {
    const { room, heard, isle } = island(), at = where(room, 0), box = { index: 0, kind: "chest" as const, x: at.x + 1.2, z: at.z };
    room.view(0).stores.push({ kind: "chest", x: box.x, z: box.z, zone: room.view(0).zone, turn: 0, items: [] } as never);
    room.wish(0, { t: "box", box, do: "carry" });
    run(room, 3);
    expect(heard[0]!.some((m) => m.t === "arms" && m.box)).toBe(true);
    swimOut(room, isle, 0, 25);
    expect(room.view(0).swimming).toBe(false);
    expect(isle.land.heightAt(where(room, 0).x, where(room, 0).z)).toBeGreaterThan(-0.8);
  });
  it("płynąc, nikt nie przyspieszy ponad możliwości", () => {
    const { room, isle } = island();
    swimOut(room, isle, 0, 25);
    const from = where(room, 0), home = isle.land.landing(from), away = Math.hypot(from.x - home.x, from.z - home.z);
    for (let i = 0; i < 20; i++) { const at = where(room, 0); room.move(0, at.x + ((from.x - home.x) / away) * 1.5, at.z + ((from.z - home.z) / away) * 1.5); room.tick(0.1); }
    const at = where(room, 0);
    expect(room.view(0).swimming).toBe(true);
    expect(Math.hypot(at.x - from.x, at.z - from.z)).toBeLessThan(WALK_SPEED * SWIM_PACE * 1.15 * 3.3);
  });
  it("rekina widzą obie osoby, a gryzie tylko pływającą, i nie od razu", () => {
    const { room, heard, isle } = island(), rows = (id: number) => heard[id]!.flatMap((m) => (m.t === "wild" ? m.list.filter(([, kind]) => kind === "reefShark") : []));
    swimOut(room, isle, 0, 22);
    const mauled = () => heard[0]!.some((m) => m.t === "events" && m.list.some((e) => e.type === "damaged" && e.cause === "reefShark"));
    let calm = 0;
    while (!mauled() && calm < 90) { room.tick(0.1); calm += 0.1; }
    expect(mauled()).toBe(true);
    expect(calm).toBeGreaterThan(8);
    expect(rows(0).some((row) => row[7] === 1 && row[10] === 1)).toBe(true);
    expect(rows(1).some((row) => row[7] === 1 && row[10] === 0)).toBe(true);
    expect(room.view(1).health).toBe(100);
  });
  it("kto zginie w morzu, tego rzeczy czekają na brzegu", () => {
    const { room, isle } = island(), saved = room.pack();
    swimOut(room, isle, 0, 25);
    const at = where(room, 0), pack = room.pack();
    pack.players[0]!.own = { ...pack.players[0]!.own, health: 0.01, stamina: 0 };
    room.load({ ...pack, age: saved.age + 100 });
    run(room, 4);
    const bundle = room.view(1).stores.find(({ kind }) => kind === "bundle")!;
    expect(bundle).toBeDefined();
    expect(isle.land.heightAt(bundle.x, bundle.z)).toBeGreaterThan(0);
    expect(Math.hypot(bundle.x - at.x, bundle.z - at.z)).toBeLessThan(60);
    expect(room.view(0).swimming).toBe(false);
  });
});

describe("nurkowanie na wspólnej wyspie", () => {
  /** Dno widziane z zewnątrz, takie samo jak na serwerze. */
  const bottom = (room: Room, isle: ReturnType<typeof createIsle>) => createDepths(isle, 7, () => room.view(0).gathered);
  /** Zanurza gracza tam, gdzie pływa. */
  const duckHere = (room: Room, id: number) => { const at = where(room, id); room.move(id, at.x, at.z, -0.9); room.tick(0.1); };
  it("z powierzchni nurkuje się w dół, druga osoba to widzi, a powietrze ubywa", () => {
    const { room, heard, isle } = island();
    swimOut(room, isle, 0, 40);
    duckHere(room, 0);
    expect(room.view(0).dive).toMatchObject({ y: -0.9 });
    const from = where(room, 0);
    for (let i = 0; i < 20; i++) { room.move(0, from.x, from.z, Math.max(-4, -0.9 - i * 0.25)); room.tick(0.1); }
    expect(room.view(0).dive!.y).toBeLessThan(-3);
    expect(heard[1]!.filter((m) => m.t === "mates").at(-1)).toMatchObject({ list: [{ id: 0, y: room.view(0).dive!.y }] });
    run(room, 5);
    expect(room.view(0).dive!.breath).toBeLessThan(37);
    expect(room.view(1).dive).toBeNull();
    // Z głębi nie wyskakuje się od razu na powierzchnię.
    room.move(0, from.x, from.z);
    expect(room.view(0).dive).not.toBeNull();
    for (let i = 0; i < 20; i++) { room.move(0, from.x, from.z, Math.min(-0.6, room.view(0).dive!.y + 0.3)); room.tick(0.1); }
    room.move(0, from.x, from.z);
    expect(room.view(0)).toMatchObject({ dive: null, swimming: true });
  });
  it("przez dno, ściany i zbyt szybko nikt nie przepłynie", () => {
    const { room, heard, isle } = island();
    swimOut(room, isle, 0, 40);
    duckHere(room, 0);
    const from = where(room, 0);
    room.move(0, from.x, from.z, -60);
    expect(room.view(0).dive!.y).toBeGreaterThan(-2);
    expect(heard[0]!.at(-1)).toMatchObject({ t: "pull", y: -0.9 });
    for (let i = 0; i < 120; i++) { room.move(0, from.x, from.z, room.view(0).dive!.y - 0.3); room.tick(0.1); }
    expect(room.view(0).dive!.y).toBeGreaterThan(bottom(room, isle).seabed().heightAt(from.x, from.z));
  });
  it("rzecz z dna bierze tylko jedna osoba, a drugiej znika", () => {
    const { room, heard, isle } = island();
    swimOut(room, isle, 0, 45);
    swimOut(room, isle, 1, 45);
    const depths = bottom(room, isle), prize = depths.seabed().pieceAt(0).items.filter(isNode).find(({ kind }) => gatherNodes[kind].work <= 12 && !gatherNodes[kind].needs)!;
    expect(prize).toBeDefined();
    // Z powierzchni nie da się sięgnąć dna.
    room.wish(0, { t: "gather", id: prize.id });
    expect(heard[0]!.some((m) => m.t === "work")).toBe(false);
    for (const id of [0, 1]) {
      const pack = room.pack();
      pack.players[id]!.own = { ...pack.players[id]!.own, position: { x: prize.x + id * 0.4, z: prize.z }, swimming: true, stamina: 100, dive: { wreck: depths.seabed().spotAt(prize), y: prize.y + 0.9, breath: 40 } };
      room.load(pack);
    }
    room.wish(0, { t: "gather", id: prize.id });
    room.wish(1, { t: "gather", id: prize.id });
    run(room, 8);
    const took = (id: number) => heard[id]!.some((m) => m.t === "events" && m.list.some((e) => e.type === "itemFound"));
    expect([took(0), took(1)].filter(Boolean)).toHaveLength(1);
    expect(depths.find(prize.id, { x: prize.x, y: prize.y, z: prize.z })).toBeNull();
    room.wish(1, { t: "gather", id: prize.id });
    expect(heard[1]!.at(-1)).toMatchObject({ t: "gone" });
  });
  it("meduza parzy nurka, który jej dotknie, a harpun ją usuwa u obu osób", () => {
    const { room, heard, isle } = island();
    swimOut(room, isle, 0, 60);
    const depths = bottom(room, isle), at = where(room, 0), pack = room.pack();
    const jelly = depths.at(3, at).prey(pack.age + 1).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0]!;
    expect(jelly).toBeDefined();
    pack.players[0]!.own = { ...pack.players[0]!.own, position: { x: jelly.x, z: jelly.z }, swimming: true, stamina: 100, dive: { wreck: depths.seabed().spotAt(jelly), y: jelly.y, breath: 40 } };
    room.load(pack);
    heard[0]!.length = 0;
    // Tuż po wejściu na wyspę nic jeszcze nikogo nie rani.
    run(room, 1);
    expect(heard[0]!.some((m) => m.t === "events" && m.list.some((e) => e.type === "damaged"))).toBe(false);
    for (let i = 0; i < 80; i++) {
      const now = depths.at(3, where(room, 0)).prey(room.age()).find(({ id }) => id === jelly.id);
      if (now) room.move(0, now.x, now.z, now.y);
      room.tick(0.1);
    }
    expect(heard[0]!.some((m) => m.t === "events" && m.list.some((e) => e.type === "damaged" && e.cause === jelly.kind))).toBe(true);
    expect(depths.at(4, jelly).prey(room.age()).some(({ id }) => id === jelly.id)).toBe(false);
  });
  it("wyrzucona pod wodą rzecz leży na dnie i podnosi ją druga osoba", () => {
    const { room, isle } = island();
    swimOut(room, isle, 0, 40);
    duckHere(room, 0);
    const at = where(room, 0);
    room.wish(0, { t: "drop", item: "compass", amount: 1 });
    const { dropped } = room.view(1), index = dropped.findIndex(({ itemId }) => itemId === "compass"), lying = dropped[index]!, pack = room.pack();
    expect(lying.y).toBeLessThan(-3);
    pack.players[1]!.own = { ...pack.players[1]!.own, position: { x: at.x, z: at.z }, swimming: true, dive: { wreck: room.view(0).dive!.wreck, y: lying.y + 0.8, breath: 40 } };
    room.load(pack);
    room.wish(1, { t: "pick", index });
    expect(room.view(1).inventory.filter(({ id }) => id === "compass").reduce((sum, { quantity }) => sum + quantity, 0)).toBe(2);
  });
});

describe("domy na wspólnej wyspie", () => {
  const hut = templates[0]!.plan, tower = templates[3]!.plan;
  /** Miejsce pod dom najbliżej gracza i gracz przy nim, z kilofem i ze stołem projektowym na wyspie. */
  const plotted = (plan = hut) => {
    const all = island(), { room, isle } = all, from = where(room, 0);
    const spots = Array.from({ length: 41 * 41 }, (_, i) => ({ x: from.x + ((i % 41) - 20) * 4, z: from.z + (Math.floor(i / 41) - 20) * 4, turn: 0 })).sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
    const place = spots.find((one) => Math.hypot(one.x - from.x, one.z - from.z) > 8 && !isle.walker.siteProblem(plan, one))!;
    const zone = room.view(0).zone;
    room.view(0).buildings.push({ id: "drafting", x: from.x + 1.5, z: from.z, turn: 0, zone } as never);
    return { ...all, place, zone };
  };
  /** Dom stoi gotowy, bez wydawania materiałów. */
  const raised = (plan = hut) => {
    const all = plotted(plan);
    goTo(all.room, 0, all.place, 9);
    all.room.wish(0, { t: "house", do: "place", plan, ...all.place });
    run(all.room, 6);
    const house = all.room.view(0).houses[0]!;
    house.built.push(...missingPieces(house).map((piece) => piece.id));
    return { ...all, house };
  };

  const arm = (room: Room, id: number, item: ItemId) => { room.view(id).inventory.push({ id: item, quantity: 1 } as never); room.wish(id, { t: "hold", item, side: "right" }); };

  it("plan z telefonu musi mieć właściwy kształt", () => {
    expect(readPlan(JSON.parse(JSON.stringify(hut)))).toEqual(hut);
    for (const bad of [null, {}, { ...hut, rooms: [[1]] }, { ...hut, rooms: [[99], [], [], []] }, { ...hut, edges: [{ zły: "door" }, {}, {}, {}] }, { ...hut, edges: [{ "h2,3": "portal" }, {}, {}, {}] }, { ...hut, stairs: [{ cell: 3, way: 7 }, null, null, null] }, { ...hut, material: "gold" }]) expect(readPlan(bad)).toBeNull();
    expect(readWish(JSON.stringify({ t: "house", do: "refit", x: 0, z: 0, level: 0, edge: "h2,3", kind: "open" }))).toBeNull();
    expect(readWish(JSON.stringify({ t: "house", do: "build", x: 1, z: 2 }))).toEqual({ t: "house", do: "build", x: 1, z: 2 });
  });
  it("jedna osoba wytycza dom, a obie go budują", () => {
    const { room, heard, place, zone } = plotted();
    goTo(room, 0, place, 9);
    room.wish(0, { t: "house", do: "place", plan: hut, ...place });
    run(room, 6);
    expect(room.view(1).houses).toHaveLength(1);
    const { x, z } = room.view(1).houses[0]!.place;
    // Druga osoba przychodzi z materiałami.
    room.view(1).stores.push({ kind: "chest", x: x + 4.5, z, zone, turn: 0, items: Object.entries(houseCost(room.view(1).houses[0]!, missingPieces(room.view(1).houses[0]!)).needs).map(([id, quantity]) => ({ id, quantity: quantity! })) } as never);
    goTo(room, 1, { x, z }, 4.5);
    arm(room, 1, "hammer");
    for (let i = 0; i < 12 && missingPieces(room.view(1).houses[0]!).length; i++) { room.wish(1, { t: "house", do: "build", x, z }); run(room, 8); }
    expect(rejections(heard[1]!)).toEqual([]);
    expect(missingPieces(room.view(0).houses[0]!)).toEqual([]);
  });
  it("domu nie da się postawić w drzewie, daleko ani bez stołu na wyspie", () => {
    const { room, heard, place, isle } = plotted(), from = where(room, 0);
    room.wish(0, { t: "house", do: "place", plan: hut, x: from.x + 90, z: from.z, turn: 0 });
    const taken = Array.from({ length: 400 }, (_, i) => ({ x: from.x + (i % 20) - 10, z: from.z + Math.floor(i / 20) - 10, turn: 0 })).find((one) => isle.walker.siteProblem(hut, one))!;
    room.wish(0, { t: "house", do: "place", plan: hut, ...taken });
    run(room, 6);
    expect(heard[0]!.some((m) => m.t === "cramped")).toBe(true);
    room.view(0).buildings.length = 0;
    goTo(room, 0, place, 9);
    room.wish(0, { t: "house", do: "place", plan: hut, ...place });
    run(room, 6);
    expect(room.view(0).houses).toEqual([]);
  });
  it("po drabinie wchodzi się na piętro, a serwer pilnuje poziomu", () => {
    const { room, heard, phones, house } = raised(tower);
    // Po powrocie serwer czyta ściany gotowego domu.
    const again = createRoom("TEST2", 7, () => "x");
    again.load(room.pack());
    expect(again.join("bearded", "klucz0", phones[0]!)).toEqual({ id: 0 });
    expect(again.join("curly", "klucz1", phones[1]!)).toEqual({ id: 1 });
    const rise = house.plan.stairs[0]!, foot = fromPlan(house.place, { x: cellCenter(rise.cell).x, z: cellCenter(rise.cell).z - 0.8 });
    again.wish(0, { t: "climb" });
    expect(where(again, 0).level).toBeUndefined();
    const door = fromPlan(house.place, { x: cellCenter(rise.cell).x, z: cellCenter(rise.cell).z + 4 });
    goTo(again, 0, door, 0.4);
    goTo(again, 0, foot, 0.4);
    again.wish(0, { t: "climb" });
    expect(where(again, 0).level).toBe(1);
    expect(heard[0]!.filter((m) => m.t === "pull").at(-1)).toMatchObject({ level: 1 });
    run(again, 1);
    expect(heard[1]!.filter((m) => m.t === "mates").at(-1)).toMatchObject({ list: [{ id: 0, level: 1 }] });
    // Telefon, który myśli, że stoi na dole, dostaje poprawkę.
    const at = where(again, 0), count = heard[0]!.length;
    again.move(0, at.x, at.z);
    expect(heard[0]!.slice(count)).toContainEqual({ t: "pull", x: at.x, z: at.z, level: 1 });
    // Kosz z rąk staje tam, gdzie gracz: na piętrze.
    again.view(0).stores.push({ kind: "basket", x: at.x, z: at.z, zone: again.view(0).zone, turn: 0, items: [], level: 1 } as never);
    again.wish(1, { t: "box", box: { index: 0, kind: "basket", x: at.x, z: at.z }, do: "carry" });
    again.wish(0, { t: "box", box: { index: 0, kind: "basket", x: at.x, z: at.z }, do: "carry" });
    run(again, 3);
    expect(heard[0]!.some((m) => m.t === "arms" && m.box)).toBe(true);
    again.wish(0, { t: "climb" });
    expect(where(again, 0).level).toBeUndefined();
    expect(again.view(0).stores).toEqual([]);
    again.wish(0, { t: "climb" });
    // Na górze jest tylko jeden pokój: kosz staje w nim, na podłodze piętra.
    const up = where(again, 0), middle = fromPlan(house.place, cellCenter(rise.cell));
    again.wish(0, { t: "setBox", x: middle.x + 0.9, z: middle.z + 0.9, turn: 0 });
    expect(up.level).toBe(1);
    expect(again.view(0).stores[0]).toMatchObject({ kind: "basket", level: 1 });
  });
  it("wymiana ściany i rozbiórka działają na dom z tego miejsca", () => {
    const { room, heard, house } = raised(), { x, z } = house.place;
    goTo(room, 0, { x, z: z + 3.2 }, 0.5);
    for (const id of ["plank", "wood", "rope", "leaf", "stick"] as ItemId[]) room.view(0).inventory.push({ id, quantity: 30 } as never);
    arm(room, 0, "hammer");
    const edge = Object.entries(house.plan.edges[0]).find(([, kind]) => kind === "window")![0];
    room.wish(0, { t: "house", do: "refit", x, z, level: 0, edge, kind: "wall" });
    run(room, 6);
    room.wish(0, { t: "house", do: "raze", x, z });
    run(room, 12);
    expect(room.view(1).houses).toHaveLength(1);
    arm(room, 0, "crowbar");
    room.wish(0, { t: "house", do: "raze", x, z });
    run(room, 12);
    expect(rejections(heard[0]!)).toEqual([]);
    expect(room.view(1).houses).toEqual([]);
    room.wish(1, { t: "house", do: "build", x, z });
    expect(heard[1]!.at(-1)).toMatchObject({ t: "gone" });
  });
});

describe("palisada i wieża na wspólnej wyspie", () => {
  const load = (room: Room, phones: ((m: ToPhone) => void)[]) => { const again = createRoom("TEST2", 7, () => "x"); again.load(room.pack()); again.join("bearded", "klucz0", phones[0]!); again.join("curly", "klucz1", phones[1]!); return again; };
  /** Płaskie miejsce na trzy odcinki obok siebie, blisko gracza. */
  const line = (isle: ReturnType<typeof createIsle>, room: Room) => {
    const at = where(room, 0);
    for (const zone of new Set([zoneUnder(at), room.view(0).zone])) isle.settle(zone, room.view(0));
    return Array.from({ length: 900 }, (_, i) => ({ x: at.x + (i % 30) - 15, z: at.z + Math.floor(i / 30) - 15 })).map(({ x, z }) => [-1, 0, 1].map((n) => ({ x: x + n * SPAN, z, turn: 0 }))).find((spots) => spots.every((spot) => isle.fitsFence(room.view(0), spot)) && Math.hypot(spots[1]!.x - at.x, spots[1]!.z - at.z) > 4)!;
  };
  it("znacznik widzą obie osoby, a pale wkopuje przy nim druga", () => {
    const { room, heard, isle } = island(), spots = line(isle, room);
    room.wish(0, { t: "fence", spots: [...spots, { x: spots[0]!.x + 500, z: 0, turn: 0 }] });
    room.tick(0.1);
    expect(room.view(1).fencePlan).toEqual(spots);
    goTo(room, 1, { x: spots[1]!.x, z: spots[1]!.z + 1.5 }, 0.5);
    for (const id of ["wood", "rope", "twine", "stick", "axe", "hammer"] as ItemId[]) room.view(1).inventory.push({ id, quantity: id === "axe" || id === "hammer" ? 1 : 20 } as never);
    room.wish(1, { t: "craft", recipe: "palisade", ...spots[1]! });
    run(room, 30);
    expect(rejections(heard[1]!)).toEqual([]);
    expect(room.view(0).buildings).toMatchObject([{ id: "palisade", x: spots[1]!.x, z: spots[1]!.z, turn: 0 }]);
    expect(room.view(0).fencePlan).toHaveLength(2);
    // W to samo miejsce ani daleko od siebie nikt niczego nie wkopie.
    room.wish(1, { t: "craft", recipe: "palisade", ...spots[1]! });
    room.wish(1, { t: "craft", recipe: "palisade", x: spots[1]!.x + 40, z: spots[1]!.z, turn: 0 });
    run(room, 30);
    expect(room.view(0).buildings).toHaveLength(1);
    room.wish(0, { t: "fence", spots: [] });
    expect(room.view(1).fencePlan).toBeUndefined();
    expect(readWish(JSON.stringify({ t: "fence", spots: [{ x: 1 }] }))).toBeNull();
  });
  it("mur zatrzymuje, a brama przepuszcza graczy, ale nie zwierzęta", () => {
    const { room, isle, phones } = island(), spots = line(isle, room), zone = room.view(0).zone;
    const fenced = (id: "palisade" | "gate") => { room.view(0).buildings.splice(0, 9, ...spots.map((spot) => ({ id, ...spot, zone }))); return load(room, phones); };
    const middle = spots[1]!, start = { x: middle.x, z: middle.z + 1.6 }, over = { x: middle.x, z: middle.z - 1.6 };
    for (const [id, passes] of [["palisade", false], ["gate", true]] as const) {
      const again = fenced(id);
      goTo(again, 0, start, 0.3);
      for (let i = 0; i < 12; i++) { const at = where(again, 0); again.move(0, at.x, at.z - 0.35); again.tick(0.1); }
      expect(where(again, 0).z < over.z + 0.8, id).toBe(passes);
      isle.sync({ ...again.view(0), buildings: [] }, again.view(0));
      // Kilka kroków: dłużej idąc, zwierzę obeszłoby taki krótki mur.
      let beast = { ...start };
      for (let i = 0; i < 6; i++) beast = isle.walker.step(beast, { x: 0, z: -1 }, 0.1, true);
      expect(beast.z, id).toBeGreaterThan(middle.z);
    }
  });
  it("na wieżę wchodzi się i schodzi po drabinie, a mur się naprawia", () => {
    const { room, isle, phones, heard } = island(), spots = line(isle, room), zone = room.view(0).zone, one = { ...spots[1]!, zone };
    room.view(0).buildings.push({ id: "watchtower", ...one } as never, { id: "palisade", x: one.x + 6, z: one.z, turn: 0, zone, hurt: 3 } as never);
    const again = load(room, phones), foot = ladderFoot(one);
    goTo(again, 0, foot, 0.4);
    again.wish(0, { t: "climb" });
    expect(where(again, 0)).toMatchObject({ x: one.x, z: one.z, level: 1 });
    for (let i = 0; i < 20; i++) { const at = where(again, 0); again.move(0, at.x + 0.2, at.z, undefined, 1); again.tick(0.1); }
    expect(where(again, 0).x).toBeLessThan(one.x + 1);
    again.wish(0, { t: "climb" });
    expect(where(again, 0).level).toBeUndefined();
    goTo(again, 0, { x: one.x + 6, z: one.z + 1 }, 0.5);
    for (const id of ["wood", "hammer"] as ItemId[]) again.view(0).inventory.push({ id, quantity: 2 } as never);
    again.wish(0, { t: "mendWall", index: 1 });
    run(again, 10);
    expect(rejections(heard[0]!)).toEqual([]);
    expect(again.view(1).buildings[1]!.hurt).toBeUndefined();
  });
});

describe("łodzie i pomost na wspólnej wyspie", () => {
  const again = (room: Room, phones: ((m: ToPhone) => void)[]) => { const next = createRoom("TEST2", 7, () => "x"); next.load(room.pack()); next.join("bearded", "klucz0", phones[0]!); next.join("curly", "klucz1", phones[1]!); return next; };
  const plan = raftTemplates.small.plan;
  /** Miejsce na łódź najbliżej gracza i gracze obok niego. */
  const shore = (seed = 7) => {
    const all = island(seed), { room, isle } = all, sea = createOcean(isle.land), from = where(room, 0);
    const spots = Array.from({ length: 61 * 61 }, (_, i) => ({ x: from.x + ((i % 61) - 30) * 2, z: from.z + (Math.floor(i / 61) - 30) * 2 })).sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z)).map((one) => ({ ...one, turn: seaward(sea, one) }));
    const place = spots.find((one) => Math.hypot(one.x - from.x, one.z - from.z) > 6 && shoreProblem(isle.land, canoePlan, one, isle.walker.obstacles(one)) === null && shoreProblem(isle.land, plan, one, isle.walker.obstacles(one)) === null)!;
    for (const id of [0, 1]) goTo(room, id, place, 6);
    return { ...all, place, sea };
  };
  /** Gotowa łódź na brzegu. */
  const launched = (canoe = true) => {
    const all = shore(), { room, place, phones } = all, whole = canoe ? canoePlan : plan;
    room.view(0).boats.push({ ...finished(whole), hull: builtTraits(finished(whole)).hull, zone: room.view(0).zone, ...place } as never);
    return { ...all, room: again(room, phones) };
  };
  const rows = (list: ToPhone[]) => { const last = list.filter((m) => m.t === "mates").at(-1); return last?.t === "mates" ? last.ships ?? [] : []; };
  const seat = (room: Room) => { room.wish(0, { t: "embark" }); run(room, 3); goTo(room, 1, room.view(0).position!, 2.5); for (let i = 0; i < 60 && room.view(1).sailing === null; i++) { room.wish(1, { t: "embark" }); room.tick(0.1); } };
  /** Steruje w stronę otwartego morza. */
  const out = (room: Room, isle: ReturnType<typeof createIsle>, id: number, far: number) => {
    for (let i = 0; i < 1500 && room.view(id).sailing !== null; i++) {
      const { x, z } = where(room, id), at = isle.land.shoreAt(x, z);
      if (at < -far) return;
      room.wish(id, { t: "steer", x: isle.land.shoreAt(x - 3, z) - isle.land.shoreAt(x + 3, z), z: isle.land.shoreAt(x, z - 3) - isle.land.shoreAt(x, z + 3) });
      room.tick(0.1);
    }
  };

  it("plan łodzi z telefonu musi mieć właściwy kształt", () => {
    const ask = (raw: unknown) => readWish(JSON.stringify({ t: "raft", do: "place", x: 1, z: 2, turn: 0, plan: raw }));
    expect(ask(plan)).toMatchObject({ t: "raft", do: "place", plan });
    expect(ask(canoePlan)).toMatchObject({ plan: { canoe: true } });
    for (const bad of [null, { deck: "x" }, { deck: [1, 1e9], tops: {}, strong: [] }, { deck: [0], tops: { 0: "bomba" }, strong: [] }]) expect(ask(bad)).toBeNull();
    expect(readWish('{"t":"steer","x":1e99,"z":"a"}')).toBeNull();
  });
  it("jedna osoba wytycza dłubankę, a druga ją buduje", () => {
    const { room, heard, place } = shore();
    room.view(0).inventory.push({ id: "axe", quantity: 1 } as never);
    room.wish(0, { t: "raft", do: "place", plan: canoePlan, ...place });
    run(room, 10);
    expect(rejections(heard[0]!)).toEqual([]);
    expect(room.view(1).boats).toHaveLength(1);
    for (const [id, quantity] of Object.entries({ ...raftCost(raftPieces(canoePlan)).needs, axe: 1, hammer: 1 })) room.view(1).inventory.push({ id: id as ItemId, quantity } as never);
    const { x, z } = room.view(0).boats[0]!;
    for (let i = 0; i < 6 && missingRaftPieces(room.view(0).boats[0]!).length; i++) { room.wish(1, { t: "raft", do: "build", x, z }); run(room, 25); }
    expect(rejections(heard[1]!)).toEqual([]);
    expect(seaworthy(room.view(0).boats[0]!)).toBe(true);
  });
  it("tratwy nie da się wytyczyć bez stołu ani daleko od siebie", () => {
    const { room, place } = shore();
    room.wish(0, { t: "raft", do: "place", plan, ...place });
    room.wish(0, { t: "raft", do: "place", plan: canoePlan, ...place, x: place.x + 60 });
    run(room, 10);
    expect(room.view(0).boats).toEqual([]);
  });
  for (const canoe of [true, false]) it(`dwie osoby płyną ${canoe ? "dłubanką" : "tratwą"}, zamieniają się przy sterze i razem wysiadają`, () => {
    const { room, heard, isle } = launched(canoe);
    seat(room);
    expect([room.view(0).sailing, room.view(1).sailing]).toEqual([0, 0]);
    expect(rows(heard[1]!)).toMatchObject([{ i: 0, crew: [0, 1] }]);
    expect(room.view(1).boats[0]!.crew).toBe(true);
    const start = where(room, 0);
    // Pasażer nie skręci łodzią, dopóki steruje druga osoba.
    room.wish(1, { t: "steer", x: 1, z: 0 });
    out(room, isle, 0, 40);
    expect(Math.hypot(where(room, 0).x - start.x, where(room, 0).z - start.z)).toBeGreaterThan(15);
    expect(where(room, 1)).toEqual(where(room, 0));
    room.wish(1, { t: "helm" });
    expect(rows(heard[1]!)[0]!.crew[0]).toBe(0);
    room.wish(0, { t: "steer", x: 0, z: 0 });
    run(room, 15);
    room.wish(1, { t: "helm" });
    room.tick(0.1); room.tick(0.1);
    expect(rows(heard[0]!)[0]!.crew).toEqual([1, 0]);
    // Druga osoba wraca na brzeg i przybija.
    for (let i = 0; i < 1500 && isle.land.shoreAt(where(room, 1).x, where(room, 1).z) < -10; i++) {
      const { x, z } = where(room, 1);
      room.wish(1, { t: "steer", x: isle.land.shoreAt(x + 3, z) - isle.land.shoreAt(x - 3, z), z: isle.land.shoreAt(x, z + 3) - isle.land.shoreAt(x, z - 3) });
      room.tick(0.1);
    }
    room.wish(1, { t: "dock" });
    run(room, 3);
    expect([room.view(0).sailing, room.view(1).sailing]).toEqual([null, null]);
    for (const id of [0, 1]) expect(isle.isAfloat(where(room, id), false)).toBe(false);
    expect(room.view(0).boats[0]!.crew).toBeUndefined();
    expect(rows(heard[0]!)).toEqual([]);
    expect(rejections([...heard[0]!, ...heard[1]!])).toEqual([]);
  });
  it("kto straci połączenie, oddaje ster, a jego kieszenie zostają jego", () => {
    const { room, phones, isle } = launched();
    seat(room);
    out(room, isle, 0, 30);
    room.leave(0, phones[0]!);
    run(room, 1);
    out(room, isle, 1, 60);
    expect(isle.land.shoreAt(where(room, 1).x, where(room, 1).z)).toBeLessThan(-59);
    expect(room.view(0).sailing).toBe(0);
    // Po zapisie i powrocie oboje dalej siedzą w łodzi.
    const next = again(room, phones);
    next.tick(0.1);
    expect([next.view(0).sailing, next.view(1).sailing]).toEqual([0, 0]);
  });
  it("z łodzi nurkuje się przez burtę, a pasażer przejmuje ster i można wrócić z wody", () => {
    const { room, heard, isle } = launched();
    seat(room);
    out(room, isle, 0, 60);
    room.wish(0, { t: "steer", x: 0, z: 0 });
    run(room, 12);
    room.wish(0, { t: "hop", turn: 0 });
    room.tick(0.1); room.tick(0.1);
    expect(room.view(0)).toMatchObject({ sailing: null, dive: { y: expect.any(Number) } });
    expect(rows(heard[1]!)[0]!.crew).toEqual([1]);
    const { x, z } = where(room, 0);
    room.move(0, x, z);
    expect(room.view(0)).toMatchObject({ dive: null, swimming: true });
    room.wish(0, { t: "embark" });
    room.tick(0.1); room.tick(0.1);
    expect(rows(heard[1]!)[0]!.crew).toEqual([1, 0]);
  });
  it("w burzę dłubanka się wywraca i obie osoby wpadają do wody", () => {
    const { room, isle } = launched();
    seat(room);
    out(room, isle, 0, 60);
    (room.view(0).boats[0] as { hull: number }).hull = 1000;
    const packed = room.pack();
    (packed.shared as { weather: string }).weather = "storm";
    room.load(packed);
    for (let i = 0; i < 6000 && room.view(0).sailing !== null; i++) room.tick(0.1);
    for (const id of [0, 1]) expect(room.view(id)).toMatchObject({ sailing: null, status: "playing" });
    expect(room.view(0).boats.some(({ crew }) => crew)).toBe(false);
  });
  it("pomost buduje się z plaży, schodzi się z niego do wody i wchodzi z powrotem", () => {
    const { room, heard, isle, phones } = shore(), near = where(room, 0);
    const spot = Array.from({ length: 80 * 80 }, (_, i) => ({ x: near.x + (i % 80) - 40, z: near.z + Math.floor(i / 80) - 40 })).sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z)).find((p) => isle.land.shoreAt(p.x, p.z) > 1 && pierSpot(isle.land, [], p, isle.walker.obstacles(p), true));
    goTo(room, 0, spot!, 0.3);
    for (const [id, quantity] of Object.entries({ ...recipes.pier.requirements, axe: 1, hammer: 1 })) room.view(0).inventory.push({ id: id as ItemId, quantity: quantity * 9 } as never);
    let next = room;
    for (let i = 0; i < 6; i++) {
      const before = next.view(0).buildings.length, way = pierSpot(isle.land, next.view(0).buildings, where(next, 0), isle.walker.obstacles(where(next, 0)), true);
      next.wish(0, { t: "craft", recipe: "pier", turn: way?.turn ?? 0 });
      run(next, 25);
      expect(rejections(heard[0]!)).toEqual([]);
      expect(next.view(1).buildings.length).toBe(before + 1);
      goTo(next, 0, next.view(0).buildings.at(-1)!, 0.3);
    }
    const end = next.view(0).buildings.at(-1)!;
    expect(next.view(0).swimming).toBe(false);
    for (let i = 0; i < 20; i++) { const at = where(next, 0); next.move(0, at.x + Math.sin(end.turn) * 0.2, at.z + Math.cos(end.turn) * 0.2); next.tick(0.1); }
    next.wish(0, { t: "hop", turn: end.turn });
    expect(next.view(0).swimming).toBe(true);
    next.wish(0, { t: "hop", turn: 0 });
    expect(next.view(0).swimming).toBe(false);
    void phones;
  });
});
