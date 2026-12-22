import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };
const commit = process.env.GITHUB_SHA?.slice(0, 7) ?? "lokalnie";

export default defineConfig({
  base: "/Wyspa_rozbitkow/",
  define: { __APP_VERSION__: JSON.stringify(`v${pkg.version} · ${commit}`) },
  build: { chunkSizeWarningLimit: 900 },
  test: { include: ["tests/**/*.test.ts"] },
});
