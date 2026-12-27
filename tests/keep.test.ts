import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { placeIslands } from "../src/game/data/zones";
import { createKeeper, refit } from "../src/together/keep";
import type { ToPhone, ToServer } from "../src/together/protocol";
import { createRoom, type Packed } from "../src/together/room";
import { startServer } from "../src/together/server";

afterEach(() => placeIslands(null));

/** Wyspa, na której dwie osoby grały przez podaną liczbę sekund. */
const played = (seconds: number, seed = 7) => {
  let made = 0;
  const room = createRoom("ABCDE", seed, () => `klucz${made++}`);
  room.join("bearded", null, () => {});
  room.join("curly", null, () => {});
  for (let i = 0; i < seconds * 10; i++) room.tick(0.1);
  return room;
};

describe("zapis wspólnej wyspy", () => {
  it("jest zaszyfrowany, a przerobiony albo cudzy się nie otwiera", () => {
    const isle = played(2).pack(), keeper = createKeeper("tajne"), text = keeper.seal(isle);
    expect(keeper.open(text)).toEqual(JSON.parse(JSON.stringify(isle)));
    expect(Buffer.from(text, "base64").toString("latin1")).not.toContain("klucz");
    const raw = Buffer.from(text, "base64");
    raw[60]! ^= 1;
    for (const bad of [raw.toString("base64"), "", "abc", text.slice(0, -8)]) expect(keeper.open(bad)).toBeNull();
    expect(createKeeper("inne").open(text)).toBeNull();
    expect(text.length).toBeLessThan(60_000);
  });
  it("na nowym serwerze wszystko jest takie samo: rzeczy, siły, dzień i miejsca", () => {
    const before = played(30), fresh = refit(JSON.parse(JSON.stringify(before.pack())) as Packed)!, after = createRoom("ABCDE", 7, () => "nowy");
    after.load(fresh);
    for (const id of [0, 1]) expect(after.view(id)).toEqual(before.view(id));
    expect(after.age()).toBeCloseTo(30);
    expect(after.join("bearded", "klucz0", () => {})).toEqual({ id: 0 });
    expect(after.join("sailor", "nowy", () => {})).toEqual({ why: "full" });
  });
  it("zapis z innej wyspy albo z popsutym stanem nie przechodzi", () => {
    const isle = JSON.parse(JSON.stringify(played(1).pack())) as Packed;
    expect(refit({ ...isle, seed: 8 })).toBeNull();
    expect(refit({ ...isle, players: [] })).toBeNull();
    expect(refit({ ...isle, players: isle.players.map((one) => ({ ...one, own: { ...one.own, health: 900 } })) })).toBeNull();
  });
});

/** Telefon, który pamięta zapisy tak jak strona gry. */
const phone = (port: number) => {
  const socket = new WebSocket(`ws://localhost:${port}`, { origin: "http://localhost:4173" }), heard: ToPhone[] = [];
  socket.on("message", (data) => void heard.push(JSON.parse(String(data)) as ToPhone));
  const say = (message: ToServer) => socket.send(JSON.stringify(message));
  const wait = async <T extends ToPhone["t"]>(t: T) => {
    for (let i = 0; i < 400; i++) { const found = heard.filter((one) => one.t === t).at(-1); if (found) return found as ToPhone & { t: T }; await new Promise((done) => setTimeout(done, 25)); }
    throw new Error(`Serwer nie przysłał: ${t}`);
  };
  return { heard, say, wait, ready: new Promise<void>((done) => socket.on("open", () => done())), close: () => socket.close() };
};

it("po resecie serwera telefon oddaje wyspę i gra toczy się dalej pod tym samym kodem", { timeout: 40_000 }, async () => {
  const port = 4391, start = () => startServer(port, () => 7, "tajne");
  let server = start();
  const first = phone(port);
  await first.ready;
  first.say({ t: "join", code: null, look: "bearded", key: null });
  const room = await first.wait("room");
  await new Promise((done) => setTimeout(done, 1500));
  // Wejście drugiej osoby daje wszystkim świeży zapis.
  const second = phone(port);
  await second.ready;
  second.say({ t: "join", code: room.code, look: "curly", key: null });
  const guest = await second.wait("room"), kept = await second.wait("save");
  expect(kept.age).toBeGreaterThan(1);
  server.close();
  await new Promise((done) => setTimeout(done, 300));
  server = start();
  try {
    const back = phone(port);
    await back.ready;
    back.say({ t: "join", code: room.code, look: "curly", key: guest.key, age: kept.age });
    expect((await back.wait("no")).why).toBe("older");
    back.close();
    const again = phone(port);
    await again.ready;
    again.say({ t: "join", code: room.code, look: "curly", key: guest.key, age: kept.age, save: kept.text });
    const isle = await again.wait("room");
    expect([isle.code, isle.you, isle.state.look, isle.state.dropped.length]).toEqual([room.code, 1, "curly", guest.state.dropped.length]);
    const partner = phone(port);
    await partner.ready;
    partner.say({ t: "join", code: room.code, look: "bearded", key: room.key });
    expect((await partner.wait("room")).you).toBe(0);
    const stranger = phone(port);
    await stranger.ready;
    stranger.say({ t: "join", code: "ZZZZZ", look: "curly", key: null, save: "podróbka" });
    expect((await stranger.wait("no")).why).toBe("badSave");
  } finally { server.close(); }
});

