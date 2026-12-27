import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";

// Trwałe zapisy wspólnych wysp po stronie serwera: w bazie Postgres (DATABASE_URL) albo w katalogu na dysku (SAVES_DIR).
// Darmowy serwer kasuje własne pliki przy każdym uśpieniu, dlatego na nim zapisy trzyma baza. Tekst jest zaszyfrowany przez `keep.ts`.

export interface Kept { text: string; age: number }
export interface Vault {
  /** Ostatni zapis wyspy. Null, gdy takiej nie ma, a "removed", gdy usunął ją założyciel. */
  get(code: string): Promise<Kept | "removed" | null>;
  /** Zapisuje wyspę. Starszy zapis nigdy nie zastąpi nowszego ani nie przywróci usuniętej wyspy. */
  put(code: string, isle: Kept): Promise<void>;
  remove(code: string): Promise<void>;
  close(): Promise<void>;
}

/** Minimum tego, czego potrzebuje magazyn, żeby testy mogły podstawić własną bazę. */
export interface Base { query(sql: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>; end(): Promise<void> }

export function baseVault(base: Base): Vault {
  let made: Promise<unknown> | null = null;
  // Tabela powstaje sama przy pierwszym użyciu. Nieudana próba nie blokuje następnych.
  const ready = () => (made ??= base.query("CREATE TABLE IF NOT EXISTS isles (code text PRIMARY KEY, age double precision NOT NULL, body text, changed timestamptz NOT NULL DEFAULT now())").catch((error: unknown) => { made = null; throw error; }));
  return {
    async get(code) {
      await ready();
      const row = (await base.query("SELECT age, body FROM isles WHERE code = $1", [code])).rows[0];
      return !row ? null : typeof row.body === "string" ? { text: row.body, age: Number(row.age) } : "removed";
    },
    async put(code, { text, age }) {
      await ready();
      await base.query("INSERT INTO isles (code, age, body) VALUES ($1, $2, $3) ON CONFLICT (code) DO UPDATE SET age = EXCLUDED.age, body = EXCLUDED.body, changed = now() WHERE isles.body IS NOT NULL AND isles.age <= EXCLUDED.age", [code, age, text]);
    },
    async remove(code) {
      await ready();
      await base.query("INSERT INTO isles (code, age, body) VALUES ($1, 0, NULL) ON CONFLICT (code) DO UPDATE SET body = NULL, changed = now()", [code]);
    },
    close: () => base.end(),
  };
}

export function folderVault(folder: string): Vault {
  const path = (code: string) => { if (!/^[A-Z0-9]{1,12}$/.test(code)) throw new Error("zły kod"); return join(folder, `${code}.json`); };
  const read = async (code: string): Promise<{ text: string | null; age: number } | null> => {
    try { return JSON.parse(await readFile(path(code), "utf8")) as { text: string | null; age: number }; } catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
  };
  // Najpierw nowy plik obok, potem zamiana, więc przerwany zapis nie psuje poprzedniego.
  const write = async (code: string, body: { text: string | null; age: number }) => { await mkdir(folder, { recursive: true }); await writeFile(`${path(code)}.tmp`, JSON.stringify(body)); await rename(`${path(code)}.tmp`, path(code)); };
  return {
    async get(code) { const one = await read(code); return !one ? null : one.text === null ? "removed" : { text: one.text, age: one.age }; },
    async put(code, isle) { const old = await read(code); if (!old || (old.text !== null && old.age <= isle.age)) await write(code, { ...isle }); },
    remove: (code) => write(code, { text: null, age: 0 }),
    close: async () => {},
  };
}

/** Magazyn według ustawień serwera. Null, gdy żadnego nie ma: wtedy zapisy przechowują same telefony. */
export function openVault(env: Record<string, string | undefined>): Vault | null {
  const address = env.DATABASE_URL?.trim();
  if (address) {
    // Mało połączeń i szybkie zamykanie, żeby darmowa baza zasypiała, gdy nikt nie gra.
    const pool = new pg.Pool({ connectionString: address, max: 2, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 15_000 });
    // Baza zrywa bezczynne połączenia, a bez tego nasłuchu zatrzymałoby to cały serwer.
    pool.on("error", () => {});
    return baseVault(pool);
  }
  return env.SAVES_DIR ? folderVault(env.SAVES_DIR) : null;
}
