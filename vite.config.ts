import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { runnerImport } from "vite";
import { defineConfig } from "vitest/config";
import { bilingual, fixed } from "./tools/i18n/pages.ts";
import { translate } from "./tools/i18n/texts.ts";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };
const commit = process.env.GITHUB_SHA?.slice(0, 7) ?? "lokalnie";
const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const words = JSON.parse(readFileSync(at("./src/i18n/en.json"), "utf8")) as Record<string, string>;
const { key: languageKey } = JSON.parse(readFileSync(at("./src/i18n/language.json"), "utf8")) as { key: string };

/** Wstawia angielskie teksty do kodu gry. Testy i serwer wspólnej wyspy tego nie używają, więc zostają przy polskim. */
const texts = (): Plugin => ({
  name: "teksty",
  enforce: "pre",
  transform: (code, id) => (/\/src\/.*\.ts$/.test(id) ? translate(id, code, words) : null),
});

/** Poradnik powstaje z danych gry podczas budowania, więc zawsze pasuje do gry, z którą się publikuje. */
async function guideIn(english: boolean): Promise<string> {
  const here = globalThis as { EN?: boolean };
  here.EN = english;
  try {
    const { module } = await runnerImport<typeof import("./src/guide/build")>(at("./src/guide/build.ts"), { configFile: false, plugins: [texts()] });
    return module.buildGuide(pkg.version);
  } finally { delete here.EN; }
}
/** Obie wersje poradnika powstają po kolei, bo język jest wspólny dla całego programu. */
let queue: Promise<unknown> = Promise.resolve();
const pages = (): Plugin => ({
  name: "strony",
  transformIndexHtml: {
    order: "pre",
    async handler(html, { path }) {
      if (!html.includes("<!--poradnik-->")) return bilingual(html, words, languageKey);
      const english = !path.includes("/pl/"), made = queue.then(() => guideIn(english));
      queue = made.catch(() => undefined);
      const page = await made, body = english ? page : page.replaceAll('href="../', 'href="../../');
      return fixed(html, words, languageKey, english, english ? "pl/" : "../").replace("<!--poradnik-->", () => body);
    },
  },
});

export default defineConfig({
  base: "/Wyspa_rozbitkow/",
  plugins: process.env.VITEST ? [] : [texts(), pages()],
  define: { __APP_VERSION__: JSON.stringify(`v${pkg.version} · ${commit}`) },
  build: { chunkSizeWarningLimit: 900, rollupOptions: { input: { gra: at("./index.html"), poradnik: at("./poradnik/index.html"), poradnikPl: at("./poradnik/pl/index.html"), razem: at("./razem/index.html") } } },
  // Testy liczące szanse z tysięcy nocy trwają kilka sekund, a na wolnym komputerze dłużej.
  test: { include: ["tests/**/*.test.ts"], testTimeout: 20_000, setupFiles: ["tests/balance.setup.ts"] },
});
