import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { runnerImport } from "vite";
import { defineConfig } from "vitest/config";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };
const commit = process.env.GITHUB_SHA?.slice(0, 7) ?? "lokalnie";
const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** Poradnik powstaje z danych gry podczas budowania, więc zawsze pasuje do gry, z którą się publikuje. */
const guide = (): Plugin => ({
  name: "poradnik",
  transformIndexHtml: {
    order: "pre",
    async handler(html) {
      if (!html.includes("<!--poradnik-->")) return html;
      const { module } = await runnerImport<typeof import("./src/guide/build")>(at("./src/guide/build.ts"), { configFile: false });
      const page = module.buildGuide(pkg.version);
      return html.replace("<!--poradnik-->", () => page);
    },
  },
});

export default defineConfig({
  base: "/Wyspa_rozbitkow/",
  plugins: [guide()],
  define: { __APP_VERSION__: JSON.stringify(`v${pkg.version} · ${commit}`) },
  build: { chunkSizeWarningLimit: 900, rollupOptions: { input: { gra: at("./index.html"), poradnik: at("./poradnik/index.html"), razem: at("./razem/index.html") } } },
  // Testy liczące szanse z tysięcy nocy trwają kilka sekund, a na wolnym komputerze dłużej.
  test: { include: ["tests/**/*.test.ts"], testTimeout: 20_000, setupFiles: ["tests/balance.setup.ts"] },
});
