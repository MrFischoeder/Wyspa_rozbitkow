import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { placeIslands } from "../src/game/data/zones";
import { createKeeper } from "../src/together/keep";
import type { ToPhone, ToServer } from "../src/together/protocol";
import { createRoom } from "../src/together/room";
import { startServer } from "../src/together/server";
import { folderVault, openVault, type Vault } from "../src/together/vault";

const folders: string[] = [];
const folder = async () => { const one = await mkdtemp(join(tmpdir(), "wyspy-")); folders.push(one); return one; };
afterEach(async () => { placeIslands(null); for (const one of folders.splice(0)) await rm(one, { recursive: true, force: true, maxRetries: 5 }); });
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

const call = async (port: number, message: ToServer) => {
  const socket = new WebSocket(`ws://localhost:${port}`, { origin: "http://localhost:4173" }), heard: ToPhone[] = [];
  socket.on("message", (data) => void heard.push(JSON.parse(String(data)) as ToPhone));
  await new Promise<void>((done) => socket.on("open", () => done()));
  socket.send(JSON.stringify(message));
  const wait = async <T extends ToPhone["t"]>(t: T) => {
    for (let i = 0; i < 400; i++) { const found = heard.filter((one) => one.t === t).at(-1); if (found) return found as ToPhone & { t: T }; await pause(25); }
    throw new Error(`Serwer nie przysłał: ${t}, tylko: ${heard.map(({ t }) => t).join(" ")}`);
  };
  return { heard, wait, close: () => socket.close() };
};

/** To samo ma robić każdy magazyn. */
const behaves = async (vault: Vault) => {
  expect(await vault.get("ABCDE")).toBeNull();
  await vault.put("ABCDE", { text: "pierwszy", age: 10 });
  await vault.put("ABCDE", { text: "nowszy", age: 20 });
  await vault.put("ABCDE", { text: "spóźniony", age: 15 });
  expect(await vault.get("ABCDE")).toEqual({ text: "nowszy", age: 20 });
  await vault.remove("ABCDE");
  await vault.put("ABCDE", { text: "po usunięciu", age: 30 });
  expect(await vault.get("ABCDE")).toBe("removed");
  await vault.close();
};

describe("magazyn wysp na serwerze", () => {
  it("w katalogu: nowszy zapis zostaje, a usunięta wyspa nie wraca", async () => behaves(folderVault(await folder())));
  // Prawdziwa baza działa tylko tam, gdzie jest: DATABASE_URL=postgres://… npx vitest run tests/vault.test.ts
  it.runIf(process.env.DATABASE_URL)("w bazie Postgres tak samo", async () => behaves(openVault(process.env)!));
  it("bez ustawień magazynu nie ma", () => { expect(openVault({})).toBeNull(); });
});

it("wyspę wczytuje serwer po samym kodzie, bez zapisu z telefonu i bez założyciela", { timeout: 40_000 }, async () => {
  const port = 4395, place = await folder(), start = () => startServer(port, () => 7, "tajne", folderVault(place));
  let server = start();
  const first = await call(port, { t: "join", code: null, look: "bearded", key: null }), room = await first.wait("room"), guest = await call(port, { t: "join", code: room.code, look: "curly", key: null }), seat = await guest.wait("room");
  // Telefon dostaje tylko wiadomość, że wyspa jest zapisana, bez samego zapisu.
  expect((await guest.wait("save")).text).toBe("");
  first.close();
  await pause(1500);
  // Ostatnia osoba wychodzi i to jej stan zostaje na serwerze.
  guest.close();
  await pause(500);
  server.close();
  await pause(300);
  server = start();
  try {
    const list = await (await call(port, { t: "isles", list: [{ code: room.code, key: seat.key }], gone: [] })).wait("isles");
    expect(list.list).toEqual([{ code: room.code, day: 1, founder: false, mates: [{ look: "bearded", awake: false }] }]);
    const back = await call(port, { t: "join", code: room.code, look: "curly", key: seat.key });
    expect((await back.wait("room")).you).toBe(1);
    expect((await back.wait("save")).age).toBeGreaterThan(1.4);
    expect((await (await call(port, { t: "join", code: "ZZZZZ", look: "curly", key: null })).wait("no")).why).toBe("noRoom");
    // Usunięcie pamięta sam serwer, także po następnym starcie i bez dowodu z telefonu.
    await (await call(port, { t: "remove", code: room.code, key: room.key })).wait("removed");
    await pause(300);
    server.close();
    await pause(300);
    server = start();
    expect((await (await call(port, { t: "join", code: room.code, look: "curly", key: seat.key })).wait("no")).why).toBe("removed");
  } finally { server.close(); }
});