it("adres samego serwera przenosi na stronę gry, a sprawdzanie zdrowia działa dalej", async () => {
  const server = startServer(4392, () => 7, "tajne");
  try {
    const home = await fetch("http://localhost:4392/", { redirect: "manual" });
    expect([home.status, home.headers.get("location")]).toEqual([302, "https://mrfischoeder.github.io/Wyspa_rozbitkow/razem/"]);
    expect((await fetch("http://localhost:4392/zdrowie")).status).toBe(200);
  } finally { server.close(); }
});

it("wyspę usuwa tylko założyciel, a usunięta nie wraca nawet po resecie serwera", { timeout: 40_000 }, async () => {
  const port = 4392, start = () => startServer(port, () => 7, "tajne"), call = async (message: ToServer) => { const one = phone(port); await one.ready; one.say(message); return one; };
  let server = start();
  const first = await call({ t: "join", code: null, look: "bearded", key: null }), room = await first.wait("room"), second = await call({ t: "join", code: room.code, look: "curly", key: null }), guest = await second.wait("room"), kept = await second.wait("save");
  const list = [{ code: room.code, key: guest.key }], mine = [{ code: room.code, key: room.key }];
  // Lista mówi, czyja to wyspa i kto na niej teraz jest, ale tylko komuś, kto ma tam miejsce.
  expect(await (await call({ t: "isles", list, gone: [] })).wait("isles")).toEqual({ t: "isles", gone: [], list: [{ code: room.code, founder: false, mates: [{ look: "bearded", awake: true }] }] });
  expect(await (await call({ t: "isles", list: mine, gone: [] })).wait("isles")).toMatchObject({ list: [{ founder: true }] });
  expect(await (await call({ t: "isles", list: [{ code: room.code, key: "obcy" }], gone: [{ code: room.code, proof: "zmyślony" }] })).wait("isles")).toMatchObject({ gone: [], list: [] });
  expect(await (await call({ t: "remove", code: room.code, key: guest.key, save: kept.text })).wait("no")).toMatchObject({ why: "notFounder" });
  const { proof } = await (await call({ t: "remove", code: room.code, key: room.key })).wait("removed");
  // Kto właśnie gra, dowiaduje się od razu, ale bez dowodu.
  expect(await second.wait("removed")).toEqual({ t: "removed", code: room.code });
  expect(await (await call({ t: "join", code: room.code, look: "curly", key: guest.key, age: kept.age, save: kept.text })).wait("no")).toMatchObject({ why: "removed" });
  server.close();
  await new Promise((done) => setTimeout(done, 300));
  server = start();
  // Druga osoba zdążyła oddać swój zapis, zanim serwer dowiedział się o usunięciu.
  const back = await call({ t: "join", code: room.code, look: "curly", key: guest.key, age: kept.age, save: kept.text });
  await back.wait("room");
  await (await call({ t: "isles", list: [], gone: [{ code: room.code, proof: proof! }] })).wait("isles");
  await back.wait("removed");
  expect(await (await call({ t: "isles", list, gone: [] })).wait("isles")).toMatchObject({ gone: [room.code] });
  server.close();
});

it("założyciel usuwa też wyspę, której serwer akurat nie trzyma", { timeout: 40_000 }, async () => {
  const text = createKeeper("tajne").seal(played(2).pack()), server = startServer(4393, () => 7, "tajne"), call = async (message: ToServer) => { const one = phone(4393); await one.ready; one.say(message); return one; };
  expect(await (await call({ t: "remove", code: "ABCDE", key: "klucz1", save: text })).wait("no")).toMatchObject({ why: "notFounder" });
  expect(await (await call({ t: "remove", code: "ABCDE", key: "klucz0", save: text })).wait("removed")).toMatchObject({ code: "ABCDE" });
  server.close();
});

it("gdy założyciel wyjdzie, druga osoba gra dalej, a potem sama uruchamia wyspę", { timeout: 40_000 }, async () => {
  const port = 4394, start = () => startServer(port, () => 7, "tajne"), call = async (message: ToServer) => { const one = phone(port); await one.ready; one.say(message); return one; }, wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
  let server = start();
  const first = await call({ t: "join", code: null, look: "bearded", key: null }), room = await first.wait("room"), second = await call({ t: "join", code: room.code, look: "curly", key: null }), guest = await second.wait("room"), old = await first.wait("save");
  first.close();
  await wait(1500);
  // Założyciela nie ma, a wyspa działa: gość odbiera kolejne wiadomości i dostaje własny zapis.
  const before = second.heard.length;
  await wait(500);
  expect(second.heard.length).toBeGreaterThan(before);
  second.close();
  await wait(300);
  const alone = await call({ t: "join", code: room.code, look: "curly", key: guest.key });
  expect((await alone.wait("room")).you).toBe(1);
  await wait(1200);
  alone.close();
  await wait(200);
  const later = await call({ t: "join", code: room.code, look: "curly", key: guest.key }), kept = await later.wait("save");
  expect(kept.age).toBeGreaterThan(old.age + 1);
  server.close();
  await wait(300);
  server = start();
  try {
    // Serwer wstał od nowa, a wyspę otwiera sam gość.
    const back = await call({ t: "join", code: room.code, look: "curly", key: guest.key, age: kept.age, save: kept.text });
    expect((await back.wait("room")).you).toBe(1);
    // Założyciel wraca ze starszym zapisem i trafia do gry, która poszła dalej bez niego.
    const founder = await call({ t: "join", code: room.code, look: "bearded", key: room.key, age: old.age });
    expect((await founder.wait("room")).you).toBe(0);
    expect((await founder.wait("save")).age).toBeGreaterThanOrEqual(kept.age);
  } finally { server.close(); }
});
