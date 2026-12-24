import { defineConfig } from "vite";

// Serwer wspólnej wyspy jako jeden plik, który uruchamia sam Node: node dist-server/server.js
export default defineConfig({
  publicDir: false,
  build: { ssr: "src/together/server.ts", outDir: "dist-server", target: "node22", rollupOptions: { output: { entryFileNames: "server.js" } } },
  ssr: { noExternal: true },
});
