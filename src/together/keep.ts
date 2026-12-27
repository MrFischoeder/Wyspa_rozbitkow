import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { loadGame } from "../game/save";
import type { GameState } from "../game/state";
import { isOwn } from "./protocol";
import type { Packed } from "./room";

// Zapis wspólnej wyspy, który serwer oddaje telefonom na przechowanie. Jest zaszyfrowany, więc nikt nie odczyta z niego klucza drugiej osoby ani niczego nie podmieni.

/** Po rozpakowaniu zapis nie może być większy, w bajtach. */
const MOST = 8_000_000;

export interface Keeper { seal(isle: Packed): string; /** Null, gdy zapis jest cudzy, uszkodzony albo przerobiony. */ open(text: string): Packed | null; /** Dowód, że wyspę usunął jej założyciel. Umie go wystawić tylko serwer. */ proof(code: string): string }
export function createKeeper(secret: string): Keeper {
  const key = createHash("sha256").update(secret).digest();
  return {
    proof: (code) => createHmac("sha256", key).update("removed").update(code).digest("base64url"),
    seal(isle) {
      const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", key, iv), body = Buffer.concat([cipher.update(gzipSync(JSON.stringify(isle))), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
    },
    open(text) {
      try {
        const raw = Buffer.from(text, "base64"), plain = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12), { authTagLength: 16 });
        plain.setAuthTag(raw.subarray(12, 28));
        return JSON.parse(gunzipSync(Buffer.concat([plain.update(raw.subarray(28)), plain.final()]), { maxOutputLength: MOST }).toString()) as Packed;
      } catch { return null; }
    },
  };
}

/** Dopasowuje zapis do tej wersji gry. Przerabia i sprawdza go to samo, co zapis zwykłej gry, dla każdego gracza osobno. Null, gdy czegoś nie da się odczytać. */
export function refit(isle: Packed): Packed | null {
  try {
    const states = isle.players.map(({ own }) => loadGame({ getItem: () => JSON.stringify({ version: isle.version, state: { ...isle.shared, ...own } }), setItem: () => {}, removeItem: () => {} }));
    if (!states.length || states.some((one) => one?.seed !== isle.seed || !one.position)) return null;
    const part = (state: GameState, own: boolean) => Object.fromEntries(Object.entries(state).filter(([key]) => isOwn(key) === own));
    return { ...isle, shared: part(states[0]!, false), players: isle.players.map((one, i) => ({ ...one, own: part(states[i]!, true) })) };
  } catch { return null; }
}
