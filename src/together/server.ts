import { randomBytes, randomInt } from "node:crypto";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";
import { readWish, ROOM, tidyCode, type IsleNews, type ToPhone } from "./protocol";
import { createKeeper, refit } from "./keep";
import { createRoom, type Packed, type Room } from "./room";
import { openVault, type Vault } from "./vault";

// Serwer wspólnej wyspy. Łączy telefony z pokojami, a całą grę liczy `room.ts`.
// Wyspy zapisuje u siebie (`vault.ts`) i stamtąd wczytuje je po kodzie. Telefony dostają zapis tylko wtedy, gdy serwer nie ma gdzie go trzymać.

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

/** To samo, co pokój mówi o sobie na liście wysp, tylko odczytane z zapisu śpiącej wyspy. */
const newsOf = ({ code, players, shared }: Packed, key: string): IsleNews | null => {
  const at = players.findIndex((one) => one.key === key);
  return at < 0 ? null : { code, day: shared.day ?? 1, founder: at === 0, mates: players.filter((_, i) => i !== at).map(({ look }) => ({ look, awake: false })) };
};

export function startServer(port: number, seedOf: () => number = () => randomInt(1, 2 ** 31), secret = randomBytes(32).toString("hex"), vault: Vault | null = null): { close(): void } {
  const rooms = new Map<string, { room: Room; emptySince: number | null; /** Wiek wyspy przy ostatnim zapisie. */ kept: number }>(), keeper = createKeeper(secret), newKey = () => randomBytes(18).toString("base64url");
  const http = createServer((request, response) => {
    // Kto wpisze adres samego serwera, trafia na stronę gry.
    if (request.url === "/") return void response.writeHead(302, { location: "https://mrfischoeder.github.io/Wyspa_rozbitkow/razem/" }).end();
    response.writeHead(request.url === "/zdrowie" ? 200 : 404, { "content-type": "text/plain; charset=utf-8" });
    response.end(`Wyspa Rozbitków: serwer działa.${process.env.ISLE_KEY ? ` Zapisy wysp: ${vault ? (vaultWell ? "na serwerze" : "baza nie odpowiada") : "w telefonach"}.` : ""}`);
  });
  const sockets = new WebSocketServer({ server: http, maxPayload: ROOM.save + LIMITS.bytes, verifyClient: ({ origin }: { origin?: string }) => origins.test(origin ?? "") && sockets.clients.size < LIMITS.phones });
  const newCode = (): string => {
    for (;;) {
      const code = Array.from({ length: ROOM.code }, () => ROOM.letters[randomInt(ROOM.letters.length)]).join("");
      if (!rooms.has(code)) return code;
    }
  };
  let vaultWell = true;
  const trouble = (what: string, error: unknown) => { vaultWell = false; console.error(what, error instanceof Error ? error.message : error); };
  /** Zapisy jednej wyspy idą po kolei, żeby nowszy nie minął się ze starszym. */
  const queues = new Map<string, Promise<unknown>>();
  const inLine = <T>(code: string, job: () => Promise<T>): Promise<T> => {
    const next = (queues.get(code) ?? Promise.resolve()).then(job, job), done = next.catch(() => {}).then(() => { if (queues.get(code) === done) queues.delete(code); });
    queues.set(code, done);
    return next;
  };
  /** Zapisuje wyspę na serwerze. Telefony dostają pełny zapis tylko bez magazynu albo gdy zawiódł, a zwykle samą wiadomość, jak daleko doszła gra. */
  const keep = async (code: string): Promise<void> => {
    const entry = rooms.get(code);
    if (!entry) return;
    const { room } = entry, isle = room.pack(), text = keeper.seal(isle);
    entry.kept = isle.age;
    if (text.length > ROOM.save) return console.error(`Wyspa ${code} jest za duża na zapis`);
    let safe = false;
    if (vault) try { await inLine(code, () => vault.put(code, { text, age: isle.age })); safe = vaultWell = true; } catch (error) { trouble(`Nie udało się zapisać wyspy ${code}`, error); }
    if (rooms.get(code)?.room === room) room.tell({ t: "save", text: safe ? "" : text, age: isle.age, day: isle.shared.day ?? 1 });
  };
  /** Zapis wyspy z serwera. Null, gdy nie zna takiej, a "trouble", gdy magazyn nie odpowiada. */
  const stored = async (code: string): Promise<Packed | "removed" | "trouble" | null> => {
    if (!vault) return null;
    try {
      const kept = await inLine(code, () => vault.get(code));
      vaultWell = true;
      if (!kept || kept === "removed") return kept;
      const isle = keeper.open(kept.text);
      return isle?.code === code ? isle : null;
    } catch (error) { trouble(`Nie udało się wczytać wyspy ${code}`, error); return "trouble"; }
  };
  /** Usunięte wyspy. Po starcie od nowa serwer dowiaduje się o nich z telefonów założycieli. */
  const removed = new Set<string>();
  const remove = (code: string): void => { removed.add(code); rooms.get(code)?.room.tell({ t: "removed", code }); rooms.delete(code); if (vault) inLine(code, () => vault.remove(code)).catch((error: unknown) => trouble(`Nie udało się usunąć wyspy ${code}`, error)); };
  const drop = (code: string, why: unknown) => { console.error(`Wyspa ${code} zatrzymana`, why); rooms.delete(code); };

  sockets.on("connection", (socket: WebSocket) => {
    let seat: { code: string; room: Room; id: number } | null = null, tries = 0, heard = 0, alive = true, busy = false;
    const send = (message: ToPhone) => { if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message)); };
    const counter = setInterval(() => { heard = 0; }, 1000);
    // Telefon, który zgasł bez pożegnania, wychodzi po dwóch nieodebranych sygnałach.
    const pulse = setInterval(() => { if (!alive) return socket.terminate(); alive = false; socket.ping(); }, 10_000);
    socket.on("pong", () => { alive = true; });
    socket.on("error", () => socket.terminate());
    /** Pytania sprzed wejścia czekają na magazyn, więc telefon ma naraz tylko jedno. */
    const alone = (job: () => Promise<void>) => { if (busy) return; busy = true; job().catch((error: unknown) => { console.error("Nieudane pytanie", error instanceof Error ? error.message : error); socket.terminate(); }).finally(() => { busy = false; }); };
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
        return alone(async () => {
          const news = await Promise.all(wish.list.map(async ({ code, key }) => {
            const here = rooms.get(code)?.room;
            if (here || removed.has(code)) return here?.news(key) ?? [];
            const isle = await stored(code);
            if (isle === "removed") removed.add(code);
            return isle && typeof isle === "object" ? newsOf(isle, key) ?? [] : [];
          }));
          send({ t: "isles", gone: wish.list.map(({ code }) => code).filter((code) => removed.has(code)), list: news.flat() });
        });
      }
      if (wish.t === "remove") {
        if (seat || ++tries > LIMITS.tries) return;
        const code = tidyCode(wish.code), done = () => send({ t: "removed", code, proof: keeper.proof(code) }), here = rooms.get(code)?.room.news(wish.key);
        const save = wish.save, key = wish.key;
        return alone(async () => {
          // Na śpiącej wyspie założyciela zna tylko zapis: z serwera, a gdy go tam nie ma, z telefonu.
          const own = rooms.has(code) ? null : await stored(code), kept = own && typeof own === "object" ? own : own === "removed" || rooms.has(code) || !save ? null : keeper.open(save);
          if (own === "removed") removed.add(code);
          if (!(here?.founder ?? (kept?.code === code && kept.players[0]?.key === key))) return send({ t: "no", why: removed.has(code) ? "removed" : "notFounder" });
          remove(code);
          done();
        });
      }
      if (wish.t !== "join") {
        if (!seat || rooms.get(seat.code)?.room !== seat.room) return;
        try { if (wish.t === "at") seat.room.move(seat.id, wish.x, wish.z, wish.y, wish.level, wish.site); else seat.room.wish(seat.id, wish); } catch (error) { drop(seat.code, error); socket.close(); }
        return;
      }
      if (seat || busy) return;
      if (++tries > LIMITS.tries) return socket.terminate();
      alone(async () => {
        const code = wish.code === null ? null : tidyCode(wish.code);
        const age = wish.age ?? -1;
        let name = code ?? newCode();
        if (code !== null && removed.has(code)) return send({ t: "no", why: "removed" });
        // Wyspa, której nie ma w pamięci, wraca z zapisu na serwerze. Nowa nie może dostać kodu śpiącej.
        let own = rooms.has(name) ? null : await stored(name);
        for (let i = 0; code === null && own !== null && own !== "trouble" && i < 5; i++) own = await stored(name = newCode());
        if (code !== null && own === "removed") { removed.add(code); return send({ t: "no", why: "removed" }); }
        if (code !== null && own === "trouble" && !rooms.has(code)) return send({ t: "no", why: "vault" });
        const known = code !== null && own !== null && typeof own === "object" ? refit(own) : null;
        if (code !== null && own !== null && typeof own === "object" && !known) return send({ t: "no", why: "badSave" });
        // Telefon mógł się w tym czasie rozłączyć.
        if (socket.readyState !== socket.OPEN) return;
        if (code !== null && removed.has(code)) return send({ t: "no", why: "removed" });
        let entry = rooms.get(name);
        // Telefon ma pełny zapis nowszy niż serwer tylko sprzed zapisów na serwerze albo z chwili, gdy magazyn zawiódł.
        if (code !== null && wish.save === undefined && age > (entry?.room.age() ?? known?.age ?? -1)) return send({ t: "no", why: "older" });
        const opened = code !== null && wish.save !== undefined ? keeper.open(wish.save) : null, sent = opened?.code === name && (!entry || entry.room.pack().seed === opened.seed) ? refit(opened) : null, saved = sent && sent.age > (known?.age ?? -1) ? sent : entry ? null : known;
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
  void keep(name);
      });
    });
    socket.on("close", () => {
      clearInterval(counter);
      clearInterval(pulse);
      if (!seat) return;
      seat.room.leave(seat.id, send);
      void keep(seat.code);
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
      try { room.tick(seconds); if (room.age() - rooms.get(code)!.kept >= ROOM.keep) void keep(code); } catch (error) { drop(code, error); }
    }
  }, 1000 / ROOM.rate);
  // Przed wyłączeniem, np. przy nowej wersji gry, każdy dostaje ostatni zapis.
  // Najpierw zapis, a dopiero potem rozłączenie, żeby nowy serwer wczytał już ostatni stan.
  const farewell = async () => {
    clearInterval(clock);
    await Promise.race([Promise.all([...rooms.keys()].map(keep)), new Promise((done) => setTimeout(done, 8000))]);
    for (const one of sockets.clients) one.close();
    http.close();
    setTimeout(() => process.exit(0), 1500).unref();
  };
  const onEnd = () => void farewell();
  process.once("SIGTERM", onEnd);
  http.listen(port, () => console.log(`Serwer wspólnej wyspy słucha na porcie ${port}`));
  return { close() { clearInterval(clock); process.off("SIGTERM", onEnd); for (const one of sockets.clients) one.terminate(); sockets.close(); http.close(); } };
}

// SEED ustala wyspę w testach.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) startServer(Number(process.env.PORT) || 4180, process.env.SEED ? () => Number(process.env.SEED) : undefined, process.env.ISLE_KEY || undefined, openVault(process.env));
