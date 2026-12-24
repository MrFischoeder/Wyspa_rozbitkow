import { randomBytes, randomInt } from "node:crypto";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";
import { readWish, ROOM, tidyCode, type ToPhone } from "./protocol";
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

export function startServer(port: number, seedOf: () => number = () => randomInt(1, 2 ** 31)): { close(): void } {
  const rooms = new Map<string, { room: Room; emptySince: number | null }>();
  const http = createServer((request, response) => {
    response.writeHead(request.url === "/" || request.url === "/zdrowie" ? 200 : 404, { "content-type": "text/plain; charset=utf-8" });
    response.end("Wyspa Rozbitków: serwer działa.");
  });
  const sockets = new WebSocketServer({ server: http, maxPayload: LIMITS.bytes, verifyClient: ({ origin }: { origin?: string }) => origins.test(origin ?? "") && sockets.clients.size < LIMITS.phones });
  const newCode = (): string => {
    for (;;) {
      const code = Array.from({ length: ROOM.code }, () => ROOM.letters[randomInt(ROOM.letters.length)]).join("");
      if (!rooms.has(code)) return code;
    }
  };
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
      const wish = readWish(String(data));
      if (!wish) return;
      if (wish.t !== "join") {
        if (!seat || rooms.get(seat.code)?.room !== seat.room) return;
        try { if (wish.t === "at") seat.room.move(seat.id, wish.x, wish.z); else seat.room.wish(seat.id, wish); } catch (error) { drop(seat.code, error); socket.close(); }
        return;
      }
      if (seat) return;
      if (++tries > LIMITS.tries) return socket.terminate();
      const code = wish.code === null ? null : tidyCode(wish.code);
      if (code === null && rooms.size >= LIMITS.rooms) {
        // Miejsce dla nowej wyspy robi ta, na której od dawna nikogo nie ma.
        const oldest = [...rooms].filter(([, one]) => one.emptySince !== null).sort(([, a], [, b]) => a.emptySince! - b.emptySince!)[0];
        if (!oldest) return send({ t: "no", why: "crowded" });
        rooms.delete(oldest[0]);
      }
      const name = code ?? newCode(), entry = code === null ? { room: createRoom(name, seedOf(), () => randomBytes(18).toString("base64url")), emptySince: null } : rooms.get(name);
      if (!entry) return send({ t: "no", why: "noRoom" });
      const joined = entry.room.join(wish.look, wish.key, send);
      if ("why" in joined) return send({ t: "no", why: joined.why });
      rooms.set(name, entry);
      entry.emptySince = null;
      seat = { code: name, room: entry.room, id: joined.id };
    });
    socket.on("close", () => {
      clearInterval(counter);
      clearInterval(pulse);
      if (!seat) return;
      seat.room.leave(seat.id, send);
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
      try { room.tick(seconds); } catch (error) { drop(code, error); }
    }
  }, 1000 / ROOM.rate);
  http.listen(port, () => console.log(`Serwer wspólnej wyspy słucha na porcie ${port}`));
  return { close() { clearInterval(clock); for (const one of sockets.clients) one.terminate(); sockets.close(); http.close(); } };
}

// SEED ustala wyspę w testach.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) startServer(Number(process.env.PORT) || 4180, process.env.SEED ? () => Number(process.env.SEED) : undefined);
