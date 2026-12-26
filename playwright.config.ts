import { readFileSync } from "node:fs";
import { defineConfig } from "@playwright/test";

// CHROMIUM_PATH pozwala użyć przeglądarki już zainstalowanej w środowisku.
const executablePath = process.env.CHROMIUM_PATH;

const { key } = JSON.parse(readFileSync(new URL("./src/i18n/language.json", import.meta.url), "utf8")) as { key: string };

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: {
    // Gra zaczyna się po angielsku, a testy czytają polskie napisy. Angielską wersję sprawdza e2e/english.spec.ts.
    storageState: { cookies: [], origins: [{ origin: "http://localhost:4173", localStorage: [{ name: key, value: "pl" }] }] },
    baseURL: "http://localhost:4173/Wyspa_rozbitkow/",
    launchOptions: {
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
      ...(executablePath ? { executablePath } : {}),
    },
  },
  projects: [
    { name: "telefon", use: { viewport: { width: 380, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } },
    { name: "komputer", use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    { command: "npm run preview", url: "http://localhost:4173/Wyspa_rozbitkow/", reuseExistingServer: !process.env.CI },
    // Serwer wspólnej wyspy, zawsze z tą samą wyspą.
    { command: "npm run build:server && npm run server", url: "http://localhost:4180/zdrowie", reuseExistingServer: !process.env.CI, env: { SEED: "7", PORT: "4180" } },
  ],
});