it("dwie osoby wchodzące naraz na śpiącą wyspę trafiają do tej samej gry", { timeout: 40_000 }, async () => {
  const vault = folderVault(await folder()), keeper = createKeeper("tajne");
  let made = 0;
  const isle = createRoom("ABCDE", 7, () => `klucz${made++}`);
  for (const look of ["bearded", "curly"] as const) isle.join(look, null, () => {});
  for (let i = 0; i < 20; i++) isle.tick(0.1);
  await vault.put("ABCDE", { text: keeper.seal(isle.pack()), age: isle.age() });
  const server = startServer(4396, () => 7, "tajne", vault);
  try {
    const both = await Promise.all([call(4396, { t: "join", code: "ABCDE", look: "bearded", key: "klucz0" }), call(4396, { t: "join", code: "ABCDE", look: "curly", key: "klucz1" })]);
    expect((await Promise.all(both.map((one) => one.wait("room")))).map(({ you }) => you)).toEqual([0, 1]);
    await pause(500);
    const { list } = await (await call(4396, { t: "isles", list: [{ code: "ABCDE", key: "klucz0" }], gone: [] })).wait("isles");
    expect(list[0]!.mates).toEqual([{ look: "curly", awake: true }]);
  } finally { server.close(); }
});

it("dawny zapis z telefonu przenosi się na serwer, a gdy magazyn nie działa, zapis trzyma telefon", { timeout: 40_000 }, async () => {
  const vault = folderVault(await folder()), keeper = createKeeper("tajne");
  let made = 0;
  const isle = createRoom("ABCDE", 7, () => `klucz${made++}`);
  isle.join("bearded", null, () => {});
  for (let i = 0; i < 20; i++) isle.tick(0.1);
  const text = keeper.seal(isle.pack()), age = isle.age();
  let server = startServer(4397, () => 7, "tajne", vault);
  try {
    expect((await (await call(4397, { t: "join", code: "ABCDE", look: "bearded", key: "klucz0", age })).wait("no")).why).toBe("older");
    const moved = await call(4397, { t: "join", code: "ABCDE", look: "bearded", key: "klucz0", age, save: text });
    expect((await moved.wait("save")).text).toBe("");
    expect(await vault.get("ABCDE")).toMatchObject({ age: expect.closeTo(age, 0) });
  } finally { server.close(); }
  await pause(300);
  const broken: Vault = { get: () => Promise.reject(new Error("baza śpi")), put: () => Promise.reject(new Error("baza śpi")), remove: () => Promise.reject(new Error("baza śpi")), close: async () => {} };
  server = startServer(4397, () => 7, "tajne", broken);
  try {
    // Nie udaje, że wyspy nie ma, i nie zaczyna jej od nowa.
    expect((await (await call(4397, { t: "join", code: "ABCDE", look: "bearded", key: "klucz0" })).wait("no")).why).toBe("vault");
    const fresh = await call(4397, { t: "join", code: null, look: "bearded", key: null });
    await fresh.wait("room");
    expect((await fresh.wait("save")).text.length).toBeGreaterThan(1000);
  } finally { server.close(); }
});
