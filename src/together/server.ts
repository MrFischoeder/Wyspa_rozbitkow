import { randomBytes, randomInt } from "node:crypto";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";
import { readWish, ROOM, tidyCode, type ToPhone } from "./protocol";
import { createKeeper, refit } from "./keep";
import { createRoom, type Room } from "./room";

// Serwer wspólnej wyspy. Łączy telefony z pokojami, a całą grę liczy `room.ts`.

const LIMITS = {
  /** Wyspy trzymane naraz. Jedna zajmuje kilkadziesiąt megabajtów. */
  rooms: 6,
  /** Pusta wyspa czeka na powrót graczy tyle minut. */
  empty: 30,
  /** Wiadomości na sekundę od jednego telefonu. */
  chatter: 40,
  /** Nieudane próby wejścia, po których telefon musi połączyć się od nowa. */
  tries: 5,
  phones: 40,
  bytes: 1024,
};
/** Strony, z których wolno się łączyć: gra na GitHubie i próby na własnym komputerze. */
const origins = /^(https:\/\/mrfischoeder\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;

export function startServer(port: number, seedOf: () => number = () => randomInt(1, 2 ** 31), secret = randomBytes(32).toString("hex")): { close(): void } {
  const rooms = new Map<string, { room: Room; emptySince: number | null; /** Wiek wyspy przy ostatnim zapisie. */ kept: number }>(), keeper = createKeeper(secret), newKey = () => randomBytes(18).toString("base64url");
  const http = createServer((request, response) => {
    // Kto wpisze adres samego serwera, trafia na stronę gry.
    if (request.url === "/") return void response.writeHead(302, { location: "https://mrfischoeder.github.io/Wyspa_rozbitkow/razem/" }).end();
    response.writeHead(request.url === "/zdrowie" ? 200 : 404, { "content-type": "text/plain; charset=utf-8" });
    response.end(`Wyspa Rozbitków: serwer działa.${process.env.ISLE_KEY ? " Zapisy wysp: włączone." : ""}`);
  });
  const sockets = new WebSocketServer({ server: http, maxPayload: ROOM.save + LIMITS.bytes, verifyClient: ({ origin }: { origin?: string }) => origins.test(origin ?? "") && sockets.clients.size < LIMITS.phones });
  const newCode = (): string => {
    for (;;) {
      const code = Array.from({ length: ROOM.code }, () => ROOM.letters[randomInt(ROOM.letters.length)]).join("");
      if (!rooms.has(code)) return code;
    }
  };
  /** Oddaje zapis wyspy wszystkim, którzy są na niej teraz. */
  const keep = (code: string): void => {
    const entry = rooms.get(code);
    if (!entry || entry.room.awake() === 0) return;
    const isle = entry.room.pack(), text = keeper.seal(isle);
    entry.kept = isle.age;
    if (text.length <= ROOM.save) entry.room.tell({ t: "save", text, age: isle.age, day: isle.shared.day ?? 1 });
  };
  /** Usunięte wyspy. Po starcie od nowa serwer dowiaduje się o nich z telefonów założycieli. */
  const removed = new Set<string>();
  const remove = (code: string): void => { removed.add(code); rooms.get(code)?.room.tell({ t: "removed", code }); rooms.delete(code); };
  const drop = (code: string, why: unknown) => { console.error(`Wyspa ${code} zatrzymana`, why); rooms.delete(code); };

  sockets.on("connection", (socket: WebSocket) => {
    let seat: { code: string; room: Room; id: number } | null = null, tries = 0, heard = 0, alive = true;
    const send = (message: ToPhone) => { if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message)); };
    const counter = setInterval(() => { heard = 0; }, 1000);
    // Telefon, który zgasł bez pożegnania, wychodzi po dwóch nieodebranych sygnałach.
    const pulse = setInterval(() => { if (!alive) return socket.terminate(); alive = false; socket.ping(); }, 10_000);
    socket.on("pong", () => { alive = true; });
    socket.on("error", () => socket.terminate());
    socket.on("message", (data) => {
      if (++heard > LIMITS.chatter) return void (heard > LIMITS.chatter * 4 && socket.terminate());
      const text = String(data);
      // Długie wolno przysłać tylko zapis wyspy, i to przed wejściem.
      if (text.length > LIMITS.bytes && seat) return socket.terminate();
      const wish = readWish(text);
      if (!wish) return;
      if (wish.t === "isles") {
        if (seat || ++tries > LIMITS.tries) return;
        for (const { code, proof } of wish.gone) if (!removed.has(code) && proof === keeper.proof(code)) remove(code);
        return send({ t: "isles", gone: wish.list.map(({ code }) => code).filter((code) => removed.has(code)), list: wish.list.flatMap(({ code, key }) => rooms.get(code)?.room.news(key) ?? []) });
      }
      if (wish.t === "remove") {
        if (seat || ++tries > LIMITS.tries) return;
        const code = tidyCode(wish.code), done = () => send({ t: "removed", code, proof: keeper.proof(code) }), here = rooms.get(code)?.room.news(wish.key);
        // Na śpiącej wyspie założyciela zna tylko zapis z telefonu.
        const kept = rooms.has(code) || wish.save === undefined ? null : keeper.open(wish.save);
        if (!(here?.founder ?? (kept?.code === code && kept.players[0]?.key === wish.key))) return send({ t: "no", why: removed.has(code) ? "removed" : "notFounder" });
        remove(code);
        return done();
      }
      if (wish.t !== "join") {
        if (!seat || rooms.get(seat.code)?.room !== seat.room) return;
        try { if (wish.t === "at") seat.room.move(seat.id, wish.x, wish.z); else seat.room.wish(seat.id, wish); } catch (error) { drop(seat.code, error); socket.close(); }
        return;
      }
      if (seat) return;
      if (++tries > LIMITS.tries) return socket.terminate();
      const code = wish.code === null ? null : tidyCode(wish.code);
      const name = code ?? newCode(), age = wish.age ?? -1;
      if (code !== null && removed.has(code)) return send({ t: "no", why: "removed" });
      let entry = rooms.get(name);
      // Telefon ma nowszą wersję niż serwer, bo serwer dopiero wstał albo ktoś wcześniej oddał starszy zapis.
      if (code !== null && wish.save === undefined && age > (entry?.room.age() ?? -1)) return send({ t: "no", why: "older" });
      const opened = code !== null && wish.save !== undefined ? keeper.open(wish.save) : null, saved = opened?.code === name && (!entry || entry.room.pack().seed === opened.seed) ? refit(opened) : null;
      if (wish.save !== undefined && !saved && !entry) return send({ t: "no", why: "badSave" });
      if (!entry && (code === null || saved)) {
        if (rooms.size >= LIMITS.rooms) {
          // Miejsce dla nowej wyspy robi ta, na której od dawna nikogo nie ma.
          const oldest = [...rooms].filter(([, one]) => one.emptySince !== null).sort(([, a], [, b]) => a.emptySince! - b.emptySince!)[0];
          if (!oldest) return send({ t: "no", why: "crowded" });
          rooms.delete(oldest[0]);
        }
        entry = { room: createRoom(name, saved?.seed ?? seedOf(), newKey, saved ? saved.shared.wide === true : true), emptySince: null, kept: 0 };
      }
      if (!entry) return send({ t: "no", why: "noRoom" });
      if (saved && saved.age > entry.room.age()) entry.room.load(saved);
      const joined = entry.room.join(wish.look, wish.key, send);
      if ("why" in joined) return send({ t: "no", why: joined.why });
      rooms.set(name, entry);
      entry.emptySince = null;
      seat = { code: name, room: entry.room, id: joined.id };
      keep(name);
    });
    socket.on("close", () => {
      clearInterval(counter);
      clearInterval(pulse);
      if (!seat) return;
      seat.room.leave(seat.id, send);
      keep(seat.code);
      const entry = rooms.get(seat.code);
      if (entry?.room === seat.room && seat.room.awake() === 0) entry.emptySince = Date.now();
    });
  });

  let last = performance.now();
  const clock = setInterval(() => {
    const now = performance.now(), seconds = Math.min(1, (now - last) / 1000);
    last = now;
    for (const [code, { room, emptySince }] of rooms) {
      if (emptySince !== null && Date.now() - emptySince > LIMITS.empty * 60_000) { rooms.delete(code); continue; }
      try { room.tick(seconds); if (room.age() - rooms.get(code)!.kept >= ROOM.keep) keep(code); } catch (error) { drop(code, error); }
    }
  }, 1000 / ROOM.rate);
  // Przed wyłączeniem, np. przy nowej wersji gry, każdy dostaje ostatni zapis.
  const farewell = () => { clearInterval(clock); for (const code of rooms.keys()) keep(code); for (const one of sockets.clients) one.close(); http.close(); setTimeout(() => process.exit(0), 1500).unref(); };
  process.once("SIGTERM", farewell);
  http.listen(port, () => console.log(`Serwer wspólnej wyspy słucha na porcie ${port}`));
  return { close() { clearInterval(clock); process.off("SIGTERM", farewell); for (const one of sockets.clients) one.terminate(); sockets.close(); http.close(); } };
}

// SEED ustala wyspę w testach.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) startServer(Number(process.env.PORT) || 4180, process.env.SEED ? () => Number(process.env.SEED) : undefined, process.env.ISLE_KEY || undefined);
